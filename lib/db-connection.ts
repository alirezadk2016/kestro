import { neon } from "@neondatabase/serverless";

/*
 * The connection, in a module of its own (14 December 2026), so the panel's
 * accounts (lib/admin-accounts.ts) can read their tables without importing
 * lib/db.ts, which imports the panel's gate: one connection string, read in
 * one place, and no import cycle between the gate and the archive.
 */

/*
 * The connection string, whatever the integration decided to call it.
 *
 * Vercel's Neon integration names the variables itself, and the name depends
 * on a "custom prefix" field in the connect dialog: leave it alone and you get
 * DATABASE_URL, type STORAGE into it and you get STORAGE_URL instead. A local
 * .env would normally carry DATABASE_URL, and a Postgres integration of a
 * different vintage POSTGRES_URL.
 *
 * Rather than depend on somebody having left one field untouched, any variable
 * whose name ends in _URL and whose value is a Postgres connection string will
 * do. The named ones are tried first so an explicit choice always wins; the
 * scan is the safety net, and it matches on the protocol rather than the name
 * so a Redis or Blob URL sitting in the same environment cannot be picked up
 * by mistake.
 */
const isPostgres = (value: string | undefined): value is string =>
  typeof value === "string" && /^postgres(ql)?:\/\//.test(value);

function connectionString(): string {
  const named = [
    process.env.DATABASE_URL,
    process.env.POSTGRES_URL,
    process.env.POSTGRES_PRISMA_URL,
    process.env.STORAGE_URL,
  ].find(isPostgres);
  if (named) return named;

  /* Pooled connections first where both are offered: a serverless function is
     short-lived and the unpooled endpoint runs out of connections first. */
  const found = Object.entries(process.env)
    .filter(([key, value]) => key.endsWith("_URL") && isPostgres(value))
    .sort(([a], [b]) => Number(a.includes("UNPOOLED")) - Number(b.includes("UNPOOLED")));

  return found[0]?.[1] ?? "";
}

/**
 * The names of the connection-string-shaped variables this deployment can see.
 *
 * Names only, never values — a connection string carries the password, and the
 * panel is behind a password rather than behind a firewall. What this answers
 * is the one question that is otherwise unanswerable from outside: when the
 * panel says there is no database, is the variable there under a name nothing
 * looks for, or is it not there at all? Those two have completely different
 * fixes, and guessing between them costs a deploy each time.
 */
export function databaseEnvNames(): string[] {
  return Object.entries(process.env)
    .filter(([, value]) => isPostgres(value))
    .map(([key]) => key)
    .sort();
}

/** Every variable name the deployment has, for the same diagnosis one step out:
 *  an integration that was never connected leaves no trace at all, and seeing
 *  that the list has no PG-anything in it says so immediately. */
export function envNameSample(): string[] {
  return Object.keys(process.env)
    .filter((key) => /(^PG|POSTGRES|DATABASE|NEON|STORAGE|_URL$)/i.test(key))
    .sort();
}

export const CONNECTION = connectionString();

/*
 * Connecting, without taking the site down if the string is wrong.
 *
 * neon() validates its argument and throws — at module scope, which is import
 * time. Every route that touches this file imports it, so one malformed
 * connection string did not disable the archive: it returned 500 for the admin
 * panel and for /api/kontakt, which is the contact form. A typo in a Vercel
 * variable could take the enquiry path down entirely, and everything else in
 * this file is written specifically so that cannot happen.
 *
 * Found by starting the built site with a deliberately incomplete string.
 */
export function connect(): ReturnType<typeof neon> | null {
  if (!CONNECTION) return null;
  try {
    return neon(CONNECTION);
  } catch (error) {
    console.error("Database connection string is present but not usable", error);
    return null;
  }
}
