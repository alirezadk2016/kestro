import { createHash, randomInt, randomUUID, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { cache } from "react";

import { actorName, adminAuthed } from "@/lib/admin-auth";
import { staffDatabase as sql } from "@/lib/db";
import {
  notifyEmployee,
  notifyManager,
  sendInvitation,
  sendPinCode,
  staffEmailConfigured,
} from "@/lib/staff-notify";
import {
  pushPublicKey,
  sendPush,
  validTarget,
  type PushMessage,
  type PushTarget,
} from "@/lib/web-push";
import {
  STAFF_COOKIE,
  TERMINAL_COOKIE,
  calendarFeedMatches,
  calendarFeedToken,
  generatePin,
  hashPin,
  pinAcceptable,
  pinMatches,
  readCalendarFeedToken,
  readStaffSession,
  readTerminal,
} from "@/lib/staff-auth";
import {
  ABSENCE_KINDS,
  REPORT_KINDS,
  REPORT_STATUSES,
  STALE_HOURS,
  TASK_MAX,
  addDays,
  allowedActions,
  clockState,
  copenhagenInstant,
  countsFrom,
  isIsoDate,
  parseSchedule,
  scheduleWeeklyMinutes,
  localDate,
  localTime,
  holidayBalance,
  holidayName,
  holidayYear,
  weekStart,
  deviationFor,
  unavailableBetween,
  AVAILABILITY_WEEKS,
  type AvailabilityRule,
  type AvailabilityWeeks,
  type Unavailability,
  type DayPlan,
  type Deviation,
  type ReasonCode,
  type Absence,
  type AbsenceKind,
  type ClockEvent,
  type ClockState,
  type EventKind,
  type Employment,
  type EventSource,
  type ReportKind,
  type ReportStatus,
  type Schedule,
  type StaffCountry,
  planFor,
  WEEKDAY_KEYS,
  dueReminders,
  REMINDER_DEFAULTS,
  REMINDER_LEADS,
  type ReminderSettings,
  summarize,
} from "@/lib/staff-time";
import { staffLang, type StaffLang } from "@/lib/staff-copy";
import {
  DEFAULT_RIGHTS,
  LEADER_RIGHTS,
  rightsFrom,
  type LeaderRight,
  type LeaderRights,
} from "@/lib/staff-rights";
import { asciiDigits } from "@/lib/digits";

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
  /** The employee hid their number from colleagues (it is shown by default). */
  phone_hidden: boolean;
  /** Whom to call if something happens at work (11 December 2026): set by
      the manager, read by the employee under Mig, never by colleagues. */
  emergency_name: string | null;
  emergency_phone: string | null;
  pin_changed_at: string | null;
  last_login_at: string | null;
  /** Wrong PINs since the last right one; the panel shows it. */
  failed_pins: number;
  /** Holiday days the manager carried over or corrected, added to the balance. */
  holiday_adjustment: number;
  /** Pay per hour in øre, set by the manager; the employee sees only their own. */
  hourly_rate_ore: number | null;
};

export type Department = {
  id: string;
  name: string;
  members: number;
  former: number;
  /** Who leads it in the clock, by name. */
  leaders: { id: string; name: string }[];
  /** How many people it needs on each ISO weekday (11 December 2026); a
      missing day needs nobody in particular. */
  staffing: Partial<Record<(typeof WEEKDAY_KEYS)[number], number>>;
};

type StaffRow = Omit<StaffMember, "counts_from"> & {
  pin_hash: string;
  pin_version: number;
  /** The language the employee uses the clock in; their notices follow it. */
  lang: StaffLang;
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
        username, department_id, schedule, employment, phone, phone_hidden,
        emergency_name, emergency_phone, pin_changed_at, last_login_at,
        holiday_adjustment::float8 AS holiday_adjustment, hourly_rate_ore, lang`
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
    phone_hidden: row.phone_hidden === true || row.phone_hidden === "t",
    emergency_name: (row.emergency_name as string | null) ?? null,
    emergency_phone: (row.emergency_phone as string | null) ?? null,
    pin_changed_at: isoOrNull(row.pin_changed_at),
    last_login_at: isoOrNull(row.last_login_at),
    holiday_adjustment: Number(row.holiday_adjustment ?? 0),
    hourly_rate_ore:
      row.hourly_rate_ore === null || row.hourly_rate_ore === undefined
        ? null
        : Number(row.hourly_rate_ore),
    lang: staffLang(typeof row.lang === "string" ? row.lang : undefined),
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
    phone_hidden: row.phone_hidden,
    emergency_name: row.emergency_name,
    emergency_phone: row.emergency_phone,
    pin_changed_at: row.pin_changed_at,
    last_login_at: row.last_login_at,
    failed_pins: row.failed_pins,
    holiday_adjustment: row.holiday_adjustment,
    hourly_rate_ore: row.hourly_rate_ore,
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
    deviation: (row.deviation as Deviation | null) ?? null,
    reason: (row.reason as ReasonCode | null) ?? null,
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
      kind          TEXT NOT NULL CHECK (kind IN ('ferie', 'syg', 'barn_syg', 'afspadsering', 'fri', 'feriefridag', 'omsorgsdag', 'barsel', 'kursus')),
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
  /* The four Danish kinds of 11 December 2026 (lib/staff-time.ts). A
     database made before them keeps the older check, so it is widened once,
     after the catalogue says it has not been. */
  await sql`
    DO $$
    BEGIN
      IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conrelid = 'staff_absence'::regclass AND contype = 'c'
          AND pg_get_constraintdef(oid) LIKE '%kursus%'
      ) THEN
        ALTER TABLE staff_absence DROP CONSTRAINT IF EXISTS staff_absence_kind_check;
        ALTER TABLE staff_absence ADD CONSTRAINT staff_absence_kind_check
          CHECK (kind IN ('ferie', 'syg', 'barn_syg', 'afspadsering', 'fri', 'feriefridag', 'omsorgsdag', 'barsel', 'kursus'));
      END IF;
    END $$`;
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
  /* "pin" is a wrong PIN or a wrong emailed code; "code" is a code asked for
     (30 November 2026). The address is all that is kept, for a day. */
  await sql`ALTER TABLE staff_attempts ADD COLUMN IF NOT EXISTS kind TEXT NOT NULL DEFAULT 'pin'`;
  /* A code by email for a new PIN (30 November 2026): kept as a scrypt hash,
     for fifteen minutes, five tries, and deleted after a day. */
  await sql`
    CREATE TABLE IF NOT EXISTS staff_pin_codes (
      id         TEXT PRIMARY KEY,
      staff_id   TEXT NOT NULL REFERENCES staff (id),
      code_hash  TEXT NOT NULL,
      tries      INTEGER NOT NULL DEFAULT 0,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      expires_at TIMESTAMPTZ NOT NULL,
      used_at    TIMESTAMPTZ
    )`;
  await sql`CREATE INDEX IF NOT EXISTS staff_pin_codes_staff ON staff_pin_codes (staff_id, created_at)`;
  /* 'invite' for a code the panel sent with an invitation (11 December
     2026): it does not count against the codes an employee may ask for. */
  await sql`ALTER TABLE staff_pin_codes ADD COLUMN IF NOT EXISTS kind TEXT NOT NULL DEFAULT 'pin'`;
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
  /* 29 November 2026: the shift plan, requests, messages, locked months and
     the holiday balance's adjustment. */
  await sql`
    CREATE TABLE IF NOT EXISTS staff_shifts (
      staff_id      TEXT NOT NULL REFERENCES staff (id),
      date          DATE NOT NULL,
      start_time    TEXT NOT NULL,
      end_time      TEXT NOT NULL,
      break_minutes INTEGER NOT NULL DEFAULT 0,
      note          TEXT,
      updated_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
      PRIMARY KEY (staff_id, date)
    )`;
  await sql`CREATE INDEX IF NOT EXISTS staff_shifts_date ON staff_shifts (date)`;
  await sql`
    CREATE TABLE IF NOT EXISTS staff_requests (
      id            TEXT PRIMARY KEY,
      staff_id      TEXT NOT NULL REFERENCES staff (id),
      date          DATE NOT NULL,
      event_kind    TEXT NOT NULL CHECK (event_kind IN ('in', 'out', 'break_start', 'break_end')),
      time          TEXT NOT NULL,
      reason        TEXT NOT NULL,
      status        TEXT NOT NULL DEFAULT 'requested' CHECK (status IN ('requested', 'approved', 'rejected')),
      decision_note TEXT,
      requested_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
      decided_at    TIMESTAMPTZ
    )`;
  await sql`CREATE INDEX IF NOT EXISTS staff_requests_staff ON staff_requests (staff_id, requested_at DESC)`;
  await sql`
    CREATE TABLE IF NOT EXISTS staff_messages (
      id       BIGSERIAL PRIMARY KEY,
      staff_id TEXT NOT NULL REFERENCES staff (id),
      sender   TEXT NOT NULL CHECK (sender IN ('staff', 'admin')),
      body     TEXT NOT NULL,
      at       TIMESTAMPTZ NOT NULL DEFAULT now(),
      read_at  TIMESTAMPTZ
    )`;
  await sql`CREATE INDEX IF NOT EXISTS staff_messages_staff ON staff_messages (staff_id, at)`;
  await sql`
    CREATE TABLE IF NOT EXISTS staff_month_locks (
      month     TEXT PRIMARY KEY,
      locked_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )`;
  await sql`ALTER TABLE staff ADD COLUMN IF NOT EXISTS holiday_adjustment NUMERIC(6, 2) NOT NULL DEFAULT 0`;
  /* The same day, later: pay, the reasons for a departure from the plan, and
     shift types to plan with one tap. */
  await sql`ALTER TABLE staff ADD COLUMN IF NOT EXISTS hourly_rate_ore INTEGER`;
  await sql`ALTER TABLE staff_events ADD COLUMN IF NOT EXISTS deviation TEXT`;
  await sql`ALTER TABLE staff_events ADD COLUMN IF NOT EXISTS reason TEXT`;
  await sql`
    CREATE TABLE IF NOT EXISTS staff_shift_types (
      id            TEXT PRIMARY KEY,
      name          TEXT NOT NULL,
      start_time    TEXT NOT NULL,
      end_time      TEXT NOT NULL,
      break_minutes INTEGER NOT NULL DEFAULT 0,
      created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
    )`;
  await sql`
    CREATE TABLE IF NOT EXISTS staff_settings (
      key   TEXT PRIMARY KEY,
      value TEXT NOT NULL
    )`;
  /* Three shift types to start from, once: a manager who deletes them does
     not get them back. */
  const seeded = (await sql`
    INSERT INTO staff_settings (key, value) VALUES ('shift_types_seeded', 'yes')
    ON CONFLICT (key) DO NOTHING RETURNING key`) as unknown[];
  if (seeded.length) {
    await sql`
      INSERT INTO staff_shift_types (id, name, start_time, end_time, break_minutes) VALUES
        (${randomUUID()}, 'Dag', '08:00', '16:00', 30),
        (${randomUUID()}, 'Tidlig', '06:00', '14:00', 30),
        (${randomUUID()}, 'Sen', '14:00', '22:00', 30)`;
  }
  /* The same day, later still: a colour per shift type, the type a shift was
     planned with, the plan as a draft until the manager sends it, days an
     employee cannot work, and swaps the manager approves. */
  await sql`ALTER TABLE staff_shift_types ADD COLUMN IF NOT EXISTS color TEXT NOT NULL DEFAULT 'blue'`;
  const coloured = (await sql`
    INSERT INTO staff_settings (key, value) VALUES ('shift_type_colors', 'yes')
    ON CONFLICT (key) DO NOTHING RETURNING key`) as unknown[];
  if (coloured.length) {
    await sql`UPDATE staff_shift_types SET color = 'green' WHERE name = 'Tidlig'`;
    await sql`UPDATE staff_shift_types SET color = 'violet' WHERE name = 'Sen'`;
  }
  await sql`ALTER TABLE staff_shifts ADD COLUMN IF NOT EXISTS type_id TEXT`;
  await sql`ALTER TABLE staff ADD COLUMN IF NOT EXISTS plan_changed_at TIMESTAMPTZ`;
  await sql`ALTER TABLE staff ADD COLUMN IF NOT EXISTS plan_seen_at TIMESTAMPTZ`;
  /* The calendar link (30 November 2026): its generation only ever goes up,
     so a link once stopped or replaced never works again. */
  await sql`ALTER TABLE staff ADD COLUMN IF NOT EXISTS calendar_feed_gen INTEGER NOT NULL DEFAULT 0`;
  await sql`ALTER TABLE staff ADD COLUMN IF NOT EXISTS calendar_feed_on BOOLEAN NOT NULL DEFAULT false`;
  await sql`ALTER TABLE staff ADD COLUMN IF NOT EXISTS calendar_feed_since TIMESTAMPTZ`;
  await sql`ALTER TABLE staff ADD COLUMN IF NOT EXISTS calendar_feed_read_at TIMESTAMPTZ`;
  await sql`ALTER TABLE staff ADD COLUMN IF NOT EXISTS calendar_feed_pin INTEGER`;
  await sql`
    CREATE TABLE IF NOT EXISTS staff_shift_drafts (
      staff_id      TEXT NOT NULL REFERENCES staff (id),
      date          DATE NOT NULL,
      start_time    TEXT,
      end_time      TEXT,
      break_minutes INTEGER NOT NULL DEFAULT 0,
      note          TEXT,
      type_id       TEXT,
      remove        BOOLEAN NOT NULL DEFAULT false,
      updated_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
      PRIMARY KEY (staff_id, date)
    )`;
  await sql`
    CREATE TABLE IF NOT EXISTS staff_unavailable (
      staff_id   TEXT NOT NULL REFERENCES staff (id),
      date       DATE NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      PRIMARY KEY (staff_id, date)
    )`;
  /* A day can be marked for a part of it (29 November 2026, later the same
     evening): both times empty is the whole day. */
  await sql`ALTER TABLE staff_unavailable ADD COLUMN IF NOT EXISTS start_time TEXT`;
  await sql`ALTER TABLE staff_unavailable ADD COLUMN IF NOT EXISTS end_time TEXT`;
  await sql`
    CREATE TABLE IF NOT EXISTS staff_availability_rules (
      id         TEXT PRIMARY KEY,
      staff_id   TEXT NOT NULL REFERENCES staff (id),
      weekday    INTEGER NOT NULL CHECK (weekday BETWEEN 1 AND 7),
      weeks      TEXT NOT NULL CHECK (weeks IN ('all', 'even', 'odd')),
      start_time TEXT,
      end_time   TEXT,
      from_date  DATE NOT NULL,
      until_date DATE,
      note       TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )`;
  await sql`
    CREATE TABLE IF NOT EXISTS staff_swaps (
      id          TEXT PRIMARY KEY,
      from_staff  TEXT NOT NULL REFERENCES staff (id),
      from_date   DATE NOT NULL,
      from_start  TEXT NOT NULL,
      from_end    TEXT NOT NULL,
      to_staff    TEXT NOT NULL REFERENCES staff (id),
      to_date     DATE,
      to_start    TEXT,
      to_end      TEXT,
      note        TEXT,
      status      TEXT NOT NULL DEFAULT 'offered'
                  CHECK (status IN ('offered', 'accepted', 'approved', 'rejected', 'declined',
                                    'cancelled', 'expired')),
      created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
      answered_at TIMESTAMPTZ,
      decided_at  TIMESTAMPTZ
    )`;
  await sql`CREATE INDEX IF NOT EXISTS staff_swaps_status ON staff_swaps (status, created_at DESC)`;
  /* The same evening, after the owner showed two planning apps: open shifts
     (posted by the manager, or released by an employee) and company news. */
  await sql`
    CREATE TABLE IF NOT EXISTS staff_open_shifts (
      id            TEXT PRIMARY KEY,
      date          DATE NOT NULL,
      start_time    TEXT NOT NULL,
      end_time      TEXT NOT NULL,
      break_minutes INTEGER NOT NULL DEFAULT 0,
      note          TEXT,
      type_id       TEXT,
      department_id TEXT,
      owner_id      TEXT REFERENCES staff (id),
      status        TEXT NOT NULL DEFAULT 'open'
                    CHECK (status IN ('open', 'requested', 'filled', 'cancelled', 'expired')),
      requested_by  TEXT REFERENCES staff (id),
      requested_at  TIMESTAMPTZ,
      created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
      decided_at    TIMESTAMPTZ
    )`;
  await sql`CREATE INDEX IF NOT EXISTS staff_open_shifts_date ON staff_open_shifts (status, date)`;
  await sql`
    CREATE TABLE IF NOT EXISTS staff_news (
      id            TEXT PRIMARY KEY,
      title         TEXT NOT NULL,
      body          TEXT NOT NULL,
      department_id TEXT,
      created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
    )`;
  await sql`ALTER TABLE staff ADD COLUMN IF NOT EXISTS news_seen_at TIMESTAMPTZ`;
  /* 1 December 2026, at the owner's request: colleagues see each other's
     phone number unless its owner hides it; a department has leaders, who
     answer for it in the clock; and an employee reports what is short or
     broken to them. */
  await sql`ALTER TABLE staff ADD COLUMN IF NOT EXISTS phone_hidden BOOLEAN NOT NULL DEFAULT false`;
  /* A department's staffing per weekday (11 December 2026). */
  await sql`ALTER TABLE staff_departments ADD COLUMN IF NOT EXISTS staffing JSONB`;
  /* What the reminder sweep has sent, so nothing goes twice (11 December
     2026): the date for a shift's reminders, the clock-in for a forgotten
     clock-out. Kept two weeks. */
  await sql`
    CREATE TABLE IF NOT EXISTS staff_reminders (
      staff_id TEXT NOT NULL REFERENCES staff (id),
      kind     TEXT NOT NULL,
      ref      TEXT NOT NULL,
      sent_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
      PRIMARY KEY (staff_id, kind, ref)
    )`;
  /* The employee's emergency contact (11 December 2026). */
  await sql`ALTER TABLE staff ADD COLUMN IF NOT EXISTS emergency_name TEXT`;
  /* The clock's language per employee (11 December 2026): a notice or an
     email reaches them in the language they use the clock in. */
  await sql`ALTER TABLE staff ADD COLUMN IF NOT EXISTS lang TEXT`;
  await sql`ALTER TABLE staff ADD COLUMN IF NOT EXISTS emergency_phone TEXT`;
  /* The day's task on a shift ("Kasse", "Lager"): what that person does
     that day, shown to the team (1 December 2026, the owner). */
  await sql`ALTER TABLE staff_shifts ADD COLUMN IF NOT EXISTS task TEXT`;
  await sql`ALTER TABLE staff_shift_drafts ADD COLUMN IF NOT EXISTS task TEXT`;
  await sql`ALTER TABLE staff_open_shifts ADD COLUMN IF NOT EXISTS task TEXT`;
  await sql`
    CREATE TABLE IF NOT EXISTS staff_department_leaders (
      department_id TEXT NOT NULL REFERENCES staff_departments (id) ON DELETE CASCADE,
      staff_id      TEXT NOT NULL REFERENCES staff (id),
      created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
      PRIMARY KEY (department_id, staff_id)
    )`;
  /* What each leader may do (11 December 2026, the owner: the panel gives
     a leader the rights they should have). No row means the rights a
     leader had before this existed: leave, corrections and reports. */
  await sql`
    CREATE TABLE IF NOT EXISTS staff_leader_rights (
      staff_id    TEXT PRIMARY KEY REFERENCES staff (id),
      absence     BOOLEAN NOT NULL DEFAULT true,
      corrections BOOLEAN NOT NULL DEFAULT true,
      reports     BOOLEAN NOT NULL DEFAULT true,
      plan        BOOLEAN NOT NULL DEFAULT false,
      news        BOOLEAN NOT NULL DEFAULT false,
      hours       BOOLEAN NOT NULL DEFAULT false,
      updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
    )`;
  /* Who wrote a notice: null for the panel, a leader's id for theirs. */
  await sql`ALTER TABLE staff_news ADD COLUMN IF NOT EXISTS posted_by TEXT`;
  await sql`
    CREATE TABLE IF NOT EXISTS staff_reports (
      id            TEXT PRIMARY KEY,
      staff_id      TEXT NOT NULL REFERENCES staff (id),
      department_id TEXT,
      kind          TEXT NOT NULL,
      body          TEXT NOT NULL,
      status        TEXT NOT NULL DEFAULT 'new',
      reply         TEXT,
      handled_by    TEXT,
      created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
      updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
    )`;
  await sql`CREATE INDEX IF NOT EXISTS staff_reports_staff ON staff_reports (staff_id)`;
  await sql`CREATE INDEX IF NOT EXISTS staff_reports_department ON staff_reports (department_id, status)`;
  /* Push notices (30 November 2026): a browser's subscription per row, tied
     to the PIN generation it was made under, so a new PIN, a reset, a
     deactivation or "Log ud på alle enheder" silences every older phone. */
  await sql`
    CREATE TABLE IF NOT EXISTS staff_push (
      endpoint     TEXT PRIMARY KEY,
      staff_id     TEXT NOT NULL REFERENCES staff (id),
      p256dh       TEXT NOT NULL,
      auth         TEXT NOT NULL,
      pin_version  INTEGER NOT NULL,
      created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
      last_sent_at TIMESTAMPTZ
    )`;
  await sql`CREATE INDEX IF NOT EXISTS staff_push_staff ON staff_push (staff_id)`;
}

/*
 * The tables are made once per definition, not once per server (1 December
 * 2026, when the owner found the clock slow). createSchema is 68 statements,
 * each a round trip to the database, and every fresh server ran them all
 * before its first answer: seconds on a cold start, which with few users is
 * most visits. Now a fingerprint of the definition itself is kept in
 * staff_settings; when it matches, one read is all a fresh server does, and
 * any change to createSchema changes the fingerprint and runs it again.
 */
const SCHEMA_MARK = createHash("sha256").update(createSchema.toString()).digest("hex").slice(0, 16);

function ensureSchema(): Promise<void> {
  if (!sql) return Promise.resolve();
  if (ready) return ready;
  const db = sql;
  ready = (async () => {
    try {
      const rows = (await db`SELECT value FROM staff_settings WHERE key = 'schema'`) as {
        value: string;
      }[];
      if (rows[0]?.value === SCHEMA_MARK) return;
    } catch {
      /* No table yet: the first run on this database makes it. */
    }
    await createSchema().catch((error) => {
      if (!CONCURRENT_DDL.has(String((error as { code?: unknown })?.code ?? ""))) throw error;
      return createSchema();
    });
    await db`
      INSERT INTO staff_settings (key, value) VALUES ('schema', ${SCHEMA_MARK})
      ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`;
  })().catch((error) => {
    ready = null;
    throw error;
  });
  return ready;
}

/** A query's rows as a plain promise, so independent reads can go in Promise.all. */
const rowsOf = <T = Record<string, unknown>>(query: unknown) => query as Promise<T[]>;

/* ---- Gates ---------------------------------------------------------------- */

async function adminOnly(what: string): Promise<void> {
  if (await adminAuthed()) return;
  throw new Error(`staff-db: refused ${what} without an admin session`);
}

/* The day after the last working day the employee is gone (11 December
   2026): signing in, the tablet, a code by email and an open session all
   answer as if the number did not exist, even before the sweep below has
   unticked "Aktiv". The manager no longer has to remember the day. */
function hasLeft(person: { ended_on: string | null }, today = localDate(new Date())): boolean {
  return Boolean(person.ended_on && person.ended_on < today);
}

/* What unticking "Aktiv" does, done for everyone whose last day has passed:
   a new PIN generation signs out every phone, the calendar link and the
   push subscriptions, and leading ends as it does on leaving. */
async function retireEnded(today = localDate(new Date())): Promise<void> {
  if (!sql) return;
  const gone = (await sql`
    UPDATE staff SET active = false, pin_version = pin_version + 1
    WHERE active AND ended_on IS NOT NULL AND ended_on < ${today}::date
    RETURNING id`) as { id: string }[];
  for (const { id } of gone) {
    await sql`DELETE FROM staff_department_leaders WHERE staff_id = ${id}`;
    await sql`DELETE FROM staff_leader_rights WHERE staff_id = ${id}`;
    await freeLeaverShifts(id, today);
    await audit(id, "system", "staff:ended");
  }
}

/*
 * A leaver's coming shifts become open shifts in their department (13
 * December 2026): left in the plan under a name that can no longer clock in,
 * they were holes in the week that nobody saw. Their own releases go, and a
 * request of theirs for someone else's shift is put back on offer.
 */
async function freeLeaverShifts(id: string, from: string): Promise<void> {
  if (!sql) return;
  const results = (await sql.transaction([
    sql`
      INSERT INTO staff_open_shifts
        (id, date, start_time, end_time, break_minutes, note, type_id, task, department_id)
      SELECT gen_random_uuid()::text, sh.date, sh.start_time, sh.end_time, sh.break_minutes,
             sh.note, sh.type_id, sh.task, s.department_id
      FROM staff_shifts sh JOIN staff s ON s.id = sh.staff_id
      WHERE sh.staff_id = ${id} AND sh.date >= ${from}::date
      RETURNING id`,
    sql`DELETE FROM staff_shifts WHERE staff_id = ${id} AND date >= ${from}::date`,
    sql`DELETE FROM staff_shift_drafts WHERE staff_id = ${id} AND date >= ${from}::date`,
    sql`
      UPDATE staff_open_shifts SET status = 'cancelled', decided_at = now()
      WHERE owner_id = ${id} AND status IN ('open', 'requested')`,
    sql`
      UPDATE staff_open_shifts SET status = 'open', requested_by = NULL, requested_at = NULL
      WHERE requested_by = ${id} AND status = 'requested'`,
  ])) as unknown[][];
  const freed = results[0]?.length ?? 0;
  if (freed) await audit(id, "system", "staff:shifts_freed", { shifts: freed, from });
}

async function staffOnly(): Promise<StaffRow> {
  const session = readStaffSession((await cookies()).get(STAFF_COOKIE)?.value);
  if (!session || !sql) throw new StaffDenied("no staff session");
  await ensureSchema();
  const me = await staffById(session.id);
  if (!me || !me.active || me.pin_version !== session.version) {
    throw new StaffDenied("staff session no longer valid");
  }
  if (hasLeft(me)) {
    await retireEnded();
    throw new StaffDenied("employment ended");
  }
  return me;
}

/* The employee read once for the whole page: the page asks seven functions,
   each of which opens with the gate. React's cache lasts one server render;
   a route handler is not one, and reads afresh. */
const staffById = cache(async (id: string): Promise<StaffRow | null> => {
  if (!sql) return null;
  const rows = (await sql`SELECT ${STAFF_COLUMNS} FROM staff WHERE id = ${id}`) as Record<
    string,
    unknown
  >[];
  return rows[0] ? staffRow(rows[0]) : null;
});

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

/*
 * The third kind of caller: a calendar app fetching an employee's shifts
 * with the link the employee made (lib/staff-auth.ts). It may read that
 * employee's sent shifts and nothing else, and only while the employee is
 * active, the link is on, and neither the PIN generation nor the link's own
 * has moved since it was made.
 */
async function feedOnly(token: string): Promise<{ id: string; number: number; lang: StaffLang }> {
  const link = readCalendarFeedToken(token);
  if (!link || !sql) throw new StaffDenied("no calendar link");
  await ensureSchema();
  const rows = (await sql`
    SELECT id, number, active, pin_version, calendar_feed_gen, calendar_feed_on, calendar_feed_pin, lang
    FROM staff WHERE id = ${link.id}`) as Record<string, unknown>[];
  const row = rows[0];
  const on =
    row &&
    (row.calendar_feed_on === true || row.calendar_feed_on === "t") &&
    Number(row.calendar_feed_pin) === Number(row.pin_version);
  const active = row && (row.active === true || row.active === "t");
  if (
    !row ||
    !on ||
    !active ||
    !calendarFeedMatches(
      link.signature,
      link.id,
      Number(row.pin_version),
      Number(row.calendar_feed_gen),
    )
  ) {
    throw new StaffDenied("calendar link no longer valid");
  }
  return { id: String(row.id), number: Number(row.number), lang: staffLang(String(row.lang ?? "")) };
}

/*
 * The fourth kind of caller (1 December 2026): an employee who leads one or
 * more departments. Signed in as themselves, with their own PIN, and allowed
 * to act only on people in a department they lead, never on their own
 * requests, which stay with the panel or another leader. Since 11 December
 * 2026 each action also needs its right (lib/staff-rights.ts), which the
 * panel gives or takes per leader; without it the leader is refused as if
 * signed out, and the screen reloads without that part.
 */
type Leader = { me: StaffRow; departments: string[]; rights: LeaderRights };

async function leaderOnly(right?: LeaderRight): Promise<Leader> {
  const me = await staffOnly();
  const [departments, rights] = await Promise.all([leaderDepartments(me.id), leaderRights(me.id)]);
  if (!departments.length) throw new StaffDenied("not a department leader");
  if (right && !rights[right]) throw new StaffDenied("not a right this leader has");
  return { me, departments, rights };
}

/* ---- Shared internals (not exported) -------------------------------------- */

async function leaderDepartments(staffId: string): Promise<string[]> {
  if (!sql) return [];
  const rows = (await sql`
    SELECT l.department_id FROM staff_department_leaders l
    JOIN staff_departments d ON d.id = l.department_id
    WHERE l.staff_id = ${staffId}`) as { department_id: string }[];
  return rows.map((row) => String(row.department_id));
}

/** A leader's rights; no row is the rights every leader had before rights existed. */
async function leaderRights(staffId: string): Promise<LeaderRights> {
  if (!sql) return { ...DEFAULT_RIGHTS };
  const rows = await rowsOf<Record<string, unknown>>(sql`
    SELECT absence, corrections, reports, plan, news, hours FROM staff_leader_rights
    WHERE staff_id = ${staffId}`);
  return rows[0] ? rightsFrom(rows[0]) : { ...DEFAULT_RIGHTS };
}

/** A joined row's rights: the left join's empty row is the defaults. */
const joinedRights = (row: Record<string, unknown>) =>
  rightsFrom(row.defaults === true || row.defaults === "t" ? null : row);

/** An employee a leader may act for: active, in a department they lead, not themselves. */
async function leaderMay(leader: Leader, staffId: string): Promise<boolean> {
  if (!sql || staffId === leader.me.id) return false;
  const rows = (await sql`
    SELECT department_id FROM staff WHERE id = ${staffId} AND active`) as {
    department_id: string | null;
  }[];
  const department = rows[0]?.department_id;
  return Boolean(department && leader.departments.includes(String(department)));
}

/** The leaders of an employee's department who may answer it are told, the employee never. */
/* A notice in both languages; the employee gets the one they use the clock
   in (11 December 2026). A bare string is Danish for both. */
type Notice = string | { da: string; en: string; fa: string };

async function tellLeaders(
  staff: StaffRow,
  what: Notice,
  right: LeaderRight,
  email = true,
): Promise<void> {
  if (!sql || !staff.department_id) return;
  const rows = (await sql`
    SELECT l.staff_id, r.absence, r.corrections, r.reports, r.plan, r.news, r.hours,
           r.staff_id IS NULL AS defaults
    FROM staff_department_leaders l
    LEFT JOIN staff_leader_rights r ON r.staff_id = l.staff_id
    WHERE l.department_id = ${staff.department_id} AND l.staff_id <> ${staff.id}`) as Record<
    string,
    unknown
  >[];
  await tellStaff(
    rows.filter((row) => joinedRights(row)[right]).map((row) => String(row.staff_id)),
    what,
    "leder",
    email,
  );
}

async function audit(staffId: string | null, actor: string, action: string, detail = {}) {
  if (!sql) return;
  /* The panel's line carries the account's name since 14 December 2026
     ("admin:Mette"); it said "admin" for whoever was signed in. */
  const who = actor === "admin" ? `admin:${await actorName()}` : actor;
  await sql`
    INSERT INTO staff_audit (staff_id, actor, action, detail)
    VALUES (${staffId}, ${who}, ${action}, ${JSON.stringify(detail)}::jsonb)
  `;
}

async function eventsFor(staffId: string, from?: string): Promise<ClockEvent[]> {
  if (!sql) return [];
  const rows = (
    from
      ? await sql`
          SELECT id::text AS id, staff_id, kind, at, source, note, voided_at, voided_reason, deviation, reason
          FROM staff_events WHERE staff_id = ${staffId} AND at >= ${from}
          ORDER BY at, id`
      : await sql`
          SELECT id::text AS id, staff_id, kind, at, source, note, voided_at, voided_reason, deviation, reason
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
  | { ok: false; reason: "not_allowed"; state: ClockState }
  | {
      ok: false;
      reason: "reason_required";
      deviation: Deviation;
      minutes: number;
      state: ClockState;
    }
  | { ok: false; reason: "reason_text"; state: ClockState };

/** The employee's answer to "why": a ready reason, or "other" with words. */
export type StampReason = { code: ReasonCode; text: string | null };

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
  given: StampReason | null = null,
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
  const recent = await eventsFor(staff.id, recentSince());
  const before = clockState(recent);
  if (!allowedActions(before.state).includes(kind)) {
    return { ok: false, reason: "not_allowed", state: before };
  }
  /* Late, early or overtime against today's plan: a reason first. The
     server decides, so a screen that did not ask cannot skip it. */
  const today = localDate(new Date());
  const shifts = await shiftsBetween(addDays(today, -7), addDays(today, 7), staff.id);
  const departure = deviationFor(kind, new Date(), recent, {
    ...publicStaff(staff),
    planned: plannedOf(shifts, staff.id),
  });
  if (departure && !given) {
    return { ok: false, reason: "reason_required", ...departure, state: before };
  }
  if (departure && given?.code === "other" && !given.text?.trim()) {
    return { ok: false, reason: "reason_text", state: before };
  }
  const deviation = departure?.deviation ?? null;
  const reasonCode = departure && given ? given.code : null;
  const noteText = departure && given?.code === "other" ? (given.text?.trim() ?? null) : note;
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
        INSERT INTO staff_events (staff_id, kind, at, source, note, deviation, reason)
        SELECT ${staff.id}, ${kind}, now(), ${source}, ${noteText}, ${deviation}, ${reasonCode}
        WHERE EXISTS (
          SELECT 1 FROM staff_events
          WHERE staff_id = ${staff.id} AND voided_at IS NULL
            AND kind = 'break_end' AND at = now()
        )
        RETURNING at`
    : sql`
        INSERT INTO staff_events (staff_id, kind, at, source, note, deviation, reason)
        SELECT ${staff.id}, ${kind}, now(), ${source}, ${noteText}, ${deviation}, ${reasonCode}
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
  await audit(staff.id, actor, `stamp:${kind}`, {
    ...(noteText ? { note: noteText } : {}),
    ...(deviation ? { deviation, reason: reasonCode } : {}),
  });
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
    WHERE ip = ${ip} AND kind = 'pin' AND at > now() - interval '15 minutes'
  `) as { n: number }[];
  if ((tries[0]?.n ?? 0) >= IP_LIMIT) return { ok: false, reason: "ip" };

  const rows = (
    "number" in where
      ? await sql`SELECT ${STAFF_COLUMNS} FROM staff WHERE number = ${where.number} AND active`
      : "username" in where
        ? await sql`SELECT ${STAFF_COLUMNS} FROM staff WHERE lower(username) = ${where.username} AND active`
        : await sql`SELECT ${STAFF_COLUMNS} FROM staff WHERE id = ${where.id} AND active`
  ) as Record<string, unknown>[];
  const found = rows[0] ? staffRow(rows[0]) : null;
  const staff = found && !hasLeft(found) ? found : null;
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
  /* A number typed on a Persian keyboard (۱۲۵) is the number 125. */
  const text = asciiDigits(value).trim().toLowerCase();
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

/* ---- A forgotten PIN -------------------------------------------------------- */

/*
 * The other door (30 November 2026, the owner's choice: the daily login
 * stays the number and the PIN; email is for a forgotten PIN only). The
 * employee asks with their number or username; if their profile has an
 * email address, a six-digit code goes there, good for fifteen minutes and
 * five tries, and only the newest works. The code and a new PIN sign them
 * in and sign every other phone out, as a new PIN always does. A code, not
 * a link: on an iPhone a link from Mail opens Safari, not the installed
 * clock, and the employee would be signed in where they are not.
 *
 * Both functions start with the address lockout the login has: a wrong
 * code costs the same as a wrong PIN (thirty an address in fifteen
 * minutes), and an address may ask for ten codes in fifteen minutes. Asking
 * answers the same whether the employee exists, has an address, or has had
 * three codes this hour: nothing here tells a stranger who works here.
 */
const CODE_MINUTES = 15;
const CODE_TRIES = 5;
const CODES_PER_HOUR = 3;
const CODE_REQUESTS_PER_ADDRESS = 10;

async function addressBlocked(ip: string, kind: "pin" | "code"): Promise<boolean> {
  /* No database: nothing to count, and the callers answer "unavailable". */
  if (!sql) return false;
  await ensureSchema();
  await sql`DELETE FROM staff_attempts WHERE at < now() - interval '1 day'`;
  /* A day after a code has expired: the forgotten-PIN code after about a
     day, an invitation's a day after its week. */
  await sql`DELETE FROM staff_pin_codes WHERE expires_at < now() - interval '1 day'`;
  const tries = (await sql`
    SELECT count(*)::int AS n FROM staff_attempts
    WHERE ip = ${ip} AND kind = ${kind} AND at > now() - interval '15 minutes'
  `) as { n: number }[];
  return (tries[0]?.n ?? 0) >= (kind === "pin" ? IP_LIMIT : CODE_REQUESTS_PER_ADDRESS);
}

async function activeByIdentifier(
  identifier: { number: number } | { username: string },
): Promise<StaffRow | null> {
  if (!sql) return null;
  const rows = (
    "number" in identifier
      ? await sql`SELECT ${STAFF_COLUMNS} FROM staff WHERE number = ${identifier.number} AND active`
      : await sql`SELECT ${STAFF_COLUMNS} FROM staff WHERE lower(username) = ${identifier.username} AND active`
  ) as Record<string, unknown>[];
  const found = rows[0] ? staffRow(rows[0]) : null;
  return found && !hasLeft(found) ? found : null;
}

/** A code to the employee's email, if there is one. The answer never says which. */
export async function staffRequestPinCode(
  identifier: { number: number } | { username: string },
  ip: string,
): Promise<"sent" | "ip" | "unavailable"> {
  if (await addressBlocked(ip, "code")) return "ip";
  if (!sql || !staffEmailConfigured()) return "unavailable";
  await sql`INSERT INTO staff_attempts (ip, kind) VALUES (${ip}, 'code')`;
  const staff = await activeByIdentifier(identifier);
  if (!staff?.email) return "sent";
  const recent = (await sql`
    SELECT count(*)::int AS n FROM staff_pin_codes
    WHERE staff_id = ${staff.id} AND kind = 'pin' AND created_at > now() - interval '1 hour'`) as {
    n: number;
  }[];
  if ((recent[0]?.n ?? 0) >= CODES_PER_HOUR) return "sent";
  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  await sql`UPDATE staff_pin_codes SET used_at = now() WHERE staff_id = ${staff.id} AND used_at IS NULL`;
  await sql`
    INSERT INTO staff_pin_codes (id, staff_id, code_hash, expires_at)
    VALUES (${randomUUID()}, ${staff.id}, ${hashPin(code)},
            now() + ${`${CODE_MINUTES} minutes`}::interval)`;
  await audit(staff.id, "staff", "pin:code");
  await sendPinCode(staff.email, code, CODE_MINUTES, staff.lang);
  return "sent";
}

/** How long an invitation's code lets a new employee choose their PIN. */
export const INVITE_DAYS = 7;

/**
 * An invitation by email (11 December 2026): the address of the clock, the
 * number, and a code good for a week that sets a PIN of the employee's own
 * choosing through the same screen as a forgotten PIN. A newer code, an
 * invitation or a forgotten-PIN one, replaces an older.
 */
export async function adminInviteStaff(
  id: string,
): Promise<"sent" | "email" | "mail" | "missing" | "unavailable"> {
  await adminOnly("inviting an employee");
  if (!sql) return "unavailable";
  if (!staffEmailConfigured()) return "mail";
  await ensureSchema();
  const rows = (await sql`
    SELECT ${STAFF_COLUMNS} FROM staff WHERE id = ${id} AND active`) as Record<string, unknown>[];
  const staff = rows[0] && !hasLeft(staffRow(rows[0])) ? staffRow(rows[0]) : null;
  if (!staff) return "missing";
  if (!staff.email) return "email";
  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  await sql`UPDATE staff_pin_codes SET used_at = now() WHERE staff_id = ${staff.id} AND used_at IS NULL`;
  await sql`
    INSERT INTO staff_pin_codes (id, staff_id, code_hash, expires_at, kind)
    VALUES (${randomUUID()}, ${staff.id}, ${hashPin(code)},
            now() + ${`${INVITE_DAYS} days`}::interval, 'invite')`;
  await audit(staff.id, "admin", "staff:invite");
  const sent = await sendInvitation(staff.email, {
    name: staff.name,
    number: staff.number,
    username: staff.username,
    code,
    days: INVITE_DAYS,
  });
  return sent ? "sent" : "mail";
}

/** The emailed code and a new PIN: the new PIN is set and the employee signed in. */
export async function staffResetPinWithCode(
  identifier: { number: number } | { username: string },
  code: string,
  pin: string,
  ip: string,
): Promise<
  | { ok: true; id: string; version: number }
  | { ok: false; reason: "ip" | "code" | "weak" | "unavailable" }
> {
  if (await addressBlocked(ip, "pin")) return { ok: false, reason: "ip" };
  if (!sql) return { ok: false, reason: "unavailable" };
  if (!pinAcceptable(pin)) return { ok: false, reason: "weak" };
  const staff = await activeByIdentifier(identifier);
  const rows = staff
    ? ((await sql`
        SELECT id, code_hash FROM staff_pin_codes
        WHERE staff_id = ${staff.id} AND used_at IS NULL AND expires_at > now()
          AND tries < ${CODE_TRIES}
        ORDER BY created_at DESC LIMIT 1`) as { id: string; code_hash: string }[])
    : [];
  const row = rows[0];
  /* pinMatches compares against a stand-in hash when there is no code, so a
     wrong number takes as long to refuse as a wrong code. */
  if (!/^\d{6}$/.test(code) || !pinMatches(code, row?.code_hash) || !row || !staff) {
    await sql`INSERT INTO staff_attempts (ip, kind) VALUES (${ip}, 'pin')`;
    if (row) await sql`UPDATE staff_pin_codes SET tries = tries + 1 WHERE id = ${row.id}`;
    return { ok: false, reason: "code" };
  }
  const used = (await sql`
    UPDATE staff_pin_codes SET used_at = now() WHERE id = ${row.id} AND used_at IS NULL
    RETURNING id`) as unknown[];
  if (!used.length) return { ok: false, reason: "code" };
  const updated = (await sql`
    UPDATE staff SET pin_hash = ${hashPin(pin)}, pin_version = pin_version + 1,
      pin_changed_at = now(), failed_pins = 0, locked_until = NULL, last_login_at = now()
    WHERE id = ${staff.id} AND active RETURNING pin_version`) as { pin_version: number }[];
  if (!updated[0]) return { ok: false, reason: "code" };
  await audit(staff.id, "staff", "pin:reset");
  return { ok: true, id: staff.id, version: Number(updated[0].pin_version) };
}

/* ---- The employee's own ----------------------------------------------------- */

export type MyRecord = {
  me: StaffMember;
  events: ClockEvent[];
  absences: AbsenceRecord[];
  state: ClockState;
  /** Every shift the plan holds for the employee, by date. */
  shifts: PlannedShift[];
  requests: CorrectionRequest[];
  /** The thread with the manager, oldest first, the last hundred. */
  messages: StaffMessage[];
  /** Months approved for payroll and locked: "2026-10". */
  lockedMonths: string[];
};

/** The signed-in employee and their own record, or null for the login screen. */
export async function myRecord(): Promise<MyRecord | null> {
  const me = await staffOnly().catch((error) => {
    if (isStaffDenied(error)) return null;
    throw error;
  });
  if (!me || !sql) return null;
  /* Six reads that do not wait on each other, asked at once: one round trip's
     time instead of six. */
  const [events, shifts, requests, messages, locks, absences] = await Promise.all([
    eventsFor(me.id),
    rowsOf(sql`
      SELECT staff_id, date::text AS date, start_time, end_time, break_minutes, note, type_id, task,
             updated_at
      FROM staff_shifts WHERE staff_id = ${me.id} ORDER BY date`),
    rowsOf(sql`
      SELECT id, staff_id, date::text AS date, event_kind, time, reason, status, decision_note,
             requested_at, decided_at
      FROM staff_requests WHERE staff_id = ${me.id}
      ORDER BY requested_at DESC LIMIT 30`),
    rowsOf(sql`
      SELECT * FROM (
        SELECT id::text AS id, staff_id, sender, body, at, read_at FROM staff_messages
        WHERE staff_id = ${me.id} ORDER BY at DESC, id DESC LIMIT 100
      ) AS recent ORDER BY at, id`),
    rowsOf<{ month: string }>(sql`SELECT month FROM staff_month_locks`),
    absencesFor(me.id),
  ]);
  return {
    me: publicStaff(me),
    events,
    absences,
    state: clockState(events),
    shifts: shifts.map(shiftRow),
    requests: requests.map(requestRow),
    messages: messages.map(messageRow),
    lockedMonths: locks.map((row) => String(row.month)),
  };
}

export async function myStamp(
  kind: EventKind,
  note: string | null,
  given: StampReason | null = null,
): Promise<StampResult> {
  const me = await staffOnly();
  return stamp(me, kind, "phone", note, "staff", given);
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

/** Creation is serialized per employee; a check made before taking the lock can go stale. */
async function createAbsence(
  staffId: string,
  input: AbsenceInput,
  status: "approved" | "requested",
  requestedBy: "admin" | "staff",
): Promise<string | null> {
  if (!sql) return "unavailable";
  const results = (await sql.transaction(
    [
      sql`SELECT pg_advisory_xact_lock(hashtext(${`absence:${staffId}`}))`,
      sql`
        WITH checked AS (
          SELECT CASE
            WHEN NOT EXISTS (SELECT 1 FROM staff WHERE id = ${staffId}) THEN 'staff'
            WHEN EXISTS (
              SELECT 1 FROM staff_month_locks
              WHERE month >= ${input.from.slice(0, 7)} AND month <= ${input.to.slice(0, 7)}
            ) THEN 'locked'
            WHEN EXISTS (
              SELECT 1 FROM staff_absence
              WHERE staff_id = ${staffId} AND status <> 'rejected'
                AND from_date <= ${input.to}::date AND to_date >= ${input.from}::date
            ) THEN 'overlap'
            ELSE NULL
          END AS problem
        ), inserted AS (
          INSERT INTO staff_absence
            (id, staff_id, kind, from_date, to_date, half_day, note, status, requested_by, decided_at)
          SELECT ${randomUUID()}, ${staffId}, ${input.kind}, ${input.from}::date, ${input.to}::date,
            ${input.halfDay}, ${input.note || null}, ${status}, ${requestedBy},
            CASE WHEN ${status === "approved"} THEN now() ELSE NULL END
          FROM checked WHERE problem IS NULL
          RETURNING id
        )
        SELECT checked.problem, inserted.id FROM checked LEFT JOIN inserted ON true`,
    ],
    { isolationLevel: "ReadCommitted" },
  )) as unknown[][];
  const result = results[1]?.[0] as { problem: string | null; id: string | null } | undefined;
  if (!result) throw new Error("staff-db: absence creation returned no result");
  return result.problem;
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
  const reported = input.kind === "syg" || input.kind === "barn_syg";
  const creationProblem = await createAbsence(
    me.id,
    input,
    reported ? "approved" : "requested",
    "staff",
  );
  if (creationProblem) return creationProblem;
  await audit(me.id, "staff", reported ? "absence:report" : "absence:request", {
    kind: input.kind,
    from: input.from,
    to: input.to,
  });
  await notifyManager(reported ? "En sygemelding" : "En anmodning om fravær", me.name, me.id);
  if (!reported)
    await tellLeaders(
      me,
      {
        da: "Der venter en anmodning fra din afdeling",
        en: "A request from your department is waiting",
        fa: "درخواستی از بخش شما منتظر پاسخ است",
      },
      "absence",
    );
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
  const today = localDate(new Date());
  const rows = (await sql`
    SELECT id, name FROM staff
    WHERE active AND (ended_on IS NULL OR ended_on >= ${today}::date) ORDER BY name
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
  given: StampReason | null = null,
): Promise<StampResult | { ok: false; reason: string }> {
  const terminal = await terminalOnly();
  const check = await checkPin({ id: staffId }, pin, ip);
  if (!check.ok) return check;
  if (sql) await sql`UPDATE staff_terminals SET last_used_at = now() WHERE id = ${terminal.id}`;
  return stamp(check.staff, kind, "terminal", null, `terminal:${terminal.label}`, given);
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
  await sql`DELETE FROM staff_shifts WHERE date < (now() - interval '5 years 1 month')::date`;
  await sql`DELETE FROM staff_requests WHERE date < (now() - interval '5 years 1 month')::date`;
  await sql`DELETE FROM staff_messages WHERE at < now() - interval '5 years 1 month'`;
  await sql`DELETE FROM staff_unavailable WHERE date < (now() - interval '5 years 1 month')::date`;
  await sql`DELETE FROM staff_availability_rules WHERE until_date < (now() - interval '5 years 1 month')::date`;
  await sql`DELETE FROM staff_swaps WHERE from_date < (now() - interval '5 years 1 month')::date`;
  await sql`DELETE FROM staff_shift_drafts WHERE date < (now() - interval '1 month')::date`;
  await sql`DELETE FROM staff_open_shifts WHERE date < (now() - interval '5 years 1 month')::date`;
  await sql`DELETE FROM staff_news WHERE created_at < now() - interval '5 years 1 month'`;
  await sql`DELETE FROM staff_reports WHERE created_at < now() - interval '5 years 1 month'`;
  await sql`
    DELETE FROM staff_push p USING staff s
    WHERE p.staff_id = s.id AND (NOT s.active OR p.pin_version <> s.pin_version)`;
}

export type BoardRow = StaffMember & {
  state: ClockState;
  events: ClockEvent[];
  absences: AbsenceRecord[];
  /** The shift plan from the first day read to four weeks ahead, by date. */
  planned: Record<string, DayPlan>;
};

/*
 * The panel's one search (14 December 2026): employees by name, number,
 * username, title, email or phone, former ones included, at most twenty.
 */
export async function adminSearchStaff(query: string): Promise<StaffMember[]> {
  await adminOnly("searching the employees");
  if (!sql) return [];
  /* A number or a phone typed in Persian digits finds the same people. */
  const term = asciiDigits(query.trim().slice(0, 80));
  if (!term) return [];
  await ensureSchema();
  const pattern = `%${term.replace(/[\\%_]/g, "\\$&")}%`;
  const digits = term.replace(/[^0-9]/g, "");
  const rows = await rowsOf<Record<string, unknown>>(sql`
    SELECT ${STAFF_COLUMNS} FROM staff
    WHERE concat_ws(' ', name, username, title, email, phone, number::text) ILIKE ${pattern}
       OR (${digits} <> '' AND regexp_replace(coalesce(phone, ''), '[^0-9]', '', 'g') LIKE ${`%${digits}%`})
    ORDER BY active DESC, name LIMIT 20`);
  return rows.map((row) => publicStaff(staffRow(row)));
}

/** Everyone, with enough of the record to show who is in and the week so far. */
export async function adminStaffBoard(since: string): Promise<BoardRow[]> {
  await adminOnly("the staff overview");
  if (!sql) return [];
  await ensureSchema();
  await purgeExpired();
  /* Four reads that do not wait on each other, asked at once (13 December
     2026: one after another they were four round trips on every load of
     the staff page). */
  const fromDay = localDate(since);
  const [staffRows, eventRows, absenceRows, shifts] = await Promise.all([
    rowsOf<Record<string, unknown>>(
      sql`SELECT ${STAFF_COLUMNS} FROM staff ORDER BY active DESC, name`,
    ),
    rowsOf<Record<string, unknown>>(sql`
      SELECT id::text AS id, staff_id, kind, at, source, note, voided_at, voided_reason, deviation, reason
      FROM staff_events WHERE at >= ${since} ORDER BY at, id`),
    rowsOf<Record<string, unknown>>(sql`
      SELECT id, staff_id, kind, from_date::text AS from_date, to_date::text AS to_date, half_day,
             note, status, requested_at, requested_by, decided_at, decision_note
      FROM staff_absence WHERE status = 'requested' OR to_date >= (${since}::timestamptz)::date - 1
      ORDER BY from_date`),
    shiftsBetween(addDays(fromDay, -7), addDays(localDate(new Date()), 28)),
  ]);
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
      planned: plannedOf(shifts, staff.id),
    };
  });
}

export type StaffDetail = {
  staff: StaffMember;
  events: ClockEvent[];
  absences: AbsenceRecord[];
  audit: AuditLine[];
  shifts: PlannedShift[];
  /** Times ahead the employee said they cannot work: days marked, and what their rules add. */
  unavailable: (Unavailability & { repeating: boolean })[];
  /** The employee's repeating rules. */
  availabilityRules: AvailabilityRule[];
  /** Phones with notices on for the current PIN generation: 0 means no reminders reach them. */
  pushDevices: number;
};

export async function adminStaffDetail(id: string): Promise<StaffDetail | null> {
  await adminOnly("an employee's record");
  if (!sql) return null;
  await ensureSchema();
  const today = localDate(new Date());
  /* Seven reads that do not wait on each other: one round trip's time
     (11 December 2026; they ran one after another until then). */
  const [rows, auditRows, shiftRows, events, absences, own, pushRows] = await Promise.all([
    rowsOf(sql`SELECT ${STAFF_COLUMNS} FROM staff WHERE id = ${id}`),
    rowsOf(sql`
      SELECT at, actor, action, detail FROM staff_audit
      WHERE staff_id = ${id} ORDER BY at DESC LIMIT 60`),
    rowsOf(sql`
      SELECT staff_id, date::text AS date, start_time, end_time, break_minutes, note, type_id, task
      FROM staff_shifts WHERE staff_id = ${id} ORDER BY date`),
    eventsFor(id),
    absencesFor(id),
    availabilityOf(id, today, addDays(today, AHEAD_DAYS)),
    rowsOf<{ n: number }>(sql`
      SELECT count(*)::int AS n FROM staff_push p JOIN staff s ON s.id = p.staff_id
      WHERE p.staff_id = ${id} AND p.pin_version = s.pin_version`),
  ]);
  if (!rows[0]) return null;
  return {
    staff: publicStaff(staffRow(rows[0])),
    events,
    absences,
    shifts: shiftRows.map(shiftRow),
    unavailable: unavailableBetween(today, addDays(today, AHEAD_DAYS), own.days, own.rules),
    availabilityRules: own.rules,
    pushDevices: pushRows[0]?.n ?? 0,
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
  /** Pay per hour in øre, or null when the manager has not set it. */
  hourlyRateOre?: number | null;
  /** Whom to call if something happens at work. */
  emergencyName?: string | null;
  emergencyPhone?: string | null;
};

/**
 * Lower case letters, digits, dot, dash, underscore; 2 to 32, a letter or
 * digit first, and at least one letter: a login of digits only is read as an
 * employee number, so an all-digit username could never sign in. Two, not
 * three, since 29 November 2026: the owner made an employee "mk", typed "mk"
 * at the login, and was refused, because the name had been too short to be
 * a username and had become "medarbejder.mk".
 */
export const USERNAME = /^(?=[^a-z]*[a-z])[a-z0-9][a-z0-9._-]{1,31}$/;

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
  return base.length >= 2 && /[a-z]/.test(base) ? base : `medarbejder${base ? `.${base}` : ""}`;
}

export function staffInputProblem(input: StaffInput): string | null {
  if (!input.name || input.name.length > 120) return "name";
  /* Required since 30 November 2026 (the owner): the address the manager
     types here is the only place a forgotten-PIN code is ever sent, and the
     employee cannot change it. */
  if (!input.email || input.email.length > 200 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.email))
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
  if (
    input.hourlyRateOre !== undefined &&
    input.hourlyRateOre !== null &&
    (!Number.isInteger(input.hourlyRateOre) ||
      input.hourlyRateOre <= 0 ||
      input.hourlyRateOre > 1_000_000)
  )
    return "rate";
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
                           country, weekly_minutes, started_on, ended_on, pin_hash, pin_changed_at,
                           hourly_rate_ore, emergency_name, emergency_phone)
        VALUES (${id}, (SELECT COALESCE(MAX(number), 100) + 1 FROM staff), ${input.name}, ${input.email},
                ${input.title}, ${input.phone},
                (SELECT id FROM staff_departments WHERE id = ${input.departmentId}),
                ${input.employment}, ${username},
                ${input.country}, ${input.weeklyMinutes}, ${input.startedOn}::date,
                ${input.endedOn}::date, ${hashPin(pin)}, NULL, ${input.hourlyRateOre ?? null},
                ${input.emergencyName ?? null}, ${input.emergencyPhone ?? null})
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
      hourly_rate_ore = ${input.hourlyRateOre ?? null},
      emergency_name = ${input.emergencyName ?? null},
      emergency_phone = ${input.emergencyPhone ?? null},
      active = ${input.active},
      pin_version = CASE WHEN active AND NOT ${input.active} THEN pin_version + 1 ELSE pin_version END
    WHERE id = ${id} RETURNING id`) as unknown[];
  if (rows.length) {
    await audit(id, "admin", "staff:update", {
      weekly_minutes: input.weeklyMinutes,
      active: input.active,
      hourly_rate_ore: input.hourlyRateOre ?? null,
    });
    /* Leaving ends leading: taken back on, they are not a leader again
       until the panel says so. */
    if (!input.active) {
      await sql`DELETE FROM staff_department_leaders WHERE staff_id = ${id}`;
      await sql`DELETE FROM staff_leader_rights WHERE staff_id = ${id}`;
      await freeLeaverShifts(id, addDays(localDate(new Date()), 1));
    }
    /* A last working day saved in the past takes effect now, not at the
       next sweep. */
    if (input.active && input.endedOn && input.endedOn < localDate(new Date())) {
      await retireEnded();
    }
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
  if (await touchesLocked(date, date)) return "locked";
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
  const target = (await sql`
    SELECT at FROM staff_events WHERE id = ${eventId} AND staff_id = ${staffId}`) as {
    at: unknown;
  }[];
  if (target[0]) {
    const day = localDate(iso(target[0].at));
    if (await touchesLocked(day, day)) return "locked";
  }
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
  const creationProblem = await createAbsence(id, input, "approved", "admin");
  if (creationProblem) return creationProblem;
  await audit(id, "admin", "absence:add", { kind: input.kind, from: input.from, to: input.to });
  return null;
}

export async function adminDecideAbsence(
  absenceId: string,
  approve: boolean,
  note: string,
): Promise<string | null> {
  await adminOnly("deciding on leave");
  return decideAbsence(absenceId, approve, note, "admin");
}

/** Leave decided, by the panel or a leader: the same rules, the actor in the log. */
async function decideAbsence(
  absenceId: string,
  approve: boolean,
  note: string,
  actor: string,
): Promise<string | null> {
  if (!sql) return null;
  const range = (await sql`
    SELECT from_date::text AS from_date, to_date::text AS to_date FROM staff_absence
    WHERE id = ${absenceId}`) as { from_date: string; to_date: string }[];
  if (range[0] && (await touchesLocked(range[0].from_date, range[0].to_date))) return null;
  const rows = (await sql`
    UPDATE staff_absence SET status = ${approve ? "approved" : "rejected"}, decided_at = now(),
      decision_note = ${note.trim() || null}
    WHERE id = ${absenceId} AND status = 'requested'
    RETURNING staff_id`) as { staff_id: string }[];
  if (!rows.length) return null;
  await audit(rows[0].staff_id, actor, approve ? "absence:approve" : "absence:reject", {
    id: absenceId,
  });
  await tellStaff(
    [rows[0].staff_id],
    approve
      ? { da: "Dit fravær er godkendt", en: "Your leave is approved", fa: "مرخصی شما تأیید شد" }
      : { da: "Dit fravær er afvist", en: "Your leave is declined", fa: "مرخصی شما رد شد" },
    "anmod",
  );
  return rows[0].staff_id;
}

/** Withdraws leave already entered (approved or asked for), with a trace. */
export async function adminCancelAbsence(staffId: string, absenceId: string): Promise<boolean> {
  await adminOnly("withdrawing leave");
  if (!sql) return false;
  const range = (await sql`
    SELECT from_date::text AS from_date, to_date::text AS to_date FROM staff_absence
    WHERE id = ${absenceId} AND staff_id = ${staffId}`) as { from_date: string; to_date: string }[];
  if (range[0] && (await touchesLocked(range[0].from_date, range[0].to_date))) return false;
  const rows = (await sql`
    UPDATE staff_absence SET status = 'rejected', decided_at = now(),
      decision_note = COALESCE(decision_note, 'Annulleret af leder')
    WHERE id = ${absenceId} AND staff_id = ${staffId} AND status <> 'rejected'
    RETURNING id`) as unknown[];
  if (rows.length) await audit(staffId, "admin", "absence:cancel", { id: absenceId });
  return rows.length > 0;
}

export type ExportData = {
  staff: (StaffMember & { planned: Record<string, DayPlan> })[];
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
  /* Seven preceding days give the first day's rest/seventh-day flags their
     context. Follow the month through each employee's next live in/out, so
     a shift starting on its last day keeps its clock-out after midnight. */
  const contextFrom = (
    copenhagenInstant(addDays(localDate(fromIso), -7), "00:00") as Date
  ).toISOString();
  const eventRows = (await sql`
    WITH after_month AS (
      SELECT staff_id, min(at) AS until FROM staff_events
      WHERE at >= ${toIso} AND voided_at IS NULL AND kind IN ('in', 'out')
      GROUP BY staff_id
    )
    SELECT e.id::text AS id, e.staff_id, e.kind, e.at, e.source, e.note,
           e.voided_at, e.voided_reason, e.deviation, e.reason
    FROM staff_events e LEFT JOIN after_month a ON a.staff_id = e.staff_id
    WHERE e.at >= ${contextFrom} AND (e.at < ${toIso} OR e.at <= a.until)
    ORDER BY e.at, e.id`) as Record<string, unknown>[];
  const absenceRows = (await sql`
    SELECT id, staff_id, kind, from_date::text AS from_date, to_date::text AS to_date, half_day,
           note, status, requested_at, requested_by, decided_at, decision_note
    FROM staff_absence
    WHERE from_date <= (${toIso}::timestamptz)::date AND to_date >= (${fromIso}::timestamptz)::date`) as Record<
    string,
    unknown
  >[];
  await audit(null, "admin", "export", { from: fromIso, to: toIso });
  /* The plan for the month and a week either side: a week that begins in
     one month and ends in the next is planned as one week. */
  const shifts = await shiftsBetween(addDays(localDate(fromIso), -7), addDays(localDate(toIso), 7));
  return {
    staff: staffRows.map((row) => {
      const staff = publicStaff(staffRow(row));
      return { ...staff, planned: plannedOf(shifts, staff.id) };
    }),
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
    SELECT d.id, d.name, d.staffing,
      count(s.id) FILTER (WHERE s.active)::int AS members,
      count(s.id) FILTER (WHERE NOT s.active)::int AS former
    FROM staff_departments d LEFT JOIN staff s ON s.department_id = d.id
    GROUP BY d.id, d.name, d.staffing ORDER BY lower(d.name)`) as Record<string, unknown>[];
  const leaders = (await sql`
    SELECT l.department_id, s.id, s.name FROM staff_department_leaders l
    JOIN staff s ON s.id = l.staff_id AND s.active ORDER BY s.name`) as {
    department_id: string;
    id: string;
    name: string;
  }[];
  return rows.map((row) => ({
    id: String(row.id),
    name: String(row.name),
    members: Number(row.members),
    former: Number(row.former),
    leaders: leaders
      .filter((leader) => leader.department_id === String(row.id))
      .map((leader) => ({ id: String(leader.id), name: String(leader.name) })),
    staffing: staffingOf(row.staffing),
  }));
}

function staffingOf(value: unknown): Department["staffing"] {
  const raw = typeof value === "string" ? (JSON.parse(value) as unknown) : value;
  const staffing: Department["staffing"] = {};
  if (!raw || typeof raw !== "object") return staffing;
  for (const day of WEEKDAY_KEYS) {
    const count = Number((raw as Record<string, unknown>)[day]);
    if (Number.isInteger(count) && count > 0 && count <= 99) staffing[day] = count;
  }
  return staffing;
}

/** How many people a department needs each weekday; 0 or empty is none. */
export async function adminSetStaffing(
  departmentId: string,
  needs: Partial<Record<(typeof WEEKDAY_KEYS)[number], number>>,
): Promise<string | null> {
  await adminOnly("a department's staffing");
  if (!sql) return "unavailable";
  await ensureSchema();
  const clean = staffingOf(needs);
  const rows = (await sql`
    UPDATE staff_departments SET staffing = ${JSON.stringify(clean)}::jsonb
    WHERE id = ${departmentId} RETURNING id`) as unknown[];
  if (!rows.length) return "department";
  await audit(null, "admin", "department:staffing", { department: departmentId, ...clean });
  return null;
}

/** A leader named for a department, or no longer: the panel's choice alone. */
export async function adminSetLeader(
  departmentId: string,
  staffId: string,
  on: boolean,
): Promise<string | null> {
  await adminOnly("naming a department leader");
  if (!sql) return "unavailable";
  await ensureSchema();
  const department = (await sql`
    SELECT name FROM staff_departments WHERE id = ${departmentId}`) as { name: string }[];
  if (!department[0]) return "department";
  if (on) {
    const person = (await sql`SELECT 1 FROM staff WHERE id = ${staffId} AND active`) as unknown[];
    if (!person.length) return "staff";
    await sql`
      INSERT INTO staff_department_leaders (department_id, staff_id)
      VALUES (${departmentId}, ${staffId}) ON CONFLICT DO NOTHING`;
  } else {
    await sql`
      DELETE FROM staff_department_leaders
      WHERE department_id = ${departmentId} AND staff_id = ${staffId}`;
  }
  await audit(staffId, "admin", on ? "leader:add" : "leader:remove", {
    department: department[0].name,
  });
  return null;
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

/* ---- The shift plan, requests, messages, locked months (29 November 2026) --- */

export type PlannedShift = DayPlan & {
  staff_id: string;
  date: string;
  note: string | null;
  /** The shift type it was planned with, for its colour; null for a time of its own. */
  type_id: string | null;
  /** What the person does that day ("Kasse"); the team sees it. */
  task: string | null;
  /** When it was last sent to the employee; read only for the employee's own plan. */
  updated_at?: string;
};

export type CorrectionRequest = {
  id: string;
  staff_id: string;
  date: string;
  event_kind: EventKind;
  time: string;
  reason: string;
  status: "requested" | "approved" | "rejected";
  decision_note: string | null;
  requested_at: string;
  decided_at: string | null;
};

export type StaffMessage = {
  id: number;
  staff_id: string;
  sender: "staff" | "admin";
  body: string;
  at: string;
  read_at: string | null;
};

function shiftRow(row: Record<string, unknown>): PlannedShift {
  return {
    staff_id: String(row.staff_id),
    date: String(row.date),
    start: String(row.start_time),
    end: String(row.end_time),
    break: Number(row.break_minutes ?? 0),
    note: (row.note as string | null) ?? null,
    type_id: (row.type_id as string | null) ?? null,
    task: (row.task as string | null) ?? null,
    ...(row.updated_at ? { updated_at: iso(row.updated_at) } : {}),
  };
}

function requestRow(row: Record<string, unknown>): CorrectionRequest {
  return {
    id: String(row.id),
    staff_id: String(row.staff_id),
    date: String(row.date),
    event_kind: row.event_kind as EventKind,
    time: String(row.time),
    reason: String(row.reason),
    status: row.status as CorrectionRequest["status"],
    decision_note: (row.decision_note as string | null) ?? null,
    requested_at: iso(row.requested_at),
    decided_at: isoOrNull(row.decided_at),
  };
}

function messageRow(row: Record<string, unknown>): StaffMessage {
  return {
    id: Number(row.id),
    staff_id: String(row.staff_id),
    sender: row.sender === "admin" ? "admin" : "staff",
    body: String(row.body),
    at: iso(row.at),
    read_at: isoOrNull(row.read_at),
  };
}

async function shiftsBetween(from: string, to: string, staffId?: string): Promise<PlannedShift[]> {
  if (!sql) return [];
  const rows = (
    staffId
      ? await sql`
          SELECT staff_id, date::text AS date, start_time, end_time, break_minutes, note, type_id, task
          FROM staff_shifts WHERE staff_id = ${staffId} AND date BETWEEN ${from}::date AND ${to}::date
          ORDER BY date`
      : await sql`
          SELECT staff_id, date::text AS date, start_time, end_time, break_minutes, note, type_id, task
          FROM staff_shifts WHERE date BETWEEN ${from}::date AND ${to}::date
          ORDER BY date`
  ) as Record<string, unknown>[];
  return rows.map(shiftRow);
}

/** One employee's planned shifts as the rules read them: by date. */
function plannedOf(shifts: PlannedShift[], staffId: string): Record<string, DayPlan> {
  const planned: Record<string, DayPlan> = {};
  for (const shift of shifts) {
    if (shift.staff_id === staffId) {
      planned[shift.date] = { start: shift.start, end: shift.end, break: shift.break };
    }
  }
  return planned;
}

/*
 * A locked month is one the manager has approved for payroll. Nothing in it
 * changes after that: no correction, no leave, no request, until the month
 * is opened again, which takes a reason and is logged. Only a month that is
 * over can be locked, so clocking in and out is never refused by a lock.
 */
const PLAN_MONTH_LOCK = "staff:plan-month-lock";

async function lockedMonths(): Promise<Set<string>> {
  if (!sql) return new Set();
  const rows = (await sql`SELECT month FROM staff_month_locks`) as { month: string }[];
  return new Set(rows.map((row) => row.month));
}

async function touchesLocked(from: string, to: string): Promise<boolean> {
  const locked = await lockedMonths();
  for (let month = from.slice(0, 7); month <= to.slice(0, 7);) {
    if (locked.has(month)) return true;
    const [y, m] = month.split("-").map(Number);
    month = m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, "0")}`;
  }
  return false;
}

const TIME_OF_DAY = /^([01]\d|2[0-3]):[0-5]\d$/;
const toMinutesOfDay = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));

/** A planned shift as typed: same day, end after start, a break shorter than the shift. */
function validShift(plan: DayPlan): boolean {
  if (!TIME_OF_DAY.test(plan.start) || !TIME_OF_DAY.test(plan.end)) return false;
  const length = toMinutesOfDay(plan.end) - toMinutesOfDay(plan.start);
  return length > 0 && Number.isInteger(plan.break) && plan.break >= 0 && plan.break < length;
}

/* ---- The employee's side ---- */

const MAX_REQUEST_DAYS_BACK = 62;

/*
 * "I forgot to clock out, I left at 16:00": the employee asks, the manager
 * approves, and the approval writes the manager's entry with the employee's
 * reason. The employee never writes a time into the record themselves.
 */
export async function myCorrectionRequest(input: {
  date: string;
  kind: string;
  time: string;
  reason: string;
}): Promise<string | null> {
  const me = await staffOnly();
  if (!sql) return "unavailable";
  if (!["in", "out", "break_start", "break_end"].includes(input.kind)) return "kind";
  const at = copenhagenInstant(input.date, input.time);
  if (!at) return "time";
  if (at.getTime() > Date.now() + 60_000) return "future";
  const today = localDate(new Date());
  if (input.date < addDays(today, -MAX_REQUEST_DAYS_BACK)) return "too_old";
  const reason = input.reason.trim();
  if (!reason || reason.length > 300) return "reason";
  if (await touchesLocked(input.date, input.date)) return "locked";
  const open = (await sql`
    SELECT count(*)::int AS n FROM staff_requests WHERE staff_id = ${me.id} AND status = 'requested'`) as {
    n: number;
  }[];
  if ((open[0]?.n ?? 0) >= 20) return "too_many";
  await sql`
    INSERT INTO staff_requests (id, staff_id, date, event_kind, time, reason)
    VALUES (${randomUUID()}, ${me.id}, ${input.date}::date, ${input.kind}, ${input.time}, ${reason})`;
  await audit(me.id, "staff", "request:create", {
    date: input.date,
    kind: input.kind,
    time: input.time,
  });
  await notifyManager("En rettelse", me.name, me.id);
  await tellLeaders(
    me,
    {
      da: "Der venter en anmodning fra din afdeling",
      en: "A request from your department is waiting",
      fa: "درخواستی از بخش شما منتظر پاسخ است",
    },
    "corrections",
  );
  return null;
}

export async function myRequestCancel(requestId: string): Promise<boolean> {
  const me = await staffOnly();
  if (!sql) return false;
  const rows = (await sql`
    DELETE FROM staff_requests
    WHERE id = ${requestId} AND staff_id = ${me.id} AND status = 'requested'
    RETURNING id`) as unknown[];
  if (rows.length) await audit(me.id, "staff", "request:cancel", { id: requestId });
  return rows.length > 0;
}

const MESSAGE_MAX = 2000;

/*
 * A message to the manager. Thirty an hour at most, which no conversation
 * reaches and a stuck button would. The manager is told by email that there
 * is one, at most once while earlier ones are still unread.
 */
export async function mySendMessage(body: string): Promise<string | null> {
  const me = await staffOnly();
  if (!sql) return "unavailable";
  const text = body.trim();
  if (!text || text.length > MESSAGE_MAX) return "length";
  const recent = (await sql`
    SELECT count(*)::int AS n,
           count(*) FILTER (WHERE read_at IS NULL)::int AS unread
    FROM staff_messages
    WHERE staff_id = ${me.id} AND sender = 'staff' AND at > now() - interval '1 hour'`) as {
    n: number;
    unread: number;
  }[];
  if ((recent[0]?.n ?? 0) >= 30) return "too_many";
  await sql`INSERT INTO staff_messages (staff_id, sender, body) VALUES (${me.id}, 'staff', ${text})`;
  await audit(me.id, "staff", "message:send");
  if (!(recent[0]?.unread ?? 0)) await notifyManager("En besked", me.name, me.id);
  return null;
}

/** The manager's messages, marked as read when the employee opens the thread. */
export async function myMarkRead(): Promise<void> {
  const me = await staffOnly();
  if (!sql) return;
  await sql`
    UPDATE staff_messages SET read_at = now()
    WHERE staff_id = ${me.id} AND sender = 'admin' AND read_at IS NULL`;
}

/** Everything the clock holds about the employee, for them to keep. */
export async function myData(): Promise<Record<string, unknown>> {
  const me = await staffOnly();
  if (!sql) return {};
  const { pin_hash: _pin, pin_version: _version, ...profile } = me;
  void _pin;
  void _version;
  const shifts = (await sql`
    SELECT staff_id, date::text AS date, start_time, end_time, break_minutes, note, type_id, task
    FROM staff_shifts WHERE staff_id = ${me.id} ORDER BY date`) as Record<string, unknown>[];
  const requests = (await sql`
    SELECT id, staff_id, date::text AS date, event_kind, time, reason, status, decision_note,
           requested_at, decided_at
    FROM staff_requests WHERE staff_id = ${me.id} ORDER BY requested_at`) as Record<
    string,
    unknown
  >[];
  const messages = (await sql`
    SELECT id::text AS id, staff_id, sender, body, at, read_at FROM staff_messages
    WHERE staff_id = ${me.id} ORDER BY at, id`) as Record<string, unknown>[];
  const unavailable = (await sql`
    SELECT date::text AS date, start_time, end_time, created_at FROM staff_unavailable
    WHERE staff_id = ${me.id} ORDER BY date`) as Record<string, unknown>[];
  const rules = (await sql`
    SELECT id, staff_id, weekday, weeks, start_time, end_time, from_date::text AS from_date,
           until_date::text AS until_date, note, created_at
    FROM staff_availability_rules WHERE staff_id = ${me.id} ORDER BY created_at`) as Record<
    string,
    unknown
  >[];
  const swaps = (await sql`
    SELECT id, from_staff = ${me.id} AS offered_by_me, from_date::text AS from_date, from_start,
           from_end, to_date::text AS to_date, to_start, to_end, note, status, created_at,
           answered_at, decided_at
    FROM staff_swaps WHERE from_staff = ${me.id} OR to_staff = ${me.id}
    ORDER BY created_at`) as Record<string, unknown>[];
  const devices = (await sql`
    SELECT endpoint, created_at, last_sent_at FROM staff_push
    WHERE staff_id = ${me.id} ORDER BY created_at`) as Record<string, unknown>[];
  /* Open shifts the employee released or asked for; whoever else asked stays out. */
  const open = (await sql`
    SELECT id, owner_id = ${me.id} AS released_by_me, requested_by = ${me.id} AS asked_by_me,
           date::text AS date, start_time, end_time, break_minutes, note, status, created_at,
           requested_at, decided_at
    FROM staff_open_shifts WHERE owner_id = ${me.id} OR requested_by = ${me.id}
    ORDER BY created_at`) as Record<string, unknown>[];
  const reports = (await sql`
    SELECT id, staff_id, department_id, kind, body, status, reply, handled_by, created_at, updated_at
    FROM staff_reports WHERE staff_id = ${me.id} ORDER BY created_at`) as Record<string, unknown>[];
  const leads = (await sql`
    SELECT d.name, l.created_at FROM staff_department_leaders l
    JOIN staff_departments d ON d.id = l.department_id
    WHERE l.staff_id = ${me.id} ORDER BY d.name`) as Record<string, unknown>[];
  const rights = await leaderRights(me.id);
  const reminders = (await sql`
    SELECT kind, sent_at FROM staff_reminders WHERE staff_id = ${me.id} ORDER BY sent_at`) as Record<
    string,
    unknown
  >[];
  await audit(me.id, "staff", "data:download");
  return {
    exported_at: new Date().toISOString(),
    profile,
    reports: reports.map((row) => {
      const { staff_id: _staff, ...report } = reportRow(row);
      void _staff;
      return report;
    }),
    departments_led: leads.map((row) => ({ name: String(row.name), since: iso(row.created_at) })),
    /* What the panel lets them do as a leader (11 December 2026). */
    leader_rights: leads.length ? LEADER_RIGHTS.filter((right) => rights[right]) : [],
    /* The reminders sent to them in the last two weeks (11 December 2026). */
    reminders: reminders.map((row) => ({ kind: String(row.kind), sent_at: iso(row.sent_at) })),
    clock_events: await eventsFor(me.id),
    absence: await absencesFor(me.id),
    shifts: shifts.map(shiftRow),
    correction_requests: requests.map(requestRow),
    messages: messages.map(messageRow),
    days_cannot_work: unavailable.map((row) => ({
      date: String(row.date),
      from: row.start_time ? String(row.start_time) : null,
      to: row.end_time ? String(row.end_time) : null,
      marked_at: iso(row.created_at),
    })),
    cannot_work_repeating: rules.map((row) => {
      const { staff_id: _staff, ...rule } = availabilityRuleRow(row);
      void _staff;
      return { ...rule, created_at: iso(row.created_at) };
    }),
    shift_swaps: swaps.map((row) => ({
      id: String(row.id),
      offered_by_me: row.offered_by_me === true || row.offered_by_me === "t",
      shift: { date: String(row.from_date), start: row.from_start, end: row.from_end },
      in_return: row.to_date
        ? { date: String(row.to_date), start: row.to_start, end: row.to_end }
        : null,
      note: row.note ?? null,
      status: row.status,
      created_at: iso(row.created_at),
      answered_at: isoOrNull(row.answered_at),
      decided_at: isoOrNull(row.decided_at),
    })),
    calendar_link: await (async () => {
      const rows = (await sql`
        SELECT calendar_feed_on, calendar_feed_pin, calendar_feed_since, calendar_feed_read_at
        FROM staff WHERE id = ${me.id}`) as Record<string, unknown>[];
      const row = rows[0] ?? {};
      return {
        on:
          (row.calendar_feed_on === true || row.calendar_feed_on === "t") &&
          Number(row.calendar_feed_pin) === me.pin_version,
        made_at: isoOrNull(row.calendar_feed_since),
        last_fetched_at: isoOrNull(row.calendar_feed_read_at),
      };
    })(),
    pin_codes_by_email: (
      (await sql`
        SELECT created_at, expires_at, used_at, kind FROM staff_pin_codes
        WHERE staff_id = ${me.id} ORDER BY created_at`) as Record<string, unknown>[]
    ).map((row) => ({
      /* "invite" for the invitation's code, "pin" for one the employee asked for. */
      kind: String(row.kind ?? "pin"),
      asked_at: iso(row.created_at),
      valid_until: iso(row.expires_at),
      used_or_replaced_at: isoOrNull(row.used_at),
    })),
    notice_devices: devices.map((row) => ({
      push_service: new URL(String(row.endpoint)).hostname,
      added_at: iso(row.created_at),
      last_notice_at: isoOrNull(row.last_sent_at),
    })),
    open_shifts: open.map((row) => {
      const mine = row.released_by_me === true || row.released_by_me === "t";
      const asked = row.asked_by_me === true || row.asked_by_me === "t";
      return {
        id: String(row.id),
        released_by_me: mine,
        asked_for_by_me: asked,
        shift: {
          date: String(row.date),
          start: row.start_time,
          end: row.end_time,
          break_minutes: Number(row.break_minutes),
        },
        note: row.note ?? null,
        status: row.status,
        created_at: iso(row.created_at),
        asked_at: asked ? isoOrNull(row.requested_at) : null,
        decided_at: isoOrNull(row.decided_at),
      };
    }),
  };
}

/* ---- Notices to employees: email and push (30 November 2026) ----------- */

const PUSH_TITLE = {
  da: "Kestro stempelur",
  en: "Kestro time clock",
  fa: "حضور و غیاب Kestro",
} as const;

/*
 * Tells employees that something is waiting: an email if they gave an
 * address (and `email` is on), and a push to every phone they switched
 * notices on for under the PIN generation they have now. What is said is the
 * kind of thing and the tab it is on, never its content. Not exported: each
 * caller is a gated function that has already decided who is told.
 */
async function tellStaff(
  ids: (string | null | undefined)[],
  what: Notice,
  tab: "stempl" | "vagter" | "anmod" | "beskeder" | "leder" | "mangler",
  email = true,
): Promise<void> {
  if (!sql) return;
  for (const id of new Set(ids.filter((value): value is string => Boolean(value)))) {
    const rows = (await sql`
      SELECT email, active, pin_version, lang FROM staff WHERE id = ${id}`) as {
      email: string | null;
      active: boolean;
      pin_version: number;
      lang: string | null;
    }[];
    const person = rows[0];
    if (!person?.active) continue;
    const lang = staffLang(person.lang ?? undefined);
    const text = typeof what === "string" ? what : what[lang];
    if (email) await notifyEmployee(person.email, text, lang);
    await pushStaff(id, Number(person.pin_version), {
      kind: tab,
      title: PUSH_TITLE[lang],
      body: text,
      url: `/medarbejder#${tab}`,
    });
  }
}

/** Remembers the language the employee uses the clock in, for their notices. */
export async function staffRememberLang(lang: StaffLang): Promise<void> {
  const me = await staffOnly();
  if (me.lang === lang || !sql) return;
  await sql`UPDATE staff SET lang = ${lang} WHERE id = ${me.id}`;
}

async function pushStaff(staffId: string, version: number, message: PushMessage): Promise<number> {
  if (!sql || !pushPublicKey()) return 0;
  const targets = (await sql`
    SELECT endpoint, p256dh, auth, pin_version FROM staff_push WHERE staff_id = ${staffId}`) as {
    endpoint: string;
    p256dh: string;
    auth: string;
    pin_version: number;
  }[];
  let sent = 0;
  await Promise.all(
    targets.map(async (target) => {
      if (Number(target.pin_version) !== version) {
        await sql!`DELETE FROM staff_push WHERE endpoint = ${target.endpoint}`;
        return;
      }
      const result = await sendPush(target, message);
      if (result === "gone") {
        await sql!`DELETE FROM staff_push WHERE endpoint = ${target.endpoint}`;
      } else if (result === "sent") {
        sent += 1;
        await sql!`UPDATE staff_push SET last_sent_at = now() WHERE endpoint = ${target.endpoint}`;
      }
    }),
  );
  return sent;
}

/** The most phones one employee keeps notices on; the oldest goes first. */
const PUSH_DEVICES_MAX = 10;

/** This phone's subscription, made by the browser, kept for the employee signed in. */
export async function myPushSubscribe(target: PushTarget): Promise<string | null> {
  const me = await staffOnly();
  if (!sql) return "unavailable";
  if (!pushPublicKey()) return "off";
  if (!validTarget(target)) return "endpoint";
  const rows = (await sql`
    INSERT INTO staff_push (endpoint, staff_id, p256dh, auth, pin_version)
    VALUES (${target.endpoint}, ${me.id}, ${target.p256dh}, ${target.auth}, ${me.pin_version})
    ON CONFLICT (endpoint) DO UPDATE
      SET staff_id = EXCLUDED.staff_id, p256dh = EXCLUDED.p256dh, auth = EXCLUDED.auth,
          pin_version = EXCLUDED.pin_version,
          created_at = CASE WHEN staff_push.staff_id = EXCLUDED.staff_id
                            THEN staff_push.created_at ELSE now() END
    RETURNING (xmax = 0) AS added`) as { added: boolean | string }[];
  await sql`
    DELETE FROM staff_push WHERE staff_id = ${me.id} AND endpoint NOT IN (
      SELECT endpoint FROM staff_push WHERE staff_id = ${me.id}
      ORDER BY created_at DESC LIMIT ${PUSH_DEVICES_MAX})`;
  if (rows[0]?.added === true || rows[0]?.added === "t") {
    await audit(me.id, "staff", "push:on", { service: new URL(target.endpoint).hostname });
  }
  return null;
}

/** Notices off on this phone: its subscription is forgotten, only the employee's own. */
export async function myPushUnsubscribe(endpoint: string): Promise<void> {
  const me = await staffOnly();
  if (!sql) return;
  const rows = (await sql`
    DELETE FROM staff_push WHERE endpoint = ${endpoint} AND staff_id = ${me.id}
    RETURNING endpoint`) as unknown[];
  if (rows.length) await audit(me.id, "staff", "push:off");
}

/** A notice to the employee's own phones, to see that it arrives; five a minute at most. */
export async function myPushTest(): Promise<string | null> {
  const me = await staffOnly();
  if (!sql) return "unavailable";
  if (!pushPublicKey()) return "off";
  const recent = (await sql`
    SELECT count(*)::int AS n FROM staff_audit
    WHERE staff_id = ${me.id} AND action = 'push:test' AND at > now() - interval '1 minute'`) as {
    n: number;
  }[];
  if ((recent[0]?.n ?? 0) >= 5) return "too_many";
  await audit(me.id, "staff", "push:test");
  const sent = await pushStaff(me.id, me.pin_version, {
    kind: "test",
    title: PUSH_TITLE[me.lang],
    body: {
      da: "Notifikationer virker på denne telefon.",
      en: "Notifications work on this phone.",
      fa: "اعلان‌ها روی این گوشی کار می‌کنند.",
    }[me.lang],
    url: "/medarbejder#mig",
  });
  return sent ? null : "none";
}

/* ---- The calendar link ------------------------------------------------------ */

export type MyCalendarFeed = {
  on: boolean;
  /** It was on, and a new PIN or "Log ud på alle enheder" stopped it. */
  lapsed: boolean;
  /** The link's key, for the page to build the address from; null when off. */
  token: string | null;
  since: string | null;
  /** When a calendar last fetched the shifts with it. */
  readAt: string | null;
};

/** Whether the signed-in employee's calendar link is on, and its key. */
export async function myCalendarFeed(): Promise<MyCalendarFeed> {
  const me = await staffOnly();
  if (!sql) return { on: false, lapsed: false, token: null, since: null, readAt: null };
  const rows = (await sql`
    SELECT calendar_feed_gen, calendar_feed_on, calendar_feed_pin, calendar_feed_since,
           calendar_feed_read_at
    FROM staff WHERE id = ${me.id}`) as Record<string, unknown>[];
  const row = rows[0] ?? {};
  const switched = row.calendar_feed_on === true || row.calendar_feed_on === "t";
  const current = switched && Number(row.calendar_feed_pin) === me.pin_version;
  const token = current
    ? calendarFeedToken(me.id, me.pin_version, Number(row.calendar_feed_gen))
    : "";
  return {
    on: current && !!token,
    lapsed: switched && !current,
    token: token || null,
    since: isoOrNull(row.calendar_feed_since),
    readAt: isoOrNull(row.calendar_feed_read_at),
  };
}

/**
 * "on" makes the link (or keeps the one there is), "new" replaces it, "off"
 * stops it. A replaced or stopped link never works again: the generation
 * only goes up.
 */
export async function mySetCalendarFeed(op: "on" | "new" | "off"): Promise<void> {
  const me = await staffOnly();
  if (!sql) return;
  if (op === "off") {
    await sql`
      UPDATE staff SET calendar_feed_on = false, calendar_feed_gen = calendar_feed_gen + 1,
        calendar_feed_since = NULL, calendar_feed_read_at = NULL
      WHERE id = ${me.id}`;
  } else if (op === "new") {
    await sql`
      UPDATE staff SET calendar_feed_on = true, calendar_feed_gen = calendar_feed_gen + 1,
        calendar_feed_pin = pin_version, calendar_feed_since = now(), calendar_feed_read_at = NULL
      WHERE id = ${me.id}`;
  } else {
    await sql`
      UPDATE staff SET calendar_feed_on = true, calendar_feed_gen = calendar_feed_gen + 1,
        calendar_feed_pin = pin_version, calendar_feed_since = now(), calendar_feed_read_at = NULL
      WHERE id = ${me.id}
        AND (NOT calendar_feed_on OR calendar_feed_pin IS DISTINCT FROM pin_version)`;
  }
  await audit(me.id, "staff", `calendar:${op}`);
}

export type FeedShift = {
  date: string;
  start: string;
  end: string;
  break: number;
  note: string | null;
  type: string | null;
  task: string | null;
};

/**
 * What a calendar app gets with an employee's link: their own sent shifts
 * from eight weeks back, and nothing else. A shift added appears, one
 * removed disappears, on the calendar's next fetch.
 */
export async function feedShifts(
  token: string,
): Promise<{ number: number; lang: StaffLang; shifts: FeedShift[] }> {
  const owner = await feedOnly(token);
  if (!sql) return { number: owner.number, lang: owner.lang, shifts: [] };
  const from = addDays(localDate(new Date()), -56);
  const rows = (await sql`
    SELECT s.date::text AS date, s.start_time, s.end_time, s.break_minutes, s.note, s.task,
           t.name AS type
    FROM staff_shifts s LEFT JOIN staff_shift_types t ON t.id = s.type_id
    WHERE s.staff_id = ${owner.id} AND s.date >= ${from}::date
    ORDER BY s.date`) as Record<string, unknown>[];
  /* That it is fetched is what shows the employee it works; the time is all
     that is kept, at most every five minutes. */
  await sql`
    UPDATE staff SET calendar_feed_read_at = now()
    WHERE id = ${owner.id}
      AND (calendar_feed_read_at IS NULL OR calendar_feed_read_at < now() - interval '5 minutes')`;
  return {
    number: owner.number,
    /* The language the employee's clock shows, for the calendar's words. */
    lang: owner.lang,
    shifts: rows.map((row) => ({
      date: String(row.date),
      start: String(row.start_time),
      end: String(row.end_time),
      break: Number(row.break_minutes ?? 0),
      note: (row.note as string | null) ?? null,
      type: (row.type as string | null) ?? null,
      task: (row.task as string | null) ?? null,
    })),
  };
}

/* ---- The manager's side ---- */

export type WeekPlan = {
  staff: StaffMember[];
  /** The plan as the manager is making it: the sent shifts with unsent changes on top. */
  shifts: PlannedShift[];
  /** "staffId:date" for every day of the week with a change not yet sent. */
  changed: string[];
  /** Unsent changes in all weeks, for the button that sends them. */
  pending: number;
  /** Approved and asked-for leave touching the week. */
  absences: AbsenceRecord[];
  /** Times in the week an employee said they cannot work, from a day marked or a rule. */
  unavailable: (Unavailability & { staff_id: string; repeating: boolean })[];
  /** The six days before the Monday as planned: for the rest and seventh-day warnings. */
  before: PlannedShift[];
  locked: boolean;
};

type Draft = { staff_id: string; date: string; shift: PlannedShift | null };

async function draftsBetween(from: string, to: string): Promise<Draft[]> {
  if (!sql) return [];
  const rows = (await sql`
    SELECT staff_id, date::text AS date, start_time, end_time, break_minutes, note, type_id, task, remove
    FROM staff_shift_drafts WHERE date BETWEEN ${from}::date AND ${to}::date`) as Record<
    string,
    unknown
  >[];
  return rows.map((row) => ({
    staff_id: String(row.staff_id),
    date: String(row.date),
    shift: row.remove === true || row.remove === "t" ? null : shiftRow(row),
  }));
}

/** The plan as the manager sees it: what was sent, with what was changed since. */
async function plannedBetween(
  from: string,
  to: string,
): Promise<{ shifts: PlannedShift[]; changed: string[] }> {
  const key = (staffId: string, date: string) => `${staffId}:${date}`;
  const byKey = new Map(
    (await shiftsBetween(from, to)).map((shift) => [key(shift.staff_id, shift.date), shift]),
  );
  const drafts = await draftsBetween(from, to);
  for (const draft of drafts) {
    if (draft.shift) byKey.set(key(draft.staff_id, draft.date), draft.shift);
    else byKey.delete(key(draft.staff_id, draft.date));
  }
  return {
    shifts: [...byKey.values()].sort((a, b) => a.date.localeCompare(b.date)),
    changed: drafts.map((draft) => key(draft.staff_id, draft.date)),
  };
}

/*
 * A change to the plan is a draft until the manager sends it (29 November
 * 2026), as the large planning tools publish a schedule: the employees, the
 * clock and the rules read the sent plan; the manager plans on top of it; and
 * "Send til medarbejderne" makes every change live at once and tells each
 * employee whose days changed. A draft that ends up equal to the sent shift
 * is no change, and is dropped.
 */
async function draftShift(
  staffId: string,
  date: string,
  shift: (DayPlan & { note: string | null; type_id: string | null; task: string | null }) | null,
): Promise<void> {
  if (!sql) return;
  if (!shift) {
    const live = (await sql`
      SELECT 1 FROM staff_shifts WHERE staff_id = ${staffId} AND date = ${date}::date`) as unknown[];
    if (live.length) {
      await sql`
        INSERT INTO staff_shift_drafts (staff_id, date, remove) VALUES (${staffId}, ${date}::date, true)
        ON CONFLICT (staff_id, date) DO UPDATE SET remove = true, start_time = NULL,
          end_time = NULL, break_minutes = 0, note = NULL, type_id = NULL, task = NULL,
          updated_at = now()`;
    } else {
      await sql`DELETE FROM staff_shift_drafts WHERE staff_id = ${staffId} AND date = ${date}::date`;
    }
    return;
  }
  await sql`
    INSERT INTO staff_shift_drafts
      (staff_id, date, start_time, end_time, break_minutes, note, type_id, task, remove)
    VALUES (${staffId}, ${date}::date, ${shift.start}, ${shift.end}, ${shift.break}, ${shift.note},
            ${shift.type_id}, ${shift.task}, false)
    ON CONFLICT (staff_id, date) DO UPDATE SET
      start_time = EXCLUDED.start_time, end_time = EXCLUDED.end_time,
      break_minutes = EXCLUDED.break_minutes, note = EXCLUDED.note, type_id = EXCLUDED.type_id,
      task = EXCLUDED.task, remove = false, updated_at = now()`;
  await sql`
    DELETE FROM staff_shift_drafts d USING staff_shifts s
    WHERE d.staff_id = ${staffId} AND d.date = ${date}::date
      AND s.staff_id = d.staff_id AND s.date = d.date AND NOT d.remove
      AND s.start_time = d.start_time AND s.end_time = d.end_time
      AND s.break_minutes = d.break_minutes AND s.note IS NOT DISTINCT FROM d.note
      AND s.type_id IS NOT DISTINCT FROM d.type_id AND s.task IS NOT DISTINCT FROM d.task`;
}

/** The week from a Monday: who is employed, what is planned, and what the warnings need. */
export async function adminWeekPlan(monday: string): Promise<WeekPlan> {
  await adminOnly("the shift plan");
  if (!sql) {
    return {
      staff: [],
      shifts: [],
      changed: [],
      pending: 0,
      absences: [],
      unavailable: [],
      before: [],
      locked: false,
    };
  }
  await ensureSchema();
  const sunday = addDays(monday, 6);
  /* Seven reads, none waiting on another: one wave (11 December 2026; the
     manager's most used screen ran them one after another until then). */
  const [staffRows, { shifts, changed }, pending, absences, marks, earlier, locked] =
    await Promise.all([
      rowsOf(sql`
        SELECT ${STAFF_COLUMNS} FROM staff
        WHERE active AND started_on <= ${sunday}::date
          AND (ended_on IS NULL OR ended_on >= ${monday}::date)
        ORDER BY name`),
      plannedBetween(monday, sunday),
      rowsOf<{ n: number }>(sql`SELECT count(*)::int AS n FROM staff_shift_drafts`),
      rowsOf(sql`
        SELECT id, staff_id, kind, from_date::text AS from_date, to_date::text AS to_date,
               half_day, note, status, requested_at, requested_by, decided_at, decision_note
        FROM staff_absence WHERE status IN ('approved', 'requested')
          AND from_date <= ${sunday}::date AND to_date >= ${monday}::date`),
      availabilityOf(null, monday, sunday),
      plannedBetween(addDays(monday, -6), addDays(monday, -1)),
      touchesLocked(monday, sunday),
    ]);
  const unavailable = [
    ...new Set([...marks.days, ...marks.rules].map((item) => item.staff_id)),
  ].flatMap((staffId) =>
    unavailableBetween(
      monday,
      sunday,
      marks.days.filter((item) => item.staff_id === staffId),
      marks.rules.filter((item) => item.staff_id === staffId),
    ).map((item) => ({ ...item, staff_id: staffId })),
  );
  return {
    staff: staffRows.map((row) => publicStaff(staffRow(row))),
    shifts,
    changed,
    pending: Number(pending[0]?.n ?? 0),
    absences: absences.map(absenceRow),
    unavailable,
    before: earlier.shifts,
    locked,
  };
}

/**
 * The employees a week-wide action touches: everyone, or one department's
 * when the plan is filtered to it. "Kopiér forrige uge" with Klargøring on
 * screen copied every department once; the manager meant the one they saw.
 */
async function inScope(department: string | null): Promise<(staffId: string) => boolean> {
  if (!department || !sql) return () => true;
  const rows = (await sql`
    SELECT id FROM staff WHERE department_id = ${department}`) as { id: string }[];
  const ids = new Set(rows.map((row) => row.id));
  return (staffId) => ids.has(staffId);
}

/** A shift type's id if it exists, else null: a shift keeps no dangling type. */
async function knownType(typeId: string | null): Promise<string | null> {
  if (!typeId || !sql) return null;
  const rows = (await sql`SELECT id FROM staff_shift_types WHERE id = ${typeId}`) as {
    id: string;
  }[];
  return rows[0]?.id ?? null;
}

/** One shift set, changed or (with null) removed, as a draft. */
export async function adminSetShift(
  staffId: string,
  date: string,
  plan: DayPlan | null,
  note: string | null,
  typeId: string | null = null,
  task: string | null = null,
): Promise<string | null> {
  await adminOnly("planning a shift");
  if (!sql) return "unavailable";
  await ensureSchema();
  if (!isIsoDate(date)) return "date";
  if (await touchesLocked(date, date)) return "locked";
  const person = (await sql`SELECT 1 FROM staff WHERE id = ${staffId} AND active`) as unknown[];
  if (!person.length) return "staff";
  if (plan) {
    if (!validShift(plan)) return "shift";
    if (note && note.length > 120) return "note";
    if (task && task.length > TASK_MAX) return "task";
  }
  await draftShift(
    staffId,
    date,
    plan
      ? { ...plan, note: note || null, type_id: await knownType(typeId), task: task || null }
      : null,
  );
  await audit(
    staffId,
    "admin",
    plan ? "shift:set" : "shift:remove",
    plan ? { date, start: plan.start, end: plan.end } : { date },
  );
  return null;
}

/*
 * A week filled in one go: from each employee's fixed week (holidays left
 * out), or as a copy of the week before. Days already planned are kept.
 */
export async function adminFillWeek(
  monday: string,
  from: "schedule" | "previous",
  department: string | null = null,
): Promise<{ added: number } | { error: string }> {
  await adminOnly("filling the shift plan");
  if (!sql) return { error: "unavailable" };
  await ensureSchema();
  if (!isIsoDate(monday) || weekStart(monday) !== monday) return { error: "date" };
  const sunday = addDays(monday, 6);
  if (await touchesLocked(monday, sunday)) return { error: "locked" };
  const plan = await adminWeekPlan(monday);
  const existing = new Set(plan.shifts.map((shift) => `${shift.staff_id}:${shift.date}`));
  const wanted: PlannedShift[] = [];
  if (from === "previous") {
    for (const shift of (await plannedBetween(addDays(monday, -7), addDays(monday, -1))).shifts) {
      const person = plan.staff.find((person) => person.id === shift.staff_id);
      const date = addDays(shift.date, 7);
      if (!person || date < person.started_on || (person.ended_on && date > person.ended_on))
        continue;
      wanted.push({ ...shift, date });
    }
  } else {
    for (const person of plan.staff) {
      if (!person.schedule) continue;
      for (let index = 0; index < 7; index += 1) {
        const date = addDays(monday, index);
        const day = person.schedule[String(index + 1) as keyof Schedule];
        if (!day || holidayName(date, person.country)) continue;
        if (date < person.started_on || (person.ended_on && date > person.ended_on)) continue;
        wanted.push({ ...day, staff_id: person.id, date, note: null, type_id: null, task: null });
      }
    }
  }
  const scoped = await inScope(department);
  let added = 0;
  for (const shift of wanted) {
    if (!scoped(shift.staff_id) || existing.has(`${shift.staff_id}:${shift.date}`)) continue;
    await draftShift(shift.staff_id, shift.date, shift);
    added += 1;
  }
  await audit(null, "admin", "shift:fill", { week: monday, from, added });
  return { added };
}

export async function adminClearWeek(
  monday: string,
  department: string | null = null,
): Promise<string | null> {
  await adminOnly("clearing the shift plan");
  if (!sql) return "unavailable";
  await ensureSchema();
  if (!isIsoDate(monday) || weekStart(monday) !== monday) return "date";
  const sunday = addDays(monday, 6);
  if (await touchesLocked(monday, sunday)) return "locked";
  const scoped = await inScope(department);
  for (const shift of (await plannedBetween(monday, sunday)).shifts) {
    if (scoped(shift.staff_id)) await draftShift(shift.staff_id, shift.date, null);
  }
  await audit(null, "admin", "shift:clear", { week: monday, department });
  return null;
}

/** Every unsent change made live, and every employee whose days changed told so. */
export async function adminPublishPlan(): Promise<{ sent: number; people: number }> {
  await adminOnly("sending the shift plan");
  if (!sql) return { sent: 0, people: 0 };
  await ensureSchema();
  return publishDrafts(null, "admin");
}

/**
 * The drafts made live: all of them for the panel, a leader's people's for
 * a leader (11 December 2026). Not exported: each caller has its own gate.
 */
async function publishDrafts(
  only: string[] | null,
  actor: string,
): Promise<{ sent: number; people: number }> {
  if (!sql) return { sent: 0, people: 0 };
  if (only && !only.length) return { sent: 0, people: 0 };
  /* DELETE RETURNING claims the rows being sent. A concurrent planner edit
     waits for that row's delete, then inserts its newer draft, which this
     publish cannot delete. All live changes and their markers commit at
     once; a month locked after drafting keeps both its sent plan and draft.
     Month lock/unlock uses this same transaction lock. The guarded write is
     a separate read-committed statement, so a lock committed while this
     request waited is visible before any draft is claimed. */
  const results = (await sql.transaction(
    [
      sql`SELECT pg_advisory_xact_lock(hashtext(${PLAN_MONTH_LOCK}))`,
      sql`
    WITH claimed AS (
      DELETE FROM staff_shift_drafts d
      WHERE (${only}::text[] IS NULL OR d.staff_id = ANY(${only}::text[])) AND NOT EXISTS (
        SELECT 1 FROM staff_month_locks l WHERE l.month = to_char(d.date, 'YYYY-MM')
      )
      RETURNING staff_id, date, start_time, end_time, break_minutes, note, type_id, task, remove
    ), eligible AS (
      SELECT * FROM claimed
    ), removed AS (
      DELETE FROM staff_shifts s USING eligible e
      WHERE e.remove AND s.staff_id = e.staff_id AND s.date = e.date
      RETURNING s.staff_id
    ), saved AS (
      INSERT INTO staff_shifts
        (staff_id, date, start_time, end_time, break_minutes, note, type_id, task)
      SELECT staff_id, date, start_time, end_time, break_minutes, note, type_id, task
      FROM eligible WHERE NOT remove
      ON CONFLICT (staff_id, date) DO UPDATE SET
        start_time = EXCLUDED.start_time, end_time = EXCLUDED.end_time,
        break_minutes = EXCLUDED.break_minutes, note = EXCLUDED.note,
        type_id = EXCLUDED.type_id, task = EXCLUDED.task, updated_at = now()
      RETURNING staff_id
    ), marked AS (
      UPDATE staff SET plan_changed_at = now()
      WHERE id IN (SELECT staff_id FROM eligible)
      RETURNING id
    )
    SELECT staff_id FROM eligible`,
    ],
    { isolationLevel: "ReadCommitted" },
  )) as unknown[][];
  const sentRows = results[1] as { staff_id: string }[];
  const people = new Set(sentRows.map((row) => row.staff_id));
  const sent = sentRows.length;
  await tellStaff(
    [...people],
    { da: "Din vagtplan er opdateret", en: "Your shift plan has been updated", fa: "برنامه‌ی شیفت شما به‌روز شد" },
    "vagter",
  );
  await audit(null, actor, "shift:publish", { sent, people: people.size });
  return { sent, people: people.size };
}

/** Every unsent date and employee, so the global publish/discard scope can be reviewed. */
export async function adminPlanDraftReview(): Promise<
  {
    staff_id: string;
    name: string;
    date: string;
    removed: boolean;
    start: string | null;
    end: string | null;
  }[]
> {
  await adminOnly("reviewing unsent plan changes");
  if (!sql) return [];
  await ensureSchema();
  const rows = (await sql`
    SELECT d.staff_id, s.name, d.date::text AS date, d.remove, d.start_time, d.end_time
    FROM staff_shift_drafts d JOIN staff s ON s.id = d.staff_id
    ORDER BY d.date, s.name, d.staff_id`) as Record<string, unknown>[];
  return rows.map((row) => ({
    staff_id: String(row.staff_id),
    name: String(row.name),
    date: String(row.date),
    removed: row.remove === true || row.remove === "t",
    start: (row.start_time as string | null) ?? null,
    end: (row.end_time as string | null) ?? null,
  }));
}

/** Every unsent change thrown away: the plan is what the employees have. */
export async function adminDiscardPlan(): Promise<number> {
  await adminOnly("discarding plan changes");
  if (!sql) return 0;
  await ensureSchema();
  const rows = (await sql`DELETE FROM staff_shift_drafts RETURNING date`) as unknown[];
  await audit(null, "admin", "shift:discard", { changes: rows.length });
  return rows.length;
}

export type RequestWithName = CorrectionRequest & { name: string };

/** Correction requests: the open ones first, then the last thirty decided. */
export async function adminRequests(staffId?: string): Promise<RequestWithName[]> {
  await adminOnly("the correction requests");
  if (!sql) return [];
  await ensureSchema();
  const rows = (
    staffId
      ? await sql`
          SELECT r.id, r.staff_id, r.date::text AS date, r.event_kind, r.time, r.reason, r.status,
                 r.decision_note, r.requested_at, r.decided_at, s.name
          FROM staff_requests r JOIN staff s ON s.id = r.staff_id
          WHERE r.staff_id = ${staffId}
          ORDER BY (r.status = 'requested') DESC, r.requested_at DESC LIMIT 40`
      : await sql`
          SELECT r.id, r.staff_id, r.date::text AS date, r.event_kind, r.time, r.reason, r.status,
                 r.decision_note, r.requested_at, r.decided_at, s.name
          FROM staff_requests r JOIN staff s ON s.id = r.staff_id
          ORDER BY (r.status = 'requested') DESC, r.requested_at DESC LIMIT 60`
  ) as Record<string, unknown>[];
  return rows.map((row) => ({ ...requestRow(row), name: String(row.name) }));
}

/*
 * Approving writes the manager's entry at the time asked for, with the
 * employee's reason, exactly as a correction typed in the panel does.
 */
export async function adminDecideRequest(
  requestId: string,
  approve: boolean,
  note: string,
): Promise<{ staffId: string } | { error: string }> {
  await adminOnly("deciding on a correction");
  return decideRequest(requestId, approve, note, "admin");
}

/** A correction decided, by the panel or a leader: the same entry is written. */
async function decideRequest(
  requestId: string,
  approve: boolean,
  note: string,
  actor: string,
): Promise<{ staffId: string } | { error: string }> {
  if (!sql) return { error: "unavailable" };
  const found = (await sql`
    SELECT r.id, r.staff_id, r.date::text AS date, r.event_kind, r.time, r.reason, r.status,
           r.decision_note, r.requested_at, r.decided_at, s.email
    FROM staff_requests r JOIN staff s ON s.id = r.staff_id
    WHERE r.id = ${requestId} AND r.status = 'requested'`) as Record<string, unknown>[];
  if (!found[0]) return { error: "request" };
  const request = requestRow(found[0]);
  if (await touchesLocked(request.date, request.date)) return { error: "locked" };
  const at = approve ? copenhagenInstant(request.date, request.time) : null;
  if (approve && !at) return { error: "time" };
  /* The pending row is the claim: only one manager/leader can change its
     status, and only that successful claim can write the correction. */
  const decided = (await sql`
    WITH claimed AS (
      UPDATE staff_requests SET status = ${approve ? "approved" : "rejected"},
        decided_at = now(), decision_note = ${note.trim() || null}
      WHERE id = ${requestId} AND status = 'requested'
        AND NOT EXISTS (
          SELECT 1 FROM staff_month_locks WHERE month = to_char(staff_requests.date, 'YYYY-MM')
        )
      RETURNING staff_id, event_kind, reason
    ), written AS (
      INSERT INTO staff_events (staff_id, kind, at, source, note)
      SELECT staff_id, event_kind, ${at?.toISOString() ?? null}::timestamptz, 'admin',
        'Anmodet af medarbejder: ' || reason
      FROM claimed WHERE ${approve}
      RETURNING id
    )
    SELECT staff_id FROM claimed`) as { staff_id: string }[];
  if (!decided.length) {
    return { error: (await touchesLocked(request.date, request.date)) ? "locked" : "request" };
  }
  await audit(request.staff_id, actor, approve ? "request:approve" : "request:reject", {
    id: requestId,
    date: request.date,
    kind: request.event_kind,
    time: request.time,
  });
  await tellStaff(
    [request.staff_id],
    approve
      ? { da: "Din rettelse er godkendt", en: "Your correction is approved", fa: "درخواست اصلاح شما تأیید شد" }
      : { da: "Din rettelse er afvist", en: "Your correction is declined", fa: "درخواست اصلاح شما رد شد" },
    "anmod",
  );
  return { staffId: request.staff_id };
}

export type Thread = {
  staff_id: string;
  name: string;
  last_at: string;
  last_sender: "staff" | "admin";
  /** The newest message's first words, for the list (13 December 2026). */
  last_body: string;
  unread: number;
};

/** One line per employee who has written or been written to: newest first. */
export async function adminThreads(): Promise<Thread[]> {
  await adminOnly("the staff messages");
  if (!sql) return [];
  await ensureSchema();
  const rows = (await sql`
    SELECT m.staff_id, s.name, max(m.at) AS last_at,
           (array_agg(m.sender ORDER BY m.at DESC, m.id DESC))[1] AS last_sender,
           left((array_agg(m.body ORDER BY m.at DESC, m.id DESC))[1], 140) AS last_body,
           count(*) FILTER (WHERE m.sender = 'staff' AND m.read_at IS NULL)::int AS unread
    FROM staff_messages m JOIN staff s ON s.id = m.staff_id
    GROUP BY m.staff_id, s.name
    ORDER BY count(*) FILTER (WHERE m.sender = 'staff' AND m.read_at IS NULL) > 0 DESC,
             max(m.at) DESC`) as Record<string, unknown>[];
  return rows.map((row) => ({
    staff_id: String(row.staff_id),
    name: String(row.name),
    last_at: iso(row.last_at),
    last_sender: row.last_sender === "admin" ? "admin" : "staff",
    last_body: String(row.last_body ?? ""),
    unread: Number(row.unread),
  }));
}

/** An employee's thread for the manager. Reading a profile changes no unread state. */
export async function adminMessages(staffId: string): Promise<StaffMessage[]> {
  await adminOnly("an employee's messages");
  if (!sql) return [];
  await ensureSchema();
  const rows = (await sql`
    SELECT * FROM (
      SELECT id::text AS id, staff_id, sender, body, at, read_at FROM staff_messages
      WHERE staff_id = ${staffId} ORDER BY at DESC, id DESC LIMIT 100
    ) AS recent ORDER BY at, id`) as Record<string, unknown>[];
  return rows.map(messageRow);
}

/** Only the employee messages actually shown and acknowledged by the manager are marked read. */
export async function adminReadMessages(staffId: string, messageIds: string[]): Promise<number> {
  await adminOnly("marking an employee's messages read");
  if (!sql) return 0;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(staffId)) return 0;
  if (!messageIds.length || messageIds.length > 100) return 0;
  if (
    messageIds.some(
      (id) => !/^[1-9]\d{0,18}$/.test(id) || (id.length === 19 && id > "9223372036854775807"),
    )
  )
    return 0;
  await ensureSchema();
  const ids = [...new Set(messageIds)];
  const rows = (await sql`
    UPDATE staff_messages SET read_at = now()
    WHERE staff_id = ${staffId} AND sender = 'staff' AND read_at IS NULL
      AND id = ANY(${ids}::bigint[])
    RETURNING id`) as unknown[];
  return rows.length;
}

export async function adminSendMessage(staffId: string, body: string): Promise<string | null> {
  await adminOnly("writing to an employee");
  if (!sql) return "unavailable";
  const text = body.trim();
  if (!text || text.length > MESSAGE_MAX) return "length";
  const rows = (await sql`
    INSERT INTO staff_messages (staff_id, sender, body)
    SELECT ${staffId}, 'admin', ${text} WHERE EXISTS (SELECT 1 FROM staff WHERE id = ${staffId})
    RETURNING id`) as unknown[];
  if (!rows.length) return "staff";
  await audit(staffId, "admin", "message:send");
  await tellStaff(
    [staffId],
    { da: "Du har en ny besked fra din leder", en: "You have a new message from your manager", fa: "پیام تازه‌ای از مدیرتان دارید" },
    "beskeder",
  );
  return null;
}

export async function adminLockedMonths(): Promise<{ month: string; locked_at: string }[]> {
  await adminOnly("the locked months");
  if (!sql) return [];
  await ensureSchema();
  const rows = (await sql`
    SELECT month, locked_at FROM staff_month_locks ORDER BY month DESC`) as Record<
    string,
    unknown
  >[];
  return rows.map((row) => ({ month: String(row.month), locked_at: iso(row.locked_at) }));
}

/** Approves a month that is over for payroll, and locks it. */
export async function adminLockMonth(month: string): Promise<string | null> {
  await adminOnly("locking a month");
  if (!sql) return "unavailable";
  await ensureSchema();
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) return "month";
  if (month >= localDate(new Date()).slice(0, 7)) return "not_over";
  /* A month with an unanswered correction or leave request is not locked
     (13 December 2026): the lock refused the correction once it was
     approved, so the employee's day stayed wrong for payroll. */
  const [open] = (await sql`
    SELECT
      (SELECT count(*) FROM staff_requests
        WHERE status = 'requested' AND to_char(date, 'YYYY-MM') = ${month})::int
      + (SELECT count(*) FROM staff_absence
        WHERE status = 'requested'
          AND to_char(from_date, 'YYYY-MM') <= ${month}
          AND to_char(to_date, 'YYYY-MM') >= ${month})::int AS n`) as { n: number }[];
  if (Number(open?.n ?? 0) > 0) return "open_requests";
  await sql.transaction(
    [
      sql`SELECT pg_advisory_xact_lock(hashtext(${PLAN_MONTH_LOCK}))`,
      sql`INSERT INTO staff_month_locks (month) VALUES (${month}) ON CONFLICT (month) DO NOTHING`,
    ],
    { isolationLevel: "ReadCommitted" },
  );
  await audit(null, "admin", "month:lock", { month });
  return null;
}

export async function adminUnlockMonth(month: string, reason: string): Promise<string | null> {
  await adminOnly("opening a month");
  if (!sql) return "unavailable";
  /* A word is not a reason: payroll reads why an approved month changed. */
  if (reason.trim().length < 3 || reason.length > 300) return "reason";
  const results = (await sql.transaction(
    [
      sql`SELECT pg_advisory_xact_lock(hashtext(${PLAN_MONTH_LOCK}))`,
      sql`DELETE FROM staff_month_locks WHERE month = ${month} RETURNING month`,
    ],
    { isolationLevel: "ReadCommitted" },
  )) as unknown[][];
  const rows = results[1];
  if (!rows.length) return "month";
  await audit(null, "admin", "month:unlock", { month, reason: reason.trim() });
  return null;
}

/** Holiday days carried over or corrected, added to the computed balance. */
export async function adminSetHolidayAdjustment(staffId: string, days: number): Promise<boolean> {
  await adminOnly("correcting a holiday balance");
  if (!sql) return false;
  if (!Number.isFinite(days) || days < -60 || days > 60) return false;
  const value = Math.round(days * 100) / 100;
  const rows = (await sql`
    UPDATE staff SET holiday_adjustment = ${value} WHERE id = ${staffId} RETURNING id`) as unknown[];
  if (rows.length) await audit(staffId, "admin", "holiday:adjust", { days: value });
  return rows.length > 0;
}

/** Open requests and unread messages per employee, for the directory. */
export async function adminWaiting(): Promise<
  Record<string, { requests: number; absences: number; unread: number }>
> {
  await adminOnly("what is waiting");
  if (!sql) return {};
  await ensureSchema();
  const rows = (await sql`
    SELECT s.id,
      (SELECT count(*) FROM staff_requests r WHERE r.staff_id = s.id AND r.status = 'requested')::int AS requests,
      (SELECT count(*) FROM staff_absence a WHERE a.staff_id = s.id AND a.status = 'requested')::int AS absences,
      (SELECT count(*) FROM staff_messages m WHERE m.staff_id = s.id AND m.sender = 'staff' AND m.read_at IS NULL)::int AS unread
    FROM staff s`) as { id: string; requests: number; absences: number; unread: number }[];
  return Object.fromEntries(
    rows.map((row) => [
      row.id,
      {
        requests: Number(row.requests),
        absences: Number(row.absences),
        unread: Number(row.unread),
      },
    ]),
  );
}

/**
 * Holiday left per active employee this holiday year (13 December 2026), so
 * a leave request is answered with the balance in view. The board reads only
 * recent absence; this reads the whole holiday year's approved holiday.
 */
export async function adminHolidayLeft(): Promise<Record<string, number>> {
  await adminOnly("the holiday balances");
  if (!sql) return {};
  await ensureSchema();
  const today = localDate(new Date());
  const { start } = holidayYear(today);
  const [staffRows, absenceRows] = await Promise.all([
    rowsOf(sql`SELECT ${STAFF_COLUMNS} FROM staff WHERE active`),
    rowsOf(sql`
      SELECT id, staff_id, kind, from_date::text AS from_date, to_date::text AS to_date, half_day,
             note, status, requested_at, requested_by, decided_at, decision_note
      FROM staff_absence
      WHERE kind = 'ferie' AND status = 'approved' AND to_date >= ${start}`),
  ]);
  const absences = absenceRows.map(absenceRow);
  const left: Record<string, number> = {};
  for (const row of staffRows) {
    const staff = staffRow(row);
    const balance = holidayBalance(
      staff,
      absences.filter((item) => item.staff_id === staff.id),
      today,
      staff.holiday_adjustment,
    );
    if (balance) left[staff.id] = balance.left;
  }
  return left;
}

/* ---- Shift types: planned with one tap (29 November 2026) ---- */

/** The colours a shift type can carry on the plan; the screens map each to a tint. */
export const SHIFT_COLORS = ["blue", "green", "amber", "violet", "rose", "teal"] as const;
export type ShiftColor = (typeof SHIFT_COLORS)[number];
const shiftColor = (value: unknown): ShiftColor =>
  SHIFT_COLORS.includes(value as ShiftColor) ? (value as ShiftColor) : "blue";

export type ShiftType = { id: string; name: string; color: ShiftColor } & DayPlan;

export async function adminShiftTypes(): Promise<ShiftType[]> {
  await adminOnly("the shift types");
  if (!sql) return [];
  await ensureSchema();
  const rows = (await sql`
    SELECT id, name, start_time, end_time, break_minutes, color FROM staff_shift_types
    ORDER BY start_time, name`) as Record<string, unknown>[];
  return rows.map((row) => ({
    id: String(row.id),
    name: String(row.name),
    color: shiftColor(row.color),
    start: String(row.start_time),
    end: String(row.end_time),
    break: Number(row.break_minutes ?? 0),
  }));
}

export async function adminSaveShiftType(input: {
  name: string;
  start: string;
  end: string;
  break: number;
  color?: string;
}): Promise<string | null> {
  await adminOnly("saving a shift type");
  if (!sql) return "unavailable";
  await ensureSchema();
  const name = input.name.trim();
  if (!name || name.length > 30) return "type";
  if (!validShift({ start: input.start, end: input.end, break: input.break })) return "type";
  const count = (await sql`SELECT count(*)::int AS n FROM staff_shift_types`) as { n: number }[];
  if ((count[0]?.n ?? 0) >= 12) return "type";
  await sql`
    INSERT INTO staff_shift_types (id, name, start_time, end_time, break_minutes, color)
    VALUES (${randomUUID()}, ${name}, ${input.start}, ${input.end}, ${input.break},
            ${shiftColor(input.color)})`;
  await audit(null, "admin", "shift-type:add", { name, start: input.start, end: input.end });
  return null;
}

export async function adminDeleteShiftType(id: string): Promise<boolean> {
  await adminOnly("deleting a shift type");
  if (!sql) return false;
  const rows = (await sql`
    DELETE FROM staff_shift_types WHERE id = ${id} RETURNING name`) as { name: string }[];
  if (rows.length) await audit(null, "admin", "shift-type:delete", { name: rows[0].name });
  return rows.length > 0;
}

/** This week's plan again for the next one to eight weeks; planned days are kept. */
export async function adminRepeatWeek(
  monday: string,
  weeks: number,
  department: string | null = null,
): Promise<{ added: number } | { error: string }> {
  await adminOnly("repeating the shift plan");
  if (!sql) return { error: "unavailable" };
  await ensureSchema();
  if (!isIsoDate(monday) || weekStart(monday) !== monday) return { error: "date" };
  if (!Number.isInteger(weeks) || weeks < 1 || weeks > 8) return { error: "weeks" };
  const last = addDays(monday, 7 * weeks + 6);
  if (await touchesLocked(addDays(monday, 7), last)) return { error: "locked" };
  const source = (await plannedBetween(monday, addDays(monday, 6))).shifts;
  const taken = new Set(
    (await plannedBetween(addDays(monday, 7), last)).shifts.map(
      (shift) => `${shift.staff_id}:${shift.date}`,
    ),
  );
  const people = (await sql`
    SELECT id, started_on::text AS started_on, ended_on::text AS ended_on FROM staff WHERE active`) as {
    id: string;
    started_on: string;
    ended_on: string | null;
  }[];
  const active = new Map(people.map((person) => [person.id, person]));
  const scoped = await inScope(department);
  let added = 0;
  for (let week = 1; week <= weeks; week += 1) {
    for (const shift of source) {
      const date = addDays(shift.date, 7 * week);
      const person = active.get(shift.staff_id);
      if (!person || !scoped(shift.staff_id)) continue;
      if (date < person.started_on || (person.ended_on && date > person.ended_on)) continue;
      if (taken.has(`${shift.staff_id}:${date}`)) continue;
      await draftShift(shift.staff_id, date, shift);
      added += 1;
    }
  }
  await audit(null, "admin", "shift:repeat", { week: monday, weeks, added });
  return { added };
}

/** Tasks used on shifts in the last twelve weeks and in the draft, for the planner to offer. */
export async function adminRecentTasks(): Promise<string[]> {
  await adminOnly("the tasks used lately");
  if (!sql) return [];
  await ensureSchema();
  const rows = (await sql`
    SELECT DISTINCT task FROM (
      SELECT task FROM staff_shifts
      WHERE task IS NOT NULL AND date > (now() - interval '84 days')::date
      UNION SELECT task FROM staff_shift_drafts WHERE task IS NOT NULL
      UNION SELECT task FROM staff_open_shifts WHERE task IS NOT NULL
    ) used ORDER BY task LIMIT 60`) as { task: string }[];
  return rows.map((row) => String(row.task));
}

/** One shift type on Monday to Friday of a week for one employee, holidays left out. */
export async function adminSetWeekdays(
  staffId: string,
  monday: string,
  typeId: string,
  task: string | null = null,
): Promise<string | null> {
  await adminOnly("planning a week");
  if (!sql) return "unavailable";
  await ensureSchema();
  if (!isIsoDate(monday) || weekStart(monday) !== monday) return "date";
  if (task && task.length > TASK_MAX) return "task";
  if (await touchesLocked(monday, addDays(monday, 4))) return "locked";
  const types = (await sql`
    SELECT id, start_time, end_time, break_minutes FROM staff_shift_types WHERE id = ${typeId}`) as Record<
    string,
    unknown
  >[];
  const people = (await sql`
    SELECT country, started_on::text AS started_on, ended_on::text AS ended_on
    FROM staff WHERE id = ${staffId} AND active`) as {
    country: string;
    started_on: string;
    ended_on: string | null;
  }[];
  if (!types[0]) return "type";
  if (!people[0]) return "staff";
  const person = people[0];
  const type = types[0];
  for (let index = 0; index < 5; index += 1) {
    const date = addDays(monday, index);
    if (holidayName(date, person.country === "NO" ? "NO" : "DK")) continue;
    if (date < person.started_on || (person.ended_on && date > person.ended_on)) continue;
    await draftShift(staffId, date, {
      start: String(type.start_time),
      end: String(type.end_time),
      break: Number(type.break_minutes ?? 0),
      note: null,
      type_id: String(type.id),
      task: task || null,
    });
  }
  await audit(staffId, "admin", "shift:weekdays", { week: monday });
  return null;
}

/* ---- Days an employee cannot work, and swaps (29 November 2026) ---------- */

/** How far ahead an employee can mark a day or offer a shift: eight weeks. */
const AHEAD_DAYS = 56;

/** "Anna J.": how one employee is named to another. */
function shortName(name: string): string {
  const parts = name.trim().split(/\s+/);
  return parts.length > 1 ? `${parts[0]} ${parts.at(-1)?.[0]}.` : parts[0];
}

/**
 * A day the employee cannot work, marked or cleared: the whole day, or from
 * one time to another. A planned day is asked about as leave.
 */
export async function mySetUnavailable(
  date: string,
  unavailable: boolean,
  start: string | null = null,
  end: string | null = null,
): Promise<string | null> {
  const me = await staffOnly();
  if (!sql) return "unavailable";
  const today = localDate(new Date());
  if (!isIsoDate(date) || date <= today || date > addDays(today, AHEAD_DAYS)) return "date";
  if (unavailable) {
    if (!timeRange(start, end)) return "time";
    const planned = (await sql`
      SELECT 1 FROM staff_shifts WHERE staff_id = ${me.id} AND date = ${date}::date`) as unknown[];
    if (planned.length) return "planned";
    await sql`
      INSERT INTO staff_unavailable (staff_id, date, start_time, end_time)
      VALUES (${me.id}, ${date}::date, ${start || null}, ${end || null})
      ON CONFLICT (staff_id, date) DO UPDATE
        SET start_time = EXCLUDED.start_time, end_time = EXCLUDED.end_time, created_at = now()`;
  } else {
    await sql`DELETE FROM staff_unavailable WHERE staff_id = ${me.id} AND date = ${date}::date`;
  }
  await audit(me.id, "staff", unavailable ? "unavailable:set" : "unavailable:clear", {
    date,
    ...(unavailable && start ? { start, end } : {}),
  });
  return null;
}

/** Both times empty (the whole day), or both a time with the start first. */
function timeRange(start: string | null, end: string | null): boolean {
  if (!start && !end) return true;
  return Boolean(start && end && TIME_OF_DAY.test(start) && TIME_OF_DAY.test(end) && start < end);
}

/** The most repeating rules one employee keeps: a week has seven days, two of each is plenty. */
const RULES_MAX = 14;

function availabilityRuleRow(
  row: Record<string, unknown>,
): AvailabilityRule & { staff_id: string } {
  return {
    id: String(row.id),
    staff_id: String(row.staff_id),
    weekday: Number(row.weekday),
    weeks: String(row.weeks) as AvailabilityWeeks,
    start: row.start_time ? String(row.start_time) : null,
    end: row.end_time ? String(row.end_time) : null,
    from: String(row.from_date),
    until: row.until_date ? String(row.until_date) : null,
    note: row.note ? String(row.note) : null,
  };
}

/**
 * The days marked and the rules in force between two dates, for one
 * employee or (null) everyone. Not exported: each caller is a gated function.
 */
async function availabilityOf(
  staffId: string | null,
  from: string,
  to: string,
): Promise<{
  days: (Unavailability & { staff_id: string })[];
  rules: (AvailabilityRule & { staff_id: string })[];
}> {
  if (!sql) return { days: [], rules: [] };
  const days = (
    staffId
      ? await sql`
          SELECT staff_id, date::text AS date, start_time, end_time FROM staff_unavailable
          WHERE staff_id = ${staffId} AND date BETWEEN ${from}::date AND ${to}::date ORDER BY date`
      : await sql`
          SELECT staff_id, date::text AS date, start_time, end_time FROM staff_unavailable
          WHERE date BETWEEN ${from}::date AND ${to}::date ORDER BY date`
  ) as Record<string, unknown>[];
  const rules = (
    staffId
      ? await sql`
          SELECT id, staff_id, weekday, weeks, start_time, end_time, from_date::text AS from_date,
                 until_date::text AS until_date, note
          FROM staff_availability_rules
          WHERE staff_id = ${staffId} AND from_date <= ${to}::date
            AND (until_date IS NULL OR until_date >= ${from}::date)
          ORDER BY weekday, start_time NULLS FIRST`
      : await sql`
          SELECT id, staff_id, weekday, weeks, start_time, end_time, from_date::text AS from_date,
                 until_date::text AS until_date, note
          FROM staff_availability_rules
          WHERE from_date <= ${to}::date AND (until_date IS NULL OR until_date >= ${from}::date)
          ORDER BY weekday, start_time NULLS FIRST`
  ) as Record<string, unknown>[];
  return {
    days: days.map((row) => ({
      staff_id: String(row.staff_id),
      date: String(row.date),
      start: row.start_time ? String(row.start_time) : null,
      end: row.end_time ? String(row.end_time) : null,
    })),
    rules: rules.map(availabilityRuleRow),
  };
}

/** A repeating time the employee cannot work: a weekday, every week or the even or odd ones. */
export async function myAddAvailabilityRule(input: {
  weekday: number;
  weeks: string;
  start: string | null;
  end: string | null;
  from: string;
  until: string | null;
  note: string;
}): Promise<string | null> {
  const me = await staffOnly();
  if (!sql) return "unavailable";
  const today = localDate(new Date());
  if (!Number.isInteger(input.weekday) || input.weekday < 1 || input.weekday > 7) return "weekday";
  if (!AVAILABILITY_WEEKS.includes(input.weeks as AvailabilityWeeks)) return "weeks";
  if (!timeRange(input.start, input.end)) return "time";
  if (!isIsoDate(input.from) || input.from < today || input.from > addDays(today, 366)) {
    return "rule_date";
  }
  if (input.until && (!isIsoDate(input.until) || input.until < input.from)) return "until";
  if (input.note.length > 200) return "length";
  const count = (await sql`
    SELECT count(*)::int AS n FROM staff_availability_rules
    WHERE staff_id = ${me.id} AND (until_date IS NULL OR until_date >= ${today}::date)`) as {
    n: number;
  }[];
  if ((count[0]?.n ?? 0) >= RULES_MAX) return "too_many";
  const id = randomUUID();
  await sql`
    INSERT INTO staff_availability_rules
      (id, staff_id, weekday, weeks, start_time, end_time, from_date, until_date, note)
    VALUES (${id}, ${me.id}, ${input.weekday}, ${input.weeks}, ${input.start || null},
            ${input.end || null}, ${input.from}::date, ${input.until || null}, ${input.note.trim() || null})`;
  await audit(me.id, "staff", "availability:add", {
    weekday: input.weekday,
    weeks: input.weeks,
    ...(input.start ? { start: input.start, end: input.end } : {}),
    from: input.from,
    ...(input.until ? { until: input.until } : {}),
  });
  return null;
}

/** A repeating rule removed by the employee who made it; nobody else's. */
export async function myDeleteAvailabilityRule(id: string): Promise<string | null> {
  const me = await staffOnly();
  if (!sql) return "unavailable";
  const rows = (await sql`
    DELETE FROM staff_availability_rules WHERE id = ${id} AND staff_id = ${me.id}
    RETURNING weekday, weeks`) as { weekday: number; weeks: string }[];
  if (!rows[0]) return "gone";
  await audit(me.id, "staff", "availability:remove", {
    weekday: Number(rows[0].weekday),
    weeks: rows[0].weeks,
  });
  return null;
}

/** The employee has seen the plan as it is now: the mark on the Vagter tab goes. */
export async function myPlanSeen(): Promise<void> {
  const me = await staffOnly();
  if (!sql) return;
  await sql`UPDATE staff SET plan_seen_at = now() WHERE id = ${me.id}`;
}

export type SwapStatus =
  | "offered"
  | "accepted"
  | "approved"
  | "rejected"
  | "declined"
  | "cancelled"
  /** The day came before anyone decided: nothing moved. */
  | "expired";

export type Swap = {
  id: string;
  from_staff: string;
  from_name: string;
  from_date: string;
  from_start: string;
  from_end: string;
  to_staff: string;
  to_name: string;
  /** The colleague's shift taken in return, or null when the shift is given away. */
  to_date: string | null;
  to_start: string | null;
  to_end: string | null;
  note: string | null;
  status: SwapStatus;
  created_at: string;
};

function swapRow(row: Record<string, unknown>): Swap {
  return {
    id: String(row.id),
    from_staff: String(row.from_staff),
    from_name: String(row.from_name),
    from_date: String(row.from_date),
    from_start: String(row.from_start),
    from_end: String(row.from_end),
    to_staff: String(row.to_staff),
    to_name: String(row.to_name),
    to_date: (row.to_date as string | null) ?? null,
    to_start: (row.to_start as string | null) ?? null,
    to_end: (row.to_end as string | null) ?? null,
    note: (row.note as string | null) ?? null,
    status: row.status as SwapStatus,
    created_at: iso(row.created_at),
  };
}

async function liveShift(staffId: string, date: string): Promise<PlannedShift | null> {
  const rows = (await shiftsBetween(date, date, staffId)) as PlannedShift[];
  return rows[0] ?? null;
}

/*
 * A week with any planned shift follows the plan alone (planFor). A swap must
 * not flip a week either way behind the manager's back: hand a shift to a
 * colleague whose week has no plan and their fixed week would vanish; give
 * away the one shift of a week and the giver's week would fall back to the
 * fixed hours. Hourly staff have no norm to lose. The manager can still do
 * either in the plan, where the change is seen.
 */
async function weekStaysPlanned(
  staffId: string,
  gives: string | null,
  gets: string | null,
): Promise<boolean> {
  if (!sql) return false;
  const rows = (await sql`SELECT employment FROM staff WHERE id = ${staffId}`) as {
    employment: string;
  }[];
  if (rows[0]?.employment === "timeloen") return true;
  const plannedIn = async (date: string) =>
    (await shiftsBetween(weekStart(date), addDays(weekStart(date), 6), staffId)).map(
      (shift) => shift.date,
    );
  if (gives) {
    const after = (await plannedIn(gives)).filter((date) => date !== gives);
    if (gets && weekStart(gets) === weekStart(gives)) after.push(gets);
    if (!after.length) return false;
  }
  if (gets && !(await plannedIn(gets)).length) return false;
  return true;
}

async function onLeave(staffId: string, date: string): Promise<boolean> {
  if (!sql) return false;
  const rows = (await sql`
    SELECT 1 FROM staff_absence WHERE staff_id = ${staffId} AND status = 'approved'
      AND from_date <= ${date}::date AND to_date >= ${date}::date`) as unknown[];
  return rows.length > 0;
}

/*
 * Whether a swap can still happen as it was offered: both days still ahead,
 * the shifts still as they were, and nobody given a day they already work
 * or are on leave. Checked when it is offered, accepted and approved, since
 * the plan can change in between.
 */
async function swapProblem(swap: {
  from_staff: string;
  from_date: string;
  from_start: string;
  from_end: string;
  to_staff: string;
  to_date: string | null;
  to_start: string | null;
  to_end: string | null;
}): Promise<string | null> {
  const today = localDate(new Date());
  if (swap.from_date <= today || (swap.to_date && swap.to_date <= today)) return "date";
  if (!sql) return "unavailable";
  /* A swap with someone who has left would hand a shift to nobody. */
  const active = (await sql`
    SELECT count(*)::int AS n FROM staff
    WHERE id IN (${swap.from_staff}, ${swap.to_staff}) AND active`) as { n: number }[];
  if (Number(active[0]?.n ?? 0) < 2) return "staff";
  const mine = await liveShift(swap.from_staff, swap.from_date);
  if (!mine || mine.start !== swap.from_start || mine.end !== swap.from_end) return "shift";
  if (swap.to_date) {
    const theirs = await liveShift(swap.to_staff, swap.to_date);
    if (!theirs || theirs.start !== swap.to_start || theirs.end !== swap.to_end) return "shift";
    if (swap.to_date !== swap.from_date && (await liveShift(swap.from_staff, swap.to_date))) {
      return "busy";
    }
    if (await onLeave(swap.from_staff, swap.to_date)) return "busy";
  }
  if (swap.to_date !== swap.from_date && (await liveShift(swap.to_staff, swap.from_date))) {
    return "busy";
  }
  if (await onLeave(swap.to_staff, swap.from_date)) return "busy";
  if (
    !(await weekStaysPlanned(swap.from_staff, swap.from_date, swap.to_date)) ||
    !(await weekStaysPlanned(swap.to_staff, swap.to_date, swap.from_date))
  ) {
    return "week";
  }
  return null;
}

async function swapsWhere(staffId: string | null): Promise<Swap[]> {
  if (!sql) return [];
  /* An offer nobody decided before its day is over, and says so. */
  const today = localDate(new Date());
  await sql`
    UPDATE staff_swaps SET status = 'expired', decided_at = now()
    WHERE status IN ('offered', 'accepted')
      AND (from_date <= ${today}::date OR to_date <= ${today}::date)`;
  const rows = (
    staffId
      ? await sql`
          SELECT w.id, w.from_staff, f.name AS from_name, w.from_date::text AS from_date,
                 w.from_start, w.from_end, w.to_staff, t.name AS to_name,
                 w.to_date::text AS to_date, w.to_start, w.to_end, w.note, w.status, w.created_at
          FROM staff_swaps w JOIN staff f ON f.id = w.from_staff JOIN staff t ON t.id = w.to_staff
          WHERE (w.from_staff = ${staffId} OR w.to_staff = ${staffId})
            AND (w.status IN ('offered', 'accepted') OR w.created_at > now() - interval '30 days')
          ORDER BY w.created_at DESC LIMIT 30`
      : await sql`
          SELECT w.id, w.from_staff, f.name AS from_name, w.from_date::text AS from_date,
                 w.from_start, w.from_end, w.to_staff, t.name AS to_name,
                 w.to_date::text AS to_date, w.to_start, w.to_end, w.note, w.status, w.created_at
          FROM staff_swaps w JOIN staff f ON f.id = w.from_staff JOIN staff t ON t.id = w.to_staff
          WHERE w.status IN ('offered', 'accepted') OR w.created_at > now() - interval '30 days'
          ORDER BY (w.status = 'accepted') DESC, w.created_at DESC LIMIT 60`
  ) as Record<string, unknown>[];
  return rows.map(swapRow);
}

export type MyPlanExtras = {
  /** When the plan last changed, if the employee has not looked since. */
  planChanged: string | null;
  /** When the employee last looked at the plan: a shift sent after it is new to them. */
  planSeenAt: string | null;
  /** Days ahead the employee marked, the whole day or a time of it. */
  unavailable: Unavailability[];
  /** Their repeating rules, and every time ahead those rules and the marked days cover. */
  availabilityRules: AvailabilityRule[];
  unavailableAhead: (Unavailability & { repeating: boolean })[];
  /** Swaps the employee offered or was offered, shortened names. */
  swaps: Swap[];
  /** Colleagues to offer a shift to, and their shifts from this Monday on (the team plan). */
  colleagues: {
    id: string;
    label: string;
    department_id: string | null;
    phone: string | null;
    /** Leads a department: shown with a crown wherever the name stands. */
    leader: boolean;
    shifts: {
      date: string;
      start: string;
      end: string;
      type_id: string | null;
      task: string | null;
    }[];
  }[];
  /** The employee leads a department themselves. */
  iLead: boolean;
  /** The shift types by id, for a shift's name and colour on the employee's screen. */
  types: { id: string; name: string; color: string }[];
  /** The employee's own department's name, if they have one. */
  department: string | null;
  /** Every department's name, for the colleagues screen. */
  departments: { id: string; name: string }[];
};

/** What the Vagter tab needs beside the employee's own record. */
export async function myPlanExtras(): Promise<MyPlanExtras> {
  const me = await staffOnly();
  const empty: MyPlanExtras = {
    planChanged: null,
    planSeenAt: null,
    unavailable: [],
    availabilityRules: [],
    unavailableAhead: [],
    swaps: [],
    colleagues: [],
    types: [],
    department: null,
    departments: [],
    iLead: false,
  };
  if (!sql) return empty;
  const today = localDate(new Date());
  const last = addDays(today, AHEAD_DAYS);
  /* Every read here is independent of the others: asked at once. The team
     plan shows nine whole weeks from this Monday; who else is on is shown
     for today too, and only days ahead are offered back in a swap (the
     page filters). */
  const [seen, own, people, ahead, types, department, swaps, departments, leading] =
    await Promise.all([
      rowsOf(sql`SELECT plan_changed_at, plan_seen_at FROM staff WHERE id = ${me.id}`),
      availabilityOf(me.id, addDays(today, 1), last),
      rowsOf<{
        id: string;
        name: string;
        department_id: string | null;
        phone: string | null;
        phone_hidden: boolean | string;
      }>(sql`
      SELECT id, name, department_id, phone, phone_hidden FROM staff
      WHERE active AND id <> ${me.id} ORDER BY name`),
      shiftsBetween(weekStart(today), addDays(weekStart(today), 62)),
      rowsOf<{ id: string; name: string; color: string }>(sql`
      SELECT id, name, color FROM staff_shift_types ORDER BY start_time`),
      me.department_id
        ? rowsOf<{ name: string }>(
            sql`SELECT name FROM staff_departments WHERE id = ${me.department_id}`,
          )
        : Promise.resolve([] as { name: string }[]),
      swapsWhere(me.id),
      rowsOf<{ id: string; name: string }>(
        sql`SELECT id, name FROM staff_departments ORDER BY name`,
      ),
      rowsOf<{ staff_id: string }>(sql`SELECT DISTINCT staff_id FROM staff_department_leaders`),
    ]);
  const leaders = new Set(leading.map((row) => String(row.staff_id)));
  const changed = isoOrNull(seen[0]?.plan_changed_at);
  const looked = isoOrNull(seen[0]?.plan_seen_at);
  return {
    planChanged: changed && (!looked || looked < changed) ? changed : null,
    planSeenAt: looked,
    unavailable: own.days.map(({ date, start, end }) => ({ date, start, end })),
    availabilityRules: own.rules.map(({ staff_id: _staff, ...rule }) => {
      void _staff;
      return rule;
    }),
    unavailableAhead: unavailableBetween(addDays(today, 1), last, own.days, own.rules),
    swaps: swaps.map((swap) => ({
      ...swap,
      from_name: shortName(swap.from_name),
      to_name: shortName(swap.to_name),
    })),
    colleagues: people.map((person) => ({
      id: person.id,
      label: shortName(person.name),
      department_id: person.department_id ?? null,
      /* Shown so colleagues can reach each other (the owner, 1 December
         2026), unless its owner switched it off under Mig. */
      phone:
        person.phone && !(person.phone_hidden === true || person.phone_hidden === "t")
          ? person.phone
          : null,
      leader: leaders.has(person.id),
      shifts: ahead
        .filter((shift) => shift.staff_id === person.id)
        .map((shift) => ({
          date: shift.date,
          start: shift.start,
          end: shift.end,
          type_id: shift.type_id,
          task: shift.task,
        })),
    })),
    types: types.map((type) => ({
      id: String(type.id),
      name: String(type.name),
      color: String(type.color),
    })),
    department: department[0]?.name ?? null,
    departments,
    iLead: leaders.has(me.id),
  };
}

/** A shift offered to a colleague: given away, or swapped for one of theirs. */
export async function myOfferSwap(input: {
  fromDate: string;
  toStaff: string;
  toDate: string | null;
  note: string;
}): Promise<string | null> {
  const me = await staffOnly();
  if (!sql) return "unavailable";
  const today = localDate(new Date());
  const ahead = (date: string) =>
    isIsoDate(date) && date > today && date <= addDays(today, AHEAD_DAYS);
  if (!ahead(input.fromDate) || (input.toDate !== null && !ahead(input.toDate))) return "date";
  if (input.note.length > 200) return "length";
  if (input.toStaff === me.id) return "staff";
  const colleague = (await sql`
    SELECT id, email FROM staff WHERE id = ${input.toStaff} AND active`) as {
    id: string;
    email: string | null;
  }[];
  if (!colleague[0]) return "staff";
  const mine = await liveShift(me.id, input.fromDate);
  if (!mine) return "shift";
  const theirs = input.toDate ? await liveShift(input.toStaff, input.toDate) : null;
  if (input.toDate && !theirs) return "shift";
  const swap = {
    from_staff: me.id,
    from_date: input.fromDate,
    from_start: mine.start,
    from_end: mine.end,
    to_staff: input.toStaff,
    to_date: input.toDate,
    to_start: theirs?.start ?? null,
    to_end: theirs?.end ?? null,
  };
  const problem = await swapProblem(swap);
  if (problem) return problem;
  const open = (await sql`
    SELECT 1 FROM staff_swaps WHERE from_staff = ${me.id} AND from_date = ${input.fromDate}::date
      AND status IN ('offered', 'accepted')`) as unknown[];
  if (open.length) return "open";
  const id = randomUUID();
  await sql`
    INSERT INTO staff_swaps (id, from_staff, from_date, from_start, from_end, to_staff, to_date,
                             to_start, to_end, note)
    VALUES (${id}, ${me.id}, ${swap.from_date}::date, ${swap.from_start}, ${swap.from_end},
            ${swap.to_staff}, ${swap.to_date}::date, ${swap.to_start}, ${swap.to_end},
            ${input.note.trim() || null})`;
  await audit(me.id, "staff", "swap:offer", { id, date: input.fromDate, to: input.toStaff });
  await tellStaff(
    [swap.to_staff],
    { da: "En kollega har tilbudt dig en vagt", en: "A colleague has offered you a shift", fa: "همکاری شیفتی به شما پیشنهاد داده است" },
    "vagter",
  );
  return null;
}

/** The colleague's yes or no. A yes goes to the manager, who decides. */
export async function myAnswerSwap(id: string, accept: boolean): Promise<string | null> {
  const me = await staffOnly();
  if (!sql) return "unavailable";
  const rows = (await sql`
    SELECT id, from_staff, from_date::text AS from_date, from_start, from_end, to_staff,
           to_date::text AS to_date, to_start, to_end
    FROM staff_swaps WHERE id = ${id} AND to_staff = ${me.id} AND status = 'offered'`) as Record<
    string,
    unknown
  >[];
  if (!rows[0]) return "request";
  if (accept) {
    const problem = await swapProblem(rows[0] as Parameters<typeof swapProblem>[0]);
    if (problem) return problem;
  }
  await sql`
    UPDATE staff_swaps SET status = ${accept ? "accepted" : "declined"}, answered_at = now()
    WHERE id = ${id} AND status = 'offered'`;
  await audit(me.id, "staff", accept ? "swap:accept" : "swap:decline", { id });
  if (accept) {
    await notifyManager("Et vagtbytte", me.name, me.id);
  } else {
    await tellStaff(
      [String(rows[0].from_staff)],
      { da: "Svar på dit tilbud om en vagt", en: "An answer to your shift offer", fa: "پاسخ پیشنهاد شیفت شما رسید" },
      "vagter",
    );
  }
  return null;
}

/** The one who offered takes it back, before the manager has decided. */
export async function myCancelSwap(id: string): Promise<boolean> {
  const me = await staffOnly();
  if (!sql) return false;
  const rows = (await sql`
    UPDATE staff_swaps SET status = 'cancelled', decided_at = now()
    WHERE id = ${id} AND from_staff = ${me.id} AND status IN ('offered', 'accepted')
    RETURNING id`) as unknown[];
  if (rows.length) await audit(me.id, "staff", "swap:cancel", { id });
  return rows.length > 0;
}

/** Swaps for the manager: the ones waiting first, then the last month's. */
export async function adminSwaps(): Promise<Swap[]> {
  await adminOnly("the shift swaps");
  if (!sql) return [];
  await ensureSchema();
  return swapsWhere(null);
}

/*
 * The manager decides a swap both employees agreed to (the owner's rule: a
 * swap is never made without the manager). Approving moves the shifts in the
 * sent plan at once, drops any unsent change on the days it touches, and
 * tells both employees their plan changed.
 */
export async function adminDecideSwap(id: string, approve: boolean): Promise<string | null> {
  await adminOnly("deciding a shift swap");
  if (!sql) return "unavailable";
  await ensureSchema();
  const rows = (await sql`
    SELECT id, from_staff, from_date::text AS from_date, from_start, from_end, to_staff,
           to_date::text AS to_date, to_start, to_end
    FROM staff_swaps WHERE id = ${id} AND status = 'accepted'`) as Record<string, unknown>[];
  const swap = rows[0] as Parameters<typeof swapProblem>[0] | undefined;
  if (!swap) return "request";
  if (!approve) {
    await sql`UPDATE staff_swaps SET status = 'rejected', decided_at = now() WHERE id = ${id}`;
    await audit(swap.from_staff, "admin", "swap:reject", { id });
  } else {
    const problem = await swapProblem(swap);
    if (problem) return problem;
    if (await touchesLocked(swap.from_date, swap.to_date ?? swap.from_date)) return "locked";
    const mine = (await liveShift(swap.from_staff, swap.from_date)) as PlannedShift;
    const theirs = swap.to_date ? await liveShift(swap.to_staff, swap.to_date) : null;
    const move = (shift: PlannedShift, to: string) => sql!`
      INSERT INTO staff_shifts (staff_id, date, start_time, end_time, break_minutes, note, type_id, task)
      VALUES (${to}, ${shift.date}::date, ${shift.start}, ${shift.end}, ${shift.break},
              ${shift.note}, ${shift.type_id}, ${shift.task})
      ON CONFLICT (staff_id, date) DO UPDATE SET
        start_time = EXCLUDED.start_time, end_time = EXCLUDED.end_time,
        break_minutes = EXCLUDED.break_minutes, note = EXCLUDED.note,
        type_id = EXCLUDED.type_id, task = EXCLUDED.task, updated_at = now()`;
    const queries = [
      sql`DELETE FROM staff_shifts WHERE staff_id = ${swap.from_staff} AND date = ${swap.from_date}::date`,
      ...(theirs
        ? [
            sql`DELETE FROM staff_shifts WHERE staff_id = ${swap.to_staff} AND date = ${theirs.date}::date`,
          ]
        : []),
      move(mine, swap.to_staff),
      ...(theirs ? [move(theirs, swap.from_staff)] : []),
      sql`
        DELETE FROM staff_shift_drafts
        WHERE staff_id IN (${swap.from_staff}, ${swap.to_staff})
          AND date IN (${swap.from_date}::date, ${swap.to_date ?? swap.from_date}::date)`,
      sql`UPDATE staff_swaps SET status = 'approved', decided_at = now() WHERE id = ${id}`,
      sql`UPDATE staff SET plan_changed_at = now() WHERE id IN (${swap.from_staff}, ${swap.to_staff})`,
    ];
    await sql.transaction(queries);
    await audit(swap.from_staff, "admin", "swap:approve", { id });
  }
  await tellStaff(
    [swap.from_staff, swap.to_staff],
    { da: "Svar på et vagtbytte", en: "An answer about a shift swap", fa: "پاسخ جابه‌جایی شیفت رسید" },
    "vagter",
  );
  return null;
}

/* ---- Open shifts and company news (29 November 2026) --------------------- */

/*
 * An open shift is one nobody has yet: the manager posts it, or an employee
 * releases their own ("Frigiv", as the planning apps the owner showed call
 * it). A colleague asks to take it; the manager approves, and only then does
 * it become anyone's shift. A released shift stays its owner's until then,
 * and the screen says so. The checks are the swap's: nobody gets a day they
 * already work or are on leave, and no week flips between plan and fixed
 * hours behind the manager's back.
 */
export type OpenShiftStatus = "open" | "requested" | "filled" | "cancelled" | "expired";

export type OpenShift = DayPlan & {
  id: string;
  date: string;
  note: string | null;
  type_id: string | null;
  task: string | null;
  department_id: string | null;
  owner_id: string | null;
  owner_name: string | null;
  status: OpenShiftStatus;
  requested_by: string | null;
  requester_name: string | null;
  created_at: string;
};

function openShiftRow(row: Record<string, unknown>): OpenShift {
  return {
    id: String(row.id),
    date: String(row.date),
    start: String(row.start_time),
    end: String(row.end_time),
    break: Number(row.break_minutes ?? 0),
    note: (row.note as string | null) ?? null,
    type_id: (row.type_id as string | null) ?? null,
    task: (row.task as string | null) ?? null,
    department_id: (row.department_id as string | null) ?? null,
    owner_id: (row.owner_id as string | null) ?? null,
    owner_name: (row.owner_name as string | null) ?? null,
    status: row.status as OpenShiftStatus,
    requested_by: (row.requested_by as string | null) ?? null,
    requester_name: (row.requester_name as string | null) ?? null,
    created_at: iso(row.created_at),
  };
}

async function openShiftsBetween(from: string, to: string): Promise<OpenShift[]> {
  if (!sql) return [];
  /* A day that came with nobody approved is over, and says so. */
  await sql`
    UPDATE staff_open_shifts SET status = 'expired', decided_at = now()
    WHERE status IN ('open', 'requested') AND date < ${localDate(new Date())}::date`;
  const rows = (await sql`
    SELECT o.id, o.date::text AS date, o.start_time, o.end_time, o.break_minutes, o.note,
           o.type_id, o.task, o.department_id, o.owner_id, ow.name AS owner_name, o.status,
           o.requested_by, rq.name AS requester_name, o.created_at
    FROM staff_open_shifts o
    LEFT JOIN staff ow ON ow.id = o.owner_id
    LEFT JOIN staff rq ON rq.id = o.requested_by
    WHERE o.date BETWEEN ${from}::date AND ${to}::date
    ORDER BY o.date, o.start_time`) as Record<string, unknown>[];
  return rows.map(openShiftRow);
}

/** Whether `takerId` can be given this open shift now. */
async function takeProblem(open: OpenShift, takerId: string): Promise<string | null> {
  if (!sql) return "unavailable";
  if (open.date < localDate(new Date())) return "date";
  if (open.owner_id === takerId) return "staff";
  const taker = (await sql`
    SELECT department_id, active FROM staff WHERE id = ${takerId}`) as {
    department_id: string | null;
    active: boolean;
  }[];
  if (!taker[0]?.active) return "staff";
  if (open.department_id && taker[0].department_id !== open.department_id) return "staff";
  if (await liveShift(takerId, open.date)) return "busy";
  if (await onLeave(takerId, open.date)) return "busy";
  if (!(await weekStaysPlanned(takerId, null, open.date))) return "week";
  if (open.owner_id) {
    const owned = await liveShift(open.owner_id, open.date);
    if (!owned || owned.start !== open.start || owned.end !== open.end) return "shift";
    if (!(await weekStaysPlanned(open.owner_id, open.date, null))) return "week";
  }
  return null;
}

/** The week's open shifts for the manager's plan, released ones included. */
export async function adminOpenShifts(from: string, to: string): Promise<OpenShift[]> {
  await adminOnly("the open shifts");
  if (!sql) return [];
  await ensureSchema();
  return openShiftsBetween(from, to);
}

/** Open shifts a colleague has asked to take, waiting for the manager. */
export async function adminOpenRequests(): Promise<OpenShift[]> {
  await adminOnly("the open shift requests");
  if (!sql) return [];
  await ensureSchema();
  const today = localDate(new Date());
  return (await openShiftsBetween(today, addDays(today, 366))).filter(
    (open) => open.status === "requested",
  );
}

export async function adminAddOpenShift(input: {
  date: string;
  plan: DayPlan;
  note: string | null;
  typeId: string | null;
  departmentId: string | null;
  task?: string | null;
}): Promise<string | null> {
  await adminOnly("posting an open shift");
  if (!sql) return "unavailable";
  await ensureSchema();
  if (!isIsoDate(input.date) || input.date < localDate(new Date())) return "date";
  if (await touchesLocked(input.date, input.date)) return "locked";
  if (!validShift(input.plan)) return "shift";
  if (input.note && input.note.length > 120) return "note";
  let department: string | null = null;
  if (input.departmentId) {
    const rows = (await sql`
      SELECT id FROM staff_departments WHERE id = ${input.departmentId}`) as { id: string }[];
    if (!rows[0]) return "department";
    department = rows[0].id;
  }
  const id = randomUUID();
  await sql`
    INSERT INTO staff_open_shifts
      (id, date, start_time, end_time, break_minutes, note, type_id, task, department_id)
    VALUES (${id}, ${input.date}::date, ${input.plan.start}, ${input.plan.end}, ${input.plan.break},
            ${input.note || null}, ${await knownType(input.typeId)},
            ${(input.task ?? "").trim().slice(0, TASK_MAX) || null}, ${department})`;
  await audit(null, "admin", "open:add", { id, date: input.date });
  return null;
}

/** The manager withdraws an open shift; one asked for tells the asker. */
export async function adminCancelOpenShift(id: string): Promise<boolean> {
  await adminOnly("withdrawing an open shift");
  if (!sql) return false;
  const rows = (await sql`
    UPDATE staff_open_shifts SET status = 'cancelled', decided_at = now()
    WHERE id = ${id} AND status IN ('open', 'requested')
    RETURNING requested_by, owner_id`) as {
    requested_by: string | null;
    owner_id: string | null;
  }[];
  if (!rows[0]) return false;
  await tellStaff(
    [rows[0].requested_by, rows[0].owner_id],
    { da: "Svar om en ledig vagt", en: "An answer about an open shift", fa: "پاسخ درخواست شیفت آزاد رسید" },
    "vagter",
  );
  await audit(null, "admin", "open:cancel", { id });
  return true;
}

/*
 * The manager's yes moves the shift: a released one leaves its owner, and the
 * taker gets it, in one transaction; any unsent change on those days goes.
 * A no puts it back on offer for the others.
 */
export async function adminDecideOpenShift(id: string, approve: boolean): Promise<string | null> {
  await adminOnly("deciding an open shift");
  if (!sql) return "unavailable";
  await ensureSchema();
  const open = await requestedOpenShift(id);
  if (!open) return "request";
  return decideOpenShift(open, approve, "admin");
}

/*
 * A leader with the plan right answers a colleague's request for an open
 * shift in a department they lead (13 December 2026: a shift given away on
 * the day cannot wait for the panel). Never one they released or asked for
 * themselves, and never one posted for everyone: that stays with the panel.
 */
export async function leaderDecideOpenShift(id: string, approve: boolean): Promise<string | null> {
  const leader = await leaderOnly("plan");
  if (!sql) return "unavailable";
  const open = await requestedOpenShift(id);
  if (!open) return "request";
  if (
    !open.department_id ||
    !leader.departments.includes(open.department_id) ||
    open.owner_id === leader.me.id ||
    !(await leaderMay(leader, open.requested_by as string))
  ) {
    return "scope";
  }
  return decideOpenShift(open, approve, `leader:${leader.me.id}`);
}

async function requestedOpenShift(id: string): Promise<OpenShift | null> {
  const today = localDate(new Date());
  const open = (await openShiftsBetween(today, addDays(today, 366))).find(
    (item) => item.id === id && item.status === "requested",
  );
  return open?.requested_by ? open : null;
}

async function decideOpenShift(
  open: OpenShift,
  approve: boolean,
  actor: string,
): Promise<string | null> {
  if (!sql) return "unavailable";
  const id = open.id;
  const taker = open.requested_by as string;
  if (!approve) {
    const rows = (await sql`
      UPDATE staff_open_shifts SET status = 'open', requested_by = NULL, requested_at = NULL
      WHERE id = ${id} AND status = 'requested' AND requested_by = ${taker}
      RETURNING id`) as unknown[];
    if (!rows.length) return "request";
  } else {
    const problem = await takeProblem(open, taker);
    if (problem) return problem;
    if (await touchesLocked(open.date, open.date)) return "locked";
    /* The panel and a leader can answer the same request at once (13
       December 2026): one advisory lock per request, and every write only
       while it still waits, so the second answer changes nothing and is
       told so instead of failing on the shift already given. */
    const waits = sql`
      EXISTS (SELECT 1 FROM staff_open_shifts
              WHERE id = ${id} AND status = 'requested' AND requested_by = ${taker})`;
    const results = (await sql.transaction(
      [
        sql`SELECT pg_advisory_xact_lock(hashtext(${`open-shift:${id}`}))`,
        ...(open.owner_id
          ? [
              sql`
                DELETE FROM staff_shifts
                WHERE staff_id = ${open.owner_id} AND date = ${open.date}::date AND ${waits}`,
            ]
          : []),
        sql`
          INSERT INTO staff_shifts
            (staff_id, date, start_time, end_time, break_minutes, note, type_id, task)
          SELECT ${taker}, ${open.date}::date, ${open.start}, ${open.end}, ${open.break},
                 ${open.owner_id ? null : open.note}, ${open.type_id}, ${open.task}
          WHERE ${waits}`,
        sql`
          DELETE FROM staff_shift_drafts
          WHERE date = ${open.date}::date AND staff_id IN (${taker}, ${open.owner_id ?? taker})
            AND ${waits}`,
        sql`
          UPDATE staff SET plan_changed_at = now()
          WHERE id IN (${taker}, ${open.owner_id ?? taker}) AND ${waits}`,
        sql`
          UPDATE staff_open_shifts SET status = 'filled', decided_at = now()
          WHERE id = ${id} AND status = 'requested' AND requested_by = ${taker}
          RETURNING id`,
      ],
      { isolationLevel: "ReadCommitted" },
    )) as unknown[][];
    if (!results.at(-1)?.length) return "request";
  }
  await audit(taker, actor, approve ? "open:approve" : "open:reject", { id });
  await tellStaff(
    [taker, open.owner_id],
    { da: "Svar om en ledig vagt", en: "An answer about an open shift", fa: "پاسخ درخواست شیفت آزاد رسید" },
    "vagter",
  );
  return null;
}

export type MyOpenShifts = {
  /** Open shifts this employee can ask for, and the ones they asked for. */
  available: OpenShift[];
  /** Shifts this employee released, while they wait or were decided lately. */
  released: OpenShift[];
};

export async function myOpenShifts(): Promise<MyOpenShifts> {
  const me = await staffOnly();
  if (!sql) return { available: [], released: [] };
  const today = localDate(new Date());
  const all = await openShiftsBetween(today, addDays(today, AHEAD_DAYS));
  const mine = (open: OpenShift) => ({
    ...open,
    owner_name: open.owner_name ? shortName(open.owner_name) : null,
    requester_name: open.requester_name ? shortName(open.requester_name) : null,
  });
  return {
    available: all
      .filter(
        (open) =>
          open.owner_id !== me.id &&
          (!open.department_id || open.department_id === me.department_id) &&
          (open.status === "open" || (open.status === "requested" && open.requested_by === me.id)),
      )
      .map(mine),
    released: all
      .filter((open) => open.owner_id === me.id && open.status !== "cancelled")
      .map(mine),
  };
}

/*
 * "Frigiv": the employee's own shift offered to the others. Still theirs
 * until approved. Today's too, until it starts (13 December 2026, the owner:
 * an employee who cannot go that day puts it in the app and a colleague
 * takes it): before then a shift could only be released from tomorrow on,
 * and the day it mattered most, nothing could be done in the app.
 */
export async function myReleaseShift(date: string, note: string): Promise<string | null> {
  const me = await staffOnly();
  if (!sql) return "unavailable";
  const now = new Date();
  const today = localDate(now);
  if (!isIsoDate(date) || date < today || date > addDays(today, AHEAD_DAYS)) return "date";
  if (note.length > 200) return "length";
  const shift = await liveShift(me.id, date);
  if (!shift) return "shift";
  if (date === today) {
    if (shift.start <= localTime(now)) return "started";
    const stamped = (await sql`
      SELECT 1 FROM staff_events
      WHERE staff_id = ${me.id} AND kind = 'in' AND voided_at IS NULL
        AND at >= ${(copenhagenInstant(today, "00:00") ?? now).toISOString()}`) as unknown[];
    if (stamped.length) return "started";
  }
  if (!(await weekStaysPlanned(me.id, date, null))) return "week";
  const open = (await sql`
    SELECT 1 FROM staff_open_shifts WHERE owner_id = ${me.id} AND date = ${date}::date
      AND status IN ('open', 'requested')`) as unknown[];
  if (open.length) return "open";
  const id = randomUUID();
  await sql`
    INSERT INTO staff_open_shifts
      (id, date, start_time, end_time, break_minutes, note, type_id, task, department_id, owner_id)
    VALUES (${id}, ${date}::date, ${shift.start}, ${shift.end}, ${shift.break},
            ${note.trim() || null}, ${shift.type_id}, ${shift.task}, ${me.department_id}, ${me.id})`;
  await audit(me.id, "staff", "open:release", { id, date });
  /* Said to those who could take it, by push only: in the same department,
     free that day and not on leave. A shift nobody hears of is not given
     away. The department's planning leaders and, on the day itself, the
     manager hear of it too. */
  const soon = date === today;
  const [takers, busy] = await Promise.all([
    rowsOf<{ id: string }>(sql`
      SELECT s.id FROM staff s
      WHERE s.active AND s.id <> ${me.id}
        AND (${me.department_id}::text IS NULL OR s.department_id = ${me.department_id})
        AND NOT EXISTS (
          SELECT 1 FROM staff_absence a WHERE a.staff_id = s.id AND a.status = 'approved'
            AND a.from_date <= ${date}::date AND a.to_date >= ${date}::date)`),
    shiftsBetween(date, date),
  ]);
  const working = new Set(busy.map((item) => item.staff_id));
  await Promise.all([
    tellStaff(
      takers.map((row) => String(row.id)).filter((staffId) => !working.has(staffId)),
      soon
        ? { da: "En kollega har frigivet en vagt i dag", en: "A colleague released a shift today", fa: "همکاری شیفت امروزش را آزاد کرده است" }
        : { da: "En kollega har frigivet en vagt", en: "A colleague released a shift", fa: "همکاری شیفتی را آزاد کرده است" },
      "vagter",
      false,
    ),
    tellLeaders(
      me,
      { da: "En vagt i afdelingen er frigivet", en: "A shift in your team was released", fa: "شیفتی در بخش شما آزاد شده است" },
      "plan",
      false,
    ),
    soon
      ? notifyManager(
          "En frigivet vagt i dag",
          me.name,
          me.id,
          `/admin/medarbejdere?vis=vagtplan&uge=${weekStart(today)}`,
        )
      : Promise.resolve(false),
  ]);
  return null;
}

/** The employee asks for an open shift; the manager decides. */
export async function myTakeOpenShift(id: string): Promise<string | null> {
  const me = await staffOnly();
  if (!sql) return "unavailable";
  const today = localDate(new Date());
  const open = (await openShiftsBetween(today, addDays(today, AHEAD_DAYS))).find(
    (item) => item.id === id && item.status === "open",
  );
  if (!open) return "request";
  const problem = await takeProblem(open, me.id);
  if (problem) return problem;
  const rows = (await sql`
    UPDATE staff_open_shifts SET status = 'requested', requested_by = ${me.id},
      requested_at = now()
    WHERE id = ${id} AND status = 'open' RETURNING id`) as unknown[];
  if (!rows.length) return "request";
  await audit(me.id, "staff", "open:take", { id });
  await notifyManager("En ledig vagt", me.name, me.id);
  return null;
}

/** Taking back a request to take, or a release, before the manager decides. */
export async function myWithdrawOpenShift(id: string): Promise<boolean> {
  const me = await staffOnly();
  if (!sql) return false;
  const asked = (await sql`
    UPDATE staff_open_shifts SET status = 'open', requested_by = NULL, requested_at = NULL
    WHERE id = ${id} AND status = 'requested' AND requested_by = ${me.id}
    RETURNING id`) as unknown[];
  const released = asked.length
    ? []
    : ((await sql`
        UPDATE staff_open_shifts SET status = 'cancelled', decided_at = now()
        WHERE id = ${id} AND owner_id = ${me.id} AND status IN ('open', 'requested')
        RETURNING id`) as unknown[]);
  const done = asked.length + released.length > 0;
  if (done) await audit(me.id, "staff", "open:withdraw", { id });
  return done;
}

/* ---- Company news ---------------------------------------------------------- */

export type NewsItem = {
  id: string;
  title: string;
  body: string;
  department_id: string | null;
  created_at: string;
  /** The leader who wrote it; null for the panel's own. */
  author: string | null;
  /** The panel only (11 December 2026): who it was for has read it, and
      who has not yet. Read means the employee opened the news after it was
      posted; the author is not counted. */
  readers?: { read: string[]; unread: string[] };
};

function newsRow(row: Record<string, unknown>): NewsItem {
  return {
    id: String(row.id),
    title: String(row.title),
    body: String(row.body),
    department_id: (row.department_id as string | null) ?? null,
    created_at: iso(row.created_at),
    author: (row.author as string | null) ?? null,
    ...(row.read_by !== undefined
      ? { readers: { read: nameList(row.read_by), unread: nameList(row.unread_by) } }
      : {}),
  };
}

/** A json_agg of names, whichever way the driver hands it over. */
function nameList(value: unknown): string[] {
  const list = typeof value === "string" ? (JSON.parse(value) as unknown) : value;
  return Array.isArray(list) ? list.map(String) : [];
}

export async function adminNews(): Promise<NewsItem[]> {
  await adminOnly("the company news");
  if (!sql) return [];
  await ensureSchema();
  const rows = (await sql`
    SELECT n.id, n.title, n.body, n.department_id, n.created_at, a.name AS author,
      coalesce((SELECT json_agg(s.name ORDER BY s.name) FROM staff s
        WHERE s.active AND s.id IS DISTINCT FROM n.posted_by
          AND (n.department_id IS NULL OR s.department_id = n.department_id)
          AND s.news_seen_at >= n.created_at), '[]'::json) AS read_by,
      coalesce((SELECT json_agg(s.name ORDER BY s.name) FROM staff s
        WHERE s.active AND s.id IS DISTINCT FROM n.posted_by
          AND (n.department_id IS NULL OR s.department_id = n.department_id)
          AND (s.news_seen_at IS NULL OR s.news_seen_at < n.created_at)), '[]'::json) AS unread_by
    FROM staff_news n LEFT JOIN staff a ON a.id = n.posted_by
    ORDER BY n.created_at DESC LIMIT 50`) as Record<string, unknown>[];
  return rows.map(newsRow);
}

export async function adminPostNews(
  title: string,
  body: string,
  departmentId: string | null,
): Promise<string | null> {
  await adminOnly("posting company news");
  if (!sql) return "unavailable";
  await ensureSchema();
  if (!title.trim() || title.length > 120) return "news_title";
  if (!body.trim() || body.length > 2000) return "length";
  let department: string | null = null;
  if (departmentId) {
    const rows = (await sql`
      SELECT id FROM staff_departments WHERE id = ${departmentId}`) as { id: string }[];
    if (!rows[0]) return "department";
    department = rows[0].id;
  }
  const id = randomUUID();
  await sql`
    INSERT INTO staff_news (id, title, body, department_id)
    VALUES (${id}, ${title.trim()}, ${body.trim()}, ${department})`;
  await audit(null, "admin", "news:post", { id });
  /* A push to the phones of those it is for; news has never been emailed. */
  const readers = (
    department
      ? await sql`SELECT id FROM staff WHERE active AND department_id = ${department}`
      : await sql`SELECT id FROM staff WHERE active`
  ) as { id: string }[];
  await tellStaff(
    readers.map((row) => row.id),
    { da: "Der er nyt fra firmaet", en: "There is news from the company", fa: "اطلاعیه‌ی تازه‌ای از شرکت رسیده است" },
    "beskeder",
    false,
  );
  return null;
}

/** A posted notice put right (13 December 2026): it could only be deleted. */
export async function adminEditNews(
  id: string,
  title: string,
  body: string,
): Promise<string | null> {
  await adminOnly("editing company news");
  if (!sql) return "unavailable";
  if (!title.trim() || title.length > 120) return "news_title";
  if (!body.trim() || body.length > 2000) return "length";
  const rows = (await sql`
    UPDATE staff_news SET title = ${title.trim()}, body = ${body.trim()}
    WHERE id = ${id} RETURNING id`) as unknown[];
  if (!rows.length) return "request";
  await audit(null, "admin", "news:edit", { id });
  return null;
}

export async function adminDeleteNews(id: string): Promise<boolean> {
  await adminOnly("deleting company news");
  if (!sql) return false;
  const rows = (await sql`DELETE FROM staff_news WHERE id = ${id} RETURNING id`) as unknown[];
  if (rows.length) await audit(null, "admin", "news:delete", { id });
  return rows.length > 0;
}

/** The news for this employee: all of the company's, and their department's. */
export async function myNews(): Promise<{ items: NewsItem[]; unread: number }> {
  const me = await staffOnly();
  if (!sql) return { items: [], unread: 0 };
  const rows = (await sql`
    SELECT n.id, n.title, n.body, n.department_id, n.created_at, a.name AS author
    FROM staff_news n LEFT JOIN staff a ON a.id = n.posted_by
    WHERE n.department_id IS NULL OR n.department_id = ${me.department_id}
    ORDER BY n.created_at DESC LIMIT 30`) as Record<string, unknown>[];
  const seen = (await sql`SELECT news_seen_at FROM staff WHERE id = ${me.id}`) as Record<
    string,
    unknown
  >[];
  const since = isoOrNull(seen[0]?.news_seen_at) ?? "";
  const items = rows.map(newsRow);
  return { items, unread: items.filter((item) => item.created_at > since).length };
}

export async function myNewsSeen(): Promise<void> {
  const me = await staffOnly();
  if (!sql) return;
  await sql`UPDATE staff SET news_seen_at = now() WHERE id = ${me.id}`;
}

/* ---- Colleagues' numbers, shortages and faults, department leaders -------- */
/* (1 December 2026, the owner: colleagues must be able to reach each other,
   employees are grouped under leaders who control their own department, and
   anything short or broken goes straight to the leader.) */

/** The employee's own choice: show their number to colleagues, or not. */
export async function mySetPhoneShared(shared: boolean): Promise<void> {
  const me = await staffOnly();
  if (!sql) return;
  await sql`UPDATE staff SET phone_hidden = ${!shared} WHERE id = ${me.id}`;
  await audit(me.id, "staff", shared ? "phone:show" : "phone:hide");
}

export type StaffReport = {
  id: string;
  staff_id: string;
  department_id: string | null;
  kind: ReportKind;
  body: string;
  status: ReportStatus;
  reply: string | null;
  /** "admin", or "leader:<id>" for a department leader. */
  handled_by: string | null;
  created_at: string;
  updated_at: string;
};
export type ReportWithName = StaffReport & { name: string; department: string | null };

function reportRow(row: Record<string, unknown>): StaffReport {
  return {
    id: String(row.id),
    staff_id: String(row.staff_id),
    department_id: (row.department_id as string | null) ?? null,
    kind: REPORT_KINDS.includes(row.kind as ReportKind) ? (row.kind as ReportKind) : "andet",
    body: String(row.body),
    status: REPORT_STATUSES.includes(row.status as ReportStatus)
      ? (row.status as ReportStatus)
      : "new",
    reply: (row.reply as string | null) ?? null,
    handled_by: (row.handled_by as string | null) ?? null,
    created_at: iso(row.created_at),
    updated_at: iso(row.updated_at),
  };
}

/** The employee's own reports, newest first. */
export async function myReports(): Promise<StaffReport[]> {
  const me = await staffOnly();
  if (!sql) return [];
  const rows = (await sql`
    SELECT id, staff_id, department_id, kind, body, status, reply, handled_by, created_at, updated_at
    FROM staff_reports WHERE staff_id = ${me.id}
    ORDER BY created_at DESC LIMIT 40`) as Record<string, unknown>[];
  return rows.map(reportRow);
}

/**
 * Something short or broken, told to the employee's leaders and the panel.
 * The notice says only that a report is waiting; its words stay in the clock.
 */
export async function myReport(kind: string, body: string): Promise<string | null> {
  const me = await staffOnly();
  if (!sql) return "unavailable";
  if (!REPORT_KINDS.includes(kind as ReportKind)) return "kind";
  const text = body.trim();
  if (!text) return "body";
  if (text.length > 500) return "body_long";
  const recent = (await sql`
    SELECT count(*)::int AS n FROM staff_reports
    WHERE staff_id = ${me.id} AND created_at > now() - interval '1 hour'`) as { n: number }[];
  if ((recent[0]?.n ?? 0) >= 10) return "too_many";
  await sql`
    INSERT INTO staff_reports (id, staff_id, department_id, kind, body)
    VALUES (${randomUUID()}, ${me.id}, ${me.department_id}, ${kind}, ${text})`;
  await audit(me.id, "staff", "report:create", { kind });
  await tellLeaders(
    me,
    {
      da: "Der er en ny indmelding fra din afdeling",
      en: "There is a new report from your department",
      fa: "گزارش تازه‌ای از بخش شما رسیده است",
    },
    "reports",
  );
  /* Reports are answered under Anmodninger, not on the employee's page. */
  await notifyManager("En indmelding", me.name, me.id, "/admin/medarbejdere?vis=fravaer#mangler");
  return null;
}

/** A report taken, seen to or closed: by the panel or a leader, with a word back. */
async function updateReport(
  reportId: string,
  status: string,
  reply: string,
  actor: string,
): Promise<string | null> {
  if (!sql) return "unavailable";
  if (!REPORT_STATUSES.includes(status as ReportStatus)) return "status";
  const text = reply.trim();
  if (text.length > 300) return "reply";
  const rows = (await sql`
    UPDATE staff_reports SET status = ${status}, reply = COALESCE(${text || null}, reply),
      handled_by = ${actor}, updated_at = now()
    WHERE id = ${reportId}
    RETURNING staff_id`) as { staff_id: string }[];
  if (!rows[0]) return "report";
  await audit(rows[0].staff_id, actor, "report:update", { id: reportId, status });
  await tellStaff(
    [rows[0].staff_id],
    status === "done"
      ? { da: "Din indmelding er klaret", en: "Your report has been dealt with", fa: "به گزارش شما رسیدگی شد" }
      : { da: "Din indmelding er opdateret", en: "Your report has been updated", fa: "گزارش شما به‌روز شد" },
    "mangler",
  );
  return null;
}

const REPORT_LIST = (where: ReturnType<NonNullable<typeof sql>>) =>
  sql!`
    SELECT r.id, r.staff_id, r.department_id, r.kind, r.body, r.status, r.reply, r.handled_by,
           r.created_at, r.updated_at, s.name, d.name AS department
    FROM staff_reports r JOIN staff s ON s.id = r.staff_id
    LEFT JOIN staff_departments d ON d.id = r.department_id
    WHERE (r.status <> 'done' OR r.updated_at > now() - interval '30 days') AND ${where}
    ORDER BY (r.status = 'new') DESC, (r.status = 'working') DESC, r.created_at DESC
    LIMIT 120`;

const withName = (row: Record<string, unknown>): ReportWithName => ({
  ...reportRow(row),
  name: String(row.name),
  department: (row.department as string | null) ?? null,
});

/** Every report still open, and those closed in the last 30 days. */
export async function adminReports(): Promise<ReportWithName[]> {
  await adminOnly("the reports");
  if (!sql) return [];
  await ensureSchema();
  const rows = (await REPORT_LIST(sql`true`)) as Record<string, unknown>[];
  return rows.map(withName);
}

export async function adminUpdateReport(
  reportId: string,
  status: string,
  reply: string,
): Promise<string | null> {
  await adminOnly("updating a report");
  return updateReport(reportId, status, reply, "admin");
}

/** The panel's list of who leads what, for the employee's own page. */
export async function adminLeaderships(staffId: string): Promise<string[]> {
  await adminOnly("an employee's departments led");
  if (!sql) return [];
  await ensureSchema();
  const rows = (await sql`
    SELECT d.name FROM staff_department_leaders l
    JOIN staff_departments d ON d.id = l.department_id
    WHERE l.staff_id = ${staffId} ORDER BY d.name`) as { name: string }[];
  return rows.map((row) => String(row.name));
}

export type LeaderView = {
  departments: { id: string; name: string }[];
  /** What the panel lets this leader do (lib/staff-rights.ts). */
  rights: LeaderRights;
  /** The people in those departments, the leader left out, with today. */
  team: {
    id: string;
    name: string;
    department_id: string | null;
    phone: string | null;
    state: ClockState;
    /** Today's planned time, from the plan or the fixed week. */
    planned: DayPlan | null;
    /** Away today on approved absence. Not why: the leader plans around
        it, and sickness is the panel's to know. */
    off: boolean;
    /** Clocked in at some point today. */
    clockedToday: boolean;
    /** Their task on today's shift: "Kasse". */
    task: string | null;
  }[];
  /** Only with the matching right; otherwise empty. */
  absences: (AbsenceRecord & { name: string })[];
  requests: RequestWithName[];
  reports: ReportWithName[];
  /** With the hours right: each person's hours this week and month, never pay. */
  hours:
    | {
        id: string;
        week: { worked: number; expected: number };
        month: { worked: number; expected: number };
      }[]
    | null;
  /** With the news right: what this leader wrote lately. */
  news: NewsItem[] | null;
  /** With the plan right: a colleague's request for a released or open
      shift in a department led, waiting for an answer. */
  openShifts: OpenShift[];
};

/**
 * What a leader sees of the departments they lead: who is in, out or off
 * today, and, by right, the leave and corrections waiting, the reports, the
 * team's hours and their own notices. Null for an employee who leads
 * nothing: the screen then shows no leader part at all.
 *
 * Every read after the gate is independent of the others and asked at once
 * (11 December 2026: one after the other they were eight round trips on
 * every page load of every leader).
 */
export async function myLeaderView(): Promise<LeaderView | null> {
  const me = await staffOnly();
  if (!sql) return null;
  const [led, rights] = await Promise.all([leaderDepartments(me.id), leaderRights(me.id)]);
  if (!led.length) return null;
  const now = new Date();
  const today = localDate(now);
  const monday = weekStart(today);
  const monthStart = `${today.slice(0, 7)}-01`;
  const hoursFrom = monthStart < monday ? monthStart : monday;
  const since = new Date(now.getTime() - 36 * 3600_000).toISOString();
  const nothing = Promise.resolve([] as Record<string, unknown>[]);
  const [
    departmentRows,
    peopleRows,
    eventRows,
    absenceRows,
    shifts,
    requestRows,
    reportRows,
    newsRows,
    openRows,
  ] = await Promise.all([
    rowsOf<{ id: string; name: string }>(sql`
      SELECT id, name FROM staff_departments WHERE id = ANY(${led}::text[]) ORDER BY lower(name)`),
    rowsOf<Record<string, unknown>>(sql`
      SELECT ${STAFF_COLUMNS} FROM staff
      WHERE active AND id <> ${me.id} AND department_id = ANY(${led}::text[]) ORDER BY name`),
    /* Today's state needs the last 36 hours; the hours need the month. */
    rowsOf<Record<string, unknown>>(sql`
      SELECT e.id::text AS id, e.staff_id, e.kind, e.at, e.source, e.note, e.voided_at,
             e.voided_reason, e.deviation, e.reason
      FROM staff_events e JOIN staff s ON s.id = e.staff_id
      WHERE s.department_id = ANY(${led}::text[]) AND e.staff_id <> ${me.id}
        AND e.at >= ${rights.hours ? new Date(`${addDays(hoursFrom, -1)}T00:00:00Z`).toISOString() : since}
      ORDER BY e.at, e.id`),
    rowsOf<Record<string, unknown>>(sql`
      SELECT a.id, a.staff_id, a.kind, a.from_date::text AS from_date, a.to_date::text AS to_date,
             a.half_day, a.note, a.status, a.requested_at, a.requested_by, a.decided_at,
             a.decision_note, s.name
      FROM staff_absence a JOIN staff s ON s.id = a.staff_id
      WHERE s.department_id = ANY(${led}::text[]) AND a.staff_id <> ${me.id}
        AND (a.status = 'requested' OR (a.status = 'approved'
             AND a.from_date <= ${today}::date AND a.to_date >= ${rights.hours ? hoursFrom : today}::date))
      ORDER BY a.from_date`),
    /* The whole week: a week with any planned shift follows the plan alone
       (planFor), so today alone would put a free day back on the fixed week. */
    shiftsBetween(hoursFrom < monday ? hoursFrom : monday, addDays(monday, 6)),
    rights.corrections
      ? rowsOf<Record<string, unknown>>(sql`
          SELECT r.id, r.staff_id, r.date::text AS date, r.event_kind, r.time, r.reason, r.status,
                 r.decision_note, r.requested_at, r.decided_at, s.name
          FROM staff_requests r JOIN staff s ON s.id = r.staff_id
          WHERE r.status = 'requested' AND s.department_id = ANY(${led}::text[])
            AND r.staff_id <> ${me.id}
          ORDER BY r.requested_at`)
      : nothing,
    rights.reports ? (REPORT_LIST(sql`true`) as Promise<Record<string, unknown>[]>) : nothing,
    rights.news
      ? rowsOf<Record<string, unknown>>(sql`
          SELECT n.id, n.title, n.body, n.department_id, n.created_at, NULL AS author
          FROM staff_news n WHERE n.posted_by = ${me.id}
          ORDER BY n.created_at DESC LIMIT 5`)
      : nothing,
    rights.plan
      ? openShiftsBetween(today, addDays(today, AHEAD_DAYS))
      : Promise.resolve([] as OpenShift[]),
  ]);
  const people = peopleRows.map(staffRow);
  const events = eventRows.map(eventRow);
  const recent = events.filter((event) => event.at >= since);
  const reports = reportRows.filter(
    (row) =>
      String(row.staff_id) !== me.id &&
      row.department_id &&
      led.includes(String(row.department_id)),
  );
  const team = people.map((person) => {
    const own = recent.filter((event) => event.staff_id === person.id);
    const off = absenceRows.find(
      (row) =>
        String(row.staff_id) === person.id &&
        row.status === "approved" &&
        String(row.from_date) <= today &&
        String(row.to_date) >= today,
    );
    return {
      id: person.id,
      name: person.name,
      department_id: person.department_id,
      phone: person.phone,
      state: clockState(own, now),
      planned: planFor(today, { ...person, planned: plannedOf(shifts, person.id) }),
      off: Boolean(off),
      clockedToday: own.some(
        (event) => !event.voided_at && event.kind === "in" && localDate(event.at) === today,
      ),
      task:
        shifts.find((shift) => shift.staff_id === person.id && shift.date === today)?.task ?? null,
    };
  });
  const hours = rights.hours
    ? people.map((person) => {
        const own = events.filter((event) => event.staff_id === person.id);
        const absences = absenceRows
          .filter((row) => String(row.staff_id) === person.id)
          .map(absenceRow);
        const contract = { ...person, planned: plannedOf(shifts, person.id) };
        const week = summarize(monday, addDays(monday, 6), own, absences, contract, now);
        const month = summarize(monthStart, lastOfMonth(today), own, absences, contract, now);
        return {
          id: person.id,
          week: { worked: week.workedMinutes, expected: week.expectedMinutes },
          month: { worked: month.workedMinutes, expected: month.expectedMinutes },
        };
      })
    : null;
  return {
    departments: departmentRows.map((department) => ({
      id: String(department.id),
      name: String(department.name),
    })),
    rights,
    team,
    absences: rights.absence
      ? absenceRows
          .filter((row) => row.status === "requested")
          .map((row) => ({ ...absenceRow(row), name: String(row.name) }))
      : [],
    requests: requestRows.map((row) => ({ ...requestRow(row), name: String(row.name) })),
    reports: reports.map(withName),
    hours,
    news: rights.news ? newsRows.map(newsRow) : null,
    openShifts: openRows.filter(
      (open) =>
        open.status === "requested" &&
        open.department_id !== null &&
        led.includes(open.department_id) &&
        open.requested_by !== me.id &&
        open.owner_id !== me.id,
    ),
  };
}

/** The last day of a date's month. */
function lastOfMonth(date: string): string {
  const [y, m] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10);
}

/** Leave in a department the leader leads, never their own. */
export async function leaderDecideAbsence(
  absenceId: string,
  approve: boolean,
  note: string,
): Promise<string | null> {
  const leader = await leaderOnly("absence");
  if (!sql) return "unavailable";
  const rows = (await sql`
    SELECT staff_id FROM staff_absence WHERE id = ${absenceId} AND status = 'requested'`) as {
    staff_id: string;
  }[];
  if (!rows[0]) return "absence";
  if (!(await leaderMay(leader, String(rows[0].staff_id)))) return "scope";
  const range = (await sql`
    SELECT from_date::text AS from_date, to_date::text AS to_date FROM staff_absence
    WHERE id = ${absenceId}`) as { from_date: string; to_date: string }[];
  if (range[0] && (await touchesLocked(range[0].from_date, range[0].to_date))) return "locked";
  return (await decideAbsence(absenceId, approve, note, `leader:${leader.me.id}`))
    ? null
    : "absence";
}

/** A correction in a department the leader leads, never their own. */
export async function leaderDecideRequest(
  requestId: string,
  approve: boolean,
  note: string,
): Promise<string | null> {
  const leader = await leaderOnly("corrections");
  if (!sql) return "unavailable";
  const rows = (await sql`
    SELECT staff_id FROM staff_requests WHERE id = ${requestId} AND status = 'requested'`) as {
    staff_id: string;
  }[];
  if (!rows[0]) return "request";
  if (!(await leaderMay(leader, String(rows[0].staff_id)))) return "scope";
  const result = await decideRequest(requestId, approve, note, `leader:${leader.me.id}`);
  return "error" in result ? result.error : null;
}

/** A report from a department the leader leads, never their own. */
export async function leaderUpdateReport(
  reportId: string,
  status: string,
  reply: string,
): Promise<string | null> {
  const leader = await leaderOnly("reports");
  if (!sql) return "unavailable";
  const rows = (await sql`
    SELECT staff_id, department_id FROM staff_reports WHERE id = ${reportId}`) as {
    staff_id: string;
    department_id: string | null;
  }[];
  const report = rows[0];
  if (!report) return "report";
  if (
    String(report.staff_id) === leader.me.id ||
    !report.department_id ||
    !leader.departments.includes(String(report.department_id))
  ) {
    return "scope";
  }
  return updateReport(reportId, status, reply, `leader:${leader.me.id}`);
}

/* ---- Leaders and their rights (11 December 2026) --------------------------- */
/* The owner: a leader is added beside the employees, the panel gives each the
   rights they should have, and a leader with the right plans the
   department's shifts, writes to it and sees its hours. Pay, the panel and a
   leader's own requests are never theirs. */

export type LeaderEntry = {
  id: string;
  name: string;
  number: number;
  departments: { id: string; name: string }[];
  rights: LeaderRights;
};

/** Every active leader, the departments they lead and what they may do. */
export async function adminLeaders(): Promise<LeaderEntry[]> {
  await adminOnly("the leaders and their rights");
  if (!sql) return [];
  await ensureSchema();
  const rows = (await sql`
    SELECT s.id, s.name, s.number, d.id AS department_id, d.name AS department_name,
           r.absence, r.corrections, r.reports, r.plan, r.news, r.hours,
           r.staff_id IS NULL AS defaults
    FROM staff_department_leaders l
    JOIN staff s ON s.id = l.staff_id AND s.active
    JOIN staff_departments d ON d.id = l.department_id
    LEFT JOIN staff_leader_rights r ON r.staff_id = s.id
    ORDER BY lower(s.name), s.id, lower(d.name)`) as Record<string, unknown>[];
  const byId = new Map<string, LeaderEntry>();
  for (const row of rows) {
    const id = String(row.id);
    const entry = byId.get(id) ?? {
      id,
      name: String(row.name),
      number: Number(row.number),
      departments: [],
      rights: joinedRights(row),
    };
    entry.departments.push({ id: String(row.department_id), name: String(row.department_name) });
    byId.set(id, entry);
  }
  return [...byId.values()];
}

/** A leader made, or changed: the departments they lead and their rights, at once. */
export async function adminSaveLeader(
  staffId: string,
  departmentIds: string[],
  rights: LeaderRights,
): Promise<string | null> {
  await adminOnly("saving a leader and their rights");
  if (!sql) return "unavailable";
  await ensureSchema();
  const person = await rowsOf<{ name: string }>(
    sql`SELECT name FROM staff WHERE id = ${staffId} AND active`,
  );
  if (!person[0]) return "staff";
  const ids = [...new Set(departmentIds)];
  if (!ids.length) return "leader_departments";
  const known = await rowsOf<{ id: string; name: string }>(sql`
    SELECT id, name FROM staff_departments WHERE id = ANY(${ids}::text[]) ORDER BY lower(name)`);
  if (known.length !== ids.length) return "department";
  const db = sql;
  await db.transaction([
    db`
      DELETE FROM staff_department_leaders
      WHERE staff_id = ${staffId} AND NOT (department_id = ANY(${ids}::text[]))`,
    ...ids.map(
      (id) => db`
        INSERT INTO staff_department_leaders (department_id, staff_id)
        VALUES (${id}, ${staffId}) ON CONFLICT DO NOTHING`,
    ),
    db`
      INSERT INTO staff_leader_rights (staff_id, absence, corrections, reports, plan, news, hours)
      VALUES (${staffId}, ${rights.absence}, ${rights.corrections}, ${rights.reports},
              ${rights.plan}, ${rights.news}, ${rights.hours})
      ON CONFLICT (staff_id) DO UPDATE SET
        absence = EXCLUDED.absence, corrections = EXCLUDED.corrections,
        reports = EXCLUDED.reports, plan = EXCLUDED.plan, news = EXCLUDED.news,
        hours = EXCLUDED.hours, updated_at = now()`,
  ]);
  await audit(staffId, "admin", "leader:save", {
    departments: known.map((row) => row.name),
    rights: LEADER_RIGHTS.filter((right) => rights[right]),
  });
  return null;
}

/** No longer a leader anywhere: every department and every right at once. */
export async function adminRemoveLeader(staffId: string): Promise<string | null> {
  await adminOnly("removing a leader");
  if (!sql) return "unavailable";
  await ensureSchema();
  const removed = await rowsOf<{ department_id: string }>(sql`
    DELETE FROM staff_department_leaders WHERE staff_id = ${staffId} RETURNING department_id`);
  await sql`DELETE FROM staff_leader_rights WHERE staff_id = ${staffId}`;
  if (!removed.length) return "leader";
  await audit(staffId, "admin", "leader:remove", { departments: removed.length });
  return null;
}

/** How far ahead a leader plans: this week and eight more, as the team plan shows. */
const LEADER_WEEKS = 8;

export type LeaderPlan = {
  monday: string;
  /** The first and last Monday the leader may open. */
  first: string;
  last: string;
  today: string;
  /** A week touching a month approved for payroll. */
  locked: boolean;
  departments: { id: string; name: string }[];
  team: {
    id: string;
    name: string;
    department_id: string | null;
    from: string;
    to: string | null;
  }[];
  /** The plan as it will be once sent: the sent plan with the drafts on it. */
  shifts: PlannedShift[];
  /** "staffId:date" for every unsent change this week. */
  changed: string[];
  /** Unsent changes for the leader's people, every week. */
  pending: number;
  /** Away or asked to be away. Never why: sickness is the panel's to know. */
  away: { staff_id: string; from: string; to: string; asked: boolean }[];
  unavailable: (Unavailability & { staff_id: string })[];
  types: ShiftType[];
};

/** A week of the leader's departments, to plan. */
export async function myLeaderPlan(monday: string): Promise<LeaderPlan | null> {
  const leader = await leaderOnly("plan");
  if (!sql) return null;
  const today = localDate(new Date());
  const first = weekStart(today);
  const last = addDays(first, LEADER_WEEKS * 7);
  const start =
    isIsoDate(monday) && weekStart(monday) === monday && monday >= first && monday <= last
      ? monday
      : first;
  const sunday = addDays(start, 6);
  const [departments, peopleRows, planned, pending, awayRows, marks, typeRows, locked] =
    await Promise.all([
      rowsOf<{ id: string; name: string }>(sql`
        SELECT id, name FROM staff_departments
        WHERE id = ANY(${leader.departments}::text[]) ORDER BY lower(name)`),
      rowsOf<Record<string, unknown>>(sql`
        SELECT id, name, department_id, started_on::text AS started_on, ended_on::text AS ended_on
        FROM staff
        WHERE active AND id <> ${leader.me.id} AND department_id = ANY(${leader.departments}::text[])
          AND started_on <= ${sunday}::date AND (ended_on IS NULL OR ended_on >= ${start}::date)
        ORDER BY name`),
      plannedBetween(start, sunday),
      rowsOf<{ n: number }>(sql`
        SELECT count(*)::int AS n FROM staff_shift_drafts d JOIN staff s ON s.id = d.staff_id
        WHERE s.department_id = ANY(${leader.departments}::text[]) AND d.staff_id <> ${leader.me.id}`),
      rowsOf<Record<string, unknown>>(sql`
        SELECT staff_id, from_date::text AS from_date, to_date::text AS to_date, status
        FROM staff_absence
        WHERE status IN ('approved', 'requested')
          AND from_date <= ${sunday}::date AND to_date >= ${start}::date`),
      availabilityOf(null, start, sunday),
      rowsOf<Record<string, unknown>>(sql`
        SELECT id, name, start_time, end_time, break_minutes, color FROM staff_shift_types
        ORDER BY start_time, name`),
      touchesLocked(start, sunday),
    ]);
  const ids = new Set(peopleRows.map((row) => String(row.id)));
  return {
    monday: start,
    first,
    last,
    today,
    locked,
    departments: departments.map((row) => ({ id: String(row.id), name: String(row.name) })),
    team: peopleRows.map((row) => ({
      id: String(row.id),
      name: String(row.name),
      department_id: (row.department_id as string | null) ?? null,
      from: String(row.started_on).slice(0, 10),
      to: row.ended_on ? String(row.ended_on).slice(0, 10) : null,
    })),
    shifts: planned.shifts.filter((shift) => ids.has(shift.staff_id)),
    changed: planned.changed.filter((key) => ids.has(key.slice(0, key.indexOf(":")))),
    pending: Number(pending[0]?.n ?? 0),
    away: awayRows
      .filter((row) => ids.has(String(row.staff_id)))
      .map((row) => ({
        staff_id: String(row.staff_id),
        from: String(row.from_date),
        to: String(row.to_date),
        asked: row.status === "requested",
      })),
    unavailable: [...ids].flatMap((staffId) =>
      unavailableBetween(
        start,
        sunday,
        marks.days.filter((item) => item.staff_id === staffId),
        marks.rules.filter((item) => item.staff_id === staffId),
      ).map((item) => ({ ...item, staff_id: staffId })),
    ),
    types: typeRows.map((row) => ({
      id: String(row.id),
      name: String(row.name),
      color: shiftColor(row.color),
      start: String(row.start_time),
      end: String(row.end_time),
      break: Number(row.break_minutes ?? 0),
    })),
  };
}

/**
 * One shift set or removed by a leader, as a draft: someone in a department
 * they lead, never themselves, from today to the last week they may open,
 * never in a month approved for payroll. A past day is the panel's: its
 * change rewrites what the day owed.
 */
export async function leaderSetShift(
  staffId: string,
  date: string,
  plan: DayPlan | null,
  typeId: string | null,
  task: string | null,
): Promise<string | null> {
  const leader = await leaderOnly("plan");
  if (!sql) return "unavailable";
  if (!isIsoDate(date)) return "date";
  const today = localDate(new Date());
  if (date < today || date > addDays(weekStart(today), LEADER_WEEKS * 7 + 6)) return "date";
  if (!(await leaderMay(leader, staffId))) return "scope";
  if (await touchesLocked(date, date)) return "locked";
  const employed = await rowsOf(sql`
    SELECT 1 FROM staff WHERE id = ${staffId}
      AND started_on <= ${date}::date AND (ended_on IS NULL OR ended_on >= ${date}::date)`);
  if (!employed.length) return "staff";
  if (plan) {
    if (!validShift(plan)) return "shift";
    if (task && task.length > TASK_MAX) return "task";
  }
  /* The panel's note on the shift stays: a leader does not write notes. */
  const current = (await plannedBetween(date, date)).shifts.find(
    (shift) => shift.staff_id === staffId,
  );
  await draftShift(
    staffId,
    date,
    plan
      ? {
          ...plan,
          note: current?.note ?? null,
          type_id: await knownType(typeId),
          task: task || null,
        }
      : null,
  );
  await audit(
    staffId,
    `leader:${leader.me.id}`,
    plan ? "shift:set" : "shift:remove",
    plan ? { date, start: plan.start, end: plan.end } : { date },
  );
  return null;
}

/** The ids a leader plans for: their departments' people, never themselves. */
async function leaderPeople(leader: Leader): Promise<string[]> {
  if (!sql) return [];
  const rows = await rowsOf<{ id: string }>(sql`
    SELECT id FROM staff
    WHERE department_id = ANY(${leader.departments}::text[]) AND id <> ${leader.me.id}`);
  return rows.map((row) => String(row.id));
}

/** The leader's departments' unsent changes made live, and those whose days changed told. */
export async function leaderPublishPlan(): Promise<{ sent: number; people: number }> {
  const leader = await leaderOnly("plan");
  if (!sql) return { sent: 0, people: 0 };
  return publishDrafts(await leaderPeople(leader), `leader:${leader.me.id}`);
}

/** The leader's departments' unsent changes thrown away. */
export async function leaderDiscardPlan(): Promise<number> {
  const leader = await leaderOnly("plan");
  if (!sql) return 0;
  const ids = await leaderPeople(leader);
  if (!ids.length) return 0;
  const rows = await rowsOf(sql`
    DELETE FROM staff_shift_drafts WHERE staff_id = ANY(${ids}::text[]) RETURNING date`);
  await audit(null, `leader:${leader.me.id}`, "shift:discard", { changes: rows.length });
  return rows.length;
}

/** A notice to one department the leader leads, as Firmanyt, at most ten a day. */
export async function leaderPostNews(
  title: string,
  body: string,
  departmentId: string,
): Promise<string | null> {
  const leader = await leaderOnly("news");
  if (!sql) return "unavailable";
  if (!leader.departments.includes(departmentId)) return "scope";
  if (!title.trim() || title.length > 120) return "news_title";
  if (!body.trim() || body.length > 2000) return "length";
  const recent = await rowsOf<{ n: number }>(sql`
    SELECT count(*)::int AS n FROM staff_news
    WHERE posted_by = ${leader.me.id} AND created_at > now() - interval '1 day'`);
  if ((recent[0]?.n ?? 0) >= 10) return "too_many";
  const id = randomUUID();
  await sql`
    INSERT INTO staff_news (id, title, body, department_id, posted_by)
    VALUES (${id}, ${title.trim()}, ${body.trim()}, ${departmentId}, ${leader.me.id})`;
  await audit(leader.me.id, `leader:${leader.me.id}`, "news:post", { id });
  const readers = await rowsOf<{ id: string }>(sql`
    SELECT id FROM staff
    WHERE active AND department_id = ${departmentId} AND id <> ${leader.me.id}`);
  await tellStaff(
    readers.map((row) => String(row.id)),
    { da: "Der er nyt fra din afdeling", en: "There is news from your department", fa: "اطلاعیه‌ی تازه‌ای از بخش شما رسیده است" },
    "beskeder",
    false,
  );
  return null;
}

/** A leader's own notice taken down; nobody else's. */
export async function leaderDeleteNews(id: string): Promise<boolean> {
  const leader = await leaderOnly("news");
  if (!sql) return false;
  const rows = await rowsOf(sql`
    DELETE FROM staff_news WHERE id = ${id} AND posted_by = ${leader.me.id} RETURNING id`);
  if (rows.length) await audit(leader.me.id, `leader:${leader.me.id}`, "news:delete", { id });
  return rows.length > 0;
}

/* ---- Reminders on a schedule (11 December 2026) ---------------------------- */
/* The rule is dueReminders() in lib/staff-time.ts; this is the sweep that asks
   it for every active employee and sends what is due, once. Something calls
   /api/cron/staff every few minutes; the sweep runs at most once a minute
   and answers the same whether it ran or not. */

const REMINDER_KEYS = {
  lead: "reminder_lead",
  notIn: "reminder_not_in",
  notOut: "reminder_not_out",
  manager: "reminder_manager",
} as const;

function reminderSettingsFrom(rows: { key: string; value: string }[]): ReminderSettings {
  const value = (key: string) => rows.find((row) => row.key === key)?.value;
  const lead = Number(value(REMINDER_KEYS.lead) ?? REMINDER_DEFAULTS.leadMinutes);
  return {
    leadMinutes: (REMINDER_LEADS as readonly number[]).includes(lead)
      ? lead
      : REMINDER_DEFAULTS.leadMinutes,
    notIn: (value(REMINDER_KEYS.notIn) ?? "on") === "on",
    notOut: (value(REMINDER_KEYS.notOut) ?? "on") === "on",
    manager: value(REMINDER_KEYS.manager) === "on",
  };
}

/** The reminders as the manager set them, and when the sweep last ran. */
export const NOTICE_DAYS = [0, 7, 14, 21, 28] as const;

/** How many of the active employees a reminder can reach: push is the only way it goes. */
export type PushReach = { configured: boolean; on: number; active: number };

export async function adminReminderSettings(): Promise<
  ReminderSettings & { lastRun: string | null; noticeDays: number; push: PushReach }
> {
  await adminOnly("the reminder settings");
  const configured = pushPublicKey() !== null;
  if (!sql) {
    return {
      ...REMINDER_DEFAULTS,
      lastRun: null,
      noticeDays: 0,
      push: { configured, on: 0, active: 0 },
    };
  }
  await ensureSchema();
  const [rows, reach] = await Promise.all([
    rowsOf<{ key: string; value: string }>(sql`
      SELECT key, value FROM staff_settings
      WHERE key LIKE 'reminder%' OR key = 'plan_notice_days'`),
    rowsOf<{ on: number; active: number }>(sql`
      SELECT count(*) FILTER (WHERE EXISTS (
               SELECT 1 FROM staff_push p
               WHERE p.staff_id = s.id AND p.pin_version = s.pin_version))::int AS on,
             count(*)::int AS active
      FROM staff s WHERE s.active`),
  ]);
  const notice = Number(rows.find((row) => row.key === "plan_notice_days")?.value ?? 0);
  return {
    ...reminderSettingsFrom(rows),
    lastRun: rows.find((row) => row.key === "reminders_run")?.value ?? null,
    noticeDays: (NOTICE_DAYS as readonly number[]).includes(notice) ? notice : 0,
    push: { configured, on: reach[0]?.on ?? 0, active: reach[0]?.active ?? 0 },
  };
}

export async function adminSaveReminderSettings(
  input: ReminderSettings & { noticeDays: number },
): Promise<boolean> {
  await adminOnly("changing the reminders");
  if (
    !sql ||
    !(REMINDER_LEADS as readonly number[]).includes(input.leadMinutes) ||
    !(NOTICE_DAYS as readonly number[]).includes(input.noticeDays)
  )
    return false;
  await ensureSchema();
  const keys = [
    REMINDER_KEYS.lead,
    REMINDER_KEYS.notIn,
    REMINDER_KEYS.notOut,
    REMINDER_KEYS.manager,
    "plan_notice_days",
  ];
  const values = [
    String(input.leadMinutes),
    input.notIn ? "on" : "off",
    input.notOut ? "on" : "off",
    input.manager ? "on" : "off",
    String(input.noticeDays),
  ];
  await sql`
    INSERT INTO staff_settings (key, value)
    SELECT * FROM unnest(${keys}::text[], ${values}::text[])
    ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`;
  await audit(null, "admin", "reminders:save", input);
  return true;
}

/*
 * The sweep's gate. With CRON_SECRET set on the host, the caller must bring
 * it; either way the sweep runs only if it wins this minute's claim, so a
 * stranger calling the address over and over sends nothing that was not due
 * and learns nothing: the route answers 204 whatever happened.
 */
async function sweepOnly(token: string | null): Promise<void> {
  const secret = process.env.CRON_SECRET;
  const digest = (value: string) => createHash("sha256").update(value).digest();
  if (secret && !(token && timingSafeEqual(digest(token), digest(secret))))
    throw new StaffDenied("no sweep key");
  if (!sql) throw new StaffDenied("no database");
  await ensureSchema();
  const claimed = (await sql`
    INSERT INTO staff_settings (key, value) VALUES ('reminders_run', ${new Date().toISOString()})
    ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value
    WHERE staff_settings.value::timestamptz < now() - interval '50 seconds'
    RETURNING key`) as unknown[];
  if (!claimed.length) throw new StaffDenied("swept a moment ago");
}

/** Sends what is due now, once; the number sent. */
export async function runReminders(token: string | null, now = new Date()): Promise<number> {
  await sweepOnly(token);
  if (!sql) return 0;
  const today = localDate(now);
  await retireEnded(today);
  const monday = weekStart(today);
  /* Five reads that do not wait on each other: one round trip's time. */
  const [settingsRows, staffRows, shifts, eventRows, leaveRows] = await Promise.all([
    rowsOf<{ key: string; value: string }>(
      sql`SELECT key, value FROM staff_settings WHERE key LIKE 'reminder%'`,
    ),
    rowsOf(sql`SELECT ${STAFF_COLUMNS} FROM staff WHERE active`),
    shiftsBetween(addDays(monday, -7), addDays(monday, 6)),
    rowsOf(sql`
      SELECT e.id::text AS id, e.staff_id, e.kind, e.at, e.source, e.note,
             e.voided_at, e.voided_reason, e.deviation, e.reason
      FROM staff_events e
      WHERE e.at > now() - interval '36 hours' AND e.voided_at IS NULL
      ORDER BY e.at, e.id`),
    rowsOf<{ staff_id: string }>(sql`
      SELECT DISTINCT staff_id FROM staff_absence
      WHERE status = 'approved' AND from_date <= ${today}::date AND to_date >= ${today}::date`),
  ]);
  const settings = reminderSettingsFrom(settingsRows);
  const events = eventRows.map(eventRow);
  const onLeave = new Set(leaveRows.map((row) => String(row.staff_id)));
  let sent = 0;
  for (const row of staffRows) {
    const staff = staffRow(row);
    const contract = { ...publicStaff(staff), planned: plannedOf(shifts, staff.id) };
    const own = events.filter((event) => event.staff_id === staff.id);
    for (const item of dueReminders(now, contract, own, onLeave.has(staff.id), settings)) {
      const fresh = (await sql`
        INSERT INTO staff_reminders (staff_id, kind, ref)
        VALUES (${staff.id}, ${item.kind}, ${item.ref})
        ON CONFLICT DO NOTHING RETURNING staff_id`) as unknown[];
      if (!fresh.length) continue;
      sent += 1;
      if (item.kind === "shift_soon") {
        await tellStaff(
          [staff.id],
          {
            da: `Din vagt begynder kl. ${item.time}.`,
            en: `Your shift starts at ${item.time}.`,
            fa: `شیفت شما ساعت ${item.time} شروع می‌شود.`,
          },
          "stempl",
          false,
        );
      } else if (item.kind === "not_out") {
        await tellStaff(
          [staff.id],
          {
            da: `Du er stemplet ind siden kl. ${item.time}. Husk at stemple ud.`,
            en: `You have been clocked in since ${item.time}. Remember to clock out.`,
            fa: `ورودتان از ساعت ${item.time} ثبت شده است. ثبت خروج را فراموش نکنید.`,
          },
          "stempl",
          false,
        );
      } else {
        await tellStaff(
          [staff.id],
          {
            da: `Du er ikke stemplet ind til din vagt kl. ${item.time}.`,
            en: `You have not clocked in for your shift at ${item.time}.`,
            fa: `برای شیفت ساعت ${item.time} ورود ثبت نکرده‌اید.`,
          },
          "stempl",
          false,
        );
        /* The leaders hear that someone has not come in, never who on the
           lock screen: their screen says who. */
        await tellLeaders(
          staff,
          {
            da: "En i din afdeling er ikke stemplet ind til sin vagt.",
            en: "Someone in your department has not clocked in for their shift.",
            fa: "یکی از کارکنان بخش شما برای شیفتش ورود ثبت نکرده است.",
          },
          "absence",
          false,
        );
        if (settings.manager)
          await notifyManager("En vagt uden indstempling", staff.name, staff.id);
      }
    }
  }
  await sql`DELETE FROM staff_reminders WHERE sent_at < now() - interval '14 days'`;
  if (sent) await audit(null, "system", "reminders:sent", { sent });
  return sent;
}
