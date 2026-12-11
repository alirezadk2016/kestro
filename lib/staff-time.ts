/*
 * Working time, worked out from the clock's events (28 November 2026).
 *
 * Pure functions: no database, no clock of their own. The employee screen,
 * the office terminal, the admin timesheet and the payroll export all call
 * these, so a day's hours are counted one way everywhere.
 *
 * Rules, in the order they apply:
 *
 *   - Days are Copenhagen days. Denmark and Norway share the time zone, and
 *     a timestamp is stored in UTC and only turned into a date here.
 *   - A shift belongs to the day it started on, so a night that runs past
 *     midnight is one shift, not two halves.
 *   - Breaks are subtracted. A break still open when the employee clocks out
 *     ends at the clock-out.
 *   - A shift with no clock-out is open while it is younger than STALE_HOURS
 *     and the employee is "in"; after that it is flagged for the manager to
 *     correct, and it counts nothing until it is. Guessing an end time would
 *     put hours on a payslip that nobody worked, or take hours off one.
 *   - Expected time is the contract's weekly hours spread over Monday to
 *     Friday, nothing on a weekend or a public holiday, and nothing outside
 *     the employment.
 *   - Counting starts on the later of the first working day and the day
 *     the employee was added to the clock. An employee who has worked here
 *     since 2023 and is added today does not owe every day since 2023, which
 *     is what reading only the first working day did.
 *   - Today is not owed until it is over. Until then it adds overtime once
 *     the day's norm is passed and takes nothing away, so the balance at 8
 *     in the morning is yesterday's balance, not that minus a whole day.
 *   - Approved leave, sickness and unpaid leave take the day's expected time
 *     away, so they neither earn nor cost overtime. Time off in lieu does
 *     not: it is the day the overtime balance pays for.
 *   - Two flags from the working-time rules both countries share: a rest
 *     shorter than 11 hours between two shifts, and a shift longer than
 *     13 hours (the most a day can hold with that rest). A third (29
 *     November 2026): a seventh day worked in a row, with no day off in the
 *     seven. The 48-hour average is worked out by averageWeeklyMinutes.
 *   - A shift the manager planned for a date (the shift plan) is that day's
 *     norm, before the fixed week; a week with any planned shift follows the
 *     plan, and its other days are off.
 */

export const TIME_ZONE = "Europe/Copenhagen";
export const STALE_HOURS = 16;
const MINUTE = 60_000;

export type StaffCountry = "DK" | "NO";
export type EventKind = "in" | "out" | "break_start" | "break_end";
export type EventSource = "phone" | "terminal" | "admin";
export type AbsenceKind =
  | "ferie"
  | "syg"
  | "barn_syg"
  | "afspadsering"
  | "fri"
  /* Four Danish kinds added 11 December 2026, after a comparison with the
     staff apps Danish workplaces use: the sixth holiday week of many
     agreements, care days, parental leave, and a course or training. */
  | "feriefridag"
  | "omsorgsdag"
  | "barsel"
  | "kursus";
export type AbsenceStatus = "requested" | "approved" | "rejected";

export type ClockEvent = {
  id: number;
  kind: EventKind;
  /** ISO timestamp the event counts as. */
  at: string;
  source: EventSource;
  note: string | null;
  /** Set when a manager corrected it away; kept, never deleted. */
  voided_at: string | null;
  voided_reason: string | null;
  /** Late, early or overtime against the plan, as the server saw it. */
  deviation?: Deviation | null;
  /** The employee's reason for it: sorry, agreed with the manager, extra work, other. */
  reason?: ReasonCode | null;
};

export type Deviation = "late" | "early" | "overtime";
export type ReasonCode = "sorry" | "agreed" | "extra" | "other";
export const REASON_CODES: ReasonCode[] = ["sorry", "agreed", "extra", "other"];

export type Absence = {
  id: string;
  kind: AbsenceKind;
  from_date: string;
  to_date: string;
  half_day: boolean;
  status: AbsenceStatus;
  note: string | null;
};

export type Employment = "fuldtid" | "deltid" | "timeloen";
export const EMPLOYMENTS: Employment[] = ["fuldtid", "deltid", "timeloen"];

/** The longest a shift's task may be: a word or two, "Kasse og opfyldning". */
export const TASK_MAX = 60;

/** What an employee reports to their leader (1 December 2026): something
    is short, something is broken, or anything else that needs seeing to. */
export type ReportKind = "mangler" | "defekt" | "andet";
export const REPORT_KINDS: ReportKind[] = ["mangler", "defekt", "andet"];
/** New until a leader or the manager takes it, then being seen to, then done. */
export type ReportStatus = "new" | "working" | "done";
export const REPORT_STATUSES: ReportStatus[] = ["new", "working", "done"];

/** One weekday's working time: "08:00" to "16:00" with a 30-minute break. */
export type DayPlan = { start: string; end: string; break: number };
/** ISO weekdays, "1" Monday to "7" Sunday. A missing day is a day off. */
export type Schedule = Partial<Record<"1" | "2" | "3" | "4" | "5" | "6" | "7", DayPlan>>;
export const WEEKDAY_KEYS = ["1", "2", "3", "4", "5", "6", "7"] as const;

export type Contract = {
  country: StaffCountry;
  weekly_minutes: number;
  started_on: string;
  ended_on: string | null;
  /** First day the clock counts; defaults to started_on. */
  counts_from?: string;
  /** A fixed week, if the manager has set one; otherwise the weekly hours
      are spread evenly over Monday to Friday. */
  schedule?: Schedule | null;
  /** Hourly staff owe no norm: their hours are what they worked. */
  employment?: Employment;
  /** Shifts from the shift plan, by date. A week with any of them follows
      the plan alone: its days without one are off. */
  planned?: Record<string, DayPlan>;
};

/** Whether the shift plan covers the week a date is in. */
function plannedWeek(date: string, contract: Contract): boolean {
  if (!contract.planned) return false;
  const monday = weekStart(date);
  return Object.keys(contract.planned).some((day) => weekStart(day) === monday);
}

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const toMinutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));

export function planMinutes(plan: DayPlan): number {
  return Math.max(0, toMinutes(plan.end) - toMinutes(plan.start) - plan.break);
}

/** A schedule as stored, or null if it is not one. Same-day shifts only. */
export function parseSchedule(value: unknown): Schedule | null {
  const raw =
    typeof value === "string"
      ? (() => {
          try {
            return JSON.parse(value);
          } catch {
            return null;
          }
        })()
      : value;
  if (!raw || typeof raw !== "object") return null;
  const schedule: Schedule = {};
  for (const key of WEEKDAY_KEYS) {
    const day = (raw as Record<string, unknown>)[key] as Record<string, unknown> | undefined;
    if (!day) continue;
    const start = String(day.start ?? "");
    const end = String(day.end ?? "");
    const pause = Number(day.break ?? 0);
    if (!TIME.test(start) || !TIME.test(end) || toMinutes(end) <= toMinutes(start)) return null;
    if (!Number.isInteger(pause) || pause < 0 || pause >= toMinutes(end) - toMinutes(start))
      return null;
    schedule[key] = { start, end, break: pause };
  }
  return Object.keys(schedule).length ? schedule : null;
}

export function scheduleWeeklyMinutes(schedule: Schedule): number {
  return WEEKDAY_KEYS.reduce(
    (sum, key) => sum + (schedule[key] ? planMinutes(schedule[key]) : 0),
    0,
  );
}

/** The planned working time on a date: the shift plan first, then the fixed week. */
export function planFor(date: string, contract: Contract): DayPlan | null {
  const planned = contract.planned?.[date];
  if (planned) return planned;
  if (plannedWeek(date, contract)) return null;
  if (!contract.schedule || contract.employment === "timeloen") return null;
  const iso = String(((weekday(date) + 6) % 7) + 1) as (typeof WEEKDAY_KEYS)[number];
  return contract.schedule[iso] ?? null;
}

/** How late counts as late: ten minutes after the planned start. */
export const LATE_GRACE_MINUTES = 10;
/** How early counts as leaving early: ten minutes before the planned end. */
export const EARLY_GRACE_MINUTES = 10;
/** How long past the end counts as overtime to explain: fifteen minutes. */
export const OVERTIME_GRACE_MINUTES = 15;

/*
 * A clock event that departs from the plan (29 November 2026, at the owner's
 * request): a clock-in after the planned start, a clock-out before the
 * planned end or well past it. The employee is asked for a reason, as Quinyx
 * and Planday ask for a comment on a late or early punch, and the manager
 * sees it beside the time. Without a plan for the day, only overtime past
 * the day's norm is asked about; hourly staff are never asked.
 */
export function deviationFor(
  kind: EventKind,
  at: Date,
  events: ClockEvent[],
  contract: Contract,
): { deviation: Deviation; minutes: number } | null {
  if (kind !== "in" && kind !== "out") return null;
  const shifts = buildShifts(events, at);
  /* A clock-out belongs to the day its shift began, even after midnight. */
  const running = shifts.at(-1)?.running ? shifts.at(-1) : undefined;
  if (kind === "out" && !running) return null;
  const date = kind === "out" ? (running as Shift).date : localDate(at);
  if (contract.employment === "timeloen" && !contract.planned?.[date]) return null;
  const minute = toMinutes(localTime(at)) + (localDate(at) === date ? 0 : 24 * 60);
  const plan = planFor(date, contract);
  const sameDay = shifts.filter((shift) => shift.date === date);
  if (kind === "in") {
    if (!plan || sameDay.length) return null;
    const late = minute - toMinutes(plan.start);
    return late > LATE_GRACE_MINUTES ? { deviation: "late", minutes: late } : null;
  }
  if (plan) {
    const early = toMinutes(plan.end) - minute;
    if (early > EARLY_GRACE_MINUTES) return { deviation: "early", minutes: early };
    const over = minute - toMinutes(plan.end);
    return over > OVERTIME_GRACE_MINUTES ? { deviation: "overtime", minutes: over } : null;
  }
  const norm = expectedMinutes(date, contract);
  if (!norm) return null;
  const worked = sameDay.reduce((sum, shift) => sum + shift.workedMinutes, 0);
  const over = worked - norm;
  return over > OVERTIME_GRACE_MINUTES ? { deviation: "overtime", minutes: over } : null;
}

/** The later of the first working day and the day the employee was added. */
export function countsFrom(startedOn: string, createdAt: string): string {
  const added = localDate(createdAt);
  return added > startedOn ? added : startedOn;
}

export const ABSENCE_KINDS: AbsenceKind[] = [
  "ferie",
  "feriefridag",
  "afspadsering",
  "omsorgsdag",
  "kursus",
  "barsel",
  "fri",
  "syg",
  "barn_syg",
];

/** Kinds that take the day's expected time away (so they cost no overtime). */
const NEUTRAL: ReadonlySet<AbsenceKind> = new Set([
  "ferie",
  "syg",
  "barn_syg",
  "fri",
  "feriefridag",
  "omsorgsdag",
  "barsel",
  "kursus",
]);

/* ---- Dates ---------------------------------------------------------------- */

const dateFormat = new Intl.DateTimeFormat("en-CA", {
  timeZone: TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});
const timeFormat = new Intl.DateTimeFormat("en-GB", {
  timeZone: TIME_ZONE,
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

/** The Copenhagen date of a moment, as YYYY-MM-DD. */
export function localDate(at: string | Date): string {
  return dateFormat.format(typeof at === "string" ? new Date(at) : at);
}

/** The Copenhagen wall-clock time of a moment, as HH:MM. */
export function localTime(at: string | Date): string {
  return timeFormat.format(typeof at === "string" ? new Date(at) : at);
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
export const isIsoDate = (value: unknown): value is string =>
  typeof value === "string" &&
  ISO_DATE.test(value) &&
  !Number.isNaN(Date.parse(`${value}T00:00:00Z`)) &&
  new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) === value;

export function addDays(date: string, days: number): string {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

/** 0 Sunday … 6 Saturday. */
export function weekday(date: string): number {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

/** Monday of the week a date is in. */
export function weekStart(date: string): string {
  return addDays(date, -((weekday(date) + 6) % 7));
}

/** ISO week number, as Danish and Norwegian calendars count weeks. */
export function isoWeek(date: string): number {
  const thursday = addDays(date, 3 - ((weekday(date) + 6) % 7));
  const [y] = thursday.split("-").map(Number);
  const first = new Date(Date.UTC(y, 0, 1)).getTime();
  return Math.floor((new Date(`${thursday}T00:00:00Z`).getTime() - first) / 86_400_000 / 7) + 1;
}

export function monthDays(month: string): string[] {
  const [y, m] = month.split("-").map(Number);
  const count = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return Array.from({ length: count }, (_, i) => `${month}-${String(i + 1).padStart(2, "0")}`);
}

export const isMonth = (value: unknown): value is string =>
  typeof value === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(value);

/**
 * The UTC instant of a Copenhagen wall-clock time, for a manager's
 * correction typed as "2026-11-28" and "08:15". Found by trying the two
 * offsets the zone uses and keeping the one that reads back the same.
 */
export function copenhagenInstant(date: string, time: string): Date | null {
  if (!isIsoDate(date) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) return null;
  for (const offset of ["+01:00", "+02:00"]) {
    const candidate = new Date(`${date}T${time}:00${offset}`);
    if (localDate(candidate) === date && localTime(candidate) === time) return candidate;
  }
  return null;
}

/* ---- Public holidays ------------------------------------------------------ */

/** Easter Sunday (the anonymous Gregorian algorithm). */
function easter(year: number): string {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

/*
 * The statutory days off. Denmark's list is the one without Store bededag,
 * which was abolished from 2024; Grundlovsdag is not a statutory holiday and
 * is left to the contract (register it as a day off if the contract gives
 * it). Norway adds 1 and 17 May.
 */
export function holidays(year: number, country: StaffCountry): Map<string, string> {
  const e = easter(year);
  const days: [string, string][] = [
    [`${year}-01-01`, country === "DK" ? "Nytårsdag" : "Første nyttårsdag"],
    [addDays(e, -3), country === "DK" ? "Skærtorsdag" : "Skjærtorsdag"],
    [addDays(e, -2), "Langfredag"],
    [e, country === "DK" ? "Påskedag" : "Første påskedag"],
    [addDays(e, 1), country === "DK" ? "2. påskedag" : "Andre påskedag"],
    [addDays(e, 39), country === "DK" ? "Kristi himmelfartsdag" : "Kristi himmelfartsdag"],
    [addDays(e, 49), country === "DK" ? "Pinsedag" : "Første pinsedag"],
    [addDays(e, 50), country === "DK" ? "2. pinsedag" : "Andre pinsedag"],
    [`${year}-12-25`, country === "DK" ? "Juledag" : "Første juledag"],
    [`${year}-12-26`, country === "DK" ? "2. juledag" : "Andre juledag"],
  ];
  if (country === "NO") {
    days.push([`${year}-05-01`, "Arbeidernes dag"], [`${year}-05-17`, "Grunnlovsdag"]);
  }
  return new Map(days);
}

const holidayCache = new Map<string, Map<string, string>>();
export function holidayName(date: string, country: StaffCountry): string | null {
  const key = `${date.slice(0, 4)}-${country}`;
  let year = holidayCache.get(key);
  if (!year) {
    year = holidays(Number(date.slice(0, 4)), country);
    holidayCache.set(key, year);
  }
  return year.get(date) ?? null;
}

/** What the contract expects on one date, in minutes. */
export function expectedMinutes(date: string, contract: Contract): number {
  if (date < (contract.counts_from ?? contract.started_on)) return 0;
  if (contract.ended_on && date > contract.ended_on) return 0;
  if (contract.employment === "timeloen") return 0;
  /* A shift planned on a holiday is worked: the manager planned it. */
  const planned = contract.planned?.[date];
  if (planned) return planMinutes(planned);
  if (plannedWeek(date, contract)) return 0;
  if (holidayName(date, contract.country)) return 0;
  if (contract.schedule) {
    const plan = planFor(date, contract);
    return plan ? planMinutes(plan) : 0;
  }
  const day = weekday(date);
  if (day === 0 || day === 6) return 0;
  return Math.round(contract.weekly_minutes / 5);
}

/* ---- Shifts --------------------------------------------------------------- */

export type Shift = {
  date: string;
  start: string;
  end: string | null;
  breaks: { start: string; end: string | null }[];
  workedMinutes: number;
  breakMinutes: number;
  /** In and still running: counts up to `now`. */
  running: boolean;
  /** No clock-out and too old to be running: counts nothing until corrected. */
  missingEnd: boolean;
  events: ClockEvent[];
};

const minutesBetween = (a: string, b: string) =>
  Math.max(0, Math.round((Date.parse(b) - Date.parse(a)) / MINUTE));

/**
 * Pairs the events into shifts. Voided events are ignored here (they stay in
 * the record and are shown, struck through, by the timesheet).
 */
export function buildShifts(events: ClockEvent[], now: Date = new Date()): Shift[] {
  const live = events
    .filter((event) => !event.voided_at)
    .sort((a, b) => Date.parse(a.at) - Date.parse(b.at) || a.id - b.id);
  const shifts: Shift[] = [];
  let current: Shift | null = null;
  const nowIso = now.toISOString();

  const close = (shift: Shift, end: string | null) => {
    shift.end = end;
    const openBreak = shift.breaks.at(-1);
    if (openBreak && !openBreak.end && end) openBreak.end = end;
    const stale = Date.parse(nowIso) - Date.parse(shift.start) > STALE_HOURS * 60 * MINUTE;
    shift.running = !end && !stale;
    shift.missingEnd = !end && stale;
    const until = end ?? (shift.running ? nowIso : null);
    if (!until) {
      shift.workedMinutes = 0;
      shift.breakMinutes = 0;
      return;
    }
    shift.breakMinutes = shift.breaks.reduce(
      (sum, item) => sum + minutesBetween(item.start, item.end ?? until),
      0,
    );
    shift.workedMinutes = Math.max(0, minutesBetween(shift.start, until) - shift.breakMinutes);
  };

  for (const event of live) {
    if (event.kind === "in") {
      if (current) close(current, null);
      current = {
        date: localDate(event.at),
        start: event.at,
        end: null,
        breaks: [],
        workedMinutes: 0,
        breakMinutes: 0,
        running: false,
        missingEnd: false,
        events: [event],
      };
      shifts.push(current);
      continue;
    }
    if (!current) continue;
    current.events.push(event);
    if (event.kind === "break_start") {
      if (!current.breaks.at(-1) || current.breaks.at(-1)?.end) {
        current.breaks.push({ start: event.at, end: null });
      }
    } else if (event.kind === "break_end") {
      const open = current.breaks.at(-1);
      if (open && !open.end) open.end = event.at;
    } else if (event.kind === "out") {
      close(current, event.at);
      current = null;
    }
  }
  if (current) close(current, null);
  return shifts;
}

export type ClockState = { state: "out" | "in" | "break"; since: string | null };

/** Where an employee is now: the last shift, if it is still running. */
export function clockState(events: ClockEvent[], now: Date = new Date()): ClockState {
  const last = buildShifts(events, now).at(-1);
  if (!last || !last.running) return { state: "out", since: null };
  const openBreak = last.breaks.at(-1);
  if (openBreak && !openBreak.end) return { state: "break", since: openBreak.start };
  return { state: "in", since: last.start };
}

/** Which buttons a state allows. The server refuses anything else. */
export function allowedActions(state: ClockState["state"]): EventKind[] {
  if (state === "out") return ["in"];
  /* Clocking out first: the big button is the one pressed by habit, and a
     break started by mistake at the end of the day runs all night, where a
     clock-out by mistake at lunch costs nothing but a new clock-in. */
  if (state === "in") return ["out", "break_start"];
  return ["break_end", "out"];
}

/* ---- Days and periods ----------------------------------------------------- */

export type DayFlag = "missing_end" | "short_rest" | "long_shift" | "late" | "early" | "no_day_off";

export type DayRow = {
  date: string;
  holiday: string | null;
  shifts: Shift[];
  workedMinutes: number;
  breakMinutes: number;
  expectedMinutes: number;
  absence: Absence | null;
  /** Expected time after leave: what the day actually owes. */
  owedMinutes: number;
  balanceMinutes: number;
  flags: DayFlag[];
};

export type PeriodSummary = {
  days: DayRow[];
  workedMinutes: number;
  breakMinutes: number;
  expectedMinutes: number;
  owedMinutes: number;
  balanceMinutes: number;
  absenceDays: Record<AbsenceKind, number>;
  flagged: number;
};

export function absenceOn(date: string, absences: Absence[]): Absence | null {
  return (
    absences.find(
      (item) => item.status === "approved" && item.from_date <= date && item.to_date >= date,
    ) ?? null
  );
}

/**
 * Every day from `from` to `to`, with its shifts, what it owed and the
 * difference. Days in the future owe nothing yet, so a balance read on a
 * Wednesday is the balance so far, not a week's worth of debt.
 */
export function summarize(
  from: string,
  to: string,
  events: ClockEvent[],
  absences: Absence[],
  contract: Contract,
  now: Date = new Date(),
): PeriodSummary {
  const shifts = buildShifts(events, now);
  const today = localDate(now);
  const days: DayRow[] = [];
  /* Dates with hours worked, before the period too: a seventh day in a row
     is seven days whichever month the first six were in. */
  const workedDates = new Set(
    shifts.filter((shift) => shift.workedMinutes > 0).map((shift) => shift.date),
  );
  const absenceDays: Record<AbsenceKind, number> = {
    ferie: 0,
    syg: 0,
    barn_syg: 0,
    afspadsering: 0,
    fri: 0,
    feriefridag: 0,
    omsorgsdag: 0,
    barsel: 0,
    kursus: 0,
  };
  let previousEnd: string | null = null;
  const before = shifts.filter((shift) => shift.date < from && shift.end);
  if (before.length) previousEnd = before.at(-1)?.end ?? null;

  for (let date = from; date <= to; date = addDays(date, 1)) {
    const own = shifts.filter((shift) => shift.date === date);
    const expected = date > today ? 0 : expectedMinutes(date, contract);
    const absence = absenceOn(date, absences);
    let owed = expected;
    if (absence && expected > 0) {
      absenceDays[absence.kind] += absence.half_day ? 0.5 : 1;
      if (NEUTRAL.has(absence.kind)) owed = absence.half_day ? Math.round(expected / 2) : 0;
    }
    const flags = new Set<DayFlag>();
    /* The rest the law asks for is eleven hours in every 24, so the gap that
       counts is the one before the day's first shift. Two shifts on one day
       (out for lunch and back in) are a working day, not a broken night. */
    if (own[0] && previousEnd && minutesBetween(previousEnd, own[0].start) < 11 * 60) {
      flags.add("short_rest");
    }
    for (const shift of own) {
      if (shift.missingEnd) flags.add("missing_end");
      if (shift.end && minutesBetween(shift.start, shift.end) > 13 * 60) flags.add("long_shift");
      if (shift.end) previousEnd = shift.end;
    }
    /* Late: the first clock-in of a planned day more than the grace after
       its start, on a day without leave. Information for the manager, not
       a deduction: the hours are what was worked. */
    const plan = planFor(date, contract);
    if (plan && own[0] && !absence && expected > 0) {
      const started = toMinutes(localTime(own[0].start));
      if (started > toMinutes(plan.start) + LATE_GRACE_MINUTES) flags.add("late");
      /* Left early: the day's last clock-out more than the grace before the
         planned end. A clock-out for lunch is not the last once the
         employee is back. */
      const last = own.at(-1);
      if (last?.end && !last.running) {
        const ended = toMinutes(localTime(last.end)) + (localDate(last.end) === date ? 0 : 24 * 60);
        if (ended < toMinutes(plan.end) - EARLY_GRACE_MINUTES) flags.add("early");
      }
    }
    /* Both countries ask for a day off in every seven. */
    if (
      workedDates.has(date) &&
      [1, 2, 3, 4, 5, 6].every((back) => workedDates.has(addDays(date, -back)))
    ) {
      flags.add("no_day_off");
    }
    const worked = own.reduce((sum, shift) => sum + shift.workedMinutes, 0);
    days.push({
      date,
      holiday: holidayName(date, contract.country),
      shifts: own,
      workedMinutes: worked,
      breakMinutes: own.reduce((sum, shift) => sum + shift.breakMinutes, 0),
      expectedMinutes: expected,
      absence,
      owedMinutes: owed,
      balanceMinutes: date === today ? Math.max(0, worked - owed) : worked - owed,
      flags: [...flags],
    });
  }

  const sum = (key: "workedMinutes" | "breakMinutes" | "expectedMinutes" | "owedMinutes") =>
    days.reduce((total, day) => total + day[key], 0);
  return {
    days,
    workedMinutes: sum("workedMinutes"),
    breakMinutes: sum("breakMinutes"),
    expectedMinutes: sum("expectedMinutes"),
    owedMinutes: sum("owedMinutes"),
    balanceMinutes: days.reduce((total, day) => total + day.balanceMinutes, 0),
    absenceDays,
    flagged: days.filter((day) => day.flags.length).length,
  };
}

/**
 * Average hours a week over the 17 whole weeks before this one: about four
 * months, the period over which Danish law holds the week to 48 hours on
 * average. In minutes.
 */
export const AVERAGE_WEEKS = 17;
export const AVERAGE_LIMIT_MINUTES = 48 * 60;
export function averageWeeklyMinutes(events: ClockEvent[], now: Date = new Date()): number {
  const end = weekStart(localDate(now));
  const start = addDays(end, -7 * AVERAGE_WEEKS);
  const worked = buildShifts(events, now)
    .filter((shift) => shift.date >= start && shift.date < end)
    .reduce((sum, shift) => sum + shift.workedMinutes, 0);
  return Math.round(worked / AVERAGE_WEEKS);
}

/* ---- Holiday (Denmark) ---------------------------------------------------- */

/**
 * Danish holiday: 2.08 days for each month of employment (25 a year), earned
 * in the holiday year from 1 September to 31 August. Days are counted where
 * the employee would have worked; a half day is half. Norway's rules differ
 * and are not counted here: for an employee in Norway the balance is null.
 */
export const HOLIDAY_DAYS_PER_MONTH = 2.08;

export function holidayYear(date: string): { start: string; end: string } {
  const [y, m] = date.split("-").map(Number);
  const first = m >= 9 ? y : y - 1;
  return { start: `${first}-09-01`, end: `${first + 1}-08-31` };
}

/** A day the employee would work: their norm, or Monday to Friday for hourly staff. */
export function workingDay(date: string, contract: Contract): boolean {
  if (contract.employment === "timeloen") {
    const day = weekday(date);
    return (
      Boolean(contract.planned?.[date]) ||
      (day !== 0 && day !== 6 && !holidayName(date, contract.country))
    );
  }
  return expectedMinutes(date, contract) > 0;
}

export type HolidayBalance = {
  start: string;
  end: string;
  earned: number;
  used: number;
  adjustment: number;
  left: number;
};

const round2 = (value: number) => Math.round(value * 100) / 100;

export function holidayBalance(
  contract: Contract,
  absences: Absence[],
  today: string,
  adjustment = 0,
): HolidayBalance | null {
  if (contract.country !== "DK") return null;
  const { start, end } = holidayYear(today);
  /* Earned at the end of each month worked: the months before this one, a
     month begun or ended part-way counted by its days. */
  let earned = 0;
  for (let month = start.slice(0, 7); month < today.slice(0, 7);) {
    const days = monthDays(month);
    const employed = days.filter(
      (day) => day >= contract.started_on && (!contract.ended_on || day <= contract.ended_on),
    ).length;
    earned += (HOLIDAY_DAYS_PER_MONTH * employed) / days.length;
    const [y, m] = month.split("-").map(Number);
    month = m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, "0")}`;
  }
  earned = Math.min(25, round2(earned));
  let used = 0;
  for (const item of absences) {
    if (item.kind !== "ferie" || item.status !== "approved") continue;
    for (let day = item.from_date; day <= item.to_date; day = addDays(day, 1)) {
      if (day < start || day > end || !workingDay(day, contract)) continue;
      used += item.half_day ? 0.5 : 1;
    }
  }
  used = round2(used);
  return { start, end, earned, used, adjustment, left: round2(earned + adjustment - used) };
}

/**
 * Approved absence by kind between two days (30 November 2026, for the
 * employee's overview under Timer): days the employee would have worked, a
 * half day as a half, the way holidayBalance counts holiday.
 */
export function absenceDays(
  contract: Contract,
  absences: Absence[],
  from: string,
  to: string,
): Partial<Record<AbsenceKind, number>> {
  const counted: Partial<Record<AbsenceKind, number>> = {};
  for (const item of absences) {
    if (item.status !== "approved") continue;
    for (let day = item.from_date; day <= item.to_date; day = addDays(day, 1)) {
      if (day < from || day > to || !workingDay(day, contract)) continue;
      counted[item.kind] = round2((counted[item.kind] ?? 0) + (item.half_day ? 0.5 : 1));
    }
  }
  return counted;
}

/** 7:24, or −1:05 for a negative balance. */
export function formatMinutes(minutes: number, signed = false): string {
  const sign = minutes < 0 ? "−" : signed && minutes > 0 ? "+" : "";
  const abs = Math.abs(Math.round(minutes));
  return `${sign}${Math.floor(abs / 60)}:${String(abs % 60).padStart(2, "0")}`;
}

/** 7,40 — decimal hours with a comma, as Danish payroll systems read them. */
export function decimalHours(minutes: number): string {
  return (Math.round((minutes / 60) * 100) / 100).toFixed(2).replace(".", ",");
}

/* ---- Warnings while planning (29 November 2026) ---------------------------- */

export type PlanWarning = "leave" | "asked_leave" | "unavailable" | "rest" | "seventh";

/* ---- When an employee cannot work (29 November 2026) ----------------------
 * A day ahead, whole or from one time to another, or a rule that repeats:
 * a weekday, every week or only the even or odd ISO weeks (as Danish rosters
 * count "lige og ulige uger"; a year with a week 53 has two odd weeks in a
 * row, as every Danish calendar has), from a date and until one if given. The
 * manager sees it while planning; it refuses nothing.
 */
export type Unavailability = { date: string; start: string | null; end: string | null };
export type AvailabilityWeeks = "all" | "even" | "odd";
export const AVAILABILITY_WEEKS: AvailabilityWeeks[] = ["all", "even", "odd"];
export type AvailabilityRule = {
  id: string;
  /** 1 Monday … 7 Sunday. */
  weekday: number;
  weeks: AvailabilityWeeks;
  start: string | null;
  end: string | null;
  from: string;
  until: string | null;
  note: string | null;
};

/** Whether a repeating rule falls on a date. */
export function ruleCovers(rule: AvailabilityRule, date: string): boolean {
  if (date < rule.from || (rule.until && date > rule.until)) return false;
  if (((weekday(date) + 6) % 7) + 1 !== rule.weekday) return false;
  if (rule.weeks === "all") return true;
  return (isoWeek(date) % 2 === 0) === (rule.weeks === "even");
}

/** Every time marked unavailable between two dates: the days marked, then what the rules add. */
export function unavailableBetween(
  from: string,
  to: string,
  days: Unavailability[],
  rules: AvailabilityRule[],
): (Unavailability & { repeating: boolean })[] {
  const found = days
    .filter((item) => item.date >= from && item.date <= to)
    .map((item) => ({ ...item, repeating: false }));
  for (let date = from; date <= to; date = addDays(date, 1)) {
    for (const rule of rules) {
      if (ruleCovers(rule, date)) {
        found.push({ date, start: rule.start, end: rule.end, repeating: true });
      }
    }
  }
  return found.sort(
    (a, b) => a.date.localeCompare(b.date) || (a.start ?? "").localeCompare(b.start ?? ""),
  );
}

/** Whether a shift touches an unavailable time; a whole day touches every shift. */
export function overlapsUnavailable(
  shift: { start: string; end: string },
  item: { start: string | null; end: string | null },
): boolean {
  if (!item.start || !item.end) return true;
  return (
    toMinutes(shift.start) < toMinutes(item.end) && toMinutes(item.start) < toMinutes(shift.end)
  );
}

/** The rest the working-time rules ask for between two working days. */
export const REST_MINUTES = 11 * 60;
/** The week a planner warns about: 48 hours (the limit is an average; one week may go over). */
export const WEEK_WARN_MINUTES = 48 * 60;

/*
 * What a manager is told while planning a week, before anyone works it, as
 * the large planning tools flag a conflict in the cell: a shift on a day of
 * approved or asked-for leave, on a day the employee said they cannot work,
 * less than eleven hours after the day before's shift, or the seventh day in
 * a row. A warning, not a refusal: the manager may know better.
 *
 * `shifts` is one employee's plan from six days before the Monday to the
 * Sunday; the answer is the week's dates that carry a warning.
 */
export function planWarnings(
  monday: string,
  shifts: { date: string; start: string; end: string }[],
  absences: { from_date: string; to_date: string; status: string }[],
  unavailable: Unavailability[],
): Record<string, PlanWarning[]> {
  const byDate = new Map(shifts.map((shift) => [shift.date, shift]));
  const warnings: Record<string, PlanWarning[]> = {};
  for (let index = 0; index < 7; index += 1) {
    const date = addDays(monday, index);
    const shift = byDate.get(date);
    if (!shift) continue;
    const found: PlanWarning[] = [];
    const leave = absences.find((item) => item.from_date <= date && item.to_date >= date);
    if (leave) found.push(leave.status === "approved" ? "leave" : "asked_leave");
    if (unavailable.some((item) => item.date === date && overlapsUnavailable(shift, item))) {
      found.push("unavailable");
    }
    const before = byDate.get(addDays(date, -1));
    if (before && 24 * 60 - toMinutes(before.end) + toMinutes(shift.start) < REST_MINUTES) {
      found.push("rest");
    }
    if ([1, 2, 3, 4, 5, 6].every((back) => byDate.has(addDays(date, -back)))) found.push("seventh");
    if (found.length) warnings[date] = found;
  }
  return warnings;
}

/*
 * Reminders on a schedule (11 December 2026, after a comparison with the
 * staff apps Danish workplaces use: they all remind before a shift and say
 * when someone has not come in). The clock answered only when a button was
 * pressed; a forgotten clock-out was found the next morning. A sweep run
 * every few minutes asks this, for each employee, what is due now:
 *
 *   shift_soon  the day's planned shift starts within the lead time, and
 *               the employee is not clocked in;
 *   not_in      fifteen minutes past the planned start, before its end, no
 *               clock-in that day;
 *   not_out     still clocked in thirty minutes after the planned end, or
 *               twelve hours after clocking in on a day without a plan.
 *
 * Nothing on a day with approved leave. Each is sent once: the reference is
 * the date for the first two and the clock-in for the third, and the sweep
 * keeps what it has sent.
 */
export type ReminderKind = "shift_soon" | "not_in" | "not_out";
export type ReminderSettings = {
  /** Minutes before the planned start; 0 turns the reminder off. */
  leadMinutes: number;
  notIn: boolean;
  notOut: boolean;
  /** An email to the manager as well, when someone has not come in. */
  manager: boolean;
};
export const REMINDER_DEFAULTS: ReminderSettings = {
  leadMinutes: 60,
  notIn: true,
  notOut: true,
  manager: false,
};
export const REMINDER_LEADS = [0, 30, 60, 120] as const;
export const NOT_IN_AFTER_MINUTES = 15;
export const NOT_OUT_AFTER_MINUTES = 30;
export const NOT_OUT_WITHOUT_PLAN_HOURS = 12;

export type DueReminder = { kind: ReminderKind; ref: string; time: string };

export function dueReminders(
  now: Date,
  contract: Contract,
  events: ClockEvent[],
  onLeave: boolean,
  settings: ReminderSettings,
): DueReminder[] {
  const today = localDate(now);
  const nowMinutes = toMinutes(localTime(now));
  const live = events.filter((event) => !event.voided_at);
  const last = live.at(-1);
  const clockedIn = Boolean(last && last.kind !== "out");
  const due: DueReminder[] = [];
  const plan = onLeave ? null : planFor(today, contract);
  if (plan) {
    const start = toMinutes(plan.start);
    const end = toMinutes(plan.end);
    const inToday = live.some((event) => event.kind === "in" && localDate(event.at) === today);
    if (
      settings.leadMinutes > 0 &&
      !clockedIn &&
      !inToday &&
      nowMinutes >= start - settings.leadMinutes &&
      nowMinutes < start
    )
      due.push({ kind: "shift_soon", ref: today, time: plan.start });
    if (
      settings.notIn &&
      !clockedIn &&
      !inToday &&
      nowMinutes >= start + NOT_IN_AFTER_MINUTES &&
      nowMinutes < end
    )
      due.push({ kind: "not_in", ref: today, time: plan.start });
  }
  if (settings.notOut && clockedIn) {
    const lastIn = [...live].reverse().find((event) => event.kind === "in");
    if (lastIn) {
      const day = localDate(lastIn.at);
      const dayPlan = planFor(day, contract);
      const sinceIn = (now.getTime() - Date.parse(lastIn.at)) / 60_000;
      const pastPlan =
        dayPlan && day === today && nowMinutes >= toMinutes(dayPlan.end) + NOT_OUT_AFTER_MINUTES;
      const pastPlanDay = dayPlan && day < today;
      if (pastPlan || pastPlanDay || sinceIn >= NOT_OUT_WITHOUT_PLAN_HOURS * 60)
        due.push({ kind: "not_out", ref: String(lastIn.id), time: localTime(lastIn.at) });
    }
  }
  return due;
}
