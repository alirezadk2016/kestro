import Link from "next/link";
import type { ReactNode } from "react";

import { ChevronDownIcon } from "@/components/admin/icons";
import {
  BUTTON,
  CARD,
  EYEBROW,
  FIGURE,
  FILTER_CHEVRON,
  FILTER_SUMMARY,
  INPUT,
  PAGE_TITLE,
  PRIMARY_BUTTON,
  TAB_BAR,
  tabClass,
  tabCount,
} from "@/components/admin/tokens";
import { PROBLEM, SAVED } from "@/components/staff/admin-notices";
import { Initials } from "@/components/staff/look";
import { SWATCH } from "@/components/staff/shift-colors";
import ShiftPlanner, {
  type PlannerCell,
  type PlannerDay,
  type PlannerGroup,
} from "@/components/staff/ShiftPlanner";
import { requireAdmin } from "@/lib/admin-auth";
import { SITE_ORIGIN } from "@/lib/site";
import {
  ABSENCE_LABEL,
  EMPLOYMENT_LABEL,
  KIND_LABEL,
  REPORT_KIND_LABEL,
  REPORT_STATUS_LABEL,
  kroner,
  monthName,
  reasonLine,
  shortDate,
} from "@/lib/staff-copy";
import {
  adminReminderSettings,
  adminDepartments,
  adminLeaders,
  adminLockedMonths,
  adminRecentTasks,
  adminRequests,
  adminReports,
  adminNews,
  adminOpenRequests,
  adminOpenShifts,
  adminPlanDraftReview,
  adminShiftTypes,
  adminStaffBoard,
  adminSwaps,
  adminTerminals,
  adminThreads,
  adminWaiting,
  adminWeekPlan,
  type BoardRow,
} from "@/lib/staff-db";
import {
  WEEKDAY_KEYS,
  NOT_IN_AFTER_MINUTES,
  NOT_OUT_AFTER_MINUTES,
  NOT_OUT_WITHOUT_PLAN_HOURS,
  absenceOn,
  addDays,
  buildShifts,
  copenhagenInstant,
  expectedMinutes,
  formatMinutes,
  holidayName,
  isIsoDate,
  isoWeek,
  localDate,
  localTime,
  planFor,
  planMinutes,
  planWarnings,
  summarize,
  WEEK_WARN_MINUTES,
  weekStart,
  weekday,
  type PlanWarning,
} from "@/lib/staff-time";
import { DEFAULT_RIGHTS, LEADER_RIGHTS, RIGHT_COPY, type LeaderRights } from "@/lib/staff-rights";

export const dynamic = "force-dynamic";

type Query = Record<string, string | string[] | undefined>;
const scalar = (value: Query[string]) => (typeof value === "string" ? value : "");

const STATE: Record<BoardRow["state"]["state"], { label: string; dot: string }> = {
  in: { label: "Inde", dot: "bg-emerald-400" },
  break: { label: "Pause", dot: "bg-amber-400" },
  out: { label: "Ude", dot: "bg-white/40" },
};
const VIEWS = [
  ["personale", "Personale"],
  ["vagtplan", "Vagtplan"],
  ["fravaer", "Anmodninger"],
  ["beskeder", "Beskeder"],
  ["ledere", "Ledere"],
  ["afdelinger", "Afdelinger"],
  ["stempelure", "Stempelure"],
  ["eksport", "Løn-eksport"],
] as const;
/* Two parts (11 December 2026, the owner: "two sections, admin and the
   employees"): the people and their days, used daily, and the set-up and
   payroll, used now and then. */
const VIEW_PARTS = [
  { label: "Daglig drift", views: ["personale", "vagtplan", "fravaer", "beskeder"] },
  { label: "Administration", views: ["ledere", "afdelinger", "stempelure", "eksport"] },
] as const;
const DAY_SHORT = ["søn", "man", "tir", "ons", "tor", "fre", "lør"];
const WARNING_TEXT: Record<PlanWarning, string> = {
  leave: "Har fravær",
  asked_leave: "Har bedt om fri",
  unavailable: "Ligger i en tid, der ikke passer",
  rest: "Under 11 timers hvile",
  seventh: "7. dag i træk",
};
const SWAP_STATUS: Record<string, string> = {
  offered: "Venter på kollegaen",
  accepted: "Venter på dig",
  approved: "Godkendt",
  rejected: "Afvist",
  declined: "Kollegaen sagde nej",
  cancelled: "Trukket tilbage",
  expired: "Udløbet",
};
const COLOR_NAME: Record<keyof typeof SWATCH, string> = {
  blue: "Blå",
  green: "Grøn",
  amber: "Gul",
  violet: "Lilla",
  rose: "Rød",
  teal: "Turkis",
};
/** "08:00" as "08", "07:30" as it is. */
const hm = (time: string) => (time.endsWith(":00") ? time.slice(0, 2) : time);
const dated = (date: string) => `${shortDate(date, "da")} ${date.slice(0, 4)}`;
const upperFirst = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
const names = (people: { name: string }[], max = 4) =>
  people.length
    ? `${people
        .slice(0, max)
        .map((person) => person.name)
        .join(", ")}${people.length > max ? ` og ${people.length - max} mere` : ""}`
    : "Ingen";
type View = (typeof VIEWS)[number][0];

const initials = (name: string) => {
  const words = name.trim().split(/\s+/);
  return (
    (words[0]?.[0] ?? "?") + (words.length > 1 ? (words.at(-1)?.[0] ?? "") : "")
  ).toLocaleUpperCase("da-DK");
};

/*
 * The staff directory (28 November 2026; tabs, departments, search and the
 * new-employee page the same day, at the owner's request). requireAdmin()
 * first, as on every page under /admin; the functions in lib/staff-db.ts
 * ask again.
 */
export default async function StaffDirectory({ searchParams }: { searchParams: Promise<Query> }) {
  await requireAdmin();
  const params = await searchParams;
  const view: View = (VIEWS.map(([key]) => key) as string[]).includes(scalar(params.vis))
    ? (scalar(params.vis) as View)
    : "personale";
  const now = new Date();
  const today = localDate(now);
  const monday = weekStart(today);
  /* From the earlier of the week's Sunday and fifteen days back: the week so
     far, and a forgotten clock-out in the last two weeks. */
  const firstDay =
    addDays(monday, -1) < addDays(today, -15) ? addDays(monday, -1) : addDays(today, -15);
  const since = (copenhagenInstant(firstDay, "00:00") as Date).toISOString();
  const week = isIsoDate(scalar(params.uge)) ? weekStart(scalar(params.uge)) : monday;
  const [
    board,
    departments,
    terminals,
    waiting,
    requests,
    threads,
    plan,
    locks,
    types,
    swaps,
    openWeek,
    openAsked,
    news,
    reports,
    recentTasks,
    draftReview,
    leaders,
    reminders,
  ] = await Promise.all([
    adminStaffBoard(since),
    adminDepartments(),
    adminTerminals(),
    adminWaiting(),
    adminRequests(),
    adminThreads(),
    adminWeekPlan(week),
    adminLockedMonths(),
    adminShiftTypes(),
    adminSwaps(),
    adminOpenShifts(week, addDays(week, 6)),
    adminOpenRequests(),
    adminNews(),
    adminReports(),
    adminRecentTasks(),
    adminPlanDraftReview(),
    adminLeaders(),
    adminReminderSettings(),
  ]);
  const departmentName = new Map(departments.map((department) => [department.id, department.name]));
  const active = board.filter((person) => person.active);
  const saved = SAVED[scalar(params.gemt)];
  const problem = PROBLEM[scalar(params.fejl)];
  const pending = board.flatMap((person) =>
    person.absences.filter((item) => item.status === "requested").map((item) => ({ person, item })),
  );
  const upcoming = board
    .flatMap((person) =>
      person.absences
        .filter(
          (item) =>
            item.status === "approved" &&
            item.to_date >= today &&
            item.from_date <= addDays(today, 30),
        )
        .map((item) => ({ person, item })),
    )
    .sort((a, b) => a.item.from_date.localeCompare(b.item.from_date));
  const counts = {
    in: active.filter((person) => person.state.state === "in").length,
    break: active.filter((person) => person.state.state === "break").length,
    out: active.filter((person) => person.state.state === "out").length,
  };
  const href = (next: View, extra = "") => `/admin/medarbejdere?vis=${next}${extra}`;
  const openRequests = requests.filter((item) => item.status === "requested");
  /* A swap waits for the manager once the colleague has said yes. */
  const swapsWaiting = swaps.filter((swap) => swap.status === "accepted");
  const unread = threads.reduce((sum, thread) => sum + thread.unread, 0);
  /* Shortages and faults: open ones first; a new one waits for someone to take it. */
  const openReports = reports.filter((item) => item.status !== "done");
  const newReports = openReports.filter((item) => item.status === "new");
  const tabCounts: Partial<Record<View, number>> = {
    personale: active.length,
    fravaer:
      pending.length +
      openRequests.length +
      swapsWaiting.length +
      openAsked.length +
      newReports.length,
    beskeder: unread,
    afdelinger: departments.length,
    stempelure: terminals.filter((terminal) => !terminal.revoked_at).length,
  };

  /* The week's plan as one table: a row per employee, a cell per day. */
  const departmentFilter = (() => {
    const value = scalar(params.afdeling);
    return departments.some((department) => department.id === value) ? value : null;
  })();
  const planHref = (date: string) =>
    href("vagtplan", `&uge=${date}${departmentFilter ? `&afdeling=${departmentFilter}` : ""}`);
  const weekDates = Array.from({ length: 7 }, (_, index) => addDays(week, index));
  const lockedPlanMonths = new Set(locks.map((lock) => lock.month));
  const publishableDrafts = draftReview.filter(
    (draft) => !lockedPlanMonths.has(draft.date.slice(0, 7)),
  ).length;
  const blockedDrafts = draftReview.length - publishableDrafts;
  /* Changes on days closer than the notice the manager set (11 December
     2026): a warning, never a refusal. */
  const withinNotice = (date: string) =>
    reminders.noticeDays > 0 && date >= today && date < addDays(today, reminders.noticeDays);
  const shortNotice = draftReview.filter((draft) => withinNotice(draft.date)).length;
  /* The sweep runs every twenty minutes from early morning to midnight
     (.github/workflows/staff-reminders.yml). Between 06 and 23 Danish time
     it always should, so 45 minutes without a run there means it has
     stopped (the schedule paused, a wrong key) and nothing is sent. */
  const danishHour = Number(localTime(now.toISOString()).slice(0, 2));
  const runHealth: "ok" | "late" | "never" = !reminders.lastRun
    ? "never"
    : danishHour >= 6 &&
        danishHour < 23 &&
        now.getTime() - Date.parse(reminders.lastRun) > 45 * 60_000
      ? "late"
      : "ok";
  const changedCells = new Set(plan.changed);
  const planned = plan.staff.filter(
    (person) => !departmentFilter || person.department_id === departmentFilter,
  );
  const plannerCosts = planned.some((person) => person.hourly_rate_ore);
  const dayTotals = weekDates.map(() => ({ people: 0, minutes: 0, ore: 0 }));
  const plannerRows = planned.map((person) => {
    const own = plan.shifts.filter((shift) => shift.staff_id === person.id);
    const byDate = new Map(own.map((shift) => [shift.date, shift]));
    const absences = plan.absences.filter((item) => item.staff_id === person.id);
    const unavailable = plan.unavailable.filter((item) => item.staff_id === person.id);
    const warnings = planWarnings(
      week,
      [...plan.before.filter((shift) => shift.staff_id === person.id), ...own],
      absences,
      unavailable,
    );
    /* What applies on a day without a shift: in a planned week the day is
       off; otherwise the fixed week, or the weekly hours over Monday to Friday. */
    const contract = {
      ...person,
      planned: Object.fromEntries(
        own.map((shift) => [
          shift.date,
          { start: shift.start, end: shift.end, break: shift.break },
        ]),
      ),
    };
    let minutes = 0;
    const cells: PlannerCell[] = weekDates.map((date, index) => {
      const shift = byDate.get(date) ?? null;
      const absence = absences.find((item) => item.from_date <= date && item.to_date >= date);
      if (shift) {
        const length = planMinutes(shift);
        minutes += length;
        /* Someone on approved leave that day is planned but not there: the
           staffing count reads who will be in (11 December 2026). */
        if (absence?.status !== "approved") dayTotals[index].people += 1;
        dayTotals[index].minutes += length;
        dayTotals[index].ore += person.hourly_rate_ore
          ? Math.round((length / 60) * person.hourly_rate_ore)
          : 0;
      }
      const fixedDay = person.schedule?.[String(((weekday(date) + 6) % 7) + 1) as "1"] ?? null;
      const norm = shift
        ? null
        : own.length
          ? null
          : planFor(date, contract)
            ? `Fast ${hm(planFor(date, contract)?.start ?? "")}–${hm(planFor(date, contract)?.end ?? "")}`
            : expectedMinutes(date, contract) > 0
              ? `Normtid ${formatMinutes(expectedMinutes(date, contract))}`
              : null;
      return {
        date,
        shift: shift
          ? {
              start: shift.start,
              end: shift.end,
              break: shift.break,
              note: shift.note,
              typeId: shift.type_id,
              task: shift.task,
            }
          : null,
        changed: changedCells.has(`${person.id}:${date}`),
        off: absence
          ? `${ABSENCE_LABEL.da[absence.kind]}${absence.status === "requested" ? " (ønsket)" : ""}`
          : null,
        holiday: holidayName(date, person.country),
        unavailable:
          unavailable
            .filter((item) => item.date === date)
            .map(
              (item) =>
                `Kan ikke${item.start ? ` ${item.start}–${item.end}` : ""}${
                  item.repeating ? " (fast)" : ""
                }`,
            )
            .join(", ") || null,
        norm,
        fixed: fixedDay,
        /* "Kan ikke" and the leave are said in the cell already; the warning
           is that a shift sits on them, or breaks a rule. */
        warnings: (warnings[date] ?? []).map((warning) => WARNING_TEXT[warning]),
        past: date < today,
      };
    });
    return {
      id: person.id,
      name: person.name,
      department: person.department_id,
      /* Planned against contracted, as a planner reads a row; hourly staff
         have no contracted hours. */
      planned:
        person.employment === "timeloen" || !person.weekly_minutes
          ? `${formatMinutes(minutes)} t.`
          : `${formatMinutes(minutes)} af ${formatMinutes(person.weekly_minutes)} t.`,
      cost:
        person.hourly_rate_ore && minutes
          ? kroner(Math.round((minutes / 60) * person.hourly_rate_ore), "da")
          : null,
      over48: minutes > WEEK_WARN_MINUTES,
      cells,
    };
  });
  const plannerGroups: PlannerGroup[] =
    departments.length && !departmentFilter
      ? [
          ...departments.map((department) => ({
            name: department.name,
            rows: plannerRows.filter((row) => row.department === department.id),
          })),
          { name: null, rows: plannerRows.filter((row) => !row.department) },
        ].filter((group) => group.rows.length)
      : [{ name: null, rows: plannerRows }];
  /* Needed on a day: the filtered department's own, or every department's
     together; null where nobody set a number. */
  const neededOn = (date: string): number | null => {
    const day = String(((weekday(date) + 6) % 7) + 1) as (typeof WEEKDAY_KEYS)[number];
    const counted = departments
      .filter((department) => !departmentFilter || department.id === departmentFilter)
      .map((department) => department.staffing[day])
      .filter((value): value is number => typeof value === "number");
    return counted.length ? counted.reduce((sum, value) => sum + value, 0) : null;
  };
  const plannerDays: PlannerDay[] = weekDates.map((date, index) => ({
    date,
    label: `${upperFirst(DAY_SHORT[weekday(date)])} ${shortDate(date, "da")}`,
    holiday: holidayName(date, "DK"),
    today: date === today,
    people: dayTotals[index].people,
    needed: neededOn(date),
    hours: `${formatMinutes(dayTotals[index].minutes)} t.`,
    cost: plannerCosts ? kroner(dayTotals[index].ore, "da") : null,
  }));

  /* Today, for the manager: who is in, who should be and is not, who is off,
     and what is waiting for an answer. */
  const nowTime = localTime(now);
  const todayOf = (person: BoardRow) =>
    summarize(today, today, person.events, person.absences, person, now).days[0];
  const offToday = active.filter((person) => absenceOn(today, person.absences));
  const lateToday = active.filter((person) => todayOf(person).flags.includes("late"));
  /* Every clock event today that left the plan, with the reason given:
     what a manager is told at once in the large planning tools. */
  const reasonsToday = active.flatMap((person) =>
    person.events
      .filter((event) => event.deviation && !event.voided_at && localDate(event.at) === today)
      .map((event) => ({ person, event })),
  );
  const missingToday = active.filter((person) => {
    const dayPlan = planFor(today, person);
    return (
      dayPlan &&
      dayPlan.start < nowTime &&
      !absenceOn(today, person.absences) &&
      !buildShifts(person.events, now).some((shift) => shift.date === today)
    );
  });
  const forgot = active.filter((person) =>
    summarize(
      addDays(today, -14),
      addDays(today, -1),
      person.events,
      person.absences,
      person,
      now,
    ).days.some((day) => day.flags.includes("missing_end")),
  );
  const waitingTotal =
    Object.values(waiting).reduce(
      (sum, item) => sum + item.requests + item.absences + item.unread,
      0,
    ) +
    swapsWaiting.length +
    openAsked.length +
    newReports.length;
  const attentionIds = new Set([
    ...Object.entries(waiting)
      .filter(([, item]) => item.requests + item.absences + item.unread > 0)
      .map(([id]) => id),
    ...missingToday.map((person) => person.id),
    ...forgot.map((person) => person.id),
    ...swapsWaiting.flatMap((swap) => [swap.from_staff, swap.to_staff]),
    ...openAsked.flatMap((shift) => (shift.requested_by ? [shift.requested_by] : [])),
    ...newReports.map((report) => report.staff_id),
    ...board
      .filter(
        (person) => summarize(monday, today, person.events, person.absences, person, now).flagged,
      )
      .map((person) => person.id),
  ]);
  const attentionNotes = Object.fromEntries(
    board.map((person) => [
      person.id,
      [
        missingToday.some((item) => item.id === person.id) ? "Ikke mødt efter planen" : "",
        forgot.some((item) => item.id === person.id) ? "Glemt udstempling" : "",
        swapsWaiting.some((swap) => swap.from_staff === person.id || swap.to_staff === person.id)
          ? "Vagtbytte venter"
          : "",
        openAsked.some((shift) => shift.requested_by === person.id) ? "Beder om ledig vagt" : "",
        newReports.some((report) => report.staff_id === person.id) ? "Ny indmelding" : "",
      ]
        .filter(Boolean)
        .join(", "),
    ]),
  );
  const overviewHref = (status: string) => href("personale", `&status=${status}#personale`);
  const lockMonths = [
    ...new Set([
      ...Array.from({ length: 6 }, (_, index) => {
        const [y, m] = today.slice(0, 7).split("-").map(Number);
        return new Date(Date.UTC(y, m - 2 - index, 1)).toISOString().slice(0, 7);
      }),
      ...locks.map((lock) => lock.month),
    ]),
  ].sort((a, b) => b.localeCompare(a));

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className={PAGE_TITLE}>Medarbejdere</h1>
          {/* Said once, on the first view: the others go straight to their work. */}
          {view === "personale" && (
            <p className="mt-2 max-w-2xl text-sm leading-6 text-paper/75">
              Stempelur, arbejdstid, fravær og løntimer. Medarbejderne logger ind på{" "}
              <span className="font-semibold text-paper">
                {SITE_ORIGIN.replace(/^https?:\/\//, "")}/medarbejder
              </span>{" "}
              med nummer eller brugernavn og PIN-kode, eller stempler på kontorets tablet.
            </p>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href={`${href("ledere")}#ny-leder`} className={BUTTON}>
            Ny leder
          </Link>
          <Link href="/admin/medarbejdere/ny" className={PRIMARY_BUTTON}>
            Ny medarbejder
          </Link>
        </div>
      </header>

      {(saved || problem) && (
        <p
          role="status"
          className={`${CARD} px-4 py-3 text-sm ${problem ? "text-amber-200" : "text-paper"}`}
        >
          {problem ?? saved}
        </p>
      )}

      <nav
        aria-label="Visninger"
        className="grid gap-3 lg:flex lg:items-end lg:gap-10 lg:border-b lg:border-white/10"
      >
        {VIEW_PARTS.map((part) => (
          <div key={part.label} role="group" aria-label={part.label} className="min-w-0">
            <p aria-hidden="true" className="mb-1 px-3 text-xs font-medium text-paper/65">
              {part.label}
            </p>
            <div className={`${TAB_BAR} lg:border-b-0`}>
              {VIEWS.filter(([key]) => (part.views as readonly string[]).includes(key)).map(
                ([key, label]) => (
                  <Link
                    key={key}
                    href={href(key)}
                    aria-current={view === key ? "page" : undefined}
                    className={tabClass(view === key)}
                  >
                    {label}
                    {tabCounts[key] !== undefined && (
                      <span className={tabCount(view === key)}>{tabCounts[key]}</span>
                    )}
                  </Link>
                ),
              )}
            </div>
          </div>
        ))}
      </nav>

      {view === "personale" && (
        <>
          <section aria-labelledby="today-title" data-today-overview>
            <h2 id="today-title" className="sr-only">
              I dag
            </h2>
            <dl className="grid grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-3 xl:grid-cols-6">
              {(["in", "break", "out"] as const).map((key) => (
                <div key={key} className={`${CARD} min-w-0 p-3 sm:p-4`}>
                  <dt className={`${EYEBROW} inline-flex items-center gap-2`}>
                    <span aria-hidden="true" className={`h-2 w-2 rounded-full ${STATE[key].dot}`} />
                    <Link
                      href={overviewHref(key === "in" ? "inde" : key === "break" ? "pause" : "ude")}
                      className="inline-flex min-h-[44px] items-center hover:text-paper"
                    >
                      {STATE[key].label} nu
                    </Link>
                  </dt>
                  <dd className={`${FIGURE} mt-1 text-2xl`} data-staff-count={key}>
                    {counts[key]}
                  </dd>
                  {key !== "out" && (
                    <dd className="mt-1 line-clamp-2 text-[13px] leading-5 text-paper/75">
                      {names(active.filter((person) => person.state.state === key))}
                    </dd>
                  )}
                </div>
              ))}
              <div className={`${CARD} min-w-0 p-3 sm:p-4`}>
                <dt className={EYEBROW}>
                  <Link
                    href={overviewHref("mangler")}
                    className="inline-flex min-h-[44px] items-center hover:text-paper"
                  >
                    Ikke mødt efter planen
                  </Link>
                </dt>
                <dd
                  className={`${FIGURE} mt-1 text-2xl ${missingToday.length ? "text-amber-200" : ""}`}
                  data-today-missing={missingToday.length}
                >
                  {missingToday.length}
                </dd>
                <dd className="mt-1 line-clamp-2 text-[13px] leading-5 text-paper/75">
                  {missingToday.length
                    ? names(missingToday)
                    : lateToday.length
                      ? `Sent: ${names(lateToday)}`
                      : "Alle efter planen"}
                </dd>
              </div>
              <div className={`${CARD} min-w-0 p-3 sm:p-4`}>
                <dt className={EYEBROW}>
                  <Link
                    href={overviewHref("fravaer")}
                    className="inline-flex min-h-[44px] items-center hover:text-paper"
                  >
                    Fravær i dag
                  </Link>
                </dt>
                <dd className={`${FIGURE} mt-1 text-2xl`} data-today-off={offToday.length}>
                  {offToday.length}
                </dd>
                <dd className="mt-1 line-clamp-2 text-[13px] leading-5 text-paper/75">
                  {names(offToday)}
                </dd>
              </div>
              <div className={`${CARD} min-w-0 p-3 sm:p-4`}>
                <dt className={EYEBROW}>
                  <Link
                    href={href("fravaer")}
                    className="inline-flex min-h-[44px] items-center hover:text-paper"
                  >
                    Venter på dig
                  </Link>
                </dt>
                <dd
                  className={`${FIGURE} mt-1 text-2xl ${waitingTotal ? "text-brand-200" : ""}`}
                  data-today-waiting={waitingTotal}
                >
                  {waitingTotal}
                </dd>
                <dd className="mt-1 line-clamp-2 text-[13px] leading-5 text-paper/75">
                  {forgot.length
                    ? `Glemt udstempling: ${names(forgot, 2)}`
                    : "Anmodninger og beskeder"}
                </dd>
                {unread > 0 && (
                  <dd>
                    <Link
                      href={href("beskeder")}
                      className="inline-flex min-h-[44px] items-center text-xs font-semibold text-brand-200 hover:text-paper"
                    >
                      {unread} {unread === 1 ? "ulæst besked" : "ulæste beskeder"}
                    </Link>
                  </dd>
                )}
              </div>
            </dl>
            {reasonsToday.length > 0 && (
              <div className={`${CARD} mt-3 p-4`} data-today-reasons>
                <h3 className="text-sm font-semibold">Afvigelser i dag</h3>
                <ul className="mt-1 grid text-sm">
                  {reasonsToday.map(({ person, event }) => (
                    <li key={event.id} className="min-w-0" data-today-reason={event.deviation}>
                      <Link
                        href={`/admin/medarbejdere/${person.id}`}
                        className="inline-flex min-h-[44px] items-center font-semibold text-paper hover:text-brand-200"
                      >
                        {person.name}
                      </Link>{" "}
                      <span className="tabular-nums text-paper/75">{localTime(event.at)}</span>{" "}
                      <span className="text-amber-200">{reasonLine(event, "da")}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>
          <Directory
            waiting={waiting}
            attentionIds={[...attentionIds]}
            attentionNotes={attentionNotes}
            missingIds={missingToday.map((person) => person.id)}
            offIds={offToday.map((person) => person.id)}
            board={board}
            departments={departments}
            departmentName={departmentName}
            params={params}
            today={today}
            monday={monday}
            now={now}
          />
        </>
      )}

      {view === "vagtplan" && (
        <section id="vagtplan" aria-labelledby="plan-title" className="space-y-4">
          <div className={`${CARD} p-5`}>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <h2 id="plan-title" className="font-semibold">
                  Vagtplan, uge {isoWeek(week)}
                </h2>
                <p className="mt-1 max-w-2xl text-sm text-paper/75">
                  {shortDate(week, "da")} – {shortDate(addDays(week, 6), "da").replace(/\.$/, "")}.
                  Tryk på en dag for at lægge en vagt. Ændringer når først medarbejderne, når du
                  sender dem.
                </p>
              </div>
              {/* Where to look: the week and, with departments, which of them.
                  Kept when a week is locked, which hid the filter until now. */}
              <div className="flex flex-wrap items-center gap-2 sm:justify-end">
                <nav aria-label="Uge" className="flex flex-wrap gap-2">
                  <Link href={planHref(addDays(week, -7))} className={BUTTON}>
                    Forrige uge
                  </Link>
                  {week !== monday && (
                    <Link href={planHref(monday)} className={BUTTON}>
                      Denne uge
                    </Link>
                  )}
                  <Link href={planHref(addDays(week, 7))} className={BUTTON}>
                    Næste uge
                  </Link>
                </nav>
                <form
                  method="get"
                  action="/admin/medarbejdere"
                  className="flex min-w-0 items-center gap-2"
                  data-week-jump
                >
                  <input type="hidden" name="vis" value="vagtplan" />
                  {departmentFilter && (
                    <input type="hidden" name="afdeling" value={departmentFilter} />
                  )}
                  <label htmlFor="plan-week" className="sr-only">
                    Gå til uge med dato
                  </label>
                  <input
                    id="plan-week"
                    name="uge"
                    type="date"
                    required
                    defaultValue={week}
                    className={`${INPUT} min-w-0`}
                  />
                  <button className={BUTTON}>Gå til uge</button>
                </form>
                {departments.length > 0 && (
                  <form
                    method="get"
                    action="/admin/medarbejdere"
                    className="flex min-w-0 basis-full gap-2 sm:basis-auto"
                  >
                    <input type="hidden" name="vis" value="vagtplan" />
                    <input type="hidden" name="uge" value={week} />
                    <label className="sr-only" htmlFor="plan-department">
                      Afdeling
                    </label>
                    <select
                      id="plan-department"
                      name="afdeling"
                      defaultValue={departmentFilter ?? ""}
                      className={`${INPUT} min-w-0 flex-1`}
                    >
                      <option value="">Alle afdelinger</option>
                      {departments.map((department) => (
                        <option key={department.id} value={department.id}>
                          {department.name}
                        </option>
                      ))}
                    </select>
                    <button className={BUTTON}>Vis</button>
                  </form>
                )}
              </div>
            </div>

            {swapsWaiting.length > 0 && (
              <p className="mt-4 text-sm text-paper/85" data-plan-swaps>
                {swapsWaiting.length === 1
                  ? "1 vagtbytte venter på din godkendelse."
                  : `${swapsWaiting.length} vagtbytter venter på din godkendelse.`}{" "}
                <Link
                  href={`${href("fravaer")}#bytte`}
                  className="inline-flex min-h-[44px] items-center font-semibold text-brand-200 hover:text-paper"
                >
                  Se vagtbytter
                </Link>
              </p>
            )}
            {plan.pending > 0 && (
              <div
                className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg bg-amber-400/[0.08] p-3"
                data-plan-pending={plan.pending}
                data-plan-publishable={publishableDrafts}
              >
                <p className="text-sm text-amber-100">
                  <span
                    aria-hidden="true"
                    className="mr-2 inline-block h-2 w-2 rounded-full bg-amber-300 align-middle"
                  />
                  {plan.pending === 1
                    ? "1 ændring er ikke sendt til medarbejderne."
                    : `${plan.pending} ændringer er ikke sendt til medarbejderne.`}
                  <span className="mt-1 block text-xs text-paper/85">
                    Gælder alle uger og afdelinger, også uden for denne visning.
                  </span>
                  {shortNotice > 0 && (
                    <span className="mt-1 block text-xs text-amber-200" data-short-notice>
                      {shortNotice === 1
                        ? `1 ændring ligger inden for varslet på ${reminders.noticeDays} dage.`
                        : `${shortNotice} ændringer ligger inden for varslet på ${reminders.noticeDays} dage.`}{" "}
                      Sig det til medarbejderne, før du sender.
                    </span>
                  )}
                  <span className="mt-1 block text-xs text-paper/85" id="draft-publish-status">
                    {publishableDrafts} kan sendes nu.
                    {blockedDrafts > 0 &&
                      ` ${blockedDrafts} ligger i låste måneder og bliver som kladder, indtil måneden åbnes eller du fortryder ændringerne.`}
                  </span>
                </p>
                <div className="flex flex-wrap gap-2">
                  <form method="post" action="/api/admin/medarbejdere/shift">
                    <input type="hidden" name="date" value={week} />
                    {departmentFilter && (
                      <input type="hidden" name="afdeling" value={departmentFilter} />
                    )}
                    <button
                      name="op"
                      value="publish"
                      disabled={publishableDrafts === 0}
                      aria-describedby="draft-publish-status"
                      className={PRIMARY_BUTTON}
                      data-publish
                    >
                      Send til medarbejderne
                    </button>
                  </form>
                  <details>
                    <summary className={`${BUTTON} cursor-pointer list-none`}>Fortryd</summary>
                    <form
                      method="post"
                      action="/api/admin/medarbejdere/shift"
                      className="mt-2 rounded-lg bg-[var(--admin-inset)] p-3 text-sm"
                    >
                      <input type="hidden" name="date" value={week} />
                      <p>
                        Smid alle ændringer væk i alle uger og afdelinger, der ikke er sendt, også i
                        låste måneder?
                      </p>
                      <button name="op" value="discard" className={`${BUTTON} mt-2`}>
                        Ja, fortryd ændringerne
                      </button>
                    </form>
                  </details>
                </div>
                <details className="basis-full text-sm" data-draft-review>
                  <summary className="inline-flex min-h-[44px] cursor-pointer items-center font-semibold text-paper">
                    Se alle ændringer før afsendelse ({draftReview.length})
                  </summary>
                  <ul className="mt-2 max-h-80 overflow-y-auto divide-y divide-white/10">
                    {draftReview.map((draft) => (
                      <li
                        key={`${draft.staff_id}:${draft.date}`}
                        data-draft-date={draft.date}
                        data-draft-locked={
                          lockedPlanMonths.has(draft.date.slice(0, 7)) ? "yes" : "no"
                        }
                        className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-2"
                      >
                        <Link
                          href={href("vagtplan", `&uge=${weekStart(draft.date)}`)}
                          className="inline-flex min-h-[44px] items-center text-paper hover:text-brand-200"
                        >
                          {draft.name}, <time dateTime={draft.date}>{dated(draft.date)}</time>
                        </Link>
                        <span className="tabular-nums text-paper/85">
                          {draft.removed ? "Vagten fjernes" : `${draft.start}–${draft.end}`}
                          {lockedPlanMonths.has(draft.date.slice(0, 7)) && (
                            <span className="block text-xs text-amber-200">
                              Låst måned, forbliver kladde
                            </span>
                          )}
                          {withinNotice(draft.date) && (
                            <span className="block text-xs text-amber-200">Inden for varslet</span>
                          )}
                        </span>
                      </li>
                    ))}
                  </ul>
                </details>
              </div>
            )}

            {plan.locked ? (
              <p className="mt-3 text-sm text-amber-200">
                Ugen ligger i en godkendt måned og kan ikke ændres.
              </p>
            ) : (
              <details className="mt-4" data-week-tools>
                <summary
                  className={`${BUTTON} cursor-pointer list-none [&::-webkit-details-marker]:hidden`}
                >
                  Fyld eller ryd ugen
                </summary>
                <p className="mt-3 text-sm text-paper/75">
                  Fyld, kopiér og gentag lægger kun vagter på tomme dage
                  {departmentFilter
                    ? `, og kun i ${departmentName.get(departmentFilter) ?? "afdelingen"}`
                    : ""}
                  .
                </p>
                <ul className="mt-3 grid gap-3 sm:grid-cols-2">
                  <li className="min-w-0 rounded-lg bg-[var(--admin-inset)] p-3">
                    <form method="post" action="/api/admin/medarbejdere/shift">
                      <input type="hidden" name="date" value={week} />
                      <input type="hidden" name="from" value="schedule" />
                      {departmentFilter && (
                        <input type="hidden" name="afdeling" value={departmentFilter} />
                      )}
                      <button name="op" value="fill" className={`${BUTTON} w-full sm:w-auto`}>
                        Fyld ud fra fast arbejdstid
                      </button>
                    </form>
                    <p className="mt-2 text-[13px] leading-5 text-paper/75">
                      Den faste uge for hver, der har en, uden helligdage.
                    </p>
                  </li>
                  <li className="min-w-0 rounded-lg bg-[var(--admin-inset)] p-3">
                    <form method="post" action="/api/admin/medarbejdere/shift">
                      <input type="hidden" name="date" value={week} />
                      <input type="hidden" name="from" value="previous" />
                      {departmentFilter && (
                        <input type="hidden" name="afdeling" value={departmentFilter} />
                      )}
                      <button name="op" value="fill" className={`${BUTTON} w-full sm:w-auto`}>
                        Kopiér forrige uge
                      </button>
                    </form>
                    <p className="mt-2 text-[13px] leading-5 text-paper/75">
                      Vagterne fra uge {isoWeek(addDays(week, -7))}, på de samme ugedage.
                    </p>
                  </li>
                  <li className="min-w-0 rounded-lg bg-[var(--admin-inset)] p-3">
                    <form
                      method="post"
                      action="/api/admin/medarbejdere/shift"
                      className="flex gap-2"
                    >
                      <input type="hidden" name="date" value={week} />
                      {departmentFilter && (
                        <input type="hidden" name="afdeling" value={departmentFilter} />
                      )}
                      <label className="sr-only" htmlFor="repeat-weeks">
                        Antal uger
                      </label>
                      <select
                        id="repeat-weeks"
                        name="weeks"
                        defaultValue="4"
                        className={`${INPUT} min-w-0 flex-1 sm:flex-none`}
                      >
                        {[1, 2, 3, 4, 6, 8].map((count) => (
                          <option key={count} value={count}>
                            {count} {count === 1 ? "uge" : "uger"} frem
                          </option>
                        ))}
                      </select>
                      <button name="op" value="repeat" className={BUTTON}>
                        Gentag ugen
                      </button>
                    </form>
                    <p className="mt-2 text-[13px] leading-5 text-paper/75">
                      Vagterne fra uge {isoWeek(week)} i de næste uger.
                    </p>
                  </li>
                  <li className="min-w-0 rounded-lg bg-[var(--admin-inset)] p-3">
                    <details>
                      <summary
                        className={`${BUTTON} w-full cursor-pointer list-none sm:w-auto [&::-webkit-details-marker]:hidden`}
                      >
                        Ryd ugen
                      </summary>
                      <form
                        method="post"
                        action="/api/admin/medarbejdere/shift"
                        className="mt-2 text-sm"
                      >
                        <input type="hidden" name="date" value={week} />
                        {departmentFilter && (
                          <input type="hidden" name="afdeling" value={departmentFilter} />
                        )}
                        <p>
                          {departmentFilter
                            ? `Fjern afdelingens vagter i uge ${isoWeek(week)}?`
                            : `Fjern alle vagter i uge ${isoWeek(week)}?`}
                        </p>
                        <button name="op" value="clear" className={`${BUTTON} mt-2`}>
                          Ja, ryd ugen
                        </button>
                      </form>
                    </details>
                    <p className="mt-2 text-[13px] leading-5 text-paper/75">
                      Tømmer ugen for vagter.
                    </p>
                  </li>
                </ul>
              </details>
            )}
            {types.length > 0 && (
              <ul
                aria-label="Vagttyper"
                className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-xs text-paper/85"
              >
                {types.map((type) => (
                  <li key={type.id} className="inline-flex items-center gap-1.5">
                    <span
                      aria-hidden="true"
                      className={`h-2.5 w-2.5 rounded-full ${SWATCH[type.color]}`}
                    />
                    {type.name} {hm(type.start)}–{hm(type.end)}
                  </li>
                ))}
                <li className="inline-flex items-center gap-1.5">
                  <span aria-hidden="true" className="h-2 w-2 rounded-full bg-amber-300" />
                  Ikke sendt
                </li>
              </ul>
            )}
          </div>

          <>
            <ShiftPlanner
              week={week}
              days={plannerDays}
              groups={plannerGroups}
              types={types}
              locked={plan.locked}
              costs={plannerCosts}
              department={departmentFilter}
              departments={departments.map((item) => ({ id: item.id, name: item.name }))}
              tasks={recentTasks}
              openDays={weekDates.map((date) =>
                openWeek
                  .filter(
                    (item) =>
                      item.date === date &&
                      (item.status === "open" || item.status === "requested") &&
                      (!departmentFilter ||
                        !item.department_id ||
                        item.department_id === departmentFilter),
                  )
                  .map((item) => ({
                    id: item.id,
                    start: item.start,
                    end: item.end,
                    typeId: item.type_id,
                    note: item.note,
                    task: item.task,
                    owner: item.owner_name,
                    requester: item.status === "requested" ? item.requester_name : null,
                    department: item.department_id,
                  })),
              )}
              title={`Vagtplan, uge ${isoWeek(week)}, ${shortDate(week, "da")} – ${shortDate(addDays(week, 6), "da")}`}
            />
            {!plannerGroups.some((group) => group.rows.length) && (
              <p className={`${CARD} p-5 text-sm text-paper/75`}>
                Ingen aktive medarbejdere i ugen.
              </p>
            )}
          </>

          <details className={`${CARD} p-5`} data-shift-types>
            <summary className="flex min-h-[44px] cursor-pointer items-center font-semibold">
              Vagttyper ({types.length})
            </summary>
            <p className="mt-1 max-w-2xl text-sm text-paper/75">
              Vagttyperne er knapperne, når du trykker på en dag. Ét tryk lægger vagten.
            </p>
            {types.length > 0 && (
              <ul className="mt-3 divide-y divide-white/10 text-sm">
                {types.map((type) => (
                  <li
                    key={type.id}
                    className="flex flex-wrap items-center justify-between gap-2 py-2"
                  >
                    <span className="inline-flex items-center gap-2">
                      <span
                        aria-hidden="true"
                        className={`h-3 w-3 rounded-full ${SWATCH[type.color]}`}
                      />
                      <span className="font-semibold">{type.name}</span>
                      <span className="tabular-nums text-paper/75">
                        {type.start}–{type.end}, pause {type.break} min.
                      </span>
                    </span>
                    <form method="post" action="/api/admin/medarbejdere/shift">
                      <input type="hidden" name="type" value={type.id} />
                      <input type="hidden" name="date" value={week} />
                      <button name="op" value="type-delete" className={BUTTON}>
                        Slet
                      </button>
                    </form>
                  </li>
                ))}
              </ul>
            )}
            <form
              method="post"
              action="/api/admin/medarbejdere/shift"
              className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-[minmax(0,1fr)_auto_auto_auto_auto_auto] sm:items-end"
            >
              <input type="hidden" name="date" value={week} />
              <div className="col-span-2 sm:col-span-1">
                <label htmlFor="type-name" className={EYEBROW}>
                  Navn
                </label>
                <input
                  id="type-name"
                  name="name"
                  required
                  maxLength={30}
                  className={`${INPUT} mt-1 block w-full`}
                />
              </div>
              <div>
                <label htmlFor="type-start" className={EYEBROW}>
                  Møder
                </label>
                <input
                  id="type-start"
                  name="start"
                  type="time"
                  required
                  className={`${INPUT} mt-1 block w-full`}
                />
              </div>
              <div>
                <label htmlFor="type-end" className={EYEBROW}>
                  Går
                </label>
                <input
                  id="type-end"
                  name="end"
                  type="time"
                  required
                  className={`${INPUT} mt-1 block w-full`}
                />
              </div>
              <div>
                <label htmlFor="type-break" className={EYEBROW}>
                  Pause (min.)
                </label>
                <input
                  id="type-break"
                  name="break"
                  inputMode="numeric"
                  maxLength={3}
                  defaultValue="30"
                  className={`${INPUT} mt-1 block w-full sm:w-24`}
                />
              </div>
              <div>
                <label htmlFor="type-color" className={EYEBROW}>
                  Farve
                </label>
                <select id="type-color" name="color" className={`${INPUT} mt-1 block w-full`}>
                  {Object.entries(COLOR_NAME).map(([key, name]) => (
                    <option key={key} value={key}>
                      {name}
                    </option>
                  ))}
                </select>
              </div>
              <button name="op" value="type-save" className={`${PRIMARY_BUTTON} self-end`}>
                Tilføj vagttype
              </button>
            </form>
          </details>
        </section>
      )}

      {/* The conversations first: what an employee wrote is what waits on the
          manager; the news they write themselves comes after. */}
      {view === "beskeder" && (
        <section id="beskeder" aria-labelledby="threads-title" className={`${CARD} mb-6 p-5`}>
          <h2 id="threads-title" className="font-semibold">
            Beskeder fra medarbejdere
          </h2>
          <p className="mt-1 max-w-2xl text-sm text-paper/75">
            Hver medarbejder har én samtale med lederen. Svar på medarbejderens side; kun
            medarbejderen og panelet kan læse den.
          </p>
          {threads.length ? (
            <ul className="mt-4 divide-y divide-white/10">
              {threads.map((thread) => (
                <li key={thread.staff_id} data-thread-row={thread.name}>
                  <Link
                    href={`/admin/medarbejdere/${thread.staff_id}#beskeder`}
                    className="flex min-h-[56px] items-center justify-between gap-3 py-2.5 hover:text-brand-200"
                  >
                    <span className="min-w-0">
                      <span className="block truncate font-semibold">{thread.name}</span>
                      <span className="block text-xs text-paper/75">
                        {thread.last_sender === "staff" ? "Medarbejderen skrev" : "Du skrev"}{" "}
                        {localDate(thread.last_at) === today
                          ? `i dag kl. ${localTime(thread.last_at)}`
                          : `${shortDate(localDate(thread.last_at), "da")} kl. ${localTime(thread.last_at)}`}
                      </span>
                    </span>
                    {thread.unread > 0 && (
                      <span className="flex-none rounded-full bg-brand-600 px-2.5 py-1 text-xs font-bold text-white">
                        {thread.unread} {thread.unread === 1 ? "ny" : "nye"}
                      </span>
                    )}
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 text-sm text-paper/75">Ingen beskeder endnu.</p>
          )}
          {active.length > 0 && (
            <form
              method="post"
              action="/api/admin/medarbejdere/message"
              className="mt-5 grid gap-2 border-t border-white/10 pt-4 sm:max-w-xl"
            >
              <label htmlFor="new-message-to" className={EYEBROW}>
                Skriv til
              </label>
              <select id="new-message-to" name="id" required className={INPUT}>
                {active.map((person) => (
                  <option key={person.id} value={person.id}>
                    {person.name}
                  </option>
                ))}
              </select>
              <label htmlFor="new-message-body" className={EYEBROW}>
                Besked
              </label>
              <textarea
                id="new-message-body"
                name="body"
                required
                maxLength={2000}
                rows={3}
                className={`${INPUT} min-h-[88px]`}
              />
              <div>
                <button className={PRIMARY_BUTTON}>Send besked</button>
              </div>
            </form>
          )}
        </section>
      )}
      {view === "beskeder" && (
        <section id="nyt" aria-labelledby="news-title" className={`${CARD} p-5`}>
          <h2 id="news-title" className="font-semibold">
            Firmanyt
          </h2>
          <p className="mt-1 max-w-2xl text-sm text-paper/75">
            Nyt til alle medarbejdere eller én afdeling. Det står under Beskeder i stempeluret, med
            et mærke, til det er læst.
          </p>
          <form
            method="post"
            action="/api/admin/medarbejdere/news"
            className="mt-3 grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto]"
          >
            <label htmlFor="news-heading" className="sr-only">
              Overskrift
            </label>
            <input
              id="news-heading"
              name="title"
              required
              maxLength={120}
              placeholder="Overskrift"
              className={INPUT}
            />
            <label htmlFor="news-for" className="sr-only">
              Til
            </label>
            <select id="news-for" name="for" defaultValue="" className={INPUT}>
              <option value="">Alle</option>
              {departments.map((department) => (
                <option key={department.id} value={department.id}>
                  {department.name}
                </option>
              ))}
            </select>
            <label htmlFor="news-body" className="sr-only">
              Tekst
            </label>
            <textarea
              id="news-body"
              name="body"
              required
              maxLength={2000}
              rows={3}
              placeholder="Hvad skal medarbejderne vide?"
              className={`${INPUT} sm:col-span-2`}
            />
            <button
              name="op"
              value="post"
              className={`${PRIMARY_BUTTON} sm:col-span-2 sm:justify-self-start`}
            >
              Læg nyheden op
            </button>
          </form>
          {news.length > 0 && (
            <ul className="mt-4 divide-y divide-white/10">
              {news.map((item) => (
                <li
                  key={item.id}
                  className="flex flex-wrap items-start justify-between gap-3 py-3"
                  data-news-item
                >
                  <span className="min-w-0">
                    <span className="block font-semibold">{item.title}</span>
                    <span className="block text-xs text-paper/75">
                      {shortDate(localDate(item.created_at), "da")} {localTime(item.created_at)}
                      {item.department_id
                        ? `, til ${departmentName.get(item.department_id) ?? "en afdeling"}`
                        : ", til alle"}
                    </span>
                    <span className="mt-1 block whitespace-pre-line text-sm text-paper/85">
                      {item.body}
                    </span>
                    {item.readers && (
                      <span className="mt-2 block text-[13px] text-paper/75" data-news-readers>
                        Læst af {item.readers.read.length} af{" "}
                        {item.readers.read.length + item.readers.unread.length}
                        {item.readers.unread.length > 0 &&
                          item.readers.unread.length <= 12 &&
                          `. Ikke læst endnu: ${item.readers.unread.join(", ")}`}
                      </span>
                    )}
                  </span>
                  <form method="post" action="/api/admin/medarbejdere/news">
                    <input type="hidden" name="id" value={item.id} />
                    <button name="op" value="delete" className={BUTTON}>
                      Slet
                    </button>
                  </form>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {view === "fravaer" &&
        (() => {
          /* What waits for an answer first, in the order it most often
             comes; a kind with nothing waiting is its heading and one line,
             after them. The approved absence ahead is last: it waits for
             nobody. */
          const kinds: [number, ReactNode][] = [
            [
              pending.length,
              <section
                key="fravaer"
                id="fravaer"
                aria-labelledby="pending-title"
                className={`${CARD} p-5`}
              >
                <h2 id="pending-title" className="font-semibold">
                  Fravær, der venter på svar
                </h2>
                {pending.length ? (
                  <ul className="mt-3 space-y-3">
                    {pending.map(({ person, item }) => (
                      <li
                        key={item.id}
                        className="flex gap-3 rounded-lg bg-[var(--admin-inset)] p-3 text-sm"
                        data-pending-absence={item.id}
                      >
                        <Initials name={person.name} tone="dark" />
                        <div className="min-w-0 flex-1">
                          <p>
                            <Link
                              href={`/admin/medarbejdere/${person.id}#fravaer`}
                              className="font-semibold hover:text-brand-200"
                            >
                              {person.name}
                            </Link>
                            : {ABSENCE_LABEL.da[item.kind]},{" "}
                            <time dateTime={item.from_date}>{dated(item.from_date)}</time>
                            {item.from_date !== item.to_date && (
                              <>
                                {" – "}
                                <time dateTime={item.to_date}>{dated(item.to_date)}</time>
                              </>
                            )}
                            {item.half_day ? " (halv dag)" : ""}
                          </p>
                          {item.note && <p className="mt-1 text-paper/75">{item.note}</p>}
                          <form
                            method="post"
                            action="/api/admin/medarbejdere/absence"
                            className="mt-2 flex flex-wrap items-center gap-2"
                          >
                            <input type="hidden" name="absence" value={item.id} />
                            <label className="sr-only" htmlFor={`note-${item.id}`}>
                              Bemærkning til medarbejderen
                            </label>
                            <input
                              id={`note-${item.id}`}
                              name="note"
                              maxLength={300}
                              placeholder="Bemærkning (valgfri)"
                              className={`${INPUT} min-w-0 basis-full sm:basis-48 sm:flex-1 placeholder:text-paper/65`}
                            />
                            <button name="op" value="approve" className={PRIMARY_BUTTON}>
                              Godkend
                            </button>
                            <button name="op" value="reject" className={BUTTON}>
                              Afvis
                            </button>
                          </form>
                        </div>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-2 text-sm text-paper/75">Ingen anmodninger venter.</p>
                )}
              </section>,
            ],
            [
              openRequests.length,
              <section
                key="anmodninger"
                id="anmodninger"
                aria-labelledby="corrections-title"
                className={`${CARD} p-5`}
              >
                <h2 id="corrections-title" className="font-semibold">
                  Rettelser fra medarbejdere
                </h2>
                {openRequests.length > 0 && (
                  <p className="mt-1 max-w-2xl text-sm text-paper/75">
                    En godkendt rettelse skrives i tidsregistreringen som din, med medarbejderens
                    begrundelse.
                  </p>
                )}
                {openRequests.length ? (
                  <ul className="mt-3 space-y-3">
                    {openRequests.map((item) => (
                      <li
                        key={item.id}
                        className="flex gap-3 rounded-lg bg-[var(--admin-inset)] p-3 text-sm"
                        data-correction-request={item.name}
                      >
                        <Initials name={item.name} tone="dark" />
                        <div className="min-w-0 flex-1">
                          <p>
                            <Link
                              href={`/admin/medarbejdere/${item.staff_id}?maaned=${item.date.slice(0, 7)}#tidsregistrering`}
                              className="font-semibold hover:text-brand-200"
                            >
                              {item.name}
                            </Link>
                            : {KIND_LABEL.da[item.event_kind]} kl. {item.time},{" "}
                            {DAY_SHORT[weekday(item.date)]}{" "}
                            <time dateTime={item.date}>{dated(item.date)}</time>
                          </p>
                          <p className="mt-1 text-paper/75">{item.reason}</p>
                          <form
                            method="post"
                            action="/api/admin/medarbejdere/request"
                            className="mt-2 flex flex-wrap items-center gap-2"
                          >
                            <input type="hidden" name="request" value={item.id} />
                            <label className="sr-only" htmlFor={`rnote-${item.id}`}>
                              Bemærkning til medarbejderen
                            </label>
                            <input
                              id={`rnote-${item.id}`}
                              name="note"
                              maxLength={300}
                              placeholder="Bemærkning (valgfri)"
                              className={`${INPUT} min-w-0 basis-full sm:basis-48 sm:flex-1 placeholder:text-paper/65`}
                            />
                            <button name="op" value="approve" className={PRIMARY_BUTTON}>
                              Godkend
                            </button>
                            <button name="op" value="reject" className={BUTTON}>
                              Afvis
                            </button>
                          </form>
                        </div>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-2 text-sm text-paper/75">Ingen rettelser venter.</p>
                )}
              </section>,
            ],
            [
              openReports.length,
              <section
                key="mangler"
                id="mangler"
                aria-labelledby="reports-title"
                className={`${CARD} p-5`}
              >
                <h2 id="reports-title" className="font-semibold">
                  Mangler og fejl
                </h2>
                {openReports.length > 0 && (
                  <p className="mt-1 max-w-2xl text-sm text-paper/75">
                    Hvad medarbejderne melder mangler eller er i stykker. Afdelingens ledere ser det
                    samme i stempeluret og kan svare.
                  </p>
                )}
                {openReports.length ? (
                  <ul className="mt-3 space-y-3">
                    {openReports.map((item) => (
                      <li
                        key={item.id}
                        className="flex gap-3 rounded-lg bg-[var(--admin-inset)] p-3 text-sm"
                        data-panel-report={item.status}
                      >
                        <Initials name={item.name} tone="dark" />
                        <div className="min-w-0 flex-1">
                          <p>
                            <Link
                              href={`/admin/medarbejdere/${item.staff_id}`}
                              className="font-semibold hover:text-brand-200"
                            >
                              {item.name}
                            </Link>
                            {item.department ? `, ${item.department}` : ""}:{" "}
                            {REPORT_KIND_LABEL.da[item.kind]}
                            <span
                              className={`ml-2 inline-flex rounded-full px-2 py-0.5 text-xs font-semibold ${
                                item.status === "new"
                                  ? "bg-brand-600 text-white"
                                  : "bg-amber-400/15 text-amber-100"
                              }`}
                            >
                              {REPORT_STATUS_LABEL.da[item.status]}
                            </span>
                          </p>
                          <p className="mt-1 whitespace-pre-line break-words">{item.body}</p>
                          <p className="mt-1 text-xs text-paper/75">
                            {shortDate(localDate(item.created_at), "da")} kl.{" "}
                            {localTime(item.created_at)}
                          </p>
                          {item.reply && <p className="mt-1 text-paper/85">Svar: {item.reply}</p>}
                          <form
                            method="post"
                            action="/api/admin/medarbejdere/report"
                            className="mt-2 flex flex-wrap items-center gap-2"
                          >
                            <input type="hidden" name="report" value={item.id} />
                            <label className="sr-only" htmlFor={`report-${item.id}`}>
                              Svar til medarbejderen
                            </label>
                            <input
                              id={`report-${item.id}`}
                              name="reply"
                              maxLength={300}
                              placeholder="Svar (valgfrit)"
                              className={`${INPUT} min-w-0 basis-full sm:basis-48 sm:flex-1 placeholder:text-paper/65`}
                            />
                            {item.status === "new" && (
                              <button name="status" value="working" className={BUTTON}>
                                Tag den
                              </button>
                            )}
                            <button name="status" value="done" className={PRIMARY_BUTTON}>
                              Klaret
                            </button>
                          </form>
                        </div>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-2 text-sm text-paper/75">Ingen mangler eller fejl er meldt.</p>
                )}
                {reports.some((item) => item.status === "done") && (
                  <details className="mt-3">
                    <summary
                      className={`${BUTTON} cursor-pointer list-none [&::-webkit-details-marker]:hidden`}
                    >
                      Klaret de sidste 30 dage
                    </summary>
                    <ul className="mt-2 space-y-1 text-sm">
                      {reports
                        .filter((item) => item.status === "done")
                        .map((item) => (
                          <li key={item.id} className="text-paper/85">
                            <span className="font-semibold text-paper">{item.name}</span>:{" "}
                            {item.body}
                            {item.reply ? ` (${item.reply})` : ""}
                          </li>
                        ))}
                    </ul>
                  </details>
                )}
              </section>,
            ],
            [
              swapsWaiting.length,
              <section
                key="bytte"
                id="bytte"
                aria-labelledby="swaps-title"
                className={`${CARD} p-5`}
              >
                <h2 id="swaps-title" className="font-semibold">
                  Vagtbytte
                </h2>
                {swapsWaiting.length > 0 && (
                  <p className="mt-1 max-w-2xl text-sm text-paper/75">
                    Et bytte kommer her, når kollegaen har sagt ja. Godkender du, flyttes vagterne
                    med det samme, og begge får besked.
                  </p>
                )}
                {swapsWaiting.length ? (
                  <ul className="mt-3 space-y-3">
                    {swapsWaiting.map((swap) => (
                      <li
                        key={swap.id}
                        className="flex gap-3 rounded-lg bg-[var(--admin-inset)] p-3 text-sm"
                        data-swap-request={swap.from_name}
                      >
                        <Initials name={swap.from_name} tone="dark" />
                        <div className="min-w-0 flex-1">
                          <p>
                            <span className="font-semibold">{swap.from_name}</span>{" "}
                            {swap.to_date ? "bytter" : "giver"} sin vagt{" "}
                            <span className="tabular-nums">
                              {DAY_SHORT[weekday(swap.from_date)]} {shortDate(swap.from_date, "da")}{" "}
                              {swap.from_start}–{swap.from_end}
                            </span>{" "}
                            {swap.to_date ? "med" : "til"}{" "}
                            <span className="font-semibold">{swap.to_name}</span>
                            {swap.to_date && (
                              <>
                                {" for vagten "}
                                <span className="tabular-nums">
                                  {DAY_SHORT[weekday(swap.to_date)]} {shortDate(swap.to_date, "da")}{" "}
                                  {swap.to_start}–{swap.to_end}
                                </span>
                              </>
                            )}
                            . Begge har sagt ja.
                          </p>
                          {swap.note && <p className="mt-1 text-paper/75">“{swap.note}”</p>}
                          <form
                            method="post"
                            action="/api/admin/medarbejdere/swap"
                            className="mt-2 flex flex-wrap gap-2"
                          >
                            <input type="hidden" name="id" value={swap.id} />
                            <button name="op" value="approve" className={PRIMARY_BUTTON}>
                              Godkend
                            </button>
                            <button name="op" value="reject" className={BUTTON}>
                              Afvis
                            </button>
                          </form>
                        </div>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-3 text-sm text-paper/75">Ingen vagtbytter venter på dig.</p>
                )}
                {swaps.some((swap) => swap.status !== "accepted") && (
                  <details className="mt-3">
                    <summary className="inline-flex min-h-[44px] cursor-pointer items-center text-sm text-brand-200 hover:text-paper">
                      Seneste vagtbytter
                    </summary>
                    <ul className="mt-1 divide-y divide-white/10 text-sm">
                      {swaps
                        .filter((swap) => swap.status !== "accepted")
                        .map((swap) => (
                          <li key={swap.id} className="flex flex-wrap justify-between gap-2 py-2">
                            <span>
                              {swap.from_name} til {swap.to_name},{" "}
                              {DAY_SHORT[weekday(swap.from_date)]} {shortDate(swap.from_date, "da")}
                            </span>
                            <span className="text-paper/75">{SWAP_STATUS[swap.status]}</span>
                          </li>
                        ))}
                    </ul>
                  </details>
                )}
              </section>,
            ],
            [
              openAsked.length,
              <section
                key="ledige"
                id="ledige"
                aria-labelledby="open-title"
                className={`${CARD} p-5`}
              >
                <h2 id="open-title" className="font-semibold">
                  Ledige vagter
                </h2>
                {openAsked.length > 0 && (
                  <p className="mt-1 max-w-2xl text-sm text-paper/75">
                    En medarbejder har bedt om en ledig vagt. Godkender du, kommer den i
                    medarbejderens vagtplan med det samme; er den frigivet af en kollega, går den
                    fra kollegaen.
                  </p>
                )}
                {openAsked.length ? (
                  <ul className="mt-3 space-y-3">
                    {openAsked.map((item) => (
                      <li
                        key={item.id}
                        className="flex gap-3 rounded-lg bg-[var(--admin-inset)] p-3 text-sm"
                        data-open-request={item.requester_name ?? ""}
                      >
                        <Initials name={item.requester_name ?? ""} tone="dark" />
                        <div className="min-w-0 flex-1">
                          <p>
                            <span className="font-semibold">{item.requester_name}</span> beder om
                            vagten{" "}
                            <span className="tabular-nums">
                              {DAY_SHORT[weekday(item.date)]} {shortDate(item.date, "da")}{" "}
                              {item.start}–{item.end}
                            </span>
                            {item.owner_name ? `, frigivet af ${item.owner_name}` : ""}.
                          </p>
                          {item.note && <p className="mt-1 text-paper/75">“{item.note}”</p>}
                          <form
                            method="post"
                            action="/api/admin/medarbejdere/open"
                            className="mt-2 flex flex-wrap gap-2"
                          >
                            <input type="hidden" name="id" value={item.id} />
                            <button name="op" value="approve" className={PRIMARY_BUTTON}>
                              Godkend
                            </button>
                            <button name="op" value="reject" className={BUTTON}>
                              Afvis
                            </button>
                          </form>
                        </div>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-3 text-sm text-paper/75">
                    Ingen beder om en ledig vagt lige nu. Læg en op i vagtplanens øverste række.
                  </p>
                )}
              </section>,
            ],
          ];
          return (
            <div className="space-y-6">
              {[...kinds.filter(([count]) => count > 0), ...kinds.filter(([count]) => !count)].map(
                ([, section]) => section,
              )}
              <section aria-labelledby="upcoming-title" className={`${CARD} p-5`}>
                <h2 id="upcoming-title" className="font-semibold">
                  Godkendt fravær de næste 30 dage
                </h2>
                {upcoming.length ? (
                  <ul className="mt-3 divide-y divide-white/10 text-sm">
                    {upcoming.map(({ person, item }) => (
                      <li key={item.id} className="flex flex-wrap justify-between gap-2 py-2">
                        <Link
                          href={`/admin/medarbejdere/${person.id}#fravaer`}
                          className="font-semibold hover:text-brand-200"
                        >
                          {person.name}
                        </Link>
                        <span className="text-paper/75">
                          {ABSENCE_LABEL.da[item.kind]},{" "}
                          {item.from_date === item.to_date
                            ? shortDate(item.from_date, "da")
                            : `${shortDate(item.from_date, "da")} – ${shortDate(item.to_date, "da")}`}
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-2 text-sm text-paper/75">Intet planlagt fravær.</p>
                )}
              </section>
            </div>
          );
        })()}

      {view === "ledere" && (
        <section id="ledere" aria-labelledby="leaders-title" className="space-y-4">
          <div className={`${CARD} p-5`}>
            <h2 id="leaders-title" className="font-semibold">
              Ledere og rettigheder
            </h2>
            <p className="mt-1 max-w-2xl text-sm text-paper/75">
              En leder er en medarbejder, der logger ind i stempeluret med sit eget nummer og sin
              PIN-kode og får de rettigheder, du sætter hak ved, for de afdelinger, du vælger. Løn,
              panelet og lederens egne anmodninger er altid dine.
            </p>
          </div>

          {departments.length === 0 ? (
            <p className={`${CARD} p-5 text-sm text-paper/75`}>
              En leder leder en afdeling. Opret først en afdeling under{" "}
              <Link href={href("afdelinger")} className="font-semibold text-brand-200 underline">
                Afdelinger
              </Link>
              .
            </p>
          ) : (
            <>
              {leaders.length > 0 && (
                <ul className="grid gap-3" data-leaders={leaders.length}>
                  {leaders.map((leader) => (
                    <li key={leader.id} className={`${CARD} p-5`} data-leader={leader.name}>
                      <div className="flex items-start gap-3">
                        <Initials name={leader.name} />
                        <div className="min-w-0 flex-1">
                          <Link
                            href={`/admin/medarbejdere/${leader.id}`}
                            className="font-semibold hover:text-brand-200"
                          >
                            {leader.name}
                          </Link>
                          <p className="text-sm text-paper/75">
                            Leder af {leader.departments.map((item) => item.name).join(", ")}
                          </p>
                        </div>
                      </div>
                      <ul className="mt-3 flex flex-wrap gap-1.5" aria-label="Rettigheder">
                        {LEADER_RIGHTS.filter((right) => leader.rights[right]).map((right) => (
                          <li
                            key={right}
                            className="rounded-full bg-brand-400/15 px-2.5 py-1 text-xs font-medium text-brand-100"
                          >
                            {RIGHT_COPY[right].label}
                          </li>
                        ))}
                        {!LEADER_RIGHTS.some((right) => leader.rights[right]) && (
                          <li className="text-sm text-paper/75">
                            Ingen rettigheder: ser kun dagens hold.
                          </li>
                        )}
                      </ul>
                      <details className="group mt-3">
                        <summary className={`${FILTER_SUMMARY} w-fit`}>
                          Ret leder og rettigheder
                          <ChevronDownIcon className={FILTER_CHEVRON} />
                        </summary>
                        <LeaderForm
                          id={`leader-${leader.id}`}
                          departments={departments}
                          people={[{ id: leader.id, name: leader.name }]}
                          chosen={leader.departments.map((item) => item.id)}
                          rights={leader.rights}
                          person={leader.id}
                        />
                      </details>
                      <form method="post" action="/api/admin/medarbejdere/leader" className="mt-2">
                        <input type="hidden" name="op" value="remove" />
                        <input type="hidden" name="staff" value={leader.id} />
                        <button className={BUTTON} aria-label={`Fjern ${leader.name} som leder`}>
                          Fjern som leder
                        </button>
                      </form>
                    </li>
                  ))}
                </ul>
              )}

              <div id="ny-leder" className={`${CARD} scroll-mt-24 p-5`}>
                <h3 className="font-semibold">Ny leder</h3>
                <p className="mt-1 max-w-2xl text-sm text-paper/75">
                  Vælg en medarbejder, de afdelinger vedkommende skal lede, og hvad vedkommende må.
                  De tre første er, hvad en leder kunne før rettighederne.
                </p>
                {active.some((person) => !leaders.some((leader) => leader.id === person.id)) ? (
                  <LeaderForm
                    id="leader-new"
                    departments={departments}
                    people={active
                      .filter((person) => !leaders.some((leader) => leader.id === person.id))
                      .map((person) => ({ id: person.id, name: person.name }))}
                    chosen={departments.length === 1 ? [departments[0].id] : []}
                    rights={DEFAULT_RIGHTS}
                    person={null}
                  />
                ) : (
                  <p className="mt-3 text-sm text-paper/75">
                    Alle aktive medarbejdere er ledere. Opret en ny medarbejder først.
                  </p>
                )}
              </div>
            </>
          )}
        </section>
      )}

      {view === "afdelinger" && (
        <section id="afdelinger" aria-labelledby="departments-title" className={`${CARD} p-5`}>
          <h2 id="departments-title" className="font-semibold">
            Afdelinger
          </h2>
          <p className="mt-1 max-w-2xl text-sm text-paper/75">
            Grupper medarbejderne, som virksomheden er delt op, fx klargøring, lager og salg. En
            leder ser sin afdeling i stempeluret: hvem der er inde, anmodninger at svare på, og
            mangler og fejl.
          </p>
          {departments.length > 0 && (
            <ul className="mt-4 divide-y divide-white/10">
              {departments.map((department) => (
                <li
                  key={department.id}
                  className="flex flex-wrap items-center gap-2 py-3"
                  data-department={department.name}
                >
                  <form
                    method="post"
                    action="/api/admin/medarbejdere/department"
                    className="flex min-w-0 flex-1 flex-wrap items-center gap-2"
                  >
                    <input type="hidden" name="department" value={department.id} />
                    <label className="sr-only" htmlFor={`dep-${department.id}`}>
                      Navn
                    </label>
                    <input
                      id={`dep-${department.id}`}
                      name="name"
                      required
                      maxLength={60}
                      defaultValue={department.name}
                      className={`${INPUT} min-w-0 basis-full sm:basis-48 sm:flex-1`}
                    />
                    <span className="text-sm text-paper/75">
                      {department.members} {department.members === 1 ? "aktiv" : "aktive"}
                      {department.former
                        ? `, ${department.former} ${department.former === 1 ? "fratrådt" : "fratrådte"}`
                        : ""}
                    </span>
                    <button name="op" value="rename" className={BUTTON}>
                      Omdøb
                    </button>
                    <button
                      name="op"
                      value="delete"
                      className={BUTTON}
                      disabled={department.members + department.former > 0}
                    >
                      Slet
                    </button>
                  </form>
                  {/* How many it needs each weekday (11 December 2026): the plan
                      shows planned against needed under each day. */}
                  <form
                    method="post"
                    action="/api/admin/medarbejdere/department"
                    className="basis-full"
                    data-department-staffing={department.name}
                  >
                    <input type="hidden" name="department" value={department.id} />
                    <fieldset>
                      <legend className="text-sm text-paper/75">Bemanding pr. dag</legend>
                      <div className="mt-1 grid grid-cols-7 gap-1.5 sm:max-w-md">
                        {WEEKDAY_KEYS.map((day) => (
                          <label
                            key={day}
                            className="grid gap-0.5 text-center text-xs text-paper/75"
                          >
                            {upperFirst(DAY_SHORT[Number(day) % 7])}
                            <input
                              name={`need_${day}`}
                              type="number"
                              inputMode="numeric"
                              min={0}
                              max={99}
                              defaultValue={department.staffing[day] ?? ""}
                              aria-label={`${department.name}, ${DAY_SHORT[Number(day) % 7]}`}
                              className={`${INPUT} w-full !px-1 text-center tabular-nums [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none`}
                            />
                          </label>
                        ))}
                      </div>
                    </fieldset>
                    <button name="op" value="staffing" className={`${BUTTON} mt-2`}>
                      Gem bemanding
                    </button>
                  </form>
                  {/* Who leads it: they answer for it in the clock, on their own phone. */}
                  <div className="basis-full" data-department-leaders={department.leaders.length}>
                    <p className="text-sm text-paper/75">
                      {department.leaders.length ? "Ledere:" : "Ingen leder endnu."}
                    </p>
                    {department.leaders.length > 0 && (
                      <ul className="mt-1 flex flex-wrap gap-2">
                        {department.leaders.map((leader) => (
                          <li key={leader.id}>
                            <form
                              method="post"
                              action="/api/admin/medarbejdere/department"
                              className="inline-flex items-center gap-1 rounded-full bg-[var(--admin-inset)] pl-3 text-sm"
                            >
                              <input type="hidden" name="department" value={department.id} />
                              <input type="hidden" name="staff" value={leader.id} />
                              <span className="font-semibold">{leader.name}</span>
                              <button
                                name="op"
                                value="unlead"
                                aria-label={`Fjern ${leader.name} som leder af ${department.name}`}
                                className="inline-flex min-h-[44px] items-center rounded-full px-3 text-paper/80 hover:text-paper"
                              >
                                Fjern
                              </button>
                            </form>
                          </li>
                        ))}
                      </ul>
                    )}
                    <form
                      method="post"
                      action="/api/admin/medarbejdere/department"
                      className="mt-2 flex flex-wrap gap-2"
                    >
                      <input type="hidden" name="department" value={department.id} />
                      <label className="sr-only" htmlFor={`lead-${department.id}`}>
                        Ny leder af {department.name}
                      </label>
                      <select
                        id={`lead-${department.id}`}
                        name="staff"
                        required
                        defaultValue=""
                        className={`${INPUT} min-w-0 basis-full sm:basis-56 sm:flex-none`}
                      >
                        <option value="" disabled>
                          Vælg en medarbejder
                        </option>
                        {active
                          .filter(
                            (person) =>
                              !department.leaders.some((leader) => leader.id === person.id),
                          )
                          .map((person) => (
                            <option key={person.id} value={person.id}>
                              {person.name}
                            </option>
                          ))}
                      </select>
                      <button name="op" value="lead" className={BUTTON}>
                        Gør til leder
                      </button>
                    </form>
                  </div>
                </li>
              ))}
            </ul>
          )}
          <form
            method="post"
            action="/api/admin/medarbejdere/department"
            className="mt-4 flex flex-wrap items-end gap-2 border-t border-white/10 pt-4"
          >
            <input type="hidden" name="op" value="create" />
            <div className="min-w-0 flex-1">
              <label htmlFor="new-department" className={EYEBROW}>
                Ny afdeling
              </label>
              <input
                id="new-department"
                name="name"
                required
                maxLength={60}
                className={`${INPUT} mt-1 block w-full`}
              />
            </div>
            <button className={PRIMARY_BUTTON}>Opret afdeling</button>
          </form>
        </section>
      )}

      {view === "stempelure" && (
        /* Reminders on a schedule (11 December 2026): before a shift, when
           nobody has clocked in for one, and when a clock-out is forgotten.
           Push to the employee's phone; the leaders hear who has not come in. */
        <section id="paamindelser" aria-labelledby="reminders-title" className={`${CARD} p-5`}>
          <h2 id="reminders-title" className="font-semibold">
            Påmindelser og varsel
          </h2>
          <p className="mt-1 max-w-2xl text-sm text-paper/75">
            Stempeluret sender dem selv som besked til medarbejderens telefon. Afdelingens ledere
            får besked, når nogen ikke er stemplet ind til en vagt.
          </p>
          <form
            method="post"
            action="/api/admin/medarbejdere/reminders"
            className="mt-4 grid max-w-2xl gap-3"
            data-reminder-settings
          >
            <div>
              <label htmlFor="reminder-lead" className={EYEBROW}>
                Påmind om vagten
              </label>
              <select
                id="reminder-lead"
                name="lead"
                defaultValue={String(reminders.leadMinutes)}
                className={`${INPUT} mt-1 block w-full sm:w-64`}
              >
                <option value="0">Ikke</option>
                <option value="30">30 minutter før</option>
                <option value="60">1 time før</option>
                <option value="120">2 timer før</option>
              </select>
            </div>
            <div>
              <label htmlFor="plan-notice" className={EYEBROW}>
                Varsel for vagtplanen
              </label>
              <select
                id="plan-notice"
                name="notice"
                defaultValue={String(reminders.noticeDays)}
                className={`${INPUT} mt-1 block w-full sm:w-64`}
              >
                <option value="0">Intet</option>
                <option value="7">1 uge</option>
                <option value="14">2 uger</option>
                <option value="21">3 uger</option>
                <option value="28">4 uger</option>
              </select>
              <p className="mt-1 text-[13px] text-paper/75">
                Vagtplanen siger til, når en ændring sendes med kortere varsel, end overenskomsten
                kræver. Den sendes alligevel.
              </p>
            </div>
            {(
              [
                [
                  "not_in",
                  reminders.notIn,
                  `Sig til, når nogen ikke er stemplet ind ${NOT_IN_AFTER_MINUTES} minutter efter vagtens start`,
                ],
                [
                  "not_out",
                  reminders.notOut,
                  `Mind om udstempling ${NOT_OUT_AFTER_MINUTES} minutter efter vagtens slut, eller ${NOT_OUT_WITHOUT_PLAN_HOURS} timer efter indstempling uden vagt`,
                ],
                [
                  "manager",
                  reminders.manager,
                  "Send mig også en e-mail, når nogen ikke er stemplet ind",
                ],
              ] as const
            ).map(([name, on, label]) => (
              <label key={name} className="flex min-h-[44px] items-start gap-3 text-sm leading-6">
                <input type="checkbox" name={name} defaultChecked={on} className="check mt-1" />
                <span>{label}</span>
              </label>
            ))}
            {/* Whom a reminder can reach, and whether the sweep runs at all
                (11 December 2026): both were invisible, so a manager could
                set everything up and nobody would ever get a reminder. */}
            {(reminders.leadMinutes > 0 || reminders.notIn || reminders.notOut) && (
              <p
                className={`text-[13px] ${
                  !reminders.push.configured || reminders.push.on < reminders.push.active
                    ? "text-amber-300"
                    : "text-paper/75"
                }`}
                data-push-reach={reminders.push.configured ? reminders.push.on : "off"}
              >
                {!reminders.push.configured
                  ? "Beskeder til telefonen er ikke sat op på serveren, så ingen påmindelser kan sendes."
                  : reminders.push.active === 0
                    ? "Ingen aktive medarbejdere endnu."
                    : reminders.push.on === reminders.push.active
                      ? `Alle ${reminders.push.active} medarbejdere har slået beskeder til på telefonen.`
                      : `${reminders.push.on} af ${reminders.push.active} medarbejdere har slået beskeder til på telefonen. De andre får ingen påmindelser, før de slår dem til under Mig.`}
              </p>
            )}
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
              <button className={PRIMARY_BUTTON}>Gem påmindelserne</button>
              <span
                className={`text-[13px] ${runHealth === "ok" ? "text-paper/75" : "text-amber-300"}`}
                data-reminder-last-run={runHealth}
              >
                {reminders.lastRun
                  ? `Senest kørt ${shortDate(localDate(reminders.lastRun), "da")} kl. ${localTime(reminders.lastRun)}`
                  : "Har ikke kørt endnu"}
                {runHealth !== "ok" &&
                  ". Den skal køre hvert 20. minut fra morgen til midnat, og indtil den gør, sendes ingen påmindelser."}
              </span>
            </div>
          </form>
        </section>
      )}
      {view === "stempelure" && (
        <section id="terminaler" aria-labelledby="terminal-title" className={`${CARD} p-5`}>
          <h2 id="terminal-title" className="font-semibold">
            Kontorets stempelur
          </h2>
          <p className="mt-1 max-w-2xl text-sm text-paper/75">
            Åbn panelet på den tablet, der skal hænge på kontoret, og tryk på knappen her. Tabletten
            bliver et stempelur, hvor medarbejderne trykker på deres navn og taster deres PIN-kode,
            og panelet bliver logget ud på den.
          </p>
          <form
            method="post"
            action="/api/admin/medarbejdere/terminal"
            className="mt-3 flex flex-wrap items-end gap-2"
          >
            <input type="hidden" name="op" value="create" />
            <div>
              <label htmlFor="terminal-label" className={EYEBROW}>
                Navn på enheden
              </label>
              <input
                id="terminal-label"
                name="label"
                maxLength={60}
                defaultValue="Kontoret"
                className={`${INPUT} mt-1 block`}
              />
            </div>
            <button className={PRIMARY_BUTTON}>Brug denne enhed som stempelur</button>
          </form>
          {terminals.length > 0 && (
            <ul className="mt-4 divide-y divide-white/10 text-sm">
              {terminals.map((terminal) => (
                <li
                  key={terminal.id}
                  className="flex flex-wrap items-center justify-between gap-2 py-2"
                >
                  <span>
                    <span className="font-semibold">{terminal.label}</span>{" "}
                    <span className="text-paper/70">
                      {terminal.revoked_at
                        ? "fjernet"
                        : terminal.last_used_at
                          ? `sidst brugt ${shortDate(localDate(terminal.last_used_at), "da")} kl. ${localTime(terminal.last_used_at)}`
                          : "ikke brugt endnu"}
                    </span>
                  </span>
                  {!terminal.revoked_at && (
                    <form method="post" action="/api/admin/medarbejdere/terminal">
                      <input type="hidden" name="op" value="revoke" />
                      <input type="hidden" name="terminal" value={terminal.id} />
                      <button className={BUTTON}>Fjern</button>
                    </form>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {view === "eksport" && (
        <section aria-labelledby="export-title" className={`${CARD} p-5`}>
          <h2 id="export-title" className="font-semibold">
            Løn-eksport
          </h2>
          <p className="mt-1 max-w-2xl text-sm text-paper/75">
            Et regneark pr. måned med afdeling, arbejdstimer, normtid, over-/undertid, pauser og
            fravær. Semikolon og decimalkomma, så det åbner direkte i dansk Excel.
          </p>
          <form
            method="get"
            action="/api/admin/medarbejdere/export"
            className="mt-3 flex flex-wrap items-end gap-2"
          >
            <div>
              <label htmlFor="export-month" className={EYEBROW}>
                Måned
              </label>
              <input
                id="export-month"
                name="maaned"
                type="month"
                defaultValue={today.slice(0, 7)}
                max={today.slice(0, 7)}
                required
                className={`${INPUT} mt-1 block`}
              />
            </div>
            <button name="type" value="summary" className={PRIMARY_BUTTON}>
              Hent oversigt
            </button>
            <button name="type" value="days" className={BUTTON}>
              Hent dag for dag
            </button>
          </form>
        </section>
      )}

      {view === "eksport" && (
        <section id="laas" aria-labelledby="lock-title" className={`${CARD} p-5`}>
          <h2 id="lock-title" className="font-semibold">
            Godkend måneden til løn
          </h2>
          <p className="mt-1 max-w-2xl text-sm text-paper/75">
            En godkendt måned er låst: ingen rettelse, intet fravær og ingen anmodning kan ændre
            den, før den åbnes igen med en begrundelse. Kun en måned, der er slut, kan godkendes.
          </p>
          <ul className="mt-3 divide-y divide-white/10 text-sm">
            {lockMonths.map((month) => {
              const lock = locks.find((item) => item.month === month);
              return (
                <li
                  key={month}
                  className="flex flex-wrap items-center justify-between gap-2 py-2.5"
                  data-lock-month={month}
                  data-locked={lock ? "yes" : "no"}
                >
                  <span>
                    <span className="font-semibold">{upperFirst(monthName(month, "da"))}</span>
                    <span className="ml-2 text-paper/75">
                      {lock
                        ? `Godkendt ${shortDate(localDate(lock.locked_at), "da")}`
                        : "Ikke godkendt"}
                    </span>
                  </span>
                  {lock ? (
                    <details>
                      <summary className={`${BUTTON} cursor-pointer list-none`}>Åbn igen</summary>
                      <form
                        method="post"
                        action="/api/admin/medarbejdere/lock"
                        className="mt-2 flex flex-wrap items-center gap-2"
                      >
                        <input type="hidden" name="month" value={month} />
                        <label className="sr-only" htmlFor={`unlock-${month}`}>
                          Begrundelse
                        </label>
                        <input
                          id={`unlock-${month}`}
                          name="reason"
                          required
                          maxLength={300}
                          placeholder="Begrundelse"
                          className={`${INPUT} placeholder:text-paper/65`}
                        />
                        <button name="op" value="unlock" className={BUTTON}>
                          Åbn måneden
                        </button>
                      </form>
                    </details>
                  ) : (
                    <form method="post" action="/api/admin/medarbejdere/lock">
                      <input type="hidden" name="month" value={month} />
                      <button name="op" value="lock" className={BUTTON}>
                        Godkend og lås
                      </button>
                    </form>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}

function Directory({
  waiting,
  attentionIds,
  attentionNotes,
  missingIds,
  offIds,
  board,
  departments,
  departmentName,
  params,
  today,
  monday,
  now,
}: {
  waiting: Record<string, { requests: number; absences: number; unread: number }>;
  attentionIds: string[];
  attentionNotes: Record<string, string>;
  missingIds: string[];
  offIds: string[];
  board: BoardRow[];
  departments: { id: string; name: string }[];
  departmentName: Map<string, string>;
  params: Query;
  today: string;
  monday: string;
  now: Date;
}) {
  const q = scalar(params.q).trim().toLowerCase().slice(0, 80);
  const department = scalar(params.afdeling);
  const status = [
    "aktive",
    "inde",
    "pause",
    "ude",
    "mangler",
    "fravaer",
    "handling",
    "fratraadte",
    "alle",
  ].includes(scalar(params.status))
    ? scalar(params.status)
    : "aktive";
  const shown = board.filter((person) => {
    if (status === "aktive" && !person.active) return false;
    if (status === "fratraadte" && person.active) return false;
    if (status === "inde" && (!person.active || person.state.state !== "in")) return false;
    if (status === "pause" && (!person.active || person.state.state !== "break")) return false;
    if (status === "ude" && (!person.active || person.state.state !== "out")) return false;
    if (status === "mangler" && !missingIds.includes(person.id)) return false;
    if (status === "fravaer" && !offIds.includes(person.id)) return false;
    if (status === "handling" && !attentionIds.includes(person.id)) return false;
    if (department === "ingen" && person.department_id) return false;
    if (department && department !== "ingen" && person.department_id !== department) return false;
    if (q) {
      const haystack = [
        person.name,
        person.title,
        person.username,
        String(person.number),
        person.email,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    return true;
  });
  const groups = [
    ...departments.map((item) => ({ key: item.id, name: item.name })),
    { key: "", name: "Uden afdeling" },
  ]
    .map((group) => ({
      ...group,
      people: shown.filter((person) => (person.department_id ?? "") === group.key),
    }))
    .filter((group) => group.people.length);

  return (
    <div id="personale" className="space-y-5">
      <form
        role="search"
        aria-label="Søg i medarbejdere"
        method="get"
        action="/admin/medarbejdere"
        className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto_auto_auto]"
      >
        <input type="hidden" name="vis" value="personale" />
        <div className="min-w-0">
          <label htmlFor="staff-search" className="sr-only">
            Søg efter navn, nummer, brugernavn eller stilling
          </label>
          <input
            id="staff-search"
            type="search"
            name="q"
            defaultValue={q}
            maxLength={80}
            placeholder="Navn, nummer, brugernavn eller stilling"
            className={`${INPUT} w-full placeholder:text-paper/65`}
          />
        </div>
        <label className="sr-only" htmlFor="staff-department-filter">
          Afdeling
        </label>
        <select
          id="staff-department-filter"
          name="afdeling"
          defaultValue={department}
          className={INPUT}
        >
          <option value="">Alle afdelinger</option>
          {departments.map((item) => (
            <option key={item.id} value={item.id}>
              {item.name}
            </option>
          ))}
          <option value="ingen">Uden afdeling</option>
        </select>
        <label className="sr-only" htmlFor="staff-status-filter">
          Status
        </label>
        <select id="staff-status-filter" name="status" defaultValue={status} className={INPUT}>
          <option value="aktive">Aktive</option>
          <option value="inde">Inde lige nu</option>
          <option value="pause">På pause</option>
          <option value="ude">Ude lige nu</option>
          <option value="mangler">Ikke mødt efter planen</option>
          <option value="fravaer">Fravær i dag</option>
          <option value="handling">Kræver handling</option>
          <option value="fratraadte">Fratrådte</option>
          <option value="alle">Alle</option>
        </select>
        <button className={BUTTON}>Vis</button>
      </form>

      {status === "handling" && (
        <p className="text-sm text-paper/75" data-attention-filter>
          Anmodninger, ulæste beskeder, manglende fremmøde og dage med bemærkninger.{" "}
          <Link
            href="/admin/medarbejdere?vis=fravaer"
            className="inline-flex min-h-[44px] items-center font-semibold text-brand-200 hover:text-paper"
          >
            Besvar anmodninger
          </Link>
        </p>
      )}

      <p className="text-sm tabular-nums text-paper/75" data-staff-shown={shown.length}>
        {shown.length} {shown.length === 1 ? "medarbejder" : "medarbejdere"}, uge {isoWeek(today)}{" "}
        indtil nu
      </p>

      {groups.length ? (
        groups.map((group) => (
          <section
            key={group.key || "none"}
            aria-labelledby={`group-${group.key || "none"}`}
            className={`${CARD} overflow-hidden`}
          >
            <h2
              id={`group-${group.key || "none"}`}
              className="flex items-baseline justify-between gap-2 px-5 pt-4 font-semibold"
            >
              {group.name}
              <span className="text-sm font-normal text-paper/70">{group.people.length}</span>
            </h2>
            <ul className="mt-2">
              {group.people.map((person) => {
                const week = summarize(monday, today, person.events, person.absences, person, now);
                const todayMinutes = buildShifts(person.events, now)
                  .filter((shift) => shift.date === today)
                  .reduce((sum, shift) => sum + shift.workedMinutes, 0);
                const locked =
                  person.locked_until && Date.parse(person.locked_until) > now.getTime();
                const waits = waiting[person.id];
                const waitText = waits
                  ? [
                      waits.unread
                        ? `${waits.unread} ${waits.unread === 1 ? "ny besked" : "nye beskeder"}`
                        : "",
                      waits.requests + waits.absences
                        ? `${waits.requests + waits.absences} ${waits.requests + waits.absences === 1 ? "anmodning" : "anmodninger"}`
                        : "",
                    ]
                      .filter(Boolean)
                      .join(", ")
                  : "";
                return (
                  <li
                    key={person.id}
                    className="border-t border-white/10"
                    data-staff-row={person.name}
                  >
                    <Link
                      href={`/admin/medarbejdere/${person.id}`}
                      className="grid grid-cols-[2.5rem_minmax(0,1fr)] items-center gap-x-3 gap-y-1 px-5 py-3 transition-colors hover:bg-white/[0.035] focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand-300 sm:grid-cols-[2.5rem_minmax(0,1fr)_auto_auto]"
                    >
                      <span
                        aria-hidden="true"
                        className={`grid h-10 w-10 place-items-center rounded-full text-sm font-semibold ${
                          person.active
                            ? "bg-brand-500/15 text-brand-200"
                            : "bg-white/5 text-paper/70"
                        }`}
                      >
                        {initials(person.name)}
                      </span>
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-semibold">
                          {person.name}
                          {!person.active && (
                            <span className="font-normal text-paper/70"> (fratrådt)</span>
                          )}
                        </span>
                        <span className="block truncate text-xs leading-5 text-paper/70">
                          Nr. {person.number}
                          {person.username ? `, ${person.username}` : ""}
                          {person.title ? `, ${person.title}` : ""}
                          {`, ${EMPLOYMENT_LABEL.da[person.employment].toLowerCase()}`}
                          {locked ? ", låst" : ""}
                        </span>
                      </span>
                      <span className="col-start-2 inline-flex items-center gap-2 text-sm sm:col-start-auto">
                        <span
                          aria-hidden="true"
                          className={`h-2 w-2 rounded-full ${STATE[person.state.state].dot}`}
                        />
                        {STATE[person.state.state].label}
                        {person.state.since ? ` siden ${localTime(person.state.since)}` : ""}
                      </span>
                      <span className="col-start-2 text-sm tabular-nums text-paper/85 sm:col-start-auto sm:text-right">
                        I dag {formatMinutes(todayMinutes)}, ugen{" "}
                        {formatMinutes(week.workedMinutes)}
                        {person.employment !== "timeloen" && (
                          <>
                            {" "}
                            af {formatMinutes(week.owedMinutes)}, saldo{" "}
                            <span
                              className={
                                week.balanceMinutes < 0
                                  ? "text-amber-300"
                                  : week.balanceMinutes > 0
                                    ? "text-emerald-300"
                                    : ""
                              }
                            >
                              {formatMinutes(week.balanceMinutes, true)}
                            </span>
                          </>
                        )}
                        {waitText && (
                          <span
                            className="block text-xs font-semibold text-brand-200"
                            data-waiting={waitText}
                          >
                            {waitText}
                          </span>
                        )}
                        {status === "handling" && attentionNotes[person.id] && (
                          <span className="block text-xs text-amber-200">
                            {attentionNotes[person.id]}
                          </span>
                        )}
                        {week.flagged ? (
                          <span className="block text-xs text-amber-300">
                            {week.flagged === 1 ? "1 dag" : `${week.flagged} dage`} med bemærkning
                          </span>
                        ) : null}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>
        ))
      ) : (
        <p className={`${CARD} p-5 text-sm text-paper/75`}>
          {board.length
            ? "Ingen medarbejdere passer til søgningen."
            : "Der er ingen medarbejdere endnu. Opret den første med knappen øverst."}
        </p>
      )}
      {departmentName.size === 0 && board.length > 0 && (
        <p className="text-sm text-paper/75">
          Tip: opret afdelinger under fanen Afdelinger, så oversigten grupperes efter dem.
        </p>
      )}
    </div>
  );
}

/** One leader's departments and rights, new or changed: a plain form, no script. */
function LeaderForm({
  id,
  departments,
  people,
  chosen,
  rights,
  person,
}: {
  id: string;
  departments: { id: string; name: string }[];
  people: { id: string; name: string }[];
  chosen: string[];
  rights: LeaderRights;
  /** The leader being changed; null for a new one, chosen in the form. */
  person: string | null;
}) {
  return (
    <form method="post" action="/api/admin/medarbejdere/leader" className="mt-4 space-y-4">
      <input type="hidden" name="op" value="save" />
      {person ? (
        <input type="hidden" name="staff" value={person} />
      ) : (
        <div>
          <label htmlFor={`${id}-staff`} className={EYEBROW}>
            Medarbejder
          </label>
          <select
            id={`${id}-staff`}
            name="staff"
            required
            defaultValue=""
            className={`${INPUT} mt-1 block w-full sm:max-w-sm`}
          >
            <option value="" disabled>
              Vælg en medarbejder
            </option>
            {people.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
        </div>
      )}
      <fieldset>
        <legend className={EYEBROW}>Leder af</legend>
        <div className="mt-1 flex flex-wrap gap-x-5 gap-y-1">
          {departments.map((department) => (
            <label
              key={department.id}
              className="inline-flex min-h-[44px] items-center gap-2 text-sm"
            >
              <input
                type="checkbox"
                name="department"
                value={department.id}
                defaultChecked={chosen.includes(department.id)}
                className="h-4 w-4 accent-brand-400"
              />
              {department.name}
            </label>
          ))}
        </div>
      </fieldset>
      <fieldset>
        <legend className={EYEBROW}>Må</legend>
        <ul className="mt-1 grid gap-1 sm:grid-cols-2">
          {LEADER_RIGHTS.map((right) => (
            <li key={right}>
              <label className="flex min-h-[44px] items-start gap-3 rounded-lg px-2 py-2 text-sm hover:bg-white/[0.03]">
                <input
                  type="checkbox"
                  name={`right_${right}`}
                  defaultChecked={rights[right]}
                  className="mt-0.5 h-4 w-4 flex-none accent-brand-400"
                />
                <span>
                  <span className="block font-medium text-paper">{RIGHT_COPY[right].label}</span>
                  <span className="block text-paper/75">{RIGHT_COPY[right].detail}</span>
                </span>
              </label>
            </li>
          ))}
        </ul>
      </fieldset>
      <button className={PRIMARY_BUTTON}>{person ? "Gem ændringerne" : "Gør til leder"}</button>
    </form>
  );
}
