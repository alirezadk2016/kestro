/*
 * A new key pair for the time clock's push notices (lib/web-push.ts).
 *
 *   node scripts/staff-push-keys.mjs
 *
 * Prints the two lines to put in the host's environment variables, once.
 * The private key is a secret: it goes in the host's settings, never in the
 * repository. A new pair makes every phone's subscription stop working; each
 * phone subscribes again the next time the clock is opened.
 */
import { createECDH } from "node:crypto";

const ecdh = createECDH("prime256v1");
ecdh.generateKeys();
console.log(`STAFF_PUSH_PUBLIC_KEY=${ecdh.getPublicKey().toString("base64url")}`);
console.log(`STAFF_PUSH_PRIVATE_KEY=${ecdh.getPrivateKey().toString("base64url")}`);
