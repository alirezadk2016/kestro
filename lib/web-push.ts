import {
  createCipheriv,
  createECDH,
  createHmac,
  createPrivateKey,
  randomBytes,
  sign,
} from "node:crypto";

/* The push services' contact for this sender: the site (lib/site.ts says
   SITE_ORIGIN; written out here because the rule tests load this file with
   plain Node, which cannot follow the "@/" alias). */
const SUBJECT = "https://www.kestro.dk";

/*
 * Web Push for the time clock (30 November 2026), written out rather than
 * taken from a package: the message encryption of RFC 8291 (aes128gcm) and
 * the server's signed claim of RFC 8292 (VAPID), on Node's own crypto. Forty
 * lines of standard cryptography are easier to read and to keep at zero in
 * `npm audit` than a dependency and its four.
 *
 * Keys: STAFF_PUSH_PUBLIC_KEY (the uncompressed P-256 point, 65 bytes) and
 * STAFF_PUSH_PRIVATE_KEY (32 bytes), both base64url, made once with
 * `node scripts/staff-push-keys.mjs`. Without them nothing is sent and the
 * switch on the phone is not shown, as the email notices without a key.
 *
 * What is sent is what kind of thing is waiting and where: never a message's
 * words, a reason or a sick day (lib/staff-notify.ts says why).
 */

export type PushTarget = { endpoint: string; p256dh: string; auth: string };
export type PushMessage = { kind: string; title: string; body: string; url: string };
type Keys = { publicKey: Buffer; privateKey: Buffer; subject: string };

const fromB64u = (value: string) => Buffer.from(value, "base64url");

function keys(): Keys | null {
  const publicKey = fromB64u(process.env.STAFF_PUSH_PUBLIC_KEY ?? "");
  const privateKey = fromB64u(process.env.STAFF_PUSH_PRIVATE_KEY ?? "");
  if (publicKey.length !== 65 || publicKey[0] !== 4 || privateKey.length !== 32) return null;
  const subject = process.env.STAFF_PUSH_SUBJECT || SUBJECT;
  return { publicKey, privateKey, subject };
}

/** The key the phone subscribes with, or null: then push is off. */
export function pushPublicKey(): string | null {
  const found = keys();
  return found ? found.publicKey.toString("base64url") : null;
}

/*
 * Where a subscription may point. Only the browsers' own push services, over
 * https: the server posts to this address, and an address of the employee's
 * choosing would be a way to make the server call anything (an internal
 * address, another site). The verification run's local receiver is let in
 * only under its fixture, which never runs on the live site.
 */
const PUSH_HOSTS = [
  /^fcm\.googleapis\.com$/,
  /^updates\.push\.services\.mozilla\.com$/,
  /^[a-z0-9-]+\.push\.apple\.com$/,
  /^[a-z0-9-]+\.notify\.windows\.com$/,
];

export function validTarget(target: PushTarget): boolean {
  if (target.endpoint.length > 1000) return false;
  let url: URL;
  try {
    url = new URL(target.endpoint);
  } catch {
    return false;
  }
  const local =
    process.env.VERIFY_STAFF_FIXTURE === "local-only" &&
    url.protocol === "http:" &&
    (url.hostname === "localhost" || url.hostname === "127.0.0.1");
  const known =
    url.protocol === "https:" &&
    !url.username &&
    !url.password &&
    (url.port === "" || url.port === "443") &&
    PUSH_HOSTS.some((host) => host.test(url.hostname));
  if (!local && !known) return false;
  const p256dh = fromB64u(target.p256dh);
  const auth = fromB64u(target.auth);
  return p256dh.length === 65 && p256dh[0] === 4 && auth.length === 16;
}

/** HKDF-SHA-256 with one block of output, which is all RFC 8291 needs. */
function hkdf(salt: Buffer, ikm: Buffer, info: Buffer, length: number): Buffer {
  const prk = createHmac("sha256", salt).update(ikm).digest();
  return createHmac("sha256", prk)
    .update(Buffer.concat([info, Buffer.from([1])]))
    .digest()
    .subarray(0, length);
}

/**
 * RFC 8291: the payload encrypted for one browser, as the aes128gcm body.
 * `fixed` is for the test against the RFC's own worked example only; a real
 * message takes a fresh key and salt every time.
 */
export function encryptPayload(
  target: PushTarget,
  payload: Buffer,
  fixed?: { salt: Buffer; serverPrivateKey: Buffer },
): Buffer {
  const browserKey = fromB64u(target.p256dh);
  const authSecret = fromB64u(target.auth);
  const ecdh = createECDH("prime256v1");
  if (fixed) ecdh.setPrivateKey(fixed.serverPrivateKey);
  else ecdh.generateKeys();
  const serverKey = ecdh.getPublicKey();
  const shared = ecdh.computeSecret(browserKey);
  const ikm = hkdf(
    authSecret,
    shared,
    Buffer.concat([Buffer.from("WebPush: info\0"), browserKey, serverKey]),
    32,
  );
  const salt = fixed?.salt ?? randomBytes(16);
  const cek = hkdf(salt, ikm, Buffer.from("Content-Encoding: aes128gcm\0"), 16);
  const nonce = hkdf(salt, ikm, Buffer.from("Content-Encoding: nonce\0"), 12);
  const cipher = createCipheriv("aes-128-gcm", cek, nonce);
  /* One record: the payload, then 0x02, the delimiter of the last record. */
  const sealed = Buffer.concat([
    cipher.update(Buffer.concat([payload, Buffer.from([2])])),
    cipher.final(),
    cipher.getAuthTag(),
  ]);
  const header = Buffer.alloc(21);
  salt.copy(header, 0);
  header.writeUInt32BE(4096, 16);
  header.writeUInt8(serverKey.length, 20);
  return Buffer.concat([header, serverKey, sealed]);
}

/** RFC 8292: the server's signed claim, valid twelve hours, for one push service. */
function vapid(endpoint: string, found: Keys): string {
  const key = createPrivateKey({
    key: {
      kty: "EC",
      crv: "P-256",
      d: found.privateKey.toString("base64url"),
      x: found.publicKey.subarray(1, 33).toString("base64url"),
      y: found.publicKey.subarray(33, 65).toString("base64url"),
    },
    format: "jwk",
  });
  const part = (value: object) => Buffer.from(JSON.stringify(value)).toString("base64url");
  const unsigned = `${part({ typ: "JWT", alg: "ES256" })}.${part({
    aud: new URL(endpoint).origin,
    exp: Math.floor(Date.now() / 1000) + 12 * 60 * 60,
    sub: found.subject,
  })}`;
  const signature = sign("sha256", Buffer.from(unsigned), { key, dsaEncoding: "ieee-p1363" });
  return `vapid t=${unsigned}.${signature.toString("base64url")}, k=${found.publicKey.toString("base64url")}`;
}

/**
 * One push to one browser. "gone" means the browser has dropped the
 * subscription (404 or 410) and it should be forgotten; anything else that
 * is not delivered is "failed" and simply not retried.
 */
export async function sendPush(
  target: PushTarget,
  message: PushMessage,
): Promise<"sent" | "gone" | "failed" | "off"> {
  const found = keys();
  if (!found) return "off";
  if (!validTarget(target)) return "gone";
  try {
    const response = await fetch(target.endpoint, {
      method: "POST",
      headers: {
        authorization: vapid(target.endpoint, found),
        "content-encoding": "aes128gcm",
        "content-type": "application/octet-stream",
        ttl: String(24 * 60 * 60),
        urgency: "normal",
      },
      body: new Uint8Array(encryptPayload(target, Buffer.from(JSON.stringify(message)))),
      redirect: "manual",
      signal: AbortSignal.timeout(8000),
    });
    if (response.status === 404 || response.status === 410) return "gone";
    if (!response.ok) {
      console.error(`Time clock push: the push service returned ${response.status}`);
      return "failed";
    }
    return "sent";
  } catch {
    console.error("Time clock push: the push service could not be reached");
    return "failed";
  }
}
