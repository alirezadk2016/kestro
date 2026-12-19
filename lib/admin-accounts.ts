import {
  createCipheriv,
  createDecipheriv,
  createHash,
  createHmac,
  hkdfSync,
  randomBytes,
  randomUUID,
  scrypt as scryptCallback,
  timingSafeEqual,
} from "node:crypto";
import { promisify } from "node:util";

import { connect } from "@/lib/db-connection";
import { asciiDigits } from "@/lib/digits";

/**
 * The panel's accounts (14 December 2026).
 *
 * Until now the panel had one password in an environment variable, shared
 * by whoever was let in, and every line of every log said "admin". Now each
 * person has an account: an email, a password of their own, a code from an
 * authenticator app on their phone, a role, and sessions that end after
 * thirty minutes without use and twelve hours at the most.
 *
 * The shared password still opens the panel while no owner account exists,
 * so a fresh deployment and the verification's fixtures work as before; the
 * first owner account closes it. ADMIN_PASSWORD_LOGIN=on in the host's
 * settings opens it again, which is how an owner who has lost both the
 * password and the phone gets back in.
 *
 * This file reads its own tables and nothing else. It does not import the
 * archive (lib/db.ts) or the gate (lib/admin-auth.ts): the gate imports it,
 * and the archive imports the gate. A function that changes another
 * person's account takes the acting account and refuses anyone but an owner.
 */

const sql = connect();
const scrypt = promisify(scryptCallback) as (
  password: string,
  salt: Buffer,
  length: number,
  options: { N: number; r: number; p: number; maxmem: number },
) => Promise<Buffer>;

export type AdminRole = "owner" | "office" | "reader";
export const ADMIN_ROLES: AdminRole[] = ["owner", "office", "reader"];
export const ROLE_LABEL: Record<AdminRole, string> = {
  owner: "Ejer",
  office: "Kontor",
  reader: "Kun læse",
};
export const ROLE_NOTE: Record<AdminRole, string> = {
  owner: "Alt, også konti, backup og sletning for altid.",
  office: "Beskeder, kunder, medarbejdere og sitet. Ikke konti eller backup.",
  reader: "Ser alt i panelet, men ændrer intet.",
};
const RANK: Record<AdminRole, number> = { reader: 0, office: 1, owner: 2 };
export const roleAtLeast = (role: AdminRole, needed: AdminRole) => RANK[role] >= RANK[needed];

/** Who is acting: an account, or the shared password while it still opens the panel. */
export type AdminActor = {
  id: string | null;
  name: string;
  email: string | null;
  role: AdminRole;
  shared: boolean;
  sessionId: string | null;
};

export type AdminAccount = {
  id: string;
  email: string;
  name: string;
  role: AdminRole;
  active: boolean;
  totpOn: boolean;
  hasPassword: boolean;
  createdAt: string;
  lastLoginAt: string | null;
  sessions: number;
};

export const IDLE_MINUTES = 30;
export const SESSION_HOURS = 12;
const LOCK_AFTER = 5;
export const PASSWORD_MIN = 12;
const INVITE_DAYS = 7;
const RESET_MINUTES = 30;

/* -------------------------------------------------------------------------- */
/* Keys                                                                        */
/* -------------------------------------------------------------------------- */

/*
 * The authenticator secrets are kept encrypted (AES-256-GCM) under a key
 * derived from ADMIN_PASSWORD, the panel's root secret, as the time clock's
 * keys are. A copy of the database alone does not give anyone the codes.
 */
function totpKey(): Buffer | null {
  const root = process.env.ADMIN_TOTP_KEY || process.env.ADMIN_PASSWORD || "";
  if (!root) return null;
  return Buffer.from(hkdfSync("sha256", root, "kestro", "admin-totp-v1", 32));
}

function seal(plain: string): string | null {
  const key = totpKey();
  if (!key) return null;
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const body = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  return `g1.${iv.toString("base64url")}.${body.toString("base64url")}.${cipher.getAuthTag().toString("base64url")}`;
}

function unseal(sealed: string | null): string | null {
  const key = totpKey();
  if (!key || !sealed) return null;
  const [version, iv, body, tag] = sealed.split(".");
  if (version !== "g1" || !iv || !body || !tag) return null;
  try {
    const decipher = createDecipheriv("aes-256-gcm", key, Buffer.from(iv, "base64url"));
    decipher.setAuthTag(Buffer.from(tag, "base64url"));
    return Buffer.concat([
      decipher.update(Buffer.from(body, "base64url")),
      decipher.final(),
    ]).toString("utf8");
  } catch {
    return null;
  }
}

/* -------------------------------------------------------------------------- */
/* Passwords                                                                   */
/* -------------------------------------------------------------------------- */

const SCRYPT = { N: 16384, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };

async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const hash = await scrypt(password.normalize("NFKC"), salt, 32, SCRYPT);
  return `s1$${salt.toString("base64url")}$${hash.toString("base64url")}`;
}

/* A hash compared when there is no account, so an unknown address costs the
   same time as a wrong password and the answer does not say which it was. */
const DUMMY_HASH = `s1$${Buffer.alloc(16).toString("base64url")}$${Buffer.alloc(32).toString("base64url")}`;

async function passwordOk(password: string, stored: string | null): Promise<boolean> {
  const [version, salt, hash] = (stored || DUMMY_HASH).split("$");
  if (version !== "s1" || !salt || !hash) return false;
  const expected = Buffer.from(hash, "base64url");
  const actual = await scrypt(password.normalize("NFKC"), Buffer.from(salt, "base64url"), 32, SCRYPT);
  return Boolean(stored) && expected.length === actual.length && timingSafeEqual(expected, actual);
}

/** Why a new password is refused, in words for the screen; null when it is fine. */
export function passwordProblem(password: string, email = ""): string | null {
  if (password.length < PASSWORD_MIN)
    return `Adgangskoden skal have mindst ${PASSWORD_MIN} tegn.`;
  if (password.length > 200) return "Adgangskoden må højst have 200 tegn.";
  if (email && password.toLowerCase().includes(email.toLowerCase().split("@")[0]))
    return "Adgangskoden må ikke indeholde din e-mailadresse.";
  if (/^(.)\1+$/.test(password)) return "Adgangskoden må ikke være ét tegn gentaget.";
  return null;
}

/* -------------------------------------------------------------------------- */
/* Authenticator codes (RFC 6238, 30 seconds, six digits, SHA-1)               */
/* -------------------------------------------------------------------------- */

const BASE32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

export function base32(bytes: Buffer): string {
  let bits = 0;
  let value = 0;
  let out = "";
  for (const byte of bytes) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      out += BASE32[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) out += BASE32[(value << (5 - bits)) & 31];
  return out;
}

function fromBase32(text: string): Buffer {
  let bits = 0;
  let value = 0;
  const out: number[] = [];
  for (const char of text.replace(/=+$/, "").toUpperCase()) {
    const index = BASE32.indexOf(char);
    if (index < 0) continue;
    value = (value << 5) | index;
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return Buffer.from(out);
}

/** The code for one 30-second step. Exported for the rules check. */
export function totpAt(secret: string, step: number): string {
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(step));
  const digest = createHmac("sha1", fromBase32(secret)).update(counter).digest();
  const offset = digest[digest.length - 1] & 15;
  const binary = digest.readUInt32BE(offset) & 0x7fffffff;
  return String(binary % 1_000_000).padStart(6, "0");
}

/** The step a code matches, one step either side for a clock that drifts. */
function totpStep(secret: string, code: string, now = Date.now()): number | null {
  /* The six digits as a Persian keyboard types them are the same six. */
  const typed = asciiDigits(code).replace(/\s/g, "");
  if (!/^\d{6}$/.test(typed)) return null;
  const current = Math.floor(now / 30_000);
  for (const step of [current, current - 1, current + 1]) {
    const expected = Buffer.from(totpAt(secret, step));
    if (timingSafeEqual(expected, Buffer.from(typed))) return step;
  }
  return null;
}

export const otpauthUri = (secret: string, email: string) =>
  `otpauth://totp/${encodeURIComponent(`Kestro admin:${email}`)}?secret=${secret}&issuer=${encodeURIComponent("Kestro admin")}&algorithm=SHA1&digits=6&period=30`;

/* -------------------------------------------------------------------------- */
/* Schema                                                                      */
/* -------------------------------------------------------------------------- */

let ready: Promise<void> | null = null;

function ensureSchema(): Promise<void> {
  if (!sql) return Promise.resolve();
  if (ready) return ready;
  const create = async () => {
    await sql`CREATE TABLE IF NOT EXISTS admin_users (
      id TEXT PRIMARY KEY,
      email TEXT NOT NULL,
      name TEXT NOT NULL,
      role TEXT NOT NULL CHECK (role IN ('owner', 'office', 'reader')),
      password_hash TEXT,
      totp_secret TEXT,
      totp_on BOOLEAN NOT NULL DEFAULT false,
      totp_step BIGINT,
      active BOOLEAN NOT NULL DEFAULT true,
      fails INT NOT NULL DEFAULT 0,
      locked_until TIMESTAMPTZ,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      last_login_at TIMESTAMPTZ
    )`;
    await sql`CREATE UNIQUE INDEX IF NOT EXISTS admin_users_email_idx ON admin_users (lower(email))`;
    await sql`CREATE TABLE IF NOT EXISTS admin_sessions (
      id TEXT PRIMARY KEY,
      user_id TEXT REFERENCES admin_users(id) ON DELETE CASCADE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      last_seen_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      expires_at TIMESTAMPTZ NOT NULL,
      device TEXT NOT NULL DEFAULT ''
    )`;
    await sql`CREATE INDEX IF NOT EXISTS admin_sessions_user_idx ON admin_sessions (user_id)`;
    await sql`CREATE TABLE IF NOT EXISTS admin_tokens (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES admin_users(id) ON DELETE CASCADE,
      kind TEXT NOT NULL CHECK (kind IN ('invite', 'reset')),
      created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      expires_at TIMESTAMPTZ NOT NULL,
      used_at TIMESTAMPTZ
    )`;
    await sql`CREATE TABLE IF NOT EXISTS admin_log (
      id TEXT PRIMARY KEY,
      at TIMESTAMPTZ NOT NULL DEFAULT now(),
      actor_id TEXT,
      actor_name TEXT NOT NULL,
      action TEXT NOT NULL,
      detail TEXT NOT NULL DEFAULT ''
    )`;
    await sql`CREATE INDEX IF NOT EXISTS admin_log_at_idx ON admin_log (at DESC)`;
  };
  const duplicate = (error: unknown) =>
    ["23505", "42P07", "42701", "42710"].includes(
      String((error as { code?: unknown } | null)?.code ?? ""),
    );
  ready = create()
    .catch((error) => {
      if (!duplicate(error)) throw error;
      return create();
    })
    .catch((error) => {
      ready = null;
      throw error;
    });
  return ready;
}

const rowsOf = async <T>(query: unknown) => (await query) as T[];
const hashId = (raw: string) => createHash("sha256").update(raw).digest("hex");

/* -------------------------------------------------------------------------- */
/* Whether the shared password still opens the panel                          */
/* -------------------------------------------------------------------------- */

let bootstrapCache: { open: boolean; until: number } | null = null;

/**
 * True while no active owner has chosen a password, or while the host's
 * ADMIN_PASSWORD_LOGIN is "on". Without a database there are no accounts and
 * the shared password is the only door. Cached for half a minute per
 * instance; the instance that creates the first owner forgets it at once.
 */
export async function sharedPasswordOpen(): Promise<boolean> {
  if (process.env.ADMIN_PASSWORD_LOGIN === "on") return true;
  if (!sql) return true;
  if (bootstrapCache && bootstrapCache.until > Date.now()) return bootstrapCache.open;
  try {
    await ensureSchema();
    const rows = await rowsOf<{ n: number }>(
      sql`SELECT count(*)::int AS n FROM admin_users WHERE role = 'owner' AND active AND password_hash IS NOT NULL`,
    );
    const open = Number(rows[0]?.n ?? 0) === 0;
    bootstrapCache = { open, until: Date.now() + 30_000 };
    return open;
  } catch (error) {
    console.error("sharedPasswordOpen failed", error);
    /* Fail closed: a database that cannot be read must not reopen a door
       an owner closed. The last answer this instance knew stands; without
       one, the shared password stays shut, and ADMIN_PASSWORD_LOGIN=on on
       the host is the way in while the database is down (nothing in the
       panel can be read then anyway). */
    return bootstrapCache?.open ?? false;
  }
}

/** Whether any account exists, for the login screen's first question. */
export async function accountsExist(): Promise<boolean> {
  if (!sql) return false;
  try {
    await ensureSchema();
    const rows = await rowsOf<{ n: number }>(sql`SELECT count(*)::int AS n FROM admin_users`);
    return Number(rows[0]?.n ?? 0) > 0;
  } catch {
    return false;
  }
}

/* -------------------------------------------------------------------------- */
/* Sessions                                                                    */
/* -------------------------------------------------------------------------- */

const sessionCache = new Map<string, { actor: AdminActor | null; until: number }>();

/**
 * A session's actor, or null when it has ended: signed out, idle for half
 * an hour, past its twelve hours, its account deactivated, or (for the
 * shared password) closed by the first owner account. Touches the session
 * at most once a minute. Cached fifteen seconds per instance.
 */
export async function sessionActor(sid: string): Promise<AdminActor | null> {
  if (!sql) return null;
  const key = hashId(sid);
  const cached = sessionCache.get(key);
  if (cached && cached.until > Date.now()) return cached.actor;
  let actor: AdminActor | null = null;
  try {
    await ensureSchema();
    const rows = await rowsOf<{
      user_id: string | null;
      name: string | null;
      email: string | null;
      role: AdminRole | null;
      active: boolean | null;
      stale: boolean;
    }>(sql`
      SELECT s.user_id, u.name, u.email, u.role, u.active,
             s.last_seen_at < now() - interval '1 minute' AS stale
        FROM admin_sessions s LEFT JOIN admin_users u ON u.id = s.user_id
       WHERE s.id = ${key}
         AND s.expires_at > now()
         AND s.last_seen_at > now() - interval '30 minutes'`);
    const row = rows[0];
    if (row) {
      if (row.user_id === null) {
        if (await sharedPasswordOpen())
          actor = {
            id: null,
            name: "Fælles adgangskode",
            email: null,
            role: "owner",
            shared: true,
            sessionId: key,
          };
      } else if (row.active && row.role && row.name) {
        actor = {
          id: row.user_id,
          name: row.name,
          email: row.email,
          role: row.role,
          shared: false,
          sessionId: key,
        };
      }
      if (actor && row.stale)
        await sql`UPDATE admin_sessions SET last_seen_at = now() WHERE id = ${key}`;
    }
  } catch (error) {
    console.error("sessionActor failed", error);
    actor = null;
  }
  sessionCache.set(key, { actor, until: Date.now() + 15_000 });
  if (sessionCache.size > 500) {
    for (const [entry, value] of sessionCache) if (value.until < Date.now()) sessionCache.delete(entry);
  }
  return actor;
}

/** An account's role and name, for a session about to be opened. */
export async function accountForSession(
  userId: string,
): Promise<{ role: AdminRole; name: string } | null> {
  if (!sql) return null;
  await ensureSchema();
  const rows = await rowsOf<{ role: AdminRole; name: string }>(
    sql`SELECT role, name FROM admin_users WHERE id = ${userId} AND active AND totp_on`,
  );
  return rows[0] ?? null;
}

/** A new session: the random id for the cookie and when it ends. */
export async function openSession(
  userId: string | null,
  device: string,
): Promise<{ sid: string; expires: number } | null> {
  if (!sql) return null;
  await ensureSchema();
  const sid = randomBytes(32).toString("base64url");
  const expires = Date.now() + SESSION_HOURS * 3_600_000;
  await sql`INSERT INTO admin_sessions (id, user_id, expires_at, device)
            VALUES (${hashId(sid)}, ${userId}, ${new Date(expires).toISOString()}, ${device.slice(0, 80)})`;
  /* Sessions that have ended are not kept. */
  await sql`DELETE FROM admin_sessions WHERE expires_at < now() OR last_seen_at < now() - interval '1 day'`;
  if (userId) await sql`UPDATE admin_users SET last_login_at = now() WHERE id = ${userId}`;
  return { sid, expires };
}

export async function closeSession(sid: string): Promise<void> {
  if (!sql || !sid) return;
  const key = hashId(sid);
  sessionCache.delete(key);
  try {
    await ensureSchema();
    await sql`DELETE FROM admin_sessions WHERE id = ${key}`;
  } catch (error) {
    console.error("closeSession failed", error);
  }
}

async function closeSessionsOf(userId: string, keep: string | null = null): Promise<void> {
  if (!sql) return;
  await sql`DELETE FROM admin_sessions WHERE user_id = ${userId} AND (${keep}::text IS NULL OR id <> ${keep})`;
  sessionCache.clear();
}

/* -------------------------------------------------------------------------- */
/* Signing in                                                                  */
/* -------------------------------------------------------------------------- */

export type LoginStep =
  | { kind: "code"; userId: string }
  | { kind: "setup"; userId: string }
  | { kind: "wrong"; remaining: number }
  | { kind: "locked" };

/**
 * An email and a password: the next step, or why not. Five wrong passwords
 * lock the account for fifteen minutes, counted per account as the address
 * lockout counts per address. An unknown address takes the same time and
 * gives the same answer as a wrong password.
 */
export async function checkPassword(email: string, password: string): Promise<LoginStep> {
  if (!sql) return { kind: "wrong", remaining: LOCK_AFTER };
  await ensureSchema();
  const rows = await rowsOf<{
    id: string;
    password_hash: string | null;
    totp_on: boolean;
    active: boolean;
    fails: number;
    locked: boolean;
  }>(sql`SELECT id, password_hash, totp_on, active, fails,
                coalesce(locked_until > now(), false) AS locked
           FROM admin_users WHERE lower(email) = lower(${email.trim()})`);
  const user = rows[0];
  const ok = await passwordOk(password, user?.password_hash ?? null);
  if (!user || !user.active) return { kind: "wrong", remaining: LOCK_AFTER };
  if (user.locked) return { kind: "locked" };
  if (!ok) {
    const updated = await rowsOf<{ fails: number }>(sql`
      UPDATE admin_users
         SET fails = fails + 1,
             locked_until = CASE WHEN fails + 1 >= ${LOCK_AFTER}
                                 THEN now() + interval '15 minutes' ELSE locked_until END
       WHERE id = ${user.id} RETURNING fails`);
    const fails = Number(updated[0]?.fails ?? LOCK_AFTER);
    if (fails >= LOCK_AFTER) {
      await sql`UPDATE admin_users SET fails = 0 WHERE id = ${user.id}`;
      return { kind: "locked" };
    }
    return { kind: "wrong", remaining: LOCK_AFTER - fails };
  }
  await sql`UPDATE admin_users SET fails = 0, locked_until = NULL WHERE id = ${user.id}`;
  return user.totp_on ? { kind: "code", userId: user.id } : { kind: "setup", userId: user.id };
}

/**
 * The second step: a code from the authenticator. A code is used once (the
 * step it matched is kept), and wrong codes count toward the same lock.
 */
export async function checkCode(
  userId: string,
  code: string,
): Promise<"ok" | "wrong" | "locked"> {
  if (!sql) return "wrong";
  await ensureSchema();
  const rows = await rowsOf<{
    totp_secret: string | null;
    totp_on: boolean;
    totp_step: string | null;
    active: boolean;
    locked: boolean;
  }>(sql`SELECT totp_secret, totp_on, totp_step, active,
                coalesce(locked_until > now(), false) AS locked
           FROM admin_users WHERE id = ${userId}`);
  const user = rows[0];
  if (!user || !user.active) return "wrong";
  if (user.locked) return "locked";
  const secret = unseal(user.totp_secret);
  const step = secret ? totpStep(secret, code) : null;
  if (step === null || (user.totp_step !== null && step <= Number(user.totp_step))) {
    const updated = await rowsOf<{ fails: number }>(sql`
      UPDATE admin_users
         SET fails = fails + 1,
             locked_until = CASE WHEN fails + 1 >= ${LOCK_AFTER}
                                 THEN now() + interval '15 minutes' ELSE locked_until END
       WHERE id = ${userId} RETURNING fails`);
    return Number(updated[0]?.fails ?? LOCK_AFTER) >= LOCK_AFTER ? "locked" : "wrong";
  }
  await sql`UPDATE admin_users SET totp_on = true, totp_step = ${step}, fails = 0, locked_until = NULL
            WHERE id = ${userId}`;
  if (!user.totp_on) bootstrapCache = null;
  return "ok";
}

/**
 * A new authenticator secret for an account that has none switched on yet,
 * kept until the first right code switches it on. A secret already on is
 * never replaced here: the owner resets it, or the account's holder does
 * from their own session.
 */
export async function startCodeSetup(
  userId: string,
): Promise<{ secret: string; uri: string } | null> {
  if (!sql) return null;
  await ensureSchema();
  const rows = await rowsOf<{ email: string; totp_on: boolean; totp_secret: string | null }>(
    sql`SELECT email, totp_on, totp_secret FROM admin_users WHERE id = ${userId} AND active`,
  );
  const user = rows[0];
  if (!user || user.totp_on) return null;
  let secret = unseal(user.totp_secret);
  if (!secret) {
    secret = base32(randomBytes(20));
    const sealed = seal(secret);
    if (!sealed) return null;
    await sql`UPDATE admin_users SET totp_secret = ${sealed}, totp_step = NULL WHERE id = ${userId}`;
  }
  return { secret, uri: otpauthUri(secret, user.email) };
}

/* -------------------------------------------------------------------------- */
/* Invitations and forgotten passwords                                         */
/* -------------------------------------------------------------------------- */

async function issueToken(userId: string, kind: "invite" | "reset"): Promise<string> {
  if (!sql) throw new Error("no database");
  const raw = randomBytes(32).toString("base64url");
  const minutes = kind === "invite" ? INVITE_DAYS * 24 * 60 : RESET_MINUTES;
  /* Only the newest of a kind works. */
  await sql`DELETE FROM admin_tokens WHERE user_id = ${userId} AND kind = ${kind}`;
  await sql`DELETE FROM admin_tokens WHERE expires_at < now() - interval '1 day'`;
  await sql`INSERT INTO admin_tokens (id, user_id, kind, expires_at)
            VALUES (${hashId(raw)}, ${userId}, ${kind},
                    ${new Date(Date.now() + minutes * 60_000).toISOString()})`;
  return raw;
}

/** The account a link belongs to, if it is the newest and still good. Not used up here. */
export async function tokenAccount(
  raw: string,
  kind: "invite" | "reset",
): Promise<{ userId: string; email: string; name: string } | null> {
  if (!sql || !/^[A-Za-z0-9_-]{30,60}$/.test(raw)) return null;
  await ensureSchema();
  const rows = await rowsOf<{ user_id: string; email: string; name: string }>(sql`
    SELECT t.user_id, u.email, u.name FROM admin_tokens t JOIN admin_users u ON u.id = t.user_id
     WHERE t.id = ${hashId(raw)} AND t.kind = ${kind} AND t.used_at IS NULL
       AND t.expires_at > now() AND u.active`);
  const row = rows[0];
  return row ? { userId: row.user_id, email: row.email, name: row.name } : null;
}

/**
 * A new password through a link: the link is used up, every other session
 * of the account ends, and the authenticator is untouched, so a reset by
 * email still needs the phone. An invitation leaves the code to be set up
 * on the next screen.
 */
export async function setPasswordWithToken(
  raw: string,
  kind: "invite" | "reset",
  password: string,
): Promise<{ userId: string; totpOn: boolean } | string> {
  if (!sql) return "Panelet har ingen database.";
  const account = await tokenAccount(raw, kind);
  if (!account) return "Linket er brugt eller udløbet. Bed om et nyt.";
  const problem = passwordProblem(password, account.email);
  if (problem) return problem;
  const hash = await hashPassword(password);
  const used = await rowsOf<{ id: string }>(sql`
    UPDATE admin_tokens SET used_at = now()
     WHERE id = ${hashId(raw)} AND used_at IS NULL RETURNING id`);
  if (!used.length) return "Linket er brugt eller udløbet. Bed om et nyt.";
  const rows = await rowsOf<{ totp_on: boolean }>(sql`
    UPDATE admin_users SET password_hash = ${hash}, fails = 0, locked_until = NULL
     WHERE id = ${account.userId} RETURNING totp_on`);
  await closeSessionsOf(account.userId);
  await writeLog(
    { id: account.userId, name: account.name },
    kind === "invite" ? "account:accepted" : "account:password_reset",
    "",
  );
  return { userId: account.userId, totpOn: Boolean(rows[0]?.totp_on) };
}

/**
 * A reset link for an address, if it belongs to an active account. Asked
 * for by anyone on the login screen, so it answers the same either way;
 * the route sends the mail only when there is a link.
 */
export async function requestReset(
  email: string,
): Promise<{ link: string; name: string; email: string } | null> {
  if (!sql) return null;
  await ensureSchema();
  const rows = await rowsOf<{ id: string; name: string; email: string; recent: number }>(sql`
    SELECT u.id, u.name, u.email,
           (SELECT count(*)::int FROM admin_log l
             WHERE l.actor_id = u.id AND l.action = 'account:reset_requested'
               AND l.at > now() - interval '1 hour') AS recent
      FROM admin_users u
     WHERE lower(u.email) = lower(${email.trim()}) AND u.active AND u.password_hash IS NOT NULL`);
  const user = rows[0];
  /* Three links an hour per account at most. */
  if (!user || user.recent >= 3) return null;
  const raw = await issueToken(user.id, "reset");
  await writeLog({ id: user.id, name: user.name }, "account:reset_requested", "");
  return { link: raw, name: user.name, email: user.email };
}

/* -------------------------------------------------------------------------- */
/* The log                                                                     */
/* -------------------------------------------------------------------------- */

async function writeLog(
  actor: { id: string | null; name: string },
  action: string,
  detail: string,
): Promise<void> {
  if (!sql) return;
  try {
    await ensureSchema();
    await sql`INSERT INTO admin_log (id, actor_id, actor_name, action, detail)
              VALUES (${randomUUID()}, ${actor.id}, ${actor.name.slice(0, 120)},
                      ${action.slice(0, 60)}, ${detail.slice(0, 300)})`;
    await sql`DELETE FROM admin_log WHERE at < now() - interval '2 years'`;
  } catch (error) {
    console.error("admin log failed", error);
  }
}

/** A line in the panel's log, by whoever is acting. */
export async function logAction(actor: AdminActor, action: string, detail = ""): Promise<void> {
  await writeLog({ id: actor.id, name: actor.name }, action, detail);
}

/** A sign-in that was refused or a lock, logged without the actor being known. */
export async function logSignIn(name: string, action: string, detail = ""): Promise<void> {
  await writeLog({ id: null, name }, action, detail);
}

export type AdminLogLine = {
  id: string;
  at: string;
  actorName: string;
  action: string;
  detail: string;
};

/* -------------------------------------------------------------------------- */
/* The owner's work on accounts                                               */
/* -------------------------------------------------------------------------- */

/*
 * The gates of this file. The actor a caller passes is not trusted on its own:
 * each gate reads the request's own session again and refuses unless it is
 * the same person, so a page that forgot requireAdmin() or handed in an actor
 * it built itself still gets nothing. The import is late because admin-auth
 * imports this file.
 */
async function liveActor(actor: AdminActor, what: string): Promise<AdminActor> {
  const { currentAdmin } = await import("@/lib/admin-auth");
  const now = await currentAdmin();
  if (!now || now.id !== actor.id || now.shared !== actor.shared)
    throw new Error(`accounts: ${what} needs the signed-in person`);
  return now;
}

async function ownerOnly(actor: AdminActor, what: string): Promise<void> {
  const now = await liveActor(actor, what);
  if (now.role !== "owner") throw new Error(`accounts: ${what} needs an owner`);
}

async function selfOnly(actor: AdminActor, what: string): Promise<void> {
  await liveActor(actor, what);
}

export async function listAccounts(actor: AdminActor): Promise<AdminAccount[]> {
  await ownerOnly(actor, "listing accounts");
  if (!sql) return [];
  await ensureSchema();
  const rows = await rowsOf<{
    id: string;
    email: string;
    name: string;
    role: AdminRole;
    active: boolean;
    totp_on: boolean;
    has_password: boolean;
    created_at: string;
    last_login_at: string | null;
    sessions: number;
  }>(sql`
    SELECT u.id, u.email, u.name, u.role, u.active, u.totp_on,
           u.password_hash IS NOT NULL AS has_password, u.created_at, u.last_login_at,
           (SELECT count(*)::int FROM admin_sessions s
             WHERE s.user_id = u.id AND s.expires_at > now()
               AND s.last_seen_at > now() - interval '30 minutes') AS sessions
      FROM admin_users u ORDER BY u.active DESC, u.role = 'owner' DESC, u.name`);
  return rows.map((row) => ({
    id: row.id,
    email: row.email,
    name: row.name,
    role: row.role,
    active: row.active,
    totpOn: row.totp_on,
    hasPassword: row.has_password,
    createdAt: new Date(row.created_at).toISOString(),
    lastLoginAt: row.last_login_at ? new Date(row.last_login_at).toISOString() : null,
    sessions: Number(row.sessions),
  }));
}

export async function readLog(actor: AdminActor, limit = 80): Promise<AdminLogLine[]> {
  await ownerOnly(actor, "reading the log");
  if (!sql) return [];
  await ensureSchema();
  const rows = await rowsOf<{
    id: string;
    at: string;
    actor_name: string;
    action: string;
    detail: string;
  }>(sql`SELECT id, at, actor_name, action, detail FROM admin_log
          ORDER BY at DESC, id LIMIT ${Math.min(200, Math.max(1, limit))}`);
  return rows.map((row) => ({
    id: row.id,
    at: new Date(row.at).toISOString(),
    actorName: row.actor_name,
    action: row.action,
    detail: row.detail,
  }));
}

const cleanEmail = (value: string) => value.trim().toLowerCase().slice(0, 200);
const emailShape = (value: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);

/**
 * A new account and its invitation link. The person chooses their own
 * password and sets up the code from the link; nobody else ever knows it.
 */
export async function createAccount(
  actor: AdminActor,
  input: { name: string; email: string; role: AdminRole },
): Promise<{ id: string; link: string } | string> {
  await ownerOnly(actor, "creating an account");
  if (!sql) return "Panelet har ingen database.";
  await ensureSchema();
  const name = input.name.trim().slice(0, 120);
  const email = cleanEmail(input.email);
  if (!name) return "Skriv personens navn.";
  if (!emailShape(email)) return "Skriv en gyldig e-mailadresse.";
  if (!ADMIN_ROLES.includes(input.role)) return "Vælg en rolle.";
  const id = randomUUID();
  try {
    await sql`INSERT INTO admin_users (id, email, name, role) VALUES (${id}, ${email}, ${name}, ${input.role})`;
  } catch (error) {
    if (String((error as { code?: unknown })?.code) === "23505")
      return "Der findes allerede en konto med den e-mailadresse.";
    throw error;
  }
  const link = await issueToken(id, "invite");
  await logAction(actor, "account:created", `${name}, ${ROLE_LABEL[input.role].toLowerCase()}`);
  return { id, link };
}

/** A fresh invitation link for an account whose holder has not chosen a password yet. */
export async function reinvite(actor: AdminActor, id: string): Promise<string | null> {
  await ownerOnly(actor, "inviting again");
  if (!sql) return null;
  await ensureSchema();
  const rows = await rowsOf<{ name: string }>(
    sql`SELECT name FROM admin_users WHERE id = ${id} AND active AND password_hash IS NULL`,
  );
  if (!rows[0]) return null;
  const link = await issueToken(id, "invite");
  await logAction(actor, "account:invited", rows[0].name);
  return link;
}

/**
 * A changed role, name or active state. The last active owner with a
 * working sign-in cannot be demoted or deactivated, or nobody could manage
 * the accounts. A change ends the person's sessions, so the new role holds
 * from their next sign-in.
 */
export async function updateAccount(
  actor: AdminActor,
  id: string,
  change: { role?: AdminRole; active?: boolean; name?: string },
): Promise<string | null> {
  await ownerOnly(actor, "changing an account");
  if (!sql) return "Panelet har ingen database.";
  await ensureSchema();
  const rows = await rowsOf<{ name: string; role: AdminRole; active: boolean }>(
    sql`SELECT name, role, active FROM admin_users WHERE id = ${id}`,
  );
  const before = rows[0];
  if (!before) return "Kontoen findes ikke.";
  const role = change.role && ADMIN_ROLES.includes(change.role) ? change.role : before.role;
  const active = change.active ?? before.active;
  const name = change.name?.trim().slice(0, 120) || before.name;
  const losesOwner = before.role === "owner" && before.active && (role !== "owner" || !active);
  if (losesOwner) {
    const owners = await rowsOf<{ n: number }>(sql`
      SELECT count(*)::int AS n FROM admin_users
       WHERE role = 'owner' AND active AND password_hash IS NOT NULL AND id <> ${id}`);
    if (Number(owners[0]?.n ?? 0) === 0)
      return "Der skal være mindst én aktiv ejer, der har valgt sin adgangskode.";
  }
  await sql`UPDATE admin_users SET role = ${role}, active = ${active}, name = ${name} WHERE id = ${id}`;
  if (role !== before.role || active !== before.active) await closeSessionsOf(id);
  bootstrapCache = null;
  const parts = [
    role !== before.role ? `rolle ${ROLE_LABEL[role].toLowerCase()}` : "",
    active !== before.active ? (active ? "aktiveret" : "deaktiveret") : "",
    name !== before.name ? `navn ${name}` : "",
  ].filter(Boolean);
  if (parts.length) await logAction(actor, "account:changed", `${before.name}: ${parts.join(", ")}`);
  return null;
}

/** The authenticator taken off an account, so its holder sets it up again at the next sign-in. */
export async function resetCode(actor: AdminActor, id: string): Promise<string | null> {
  await ownerOnly(actor, "resetting a code");
  if (!sql) return "Panelet har ingen database.";
  await ensureSchema();
  if (id === actor.id) return "Din egen kode nulstilles under Min konto.";
  const rows = await rowsOf<{ name: string }>(sql`
    UPDATE admin_users SET totp_on = false, totp_secret = NULL, totp_step = NULL
     WHERE id = ${id} RETURNING name`);
  if (!rows[0]) return "Kontoen findes ikke.";
  await closeSessionsOf(id);
  bootstrapCache = null;
  await logAction(actor, "account:code_reset", rows[0].name);
  return null;
}

/* -------------------------------------------------------------------------- */
/* An account holder's own work                                                */
/* -------------------------------------------------------------------------- */

export async function changeOwnPassword(
  actor: AdminActor,
  current: string,
  next: string,
): Promise<string | null> {
  await selfOnly(actor, "changing a password");
  if (!actor.id || !sql) return "Den fælles adgangskode ændres i Vercel.";
  await ensureSchema();
  const rows = await rowsOf<{ password_hash: string | null; email: string }>(
    sql`SELECT password_hash, email FROM admin_users WHERE id = ${actor.id}`,
  );
  if (!rows[0] || !(await passwordOk(current, rows[0].password_hash)))
    return "Den nuværende adgangskode er forkert.";
  const problem = passwordProblem(next, rows[0].email);
  if (problem) return problem;
  await sql`UPDATE admin_users SET password_hash = ${await hashPassword(next)} WHERE id = ${actor.id}`;
  await closeSessionsOf(actor.id, actor.sessionId);
  await logAction(actor, "account:password_changed");
  return null;
}

/** Every other session of the actor's account ended. */
export async function signOutElsewhere(actor: AdminActor): Promise<void> {
  await selfOnly(actor, "signing out elsewhere");
  if (!actor.id || !sql) return;
  await ensureSchema();
  await closeSessionsOf(actor.id, actor.sessionId);
  await logAction(actor, "account:signed_out_elsewhere");
}

/**
 * A new authenticator for the actor's own account: the old one stops at
 * once, and this session stays open while the new one is set up.
 */
export async function restartOwnCode(actor: AdminActor): Promise<void> {
  await selfOnly(actor, "a new phone");
  if (!actor.id || !sql) return;
  await ensureSchema();
  await sql`UPDATE admin_users SET totp_on = false, totp_secret = NULL, totp_step = NULL WHERE id = ${actor.id}`;
  await closeSessionsOf(actor.id, actor.sessionId);
  bootstrapCache = null;
  await logAction(actor, "account:code_restarted");
}

export async function ownAccount(
  actor: AdminActor,
): Promise<{ totpOn: boolean; sessions: number } | null> {
  await selfOnly(actor, "an own account");
  if (!actor.id || !sql) return null;
  await ensureSchema();
  const rows = await rowsOf<{ totp_on: boolean; sessions: number }>(sql`
    SELECT u.totp_on,
           (SELECT count(*)::int FROM admin_sessions s
             WHERE s.user_id = u.id AND s.expires_at > now()
               AND s.last_seen_at > now() - interval '30 minutes') AS sessions
      FROM admin_users u WHERE u.id = ${actor.id}`);
  return rows[0] ? { totpOn: rows[0].totp_on, sessions: Number(rows[0].sessions) } : null;
}

/** The first owner, from the shared password's session: the way out of it. */
export async function createFirstOwner(
  actor: AdminActor,
  input: { name: string; email: string },
): Promise<{ id: string; link: string } | string> {
  await selfOnly(actor, "creating the first owner");
  if (!actor.shared) return "Kun den fælles adgangskode opretter den første ejer.";
  return createAccount(actor, { ...input, role: "owner" });
}

export const ACCOUNT_ACTION_LABEL: Record<string, string> = {
  "account:created": "Oprettede en konto",
  "account:invited": "Sendte en ny invitation",
  "account:accepted": "Tog imod invitationen",
  "account:changed": "Ændrede en konto",
  "account:code_reset": "Nulstillede en kode",
  "account:code_restarted": "Satte en ny kode op",
  "account:password_changed": "Skiftede adgangskode",
  "account:password_reset": "Valgte ny adgangskode via link",
  "account:reset_requested": "Bad om et link til ny adgangskode",
  "account:signed_out_elsewhere": "Loggede ud på andre enheder",
  "signin:ok": "Loggede ind",
  "signin:shared": "Loggede ind med den fælles adgangskode",
  "signin:locked": "Kontoen blev låst efter forkerte forsøg",
  "signout": "Loggede ud",
  "backup:downloaded": "Hentede en fuld backup",
};
