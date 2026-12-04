import crypto from "node:crypto";

/*
 * Who may use the time clock (28 November 2026).
 *
 * Two kinds of key, neither of them the panel's:
 *
 *   An employee signs in with their number and a six-digit PIN and gets a
 *   cookie that says which employee and which PIN generation it was issued
 *   for. Resetting the PIN, deactivating the employee or the employee
 *   choosing a new PIN bumps the generation, and every cookie issued before
 *   stops working on its next request (lib/staff-db.ts checks it against the
 *   row every time).
 *
 *   The office tablet gets a terminal cookie from the panel, once. It
 *   identifies the device, not a person: on it, every clock-in still needs
 *   the employee's PIN, and the device can be revoked from the panel.
 *
 * The signing key is derived from the panel's secret with its own label, so
 * a staff cookie can never verify as an admin cookie or the other way round:
 * different key, different payload shape. STAFF_SESSION_SECRET overrides it
 * where it is set. With no secret at all the clock refuses everyone, the same
 * failure direction the panel has.
 *
 * PINs are stored as scrypt hashes with a salt each. A six-digit PIN is not a
 * password; what protects it is the lockout in lib/staff-db.ts (five wrong
 * PINs lock that employee for fifteen minutes, thirty wrong from one address
 * lock the address) and the cookie that keeps it from being typed often.
 */

const BASE_SECRET =
  process.env.STAFF_SESSION_SECRET ||
  process.env.ADMIN_SESSION_SECRET ||
  process.env.ADMIN_PASSWORD ||
  "";

export const staffConfigured = BASE_SECRET.length > 0;

const KEY = staffConfigured
  ? crypto.createHmac("sha256", BASE_SECRET).update("kestro time clock v1").digest()
  : null;

const production = process.env.NODE_ENV === "production";
export const STAFF_COOKIE = production ? "__Host-kestro_staff" : "kestro_staff";
export const TERMINAL_COOKIE = production ? "__Host-kestro_terminal" : "kestro_terminal";

/** Sixty days on an employee's own phone; a year on the office tablet. */
export const STAFF_SESSION_SECONDS = 60 * 24 * 60 * 60;
export const TERMINAL_SECONDS = 365 * 24 * 60 * 60;

function sign(payload: string): string {
  if (!KEY) return "";
  return crypto.createHmac("sha256", KEY).update(payload).digest("base64url");
}

function same(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && crypto.timingSafeEqual(left, right);
}

function verified(cookie: string | undefined, prefix: string): string[] | null {
  if (!KEY || !cookie || cookie.length > 300) return null;
  const cut = cookie.lastIndexOf(".");
  if (cut < 1) return null;
  const payload = cookie.slice(0, cut);
  if (!same(cookie.slice(cut + 1), sign(payload))) return null;
  const parts = payload.split(".");
  if (parts[0] !== prefix) return null;
  const expires = Number(parts.at(-1));
  if (!Number.isFinite(expires) || expires <= Date.now()) return null;
  return parts;
}

const ID = /^[0-9a-f-]{36}$/;

export function issueStaffSession(id: string, version: number) {
  const expires = Date.now() + STAFF_SESSION_SECONDS * 1000;
  const payload = `s1.${id}.${version}.${expires}`;
  return { value: `${payload}.${sign(payload)}`, maxAge: STAFF_SESSION_SECONDS };
}

export function readStaffSession(cookie: string | undefined) {
  const parts = verified(cookie, "s1");
  if (!parts || parts.length !== 4 || !ID.test(parts[1])) return null;
  const version = Number(parts[2]);
  if (!Number.isInteger(version)) return null;
  return { id: parts[1], version };
}

export function issueTerminal(id: string) {
  const expires = Date.now() + TERMINAL_SECONDS * 1000;
  const payload = `t1.${id}.${expires}`;
  return { value: `${payload}.${sign(payload)}`, maxAge: TERMINAL_SECONDS };
}

export function readTerminal(cookie: string | undefined) {
  const parts = verified(cookie, "t1");
  if (!parts || parts.length !== 3 || !ID.test(parts[1])) return null;
  return { id: parts[1] };
}

/*
 * The calendar link (30 November 2026, the owner's request: the phone's
 * calendar keeps itself in step with the plan). A calendar app fetches it
 * with no cookie, so the link itself is the key: the employee's id and a
 * signature over the id, the PIN generation and the link's own generation,
 * under a key of its own label. Nothing is stored that could be read back;
 * a new PIN, "Log ud på alle enheder", a deactivation, "Lav et nyt link" or
 * "Stop forbindelsen" changes what the signature must be, and the old link
 * answers 404 from then on (lib/staff-db.ts, feedOnly).
 */
const FEED_KEY = staffConfigured
  ? crypto.createHmac("sha256", BASE_SECRET).update("kestro staff calendar v1").digest()
  : null;

const feedSignature = (id: string, pinVersion: number, generation: number) =>
  FEED_KEY
    ? crypto
        .createHmac("sha256", FEED_KEY)
        .update(`c1.${id}.${pinVersion}.${generation}`)
        .digest("base64url")
    : "";

export function calendarFeedToken(id: string, pinVersion: number, generation: number): string {
  if (!FEED_KEY || !ID.test(id)) return "";
  return `${id.replace(/-/g, "")}${feedSignature(id, pinVersion, generation)}`;
}

/** The employee a link names, or null; whether it is still good is checked against the row. */
export function readCalendarFeedToken(token: string): { id: string; signature: string } | null {
  const match = /^([0-9a-f]{32})([A-Za-z0-9_-]{43})$/.exec(token);
  if (!FEED_KEY || !match) return null;
  const hex = match[1];
  const id = `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
  return { id, signature: match[2] };
}

export function calendarFeedMatches(
  signature: string,
  id: string,
  pinVersion: number,
  generation: number,
): boolean {
  return !!FEED_KEY && same(signature, feedSignature(id, pinVersion, generation));
}

/* ---- PINs ----------------------------------------------------------------- */

/** Six digits, and not one a neighbour would guess first. */
export function pinAcceptable(pin: unknown): pin is string {
  if (typeof pin !== "string" || !/^\d{6}$/.test(pin)) return false;
  if (/^(\d)\1{5}$/.test(pin)) return false;
  return !["123456", "654321", "012345", "123123", "121212", "112233"].includes(pin);
}

export const pinShaped = (pin: unknown): pin is string =>
  typeof pin === "string" && /^\d{6}$/.test(pin);

export function generatePin(): string {
  for (;;) {
    const pin = String(crypto.randomInt(0, 1_000_000)).padStart(6, "0");
    if (pinAcceptable(pin)) return pin;
  }
}

const SCRYPT = { N: 16384, r: 8, p: 1 } as const;

export function hashPin(pin: string): string {
  const salt = crypto.randomBytes(16);
  const hash = crypto.scryptSync(pin, salt, 32, SCRYPT);
  return `scrypt$${salt.toString("base64url")}$${hash.toString("base64url")}`;
}

/** A hash to compare against when there is no employee, so a wrong number
 *  takes as long to refuse as a wrong PIN. */
const DUMMY = hashPin("000000");

export function pinMatches(pin: string, stored: string | null | undefined): boolean {
  const [scheme, salt, hash] = (stored ?? DUMMY).split("$");
  if (scheme !== "scrypt" || !salt || !hash) return false;
  const actual = crypto.scryptSync(pin, Buffer.from(salt, "base64url"), 32, SCRYPT);
  const expected = Buffer.from(hash, "base64url");
  return actual.length === expected.length && crypto.timingSafeEqual(actual, expected) && !!stored;
}

/** Secure cookies everywhere but a local http build, as the panel does. */
export function secureCookie(request: Request): boolean {
  const forwarded = request.headers.get("x-forwarded-proto")?.split(",")[0].trim();
  return (
    forwarded === "https" ||
    new URL(request.url).protocol === "https:" ||
    process.env.NODE_ENV === "production"
  );
}
