import { randomUUID } from "node:crypto";
import { cookies } from "next/headers";

import { adminAuthed } from "@/lib/admin-auth";
import { staffDatabase as sql } from "@/lib/db";
import {
  STAFF_COOKIE,
  TERMINAL_COOKIE,
  generatePin,
  hashPin,
  pinAcceptable,
  pinMatches,
  readStaffSession,
  readTerminal,
} from "@/lib/staff-auth";
import {
  ABSENCE_KINDS,
  STALE_HOURS,
  addDays,
  allowedActions,
  clockState,
  copenhagenInstant,
  countsFrom,
  isIsoDate,
  parseSchedule,
  scheduleWeeklyMinutes,
  localDate,
  type Absence,
  type AbsenceKind,
  type ClockEvent,
  type ClockState,
  type EventKind,
  type Employment,
  type EventSource,
  type Schedule,
  type StaffCountry,
} from "@/lib/staff-time";

/*
 * The time clock's records (28 November 2026).
 *
 * What is kept, and only this: who the employee is (name, number, optional
 * email and title, country, contracted weekly hours, employment dates), when
 * they clocked in and out and took breaks, which device kind it came from
 * (their phone, the office tablet, or a manager's correction), their leave and
 * sickness, and an audit line for every change. No location, no IP address
 * against an employee, no photo. The owner chose that, and it is also what
 * the data protection rules ask of a time clock: what the working-time rules
 * need and nothing beside it.
 *
 * Nothing is deleted by a correction. A wrong clock-in is voided with a
 * reason and stays in the record, struck through on the timesheet, and the
 * corrected time is a new event marked as the manager's. That is what makes
 * the record trustworthy to the employee as well as to the company, and
 * Denmark's rules since 1 July 2024 ask for a record both can rely on.
 *
 * Every exported function opens with its gate:
 *
 *   adminOnly()     the panel's session (the panel's own three layers sit
 *                   above it, for the pages under /admin/medarbejdere);
 *   staffOnly()     a signed employee cookie whose PIN generation still
 *                   matches the row and whose employee is still active. It
 *                   returns that employee, and the employee functions read
 *                   only rows belonging to it: there is no id parameter for
 *                   a caller to change;
 *   terminalOnly()  a signed tablet cookie that has not been revoked.
 *
 * staffLogin() is the one exception, because it is the door: it reads one
 * PIN hash, behind the lockout. scripts/security/attack.mjs checks all of
 * this from the source.
 */

class StaffDenied extends Error {}
export const isStaffDenied = (error: unknown) => error instanceof StaffDenied;

export type StaffMember = {
  id: string;
  number: number;
  name: string;
  email: string | null;
  title: string | null;
  country: StaffCountry;
  weekly_minutes: number;
  started_on: string;
  ended_on: string | null;
  active: boolean;
  locked_until: string | null;
  created_at: string;
  /** The first day the balance counts: see countsFrom in lib/staff-time.ts. */
  counts_from: string;
  /** Signs in with this as well as the number. Lower case, unique. */
  username: string | null;
  department_id: string | null;
  schedule: Schedule | null;
  employment: Employment;
  phone: string | null;
  pin_changed_at: string | null;
  last_login_at: string | null;
  /** Wrong PINs since the last right one; the panel shows it. */
  failed_pins: number;
};

export type Department = { id: string; name: string; members: number; former: number };

type StaffRow = Omit<StaffMember, "counts_from"> & {
  pin_hash: string;
  pin_version: number;
};

export type AbsenceRecord = Absence & {
  staff_id: string;
  requested_at: string;
  requested_by: "staff" | "admin";
  decided_at: string | null;
  decision_note: string | null;
};

export type AuditLine = {
  at: string;
  actor: string;
  action: string;
  detail: Record<string, unknown>;
};

/* ---- Rows ----------------------------------------------------------------- */

const iso = (value: unknown): string =>
  value instanceof Date ? value.toISOString() : new Date(String(value)).toISOString();
const isoOrNull = (value: unknown) => (value === null || value === undefined ? null : iso(value));

const STAFF_COLUMNS = sql
  ? sql`id, number, name, email, title, country, weekly_minutes,
        started_on::text AS started_on, ended_on::text AS ended_on, active,
        locked_until, created_at, pin_hash, pin_version, failed_pins,
        username, department_id, schedule, employment, phone, pin_changed_at, last_login_at`
  : null;

function staffRow(row: Record<string, unknown>): StaffRow {
  return {
    id: String(row.id),
    number: Number(row.number),
    name: String(row.name),
    email: (row.email as string | null) ?? null,
    title: (row.title as string | null) ?? null,
    country: row.country === "NO" ? "NO" : "DK",
    weekly_minutes: Number(row.weekly_minutes),
    started_on: String(row.started_on),
    ended_on: (row.ended_on as string | null) ?? null,
    active: row.active === true || row.active === "t",
    locked_until: isoOrNull(row.locked_until),
    created_at: iso(row.created_at),
    pin_hash: String(row.pin_hash ?? ""),
    pin_version: Number(row.pin_version ?? 0),
    failed_pins: Number(row.failed_pins ?? 0),
    username: (row.username as string | null) ?? null,
    department_id: (row.department_id as string | null) ?? null,
    schedule: parseSchedule(row.schedule),
    employment:
      row.employment === "deltid" || row.employment === "timeloen" ? row.employment : "fuldtid",
    phone: (row.phone as string | null) ?? null,
    pin_changed_at: isoOrNull(row.pin_changed_at),
    last_login_at: isoOrNull(row.last_login_at),
  };
}

function publicStaff(row: StaffRow): StaffMember {
  return {
    id: row.id,
    number: row.number,
    name: row.name,
    email: row.email,
    title: row.title,
    country: row.country,
    weekly_minutes: row.weekly_minutes,
    started_on: row.started_on,
    ended_on: row.ended_on,
    active: row.active,
    locked_until: row.locked_until,
    created_at: row.created_at,
    counts_from: countsFrom(row.started_on, row.created_at),
    username: row.username,
    department_id: row.department_id,
    schedule: row.schedule,
    employment: row.employment,
    phone: row.phone,
    pin_changed_at: row.pin_changed_at,
    last_login_at: row.last_login_at,
    failed_pins: row.failed_pins,
  };
}

function eventRow(row: Record<string, unknown>): ClockEvent & { staff_id: string } {
  return {
    id: Number(row.id),
    staff_id: String(row.staff_id),
    kind: row.kind as EventKind,
    at: iso(row.at),
    source: row.source as EventSource,
    note: (row.note as string | null) ?? null,
    voided_at: isoOrNull(row.voided_at),
    voided_reason: (row.voided_reason as string | null) ?? null,
  };
}

function absenceRow(row: Record<string, unknown>): AbsenceRecord {
  return {
    id: String(row.id),
    staff_id: String(row.staff_id),
    kind: row.kind as AbsenceKind,
    from_date: String(row.from_date),
    to_date: String(row.to_date),
    half_day: row.half_day === true || row.half_day === "t",
    status: row.status as AbsenceRecord["status"],
    note: (row.note as string | null) ?? null,
    requested_at: iso(row.requested_at),
    requested_by: row.requested_by === "admin" ? "admin" : "staff",
    decided_at: isoOrNull(row.decided_at),
    decision_note: (row.decision_note as string | null) ?? null,
  };
}

/* ---- Schema --------------------------------------------------------------- */

let ready: Promise<void> | null = null;
const CONCURRENT_DDL = new Set(["23505", "42P07", "42701", "42710"]);

async function createSchema(): Promise<void> {
  if (!sql) return;
  await sql`
    CREATE TABLE IF NOT EXISTS staff (
      id             TEXT PRIMARY KEY,
      number         INTEGER NOT NULL UNIQUE,
      name           TEXT NOT NULL,
      email          TEXT,
      title          TEXT,
      country        TEXT NOT NULL DEFAULT 'DK' CHECK (country IN ('DK', 'NO')),
      weekly_minutes INTEGER NOT NULL DEFAULT 2220 CHECK (weekly_minutes BETWEEN 0 AND 3600),
      started_on     DATE NOT NULL,
      ended_on       DATE,
      active         BOOLEAN NOT NULL DEFAULT true,
      pin_hash       TEXT NOT NULL,
      pin_version    INTEGER NOT NULL DEFAULT 1,
      failed_pins    INTEGER NOT NULL DEFAULT 0,
      locked_until   TIMESTAMPTZ,
      created_at     TIMESTAMPTZ NOT NULL DEFAULT now()
    )`;
  await sql`
    CREATE TABLE IF NOT EXISTS staff_events (
      id            BIGSERIAL PRIMARY KEY,
      staff_id      TEXT NOT NULL REFERENCES staff (id),
      kind          TEXT NOT NULL CHECK (kind IN ('in', 'out', 'break_start', 'break_end')),
      at            TIMESTAMPTZ NOT NULL,
      recorded_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
      source        TEXT NOT NULL CHECK (source IN ('phone', 'terminal', 'admin')),
      note          TEXT,
      voided_at     TIMESTAMPTZ,
      voided_reason TEXT
    )`;
  await sql`CREATE INDEX IF NOT EXISTS staff_events_staff_at ON staff_events (staff_id, at)`;
  await sql`
    CREATE TABLE IF NOT EXISTS staff_absence (
      id            TEXT PRIMARY KEY,
      staff_id      TEXT NOT NULL REFERENCES staff (id),
      kind          TEXT NOT NULL CHECK (kind IN ('ferie', 'syg', 'barn_syg', 'afspadsering', 'fri')),
      from_date     DATE NOT NULL,
      to_date       DATE NOT NULL CHECK (to_date >= from_date),
      half_day      BOOLEAN NOT NULL DEFAULT false,
      note          TEXT,
      status        TEXT NOT NULL CHECK (status IN ('requested', 'approved', 'rejected')),
      requested_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
      requested_by  TEXT NOT NULL CHECK (requested_by IN ('staff', 'admin')),
      decided_at    TIMESTAMPTZ,
      decision_note TEXT
    )`;
  await sql`CREATE INDEX IF NOT EXISTS staff_absence_staff ON staff_absence (staff_id, from_date)`;
  await sql`
    CREATE TABLE IF NOT EXISTS staff_audit (
      id       BIGSERIAL PRIMARY KEY,
      at       TIMESTAMPTZ NOT NULL DEFAULT now(),
      staff_id TEXT,
      actor    TEXT NOT NULL,
      action   TEXT NOT NULL,
      detail   JSONB NOT NULL DEFAULT '{}'::jsonb
    )`;
  await sql`CREATE INDEX IF NOT EXISTS staff_audit_staff ON staff_audit (staff_id, at DESC)`;
  await sql`
    CREATE TABLE IF NOT EXISTS staff_terminals (
      id           TEXT PRIMARY KEY,
      label        TEXT NOT NULL,
      created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
      revoked_at   TIMESTAMPTZ,
      last_used_at TIMESTAMPTZ
    )`;
  await sql`
    CREATE TABLE IF NOT EXISTS staff_attempts (
      ip TEXT NOT NULL,
      at TIMESTAMPTZ NOT NULL DEFAULT now()
    )`;
  await sql`CREATE INDEX IF NOT EXISTS staff_attempts_ip ON staff_attempts (ip, at)`;
  /* Added the same day, after the first version: a database created by it
     gets the columns here, one that is new gets them the same way. */
  await sql`
    CREATE TABLE IF NOT EXISTS staff_departments (
      id         TEXT PRIMARY KEY,
      name       TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )`;
  await sql`CREATE UNIQUE INDEX IF NOT EXISTS staff_departments_name ON staff_departments (lower(name))`;
  await sql`ALTER TABLE staff ADD COLUMN IF NOT EXISTS username TEXT`;
  await sql`ALTER TABLE staff ADD COLUMN IF NOT EXISTS department_id TEXT REFERENCES staff_departments (id)`;
  await sql`ALTER TABLE staff ADD COLUMN IF NOT EXISTS schedule JSONB`;
  await sql`ALTER TABLE staff ADD COLUMN IF NOT EXISTS employment TEXT NOT NULL DEFAULT 'fuldtid'`;
  await sql`ALTER TABLE staff ADD COLUMN IF NOT EXISTS phone TEXT`;
  await sql`ALTER TABLE staff ADD COLUMN IF NOT EXISTS pin_changed_at TIMESTAMPTZ`;
  await sql`ALTER TABLE staff ADD COLUMN IF NOT EXISTS last_login_at TIMESTAMPTZ`;
  await sql`CREATE UNIQUE INDEX IF NOT EXISTS staff_username ON staff (lower(username)) WHERE username IS NOT NULL`;
}

function ensureSchema(): Promise<void> {
  if (!sql) return Promise.resolve();
  if (ready) return ready;
  ready = createSchema()
    .catch((error) => {
      if (!CONCURRENT_DDL.has(String((error as { code?: unknown })?.code ?? ""))) throw error;
      return createSchema();
    })
    .catch((error) => {
      ready = null;
      throw error;
    });
  return ready;
}

/* ---- Gates ---------------------------------------------------------------- */

async function adminOnly(what: string): Promise<void> {
  if (await adminAuthed()) return;
  throw new Error(`staff-db: refused ${what} without an admin session`);
}

async function staffOnly(): Promise<StaffRow> {
  const session = readStaffSession((await cookies()).get(STAFF_COOKIE)?.value);
  if (!session || !sql) throw new StaffDenied("no staff session");
  await ensureSchema();
  const rows = (await sql`SELECT ${STAFF_COLUMNS} FROM staff WHERE id = ${session.id}`) as Record<
    string,
    unknown
  >[];
  const me = rows[0] ? staffRow(rows[0]) : null;
  if (!me || !me.active || me.pin_version !== session.version) {
    throw new StaffDenied("staff session no longer valid");
  }
  return me;
}

async function terminalOnly(): Promise<{ id: string; label: string }> {
  const terminal = readTerminal((await cookies()).get(TERMINAL_COOKIE)?.value);
  if (!terminal || !sql) throw new StaffDenied("no terminal");
  await ensureSchema();
  const rows = (await sql`
    SELECT id, label FROM staff_terminals WHERE id = ${terminal.id} AND revoked_at IS NULL
  `) as { id: string; label: string }[];
  if (!rows[0]) throw new StaffDenied("terminal revoked");
  return rows[0];
}

/* ---- Shared internals (not exported) -------------------------------------- */

async function audit(staffId: string | null, actor: string, action: string, detail = {}) {
  if (!sql) return;
  await sql`
    INSERT INTO staff_audit (staff_id, actor, action, detail)
    VALUES (${staffId}, ${actor}, ${action}, ${JSON.stringify(detail)}::jsonb)
  `;
}

async function eventsFor(staffId: string, from?: string): Promise<ClockEvent[]> {
  if (!sql) return [];
  const rows = (
    from
      ? await sql`
          SELECT id::text AS id, staff_id, kind, at, source, note, voided_at, voided_reason
          FROM staff_events WHERE staff_id = ${staffId} AND at >= ${from}
          ORDER BY at, id`
      : await sql`
          SELECT id::text AS id, staff_id, kind, at, source, note, voided_at, voided_reason
          FROM staff_events WHERE staff_id = ${staffId}
          ORDER BY at, id`
  ) as Record<string, unknown>[];
  return rows.map(eventRow);
}

async function absencesFor(staffId: string): Promise<AbsenceRecord[]> {
  if (!sql) return [];
  const rows = (await sql`
    SELECT id, staff_id, kind, from_date::text AS from_date, to_date::text AS to_date, half_day,
           note, status, requested_at, requested_by, decided_at, decision_note
    FROM staff_absence WHERE staff_id = ${staffId}
    ORDER BY from_date DESC
  `) as Record<string, unknown>[];
  return rows.map(absenceRow);
}

const recentSince = () => new Date(Date.now() - (STALE_HOURS + 24) * 3_600_000).toISOString();

type StampResult =
  | { ok: true; kind: EventKind; at: string; state: ClockState }
  | { ok: false; reason: "not_allowed"; state: ClockState };

/*
 * One clock event, checked against the state the server sees, and written
 * only if nobody has written since that state was read: two taps arriving
 * together make one clock-in, not two.
 */
async function stamp(
  staff: StaffRow,
  kind: EventKind,
  source: EventSource,
  note: string | null,
  actor: string,
): Promise<StampResult> {
  if (!sql) throw new Error("staff-db: no database");
  /* The last live event first, then the state. Read the other way round, a
     tap landing between the two reads would leave a stale state and a fresh
     event that agree, and the insert below would let a second clock-in in. */
  const lastBefore =
    (
      (await sql`
        SELECT id::text AS id FROM staff_events
        WHERE staff_id = ${staff.id} AND voided_at IS NULL
        ORDER BY at DESC, id DESC LIMIT 1`) as { id: string }[]
    )[0]?.id ?? null;
  const before = clockState(await eventsFor(staff.id, recentSince()));
  if (!allowedActions(before.state).includes(kind)) {
    return { ok: false, reason: "not_allowed", state: before };
  }
  /*
   * One employee's clock events are written one at a time. The conditional
   * insert alone was not enough: two requests can both read "out" before
   * either has written, and on a real Postgres both clock-ins were recorded
   * (measured on 16, 28 November 2026; the test database runs queries one by
   * one and could not show it). A transaction that first takes a lock keyed
   * on the employee makes the second request wait, then find that the last
   * event is no longer the one it read, then write nothing.
   *
   * The guard compares that event, not its kind. It compared the kind once
   * ("the last event is not already a clock-in"), and an employee who forgot
   * to clock out could not clock in the next morning: yesterday's open
   * clock-in was still the last event, the screen rightly said "out" (an
   * open shift goes stale after STALE_HOURS), and every tap was refused.
   */
  const lock = sql`SELECT pg_advisory_xact_lock(hashtext(${staff.id}))`;
  const lastLive = sql`
    SELECT id FROM staff_events
    WHERE staff_id = ${staff.id} AND voided_at IS NULL
    ORDER BY at DESC, id DESC LIMIT 1`;
  const unchanged = sql`(${lastLive}) IS NOT DISTINCT FROM ${lastBefore}::bigint`;
  /* Clocking out from a break ends the break first, in the same transaction;
     the clock-out then follows the break's end written a moment before it,
     which carries this transaction's own now(). */
  const fromBreak = kind === "out" && before.state === "break";
  const write = fromBreak
    ? sql`
        INSERT INTO staff_events (staff_id, kind, at, source, note)
        SELECT ${staff.id}, ${kind}, now(), ${source}, ${note}
        WHERE EXISTS (
          SELECT 1 FROM staff_events
          WHERE staff_id = ${staff.id} AND voided_at IS NULL
            AND kind = 'break_end' AND at = now()
        )
        RETURNING at`
    : sql`
        INSERT INTO staff_events (staff_id, kind, at, source, note)
        SELECT ${staff.id}, ${kind}, now(), ${source}, ${note}
        WHERE ${unchanged}
        RETURNING at`;
  const queries = fromBreak
    ? [
        lock,
        sql`
          INSERT INTO staff_events (staff_id, kind, at, source)
          SELECT ${staff.id}, 'break_end', now(), ${source}
          WHERE ${unchanged}`,
        write,
      ]
    : [lock, write];
  /* Read committed, said rather than assumed: each statement after the lock
     must see what the request before it committed. Under a snapshot taken
     at the first statement, the second tap would still see the old event. */
  const results = (await sql.transaction(queries, {
    isolationLevel: "ReadCommitted",
  })) as unknown[][];
  const rows = (results.at(-1) ?? []) as { at: unknown }[];
  const after = clockState(await eventsFor(staff.id, recentSince()));
  if (!rows[0]) return { ok: false, reason: "not_allowed", state: after };
  await audit(staff.id, actor, `stamp:${kind}`, note ? { note } : {});
  return { ok: true, kind, at: iso(rows[0].at), state: after };
}

const IP_LIMIT = 30;

/* Checks a PIN behind both locks. Wrong numbers and wrong PINs cost the same. */
async function checkPin(
  where: { number: number } | { username: string } | { id: string },
  pin: string,
  ip: string,
): Promise<{ ok: true; staff: StaffRow } | { ok: false; reason: "ip" | "locked" | "wrong" }> {
  if (!sql) throw new Error("staff-db: no database");
  await ensureSchema();
  /* Addresses are kept for one day only, and that day is enforced on every
     attempt, right or wrong. It ran only after a wrong PIN before, so an
     address could stay for as long as nobody mistyped again. */
  await sql`DELETE FROM staff_attempts WHERE at < now() - interval '1 day'`;
  const tries = (await sql`
    SELECT count(*)::int AS n FROM staff_attempts
    WHERE ip = ${ip} AND at > now() - interval '15 minutes'
  `) as { n: number }[];
  if ((tries[0]?.n ?? 0) >= IP_LIMIT) return { ok: false, reason: "ip" };

  const rows = (
    "number" in where
      ? await sql`SELECT ${STAFF_COLUMNS} FROM staff WHERE number = ${where.number} AND active`
      : "username" in where
        ? await sql`SELECT ${STAFF_COLUMNS} FROM staff WHERE lower(username) = ${where.username} AND active`
        : await sql`SELECT ${STAFF_COLUMNS} FROM staff WHERE id = ${where.id} AND active`
  ) as Record<string, unknown>[];
  const staff = rows[0] ? staffRow(rows[0]) : null;
  if (staff?.locked_until && Date.parse(staff.locked_until) > Date.now()) {
    return { ok: false, reason: "locked" };
  }
  if (pinMatches(pin, staff?.pin_hash) && staff) {
    if (staff.failed_pins || staff.locked_until) {
      await sql`UPDATE staff SET failed_pins = 0, locked_until = NULL WHERE id = ${staff.id}`;
    }
    return { ok: true, staff };
  }
  await sql`INSERT INTO staff_attempts (ip) VALUES (${ip})`;
  if (staff) {
    await sql`
      UPDATE staff SET
        locked_until = CASE WHEN failed_pins >= 4 THEN now() + interval '15 minutes' ELSE locked_until END,
        failed_pins  = CASE WHEN failed_pins >= 4 THEN 0 ELSE failed_pins + 1 END
      WHERE id = ${staff.id}`;
    await audit(staff.id, "system", "pin:wrong");
  }
  return { ok: false, reason: "wrong" };
}

/* ---- The door --------------------------------------------------------------- */

/** An employee number or a username, as typed on the login form. */
export function loginIdentifier(value: string): { number: number } | { username: string } | null {
  const text = value.trim().toLowerCase();
  if (/^\d{1,5}$/.test(text)) return { number: Number(text) };
  if (USERNAME.test(text)) return { username: text };
  return null;
}

export async function staffLogin(
  identifier: { number: number } | { username: string },
  pin: string,
  ip: string,
): Promise<{ ok: true; id: string; version: number } | { ok: false; reason: string }> {
  if (!sql) return { ok: false, reason: "unavailable" };
  const result = await checkPin(identifier, pin, ip);
  if (!result.ok) return result;
  await sql`UPDATE staff SET last_login_at = now() WHERE id = ${result.staff.id}`;
  await audit(result.staff.id, "staff", "login");
  return { ok: true, id: result.staff.id, version: result.staff.pin_version };
}

/* ---- The employee's own ----------------------------------------------------- */

export type MyRecord = {
  me: StaffMember;
  events: ClockEvent[];
  absences: AbsenceRecord[];
  state: ClockState;
};

/** The signed-in employee and their own record, or null for the login screen. */
export async function myRecord(): Promise<MyRecord | null> {
  const me = await staffOnly().catch((error) => {
    if (isStaffDenied(error)) return null;
    throw error;
  });
  if (!me) return null;
  const events = await eventsFor(me.id);
  return {
    me: publicStaff(me),
    events,
    absences: await absencesFor(me.id),
    state: clockState(events),
  };
}

export async function myStamp(kind: EventKind, note: string | null): Promise<StampResult> {
  const me = await staffOnly();
  return stamp(me, kind, "phone", note, "staff");
}

type AbsenceInput = {
  kind: string;
  from: string;
  to: string;
  halfDay: boolean;
  note: string;
};

function validAbsence(input: AbsenceInput, maxDays: number): string | null {
  if (!ABSENCE_KINDS.includes(input.kind as AbsenceKind)) return "kind";
  if (!isIsoDate(input.from) || !isIsoDate(input.to) || input.to < input.from) return "dates";
  if (addDays(input.from, maxDays) < input.to) return "too_long";
  if (input.halfDay && input.from !== input.to) return "half_day";
  if (input.note.length > 500) return "note";
  return null;
}

async function overlaps(staffId: string, from: string, to: string): Promise<boolean> {
  if (!sql) return false;
  const rows = (await sql`
    SELECT 1 FROM staff_absence
    WHERE staff_id = ${staffId} AND status <> 'rejected'
      AND from_date <= ${to}::date AND to_date >= ${from}::date
    LIMIT 1`) as unknown[];
  return rows.length > 0;
}

/*
 * Leave is asked for; sickness is reported. A sick day is recorded as
 * approved at once, because nobody approves being ill, and the manager sees
 * it on the overview the same day.
 */
export async function myAbsenceRequest(input: AbsenceInput): Promise<string | null> {
  const me = await staffOnly();
  const problem = validAbsence(input, 90);
  if (problem) return problem;
  if (!sql) return "unavailable";
  if (await overlaps(me.id, input.from, input.to)) return "overlap";
  const reported = input.kind === "syg" || input.kind === "barn_syg";
  const id = randomUUID();
  await sql`
    INSERT INTO staff_absence (id, staff_id, kind, from_date, to_date, half_day, note, status, requested_by, decided_at)
    VALUES (${id}, ${me.id}, ${input.kind}, ${input.from}::date, ${input.to}::date, ${input.halfDay},
            ${input.note || null}, ${reported ? "approved" : "requested"}, 'staff',
            ${reported ? new Date().toISOString() : null})`;
  await audit(me.id, "staff", reported ? "absence:report" : "absence:request", {
    kind: input.kind,
    from: input.from,
    to: input.to,
  });
  return null;
}

export async function myAbsenceCancel(absenceId: string): Promise<boolean> {
  const me = await staffOnly();
  if (!sql) return false;
  const rows = (await sql`
    DELETE FROM staff_absence
    WHERE id = ${absenceId} AND staff_id = ${me.id} AND status = 'requested'
    RETURNING id`) as unknown[];
  if (rows.length) await audit(me.id, "staff", "absence:cancel", { id: absenceId });
  return rows.length > 0;
}

export async function myChangePin(
  current: string,
  next: string,
  ip: string,
): Promise<{ ok: true; version: number } | { ok: false; reason: string }> {
  const me = await staffOnly();
  if (!sql) return { ok: false, reason: "unavailable" };
  const check = await checkPin({ id: me.id }, current, ip);
  if (!check.ok) return check;
  if (!pinAcceptable(next)) return { ok: false, reason: "weak" };
  const rows = (await sql`
    UPDATE staff SET pin_hash = ${hashPin(next)}, pin_version = pin_version + 1,
      pin_changed_at = now()
    WHERE id = ${me.id} RETURNING pin_version`) as { pin_version: number }[];
  await audit(me.id, "staff", "pin:change");
  return { ok: true, version: Number(rows[0].pin_version) };
}

/* ---- The office tablet ------------------------------------------------------ */

/** First names and an initial, for the tablet's buttons. Nothing else. */
export async function terminalRoster(): Promise<{ id: string; label: string }[]> {
  await terminalOnly();
  if (!sql) return [];
  const rows = (await sql`
    SELECT id, name FROM staff WHERE active ORDER BY name
  `) as { id: string; name: string }[];
  return rows.map((row) => {
    const parts = row.name.trim().split(/\s+/);
    const label = parts.length > 1 ? `${parts[0]} ${parts.at(-1)?.[0]}.` : parts[0];
    return { id: row.id, label };
  });
}

export type TerminalView = {
  name: string;
  state: ClockState;
  todayMinutes: number;
};

/** After a correct PIN: the employee's state, so the tablet offers the right buttons. */
export async function terminalCheck(
  staffId: string,
  pin: string,
  ip: string,
): Promise<{ ok: true; view: TerminalView } | { ok: false; reason: string }> {
  await terminalOnly();
  const check = await checkPin({ id: staffId }, pin, ip);
  if (!check.ok) return check;
  const events = await eventsFor(check.staff.id, recentSince());
  const { buildShifts } = await import("@/lib/staff-time");
  const today = localDate(new Date());
  const todayMinutes = buildShifts(events)
    .filter((shift) => shift.date === today)
    .reduce((sum, shift) => sum + shift.workedMinutes, 0);
  return {
    ok: true,
    view: { name: check.staff.name, state: clockState(events), todayMinutes },
  };
}

/** The PIN again with the action: the tablet keeps no session between taps. */
export async function terminalStamp(
  staffId: string,
  pin: string,
  kind: EventKind,
  ip: string,
): Promise<StampResult | { ok: false; reason: string }> {
  const terminal = await terminalOnly();
  const check = await checkPin({ id: staffId }, pin, ip);
  if (!check.ok) return check;
  if (sql) await sql`UPDATE staff_terminals SET last_used_at = now() WHERE id = ${terminal.id}`;
  return stamp(check.staff, kind, "terminal", null, `terminal:${terminal.label}`);
}

/* ---- The panel ---------------------------------------------------------------- */

let lastPurge = 0;

/*
 * Five years, then gone. Denmark asks for the record to be kept five years;
 * keeping it longer would be keeping personal data nobody needs. Run at most
 * once a day per server instance, from the overview.
 */
async function purgeExpired(): Promise<void> {
  if (!sql || Date.now() - lastPurge < 86_400_000) return;
  lastPurge = Date.now();
  await sql`DELETE FROM staff_events WHERE at < now() - interval '5 years 1 month'`;
  await sql`DELETE FROM staff_absence WHERE to_date < (now() - interval '5 years 1 month')::date`;
  await sql`DELETE FROM staff_audit WHERE at < now() - interval '5 years 1 month'`;
  await sql`DELETE FROM staff_attempts WHERE at < now() - interval '1 day'`;
}

export type BoardRow = StaffMember & {
  state: ClockState;
  events: ClockEvent[];
  absences: AbsenceRecord[];
};

/** Everyone, with enough of the record to show who is in and the week so far. */
export async function adminStaffBoard(since: string): Promise<BoardRow[]> {
  await adminOnly("the staff overview");
  if (!sql) return [];
  await ensureSchema();
  await purgeExpired();
  const staffRows =
    (await sql`SELECT ${STAFF_COLUMNS} FROM staff ORDER BY active DESC, name`) as Record<
      string,
      unknown
    >[];
  const eventRows = (await sql`
    SELECT id::text AS id, staff_id, kind, at, source, note, voided_at, voided_reason
    FROM staff_events WHERE at >= ${since} ORDER BY at, id`) as Record<string, unknown>[];
  const absenceRows = (await sql`
    SELECT id, staff_id, kind, from_date::text AS from_date, to_date::text AS to_date, half_day,
           note, status, requested_at, requested_by, decided_at, decision_note
    FROM staff_absence WHERE to_date >= (${since}::timestamptz)::date - 1
    ORDER BY from_date`) as Record<string, unknown>[];
  const events = eventRows.map(eventRow);
  const absences = absenceRows.map(absenceRow);
  return staffRows.map((row) => {
    const staff = publicStaff(staffRow(row));
    const own = events.filter((event) => event.staff_id === staff.id);
    return {
      ...staff,
      events: own,
      state: clockState(own),
      absences: absences.filter((item) => item.staff_id === staff.id),
    };
  });
}

export type StaffDetail = {
  staff: StaffMember;
  events: ClockEvent[];
  absences: AbsenceRecord[];
  audit: AuditLine[];
};

export async function adminStaffDetail(id: string): Promise<StaffDetail | null> {
  await adminOnly("an employee's record");
  if (!sql) return null;
  await ensureSchema();
  const rows = (await sql`SELECT ${STAFF_COLUMNS} FROM staff WHERE id = ${id}`) as Record<
    string,
    unknown
  >[];
  if (!rows[0]) return null;
  const auditRows = (await sql`
    SELECT at, actor, action, detail FROM staff_audit
    WHERE staff_id = ${id} ORDER BY at DESC LIMIT 60`) as Record<string, unknown>[];
  return {
    staff: publicStaff(staffRow(rows[0])),
    events: await eventsFor(id),
    absences: await absencesFor(id),
    audit: auditRows.map((row) => ({
      at: iso(row.at),
      actor: String(row.actor),
      action: String(row.action),
      detail:
        typeof row.detail === "string"
          ? (JSON.parse(row.detail) as Record<string, unknown>)
          : ((row.detail as Record<string, unknown>) ?? {}),
    })),
  };
}

export type StaffInput = {
  name: string;
  email: string | null;
  title: string | null;
  phone: string | null;
  departmentId: string | null;
  employment: Employment;
  country: StaffCountry;
  weeklyMinutes: number;
  startedOn: string;
  endedOn: string | null;
};

/**
 * Lower case letters, digits, dot, dash, underscore; 3 to 32, a letter or
 * digit first, and at least one letter: a login of digits only is read as an
 * employee number, so an all-digit username could never sign in.
 */
export const USERNAME = /^(?=[^a-z]*[a-z])[a-z0-9][a-z0-9._-]{2,31}$/;

/** "Anna Sørensen" to "anna.soerensen", as Danish addresses spell it. */
export function usernameFrom(name: string): string {
  const base = name
    .toLowerCase()
    .replace(/æ/g, "ae")
    .replace(/ø/g, "oe")
    .replace(/å/g, "aa")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, ".")
    .replace(/^\.+|\.+$/g, "")
    .slice(0, 24)
    .replace(/\.+$/g, "");
  return base.length >= 3 && /[a-z]/.test(base) ? base : `medarbejder${base ? `.${base}` : ""}`;
}

export function staffInputProblem(input: StaffInput): string | null {
  if (!input.name || input.name.length > 120) return "name";
  if (input.email && (input.email.length > 200 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.email)))
    return "email";
  if (input.title && input.title.length > 120) return "title";
  if (input.phone && !/^[+0-9 ()-]{6,20}$/.test(input.phone)) return "phone";
  if (input.departmentId && !/^[0-9a-f-]{36}$/.test(input.departmentId)) return "department";
  if (!["fuldtid", "deltid", "timeloen"].includes(input.employment)) return "employment";
  if (input.country !== "DK" && input.country !== "NO") return "country";
  if (
    !Number.isInteger(input.weeklyMinutes) ||
    input.weeklyMinutes < 0 ||
    input.weeklyMinutes > 3600
  )
    return "hours";
  if (!isIsoDate(input.startedOn)) return "start";
  if (input.endedOn && (!isIsoDate(input.endedOn) || input.endedOn < input.startedOn)) return "end";
  return null;
}

/** A new employee, with a PIN shown once to the manager and stored only hashed. */
export async function adminCreateStaff(
  input: StaffInput,
): Promise<{ id: string; number: number; pin: string }> {
  await adminOnly("creating an employee");
  if (!sql) throw new Error("staff-db: no database");
  await ensureSchema();
  const id = randomUUID();
  const pin = generatePin();
  /* The next number is read and written in one statement; two managers
     creating at the same moment can still pick the same one, and the unique
     constraint refuses the second. It tries again rather than failing. */
  /* A username from the name, with a number after it if somebody has it. */
  const base = usernameFrom(input.name);
  const taken = new Set(
    (
      (await sql`
      SELECT lower(username) AS username FROM staff
      WHERE lower(username) LIKE ${`${base}%`}`) as { username: string }[]
    ).map((row) => row.username),
  );
  let username = base;
  for (let n = 2; taken.has(username); n += 1) username = `${base}${n}`;
  let rows: { number: number }[] = [];
  for (let attempt = 0; ; attempt += 1) {
    try {
      rows = (await sql`
        INSERT INTO staff (id, number, name, email, title, phone, department_id, employment, username,
                           country, weekly_minutes, started_on, ended_on, pin_hash, pin_changed_at)
        VALUES (${id}, (SELECT COALESCE(MAX(number), 100) + 1 FROM staff), ${input.name}, ${input.email},
                ${input.title}, ${input.phone},
                (SELECT id FROM staff_departments WHERE id = ${input.departmentId}),
                ${input.employment}, ${username},
                ${input.country}, ${input.weeklyMinutes}, ${input.startedOn}::date,
                ${input.endedOn}::date, ${hashPin(pin)}, NULL)
        RETURNING number`) as { number: number }[];
      break;
    } catch (error) {
      if (attempt >= 2 || String((error as { code?: unknown })?.code) !== "23505") throw error;
      username = `${base}${Date.now() % 1000}`;
    }
  }
  await audit(id, "admin", "staff:create", { name: input.name });
  return { id, number: Number(rows[0].number), pin };
}

export async function adminUpdateStaff(
  id: string,
  input: StaffInput & { active: boolean },
): Promise<boolean> {
  await adminOnly("changing an employee");
  if (!sql) return false;
  const rows = (await sql`
    UPDATE staff SET name = ${input.name}, email = ${input.email}, title = ${input.title},
      phone = ${input.phone},
      department_id = (SELECT id FROM staff_departments WHERE id = ${input.departmentId}),
      employment = ${input.employment},
      country = ${input.country},
      weekly_minutes = CASE WHEN schedule IS NULL THEN ${input.weeklyMinutes} ELSE weekly_minutes END,
      started_on = ${input.startedOn}::date, ended_on = ${input.endedOn}::date,
      active = ${input.active},
      pin_version = CASE WHEN active AND NOT ${input.active} THEN pin_version + 1 ELSE pin_version END
    WHERE id = ${id} RETURNING id`) as unknown[];
  if (rows.length) {
    await audit(id, "admin", "staff:update", {
      weekly_minutes: input.weeklyMinutes,
      active: input.active,
    });
  }
  return rows.length > 0;
}

/** A new PIN, every old session signed out, and the lock lifted. */
export async function adminResetPin(id: string): Promise<string | null> {
  await adminOnly("resetting a PIN");
  if (!sql) return null;
  const pin = generatePin();
  const rows = (await sql`
    UPDATE staff SET pin_hash = ${hashPin(pin)}, pin_version = pin_version + 1,
      failed_pins = 0, locked_until = NULL, pin_changed_at = NULL
    WHERE id = ${id} RETURNING id`) as unknown[];
  if (!rows.length) return null;
  await audit(id, "admin", "pin:reset");
  return pin;
}

/** A clock event the employee forgot, at the time the manager types, with why. */
export async function adminAddEvent(
  id: string,
  kind: EventKind,
  date: string,
  time: string,
  reason: string,
): Promise<string | null> {
  await adminOnly("correcting a timesheet");
  if (!sql) return "unavailable";
  if (!["in", "out", "break_start", "break_end"].includes(kind)) return "kind";
  const at = copenhagenInstant(date, time);
  if (!at) return "time";
  if (at.getTime() > Date.now() + 60_000) return "future";
  if (!reason.trim() || reason.length > 300) return "reason";
  const rows = (await sql`
    INSERT INTO staff_events (staff_id, kind, at, source, note)
    SELECT ${id}, ${kind}, ${at.toISOString()}, 'admin', ${reason.trim()}
    WHERE EXISTS (SELECT 1 FROM staff WHERE id = ${id})
    RETURNING id::text AS id`) as { id: string }[];
  if (!rows.length) return "staff";
  await audit(id, "admin", "event:add", { kind, at: at.toISOString(), reason: reason.trim() });
  return null;
}

/** Strikes an event through. It stays in the record with the reason. */
export async function adminVoidEvent(
  staffId: string,
  eventId: number,
  reason: string,
): Promise<string | null> {
  await adminOnly("correcting a timesheet");
  if (!sql) return "unavailable";
  if (!reason.trim() || reason.length > 300) return "reason";
  const rows = (await sql`
    UPDATE staff_events SET voided_at = now(), voided_reason = ${reason.trim()}
    WHERE id = ${eventId} AND staff_id = ${staffId} AND voided_at IS NULL
    RETURNING kind, at`) as { kind: string; at: unknown }[];
  if (!rows.length) return "event";
  await audit(staffId, "admin", "event:void", {
    kind: rows[0].kind,
    at: iso(rows[0].at),
    reason: reason.trim(),
  });
  return null;
}

/** Leave or sickness registered by the manager: approved as it is entered. */
export async function adminAddAbsence(id: string, input: AbsenceInput): Promise<string | null> {
  await adminOnly("registering absence");
  const problem = validAbsence(input, 366);
  if (problem) return problem;
  if (!sql) return "unavailable";
  if (await overlaps(id, input.from, input.to)) return "overlap";
  const absenceId = randomUUID();
  const rows = (await sql`
    INSERT INTO staff_absence (id, staff_id, kind, from_date, to_date, half_day, note, status, requested_by, decided_at)
    SELECT ${absenceId}, ${id}, ${input.kind}, ${input.from}::date, ${input.to}::date, ${input.halfDay},
           ${input.note || null}, 'approved', 'admin', now()
    WHERE EXISTS (SELECT 1 FROM staff WHERE id = ${id})
    RETURNING id`) as unknown[];
  if (!rows.length) return "staff";
  await audit(id, "admin", "absence:add", { kind: input.kind, from: input.from, to: input.to });
  return null;
}

export async function adminDecideAbsence(
  absenceId: string,
  approve: boolean,
  note: string,
): Promise<string | null> {
  await adminOnly("deciding on leave");
  if (!sql) return null;
  const rows = (await sql`
    UPDATE staff_absence SET status = ${approve ? "approved" : "rejected"}, decided_at = now(),
      decision_note = ${note.trim() || null}
    WHERE id = ${absenceId} AND status = 'requested'
    RETURNING staff_id`) as { staff_id: string }[];
  if (!rows.length) return null;
  await audit(rows[0].staff_id, "admin", approve ? "absence:approve" : "absence:reject", {
    id: absenceId,
  });
  return rows[0].staff_id;
}

/** Withdraws leave already entered (approved or asked for), with a trace. */
export async function adminCancelAbsence(staffId: string, absenceId: string): Promise<boolean> {
  await adminOnly("withdrawing leave");
  if (!sql) return false;
  const rows = (await sql`
    UPDATE staff_absence SET status = 'rejected', decided_at = now(),
      decision_note = COALESCE(decision_note, 'Annulleret af leder')
    WHERE id = ${absenceId} AND staff_id = ${staffId} AND status <> 'rejected'
    RETURNING id`) as unknown[];
  if (rows.length) await audit(staffId, "admin", "absence:cancel", { id: absenceId });
  return rows.length > 0;
}

export type ExportData = {
  staff: StaffMember[];
  events: (ClockEvent & { staff_id: string })[];
  absences: AbsenceRecord[];
};

/** One month, everyone who was employed in it, for the payroll file. */
export async function adminExportMonth(fromIso: string, toIso: string): Promise<ExportData> {
  await adminOnly("the payroll export");
  if (!sql) return { staff: [], events: [], absences: [] };
  await ensureSchema();
  const staffRows = (await sql`SELECT ${STAFF_COLUMNS} FROM staff ORDER BY number`) as Record<
    string,
    unknown
  >[];
  const eventRows = (await sql`
    SELECT id::text AS id, staff_id, kind, at, source, note, voided_at, voided_reason
    FROM staff_events WHERE at >= ${fromIso} AND at < ${toIso} ORDER BY at, id`) as Record<
    string,
    unknown
  >[];
  const absenceRows = (await sql`
    SELECT id, staff_id, kind, from_date::text AS from_date, to_date::text AS to_date, half_day,
           note, status, requested_at, requested_by, decided_at, decision_note
    FROM staff_absence
    WHERE from_date <= (${toIso}::timestamptz)::date AND to_date >= (${fromIso}::timestamptz)::date`) as Record<
    string,
    unknown
  >[];
  await audit(null, "admin", "export", { from: fromIso, to: toIso });
  return {
    staff: staffRows.map((row) => publicStaff(staffRow(row))),
    events: eventRows.map(eventRow),
    absences: absenceRows.map(absenceRow),
  };
}

export type TerminalRow = {
  id: string;
  label: string;
  created_at: string;
  revoked_at: string | null;
  last_used_at: string | null;
};

export async function adminTerminals(): Promise<TerminalRow[]> {
  await adminOnly("the terminals");
  if (!sql) return [];
  await ensureSchema();
  const rows = (await sql`
    SELECT id, label, created_at, revoked_at, last_used_at FROM staff_terminals
    ORDER BY revoked_at IS NULL DESC, created_at DESC LIMIT 20`) as Record<string, unknown>[];
  return rows.map((row) => ({
    id: String(row.id),
    label: String(row.label),
    created_at: iso(row.created_at),
    revoked_at: isoOrNull(row.revoked_at),
    last_used_at: isoOrNull(row.last_used_at),
  }));
}

export async function adminCreateTerminal(label: string): Promise<string | null> {
  await adminOnly("creating a terminal");
  if (!sql || !label.trim() || label.length > 60) return null;
  await ensureSchema();
  const id = randomUUID();
  await sql`INSERT INTO staff_terminals (id, label) VALUES (${id}, ${label.trim()})`;
  await audit(null, "admin", "terminal:create", { label: label.trim() });
  return id;
}

export async function adminRevokeTerminal(id: string): Promise<boolean> {
  await adminOnly("revoking a terminal");
  if (!sql) return false;
  const rows = (await sql`
    UPDATE staff_terminals SET revoked_at = now()
    WHERE id = ${id} AND revoked_at IS NULL RETURNING label`) as { label: string }[];
  if (rows.length) await audit(null, "admin", "terminal:revoke", { label: rows[0].label });
  return rows.length > 0;
}

/* ---- Access, working hours and departments ---------------------------------- */

/** A username the employee signs in with, beside the number. */
export async function adminSetUsername(id: string, username: string): Promise<string | null> {
  await adminOnly("changing a username");
  if (!sql) return "unavailable";
  const value = username.trim().toLowerCase();
  if (!USERNAME.test(value)) return "username";
  try {
    const rows = (await sql`
      UPDATE staff SET username = ${value} WHERE id = ${id} RETURNING id`) as unknown[];
    if (!rows.length) return "staff";
  } catch (error) {
    if (String((error as { code?: unknown })?.code) === "23505") return "username_taken";
    throw error;
  }
  await audit(id, "admin", "username:set", { username: value });
  return null;
}

/** Lifts a lock after wrong PINs without changing the PIN. */
export async function adminUnlock(id: string): Promise<boolean> {
  await adminOnly("unlocking an employee");
  if (!sql) return false;
  const rows = (await sql`
    UPDATE staff SET failed_pins = 0, locked_until = NULL WHERE id = ${id} RETURNING id`) as unknown[];
  if (rows.length) await audit(id, "admin", "pin:unlock");
  return rows.length > 0;
}

/** Signs the employee out on every phone, for a lost phone, without a new PIN. */
export async function adminSignOutEverywhere(id: string): Promise<boolean> {
  await adminOnly("signing an employee out");
  if (!sql) return false;
  const rows = (await sql`
    UPDATE staff SET pin_version = pin_version + 1 WHERE id = ${id} RETURNING id`) as unknown[];
  if (rows.length) await audit(id, "admin", "session:revoke");
  return rows.length > 0;
}

/*
 * A fixed week. The weekly hours follow from it, so the two cannot disagree;
 * with no schedule the weekly hours are spread over Monday to Friday again.
 */
export async function adminSetSchedule(id: string, schedule: Schedule | null): Promise<boolean> {
  await adminOnly("setting working hours");
  if (!sql) return false;
  const rows = (
    schedule
      ? await sql`
          UPDATE staff SET schedule = ${JSON.stringify(schedule)}::jsonb,
            weekly_minutes = ${scheduleWeeklyMinutes(schedule)}
          WHERE id = ${id} RETURNING id`
      : await sql`UPDATE staff SET schedule = NULL WHERE id = ${id} RETURNING id`
  ) as unknown[];
  if (rows.length) {
    await audit(id, "admin", "schedule:set", {
      weekly_minutes: schedule ? scheduleWeeklyMinutes(schedule) : null,
    });
  }
  return rows.length > 0;
}

export async function adminDepartments(): Promise<Department[]> {
  await adminOnly("the departments");
  if (!sql) return [];
  await ensureSchema();
  const rows = (await sql`
    SELECT d.id, d.name,
      count(s.id) FILTER (WHERE s.active)::int AS members,
      count(s.id) FILTER (WHERE NOT s.active)::int AS former
    FROM staff_departments d LEFT JOIN staff s ON s.department_id = d.id
    GROUP BY d.id, d.name ORDER BY lower(d.name)`) as Record<string, unknown>[];
  return rows.map((row) => ({
    id: String(row.id),
    name: String(row.name),
    members: Number(row.members),
    former: Number(row.former),
  }));
}

export async function adminSaveDepartment(id: string | null, name: string): Promise<string | null> {
  await adminOnly("saving a department");
  if (!sql) return "unavailable";
  const value = name.trim();
  if (!value || value.length > 60) return "department_name";
  await ensureSchema();
  try {
    if (id) {
      const rows = (await sql`
        UPDATE staff_departments SET name = ${value} WHERE id = ${id} RETURNING id`) as unknown[];
      if (!rows.length) return "department";
    } else {
      await sql`INSERT INTO staff_departments (id, name) VALUES (${randomUUID()}, ${value})`;
    }
  } catch (error) {
    if (String((error as { code?: unknown })?.code) === "23505") return "department_taken";
    throw error;
  }
  await audit(null, "admin", id ? "department:rename" : "department:create", { name: value });
  return null;
}

/** Only an empty department goes; its people would otherwise lose their place. */
export async function adminDeleteDepartment(id: string): Promise<string | null> {
  await adminOnly("deleting a department");
  if (!sql) return "unavailable";
  /* One statement, so nobody is put in it between the check and the delete. */
  let rows: { name: string }[];
  try {
    rows = (await sql`
      DELETE FROM staff_departments
      WHERE id = ${id} AND NOT EXISTS (SELECT 1 FROM staff WHERE department_id = ${id})
      RETURNING name`) as { name: string }[];
  } catch (error) {
    if (String((error as { code?: unknown })?.code) === "23503") return "department_in_use";
    throw error;
  }
  if (!rows.length) {
    const exists = (await sql`SELECT 1 FROM staff_departments WHERE id = ${id}`) as unknown[];
    return exists.length ? "department_in_use" : "department";
  }
  await audit(null, "admin", "department:delete", { name: rows[0].name });
  return null;
}
