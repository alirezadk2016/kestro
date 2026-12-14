import crypto from "node:crypto";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";

import { cache } from "react";

import {
  ADMIN_ROLES,
  roleAtLeast,
  sessionActor,
  SESSION_HOURS,
  sharedPasswordOpen,
  type AdminActor,
  type AdminRole,
} from "@/lib/admin-accounts";
import { SESSION_COOKIE_NAME } from "@/lib/admin-session";

export type { AdminActor, AdminRole } from "@/lib/admin-accounts";

/**
 * Who is allowed into the panel.
 *
 * Since 14 December 2026 an account per person (lib/admin-accounts.ts): an
 * email, a password, a code from an authenticator, a role. The one password
 * in an environment variable opens the panel only until the first owner
 * account exists, and the cookie is signed and checked against its session.
 *
 * What it must not be is the password itself in the cookie. A cookie is stored
 * on disk, syncs between devices, and is handed to every request — so the
 * cookie carries an expiry and a signature over it instead, and the password
 * never leaves the server after the one comparison below.
 */

const PASSWORD = process.env.ADMIN_PASSWORD ?? "";

/*
 * The signing key.
 *
 * Its own variable where one is set, because a secret that signs sessions and
 * a secret a person types are different things with different lifetimes.
 * ADMIN_COOKIE_SECRET (14 December 2026) signs the panel's cookies and
 * nothing else; ADMIN_SESSION_SECRET is also the time clock's root, so
 * changing it would sign every employee out, and the password is the last
 * resort. A cookie is now also only as good as its session row (below), so
 * a key alone opens nothing.
 */
const SECRET =
  process.env.ADMIN_COOKIE_SECRET || process.env.ADMIN_SESSION_SECRET || PASSWORD;

export const adminConfigured = PASSWORD.length > 0;
export const dedicatedCookieSecret = Boolean(
  process.env.ADMIN_COOKIE_SECRET || process.env.ADMIN_SESSION_SECRET,
);

/* Named in lib/admin-session.ts, which middleware can import and this file
   cannot be imported by; re-exported so every call site keeps one import. */
export const SESSION_COOKIE = SESSION_COOKIE_NAME;

/**
 * A wrong password, carried back to the login screen.
 *
 * The screen is rendered by the layout, and a layout cannot read the query
 * string. A cookie with a ten-second life is read once and then gone. It
 * holds no secret: "wrong" with the tries left, or "locked".
 */
export const FAILED_COOKIE = "kestro_admin_fejl";
export const FAILED_MAX_AGE = 10;

/**
 * Where a sign-in stands between its steps (14 December 2026): the code
 * after the password, the authenticator's set-up, or a link's new password.
 * Signed, short-lived, and carried to the layout the same way as above.
 */
export const STEP_COOKIE = "kestro_admin_trin";

/**
 * Why a reply could not be sent, on its way back to the page.
 */
export const MAIL_ERROR_COOKIE = "kestro_admin_mailfejl";
export const MAIL_ERROR_MAX_AGE = 30;

/** The shared password's stateless session, used only without a database: twelve hours. */
const SESSION_MS = SESSION_HOURS * 60 * 60 * 1000;

/** Compare without leaking, through timing, how much of the input was right. */
function sameSecret(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  if (left.length !== right.length) return false;
  return crypto.timingSafeEqual(left, right);
}

/**
 * Is this the shared password?
 *
 * False whenever no password is configured, so a deployment that forgot the
 * variable is locked rather than wide open.
 */
export function passwordMatches(input: string): boolean {
  if (!adminConfigured) return false;
  return sameSecret(input, PASSWORD);
}

const sign = (value: string) =>
  crypto.createHmac("sha256", SECRET).update(value).digest("base64url");

/**
 * A session cookie: `${expires}~${session id}~${role}.${signature}`. The
 * role is read by middleware, which refuses a reader's writes before any
 * route runs; the session id is checked against its row on every request
 * here, so a signed-out, idle or demoted session ends even though its
 * cookie still verifies.
 */
export function sessionCookie(sid: string, expires: number, role: AdminRole) {
  const payload = `${expires}~${sid}~${role}`;
  return {
    value: `${payload}.${sign(payload)}`,
    maxAge: Math.max(0, Math.floor((expires - Date.now()) / 1000)),
  };
}

/** The shared password's session where there is no database to keep a row in. */
export function issueSession(): { value: string; maxAge: number } {
  const expires = Date.now() + SESSION_MS;
  const payload = String(expires);
  return { value: `${payload}.${sign(payload)}`, maxAge: Math.floor(SESSION_MS / 1000) };
}

type Claims = { expires: number; sid: string | null; role: AdminRole };

/**
 * What a cookie claims, once its signature holds and it has not expired.
 * The signature is checked before anything is read, because until then
 * every field is just text the visitor chose.
 */
function readSession(cookie: string | undefined): Claims | null {
  if (!adminConfigured || !cookie) return null;
  const cut = cookie.lastIndexOf(".");
  if (cut < 1) return null;
  const payload = cookie.slice(0, cut);
  if (!sameSecret(cookie.slice(cut + 1), sign(payload))) return null;
  const [expiresText, sid = null, role = "owner"] = payload.split("~");
  const expires = Number(expiresText);
  if (!Number.isFinite(expires) || expires <= Date.now()) return null;
  if (!ADMIN_ROLES.includes(role as AdminRole)) return null;
  return { expires, sid, role: role as AdminRole };
}

/** Whether a cookie is one we signed and has not expired. Not whether its session is open. */
export function sessionValid(cookie: string | undefined): boolean {
  return readSession(cookie) !== null;
}

const SHARED: AdminActor = {
  id: null,
  name: "Fælles adgangskode",
  email: null,
  role: "owner",
  shared: true,
  sessionId: null,
};

/**
 * Who is signed in on this request, or null.
 *
 * A cookie without a session id is the shared password's: it holds while
 * the shared password still opens the panel (no owner account yet, or the
 * host's ADMIN_PASSWORD_LOGIN is on). A cookie with one is as good as its
 * row: open, used within the last half hour, inside its twelve hours, its
 * account active.
 */
export const currentAdmin = cache(async (): Promise<AdminActor | null> => {
  const claims = readSession((await cookies()).get(SESSION_COOKIE)?.value);
  if (!claims) return null;
  if (!claims.sid) return (await sharedPasswordOpen()) ? SHARED : null;
  return sessionActor(claims.sid);
});

/**
 * Whether the request carries an open session this server issued.
 */
export async function adminAuthed(): Promise<boolean> {
  return (await currentAdmin()) !== null;
}

/**
 * The actor for a change: office or owner. A reader's session reads the
 * panel and changes nothing; middleware refuses the request before this,
 * and this refuses it again where the change is made.
 */
export async function adminWriter(): Promise<AdminActor | null> {
  const actor = await currentAdmin();
  return actor && roleAtLeast(actor.role, "office") ? actor : null;
}

/** The actor for an owner's work: accounts, a full backup, deleting for good. */
export async function adminOwner(): Promise<AdminActor | null> {
  const actor = await currentAdmin();
  return actor && actor.role === "owner" ? actor : null;
}

/** The name a log line carries for the person acting now. */
export async function actorName(): Promise<string> {
  return (await currentAdmin())?.name ?? "Panelet";
}

/* -------------------------------------------------------------------------- */
/* A sign-in between its steps                                                 */
/* -------------------------------------------------------------------------- */

export type SignInStep =
  | { kind: "code" | "setup"; userId: string }
  | { kind: "invite" | "reset"; token: string };

/** A step cookie: what comes next and for whom, good for ten minutes (a link's for thirty). */
export function stepCookie(step: SignInStep): { value: string; maxAge: number } {
  const minutes = step.kind === "invite" || step.kind === "reset" ? 30 : 10;
  const expires = Date.now() + minutes * 60_000;
  const subject = "userId" in step ? step.userId : step.token;
  const payload = `${step.kind}~${subject}~${expires}`;
  return { value: `${payload}.${sign(`step:${payload}`)}`, maxAge: minutes * 60 };
}

export function readStep(cookie: string | undefined): SignInStep | null {
  if (!adminConfigured || !cookie) return null;
  const cut = cookie.lastIndexOf(".");
  if (cut < 1) return null;
  const payload = cookie.slice(0, cut);
  if (!sameSecret(cookie.slice(cut + 1), sign(`step:${payload}`))) return null;
  const [kind, subject, expiresText] = payload.split("~");
  if (!subject || !(Number(expiresText) > Date.now())) return null;
  if (kind === "code" || kind === "setup") return { kind, userId: subject };
  if (kind === "invite" || kind === "reset") return { kind, token: subject };
  return null;
}

/**
 * The gate, on the page rather than only on the layout around it.
 *
 * app/admin/layout.tsx renders a login wall instead of its children when there
 * is no session, and for a normal browser request that is the whole story. It
 * is NOT the whole story for the App Router.
 *
 * A layout does not re-render on every request. The client router can ask for
 * one segment on its own by sending `RSC: 1` with a `Next-Router-State-Tree`
 * that says which layouts it already has — and Next then renders only the
 * page, skipping every layout above it. That is the mechanism behind
 * client-side navigation and it is available to anyone with curl:
 *
 *   curl -H 'RSC: 1' -H 'Next-Router-State-Tree: <tree naming the layout>' \
 *        https://…/admin/beskeder
 *
 * Measured against this codebase before the fix: 3203 bytes of the inbox
 * page's own payload, no login wall in it, no session cookie sent. With a
 * database attached that payload is every enquiry — names, companies, email
 * addresses, phone numbers and message bodies — handed to an unauthenticated
 * request.
 *
 * So the check goes where the data is read. Every page under /admin calls this
 * first, and it is cheap: an HMAC over a short string.
 *
 * notFound() rather than a redirect or a rendered wall: a page that a visitor
 * may not see should not confirm that it exists, and the layout already shows
 * the wall on any request that actually renders it.
 */
export async function requireAdmin(needed: AdminRole = "reader"): Promise<AdminActor> {
  const actor = await currentAdmin();
  if (!actor || !roleAtLeast(actor.role, needed)) notFound();
  return actor;
}
