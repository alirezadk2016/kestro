import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { CheckIcon, ChevronDownIcon } from "@/components/admin/icons";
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
  tabClass,
  tabCount,
} from "@/components/admin/tokens";
import { PROBLEM, SAVED } from "@/components/staff/admin-notices";
import { Initials } from "@/components/staff/look";
import Confirm from "@/components/admin/Confirm";
import KeepScroll from "@/components/admin/KeepScroll";
import LeaderCrown from "@/components/admin/LeaderCrown";
import Decide from "@/components/admin/Decide";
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
  adminExportMonth,
  adminHolidayLeft,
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
} from "@/lib/staff-time";
import { DEFAULT_RIGHTS, LEADER_RIGHTS, RIGHT_COPY } from "@/lib/staff-rights";
import { Directory } from "./_parts/Directory";
import { ExportPreview } from "./_parts/ExportPreview";
import { LeaderForm } from "./_parts/LeaderForm";
import { AbsenceContext, CorrectionContext } from "./_parts/RequestContext";
import {
  type Query,
  type View,
  scalar,
  STATE,
  DAY_SHORT,
  hm,
  dated,
  upperFirst,
  names,
  VIEWS,
  VIEW_PARTS,
  WARNING_TEXT,
  SWAP_STATUS,
  COLOR_NAME,
} from "./_parts/shared";

const VIEW_TITLE: Record<string, string> = {
  personale: "Personale",
  vagtplan: "Vagtplan",
  fravaer: "Anmodninger",
  beskeder: "Beskeder fra medarbejdere",
  ledere: "Ledere",
  afdelinger: "Afdelinger",
  stempelure: "Påmindelser og ure",
  eksport: "Løn-eksport",
};

/* Every tab says where it is (14 December 2026: all fifteen pages were
   "Kestro admin" in the browser's tabs and history). */
export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}): Promise<Metadata> {
  const view = (await searchParams).vis;
  const name = typeof view === "string" ? VIEW_TITLE[view] : undefined;
  return { title: name ? `${name} – Medarbejdere` : "Medarbejdere" };
}
export const dynamic = "force-dynamic";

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
    holidayLeft,
    exportPreview,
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
    /* Read only where a leave request is answered. */
    view === "fravaer" ? adminHolidayLeft() : Promise.resolve({} as Record<string, number>),
    /* The chosen month's sums, shown before the file is fetched (13 December
       2026): the export could only be checked by downloading it. */
    view === "eksport"
      ? (() => {
          /* The preview opens on the month payroll reads, the last one
             that is over (14 December 2026): it opened on the running month
             while the export form below it opened on the one before. */
          const [ty, tm] = today.slice(0, 7).split("-").map(Number);
          const month = /^\d{4}-(0[1-9]|1[0-2])$/.test(scalar(params.maaned))
            ? scalar(params.maaned)
            : new Date(Date.UTC(ty, tm - 2, 1)).toISOString().slice(0, 7);
          const [y, m] = month.split("-").map(Number);
          const next = `${m === 12 ? y + 1 : y}-${String(m === 12 ? 1 : m + 1).padStart(2, "0")}-01`;
          return adminExportMonth(
            (copenhagenInstant(`${month}-01`, "00:00") as Date).toISOString(),
            (copenhagenInstant(next, "00:00") as Date).toISOString(),
          ).then((data) => ({ month, data }));
        })()
      : Promise.resolve(null),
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
    /* "Ude nu" leaves out who is away today (14 December 2026): a sick
       employee stood both here and under "Fravær i dag". */
    out: active.filter(
      (person) => person.state.state === "out" && !absenceOn(today, person.absences),
    ).length,
  };
  const href = (next: View, extra = "") => `/admin/medarbejdere?vis=${next}${extra}`;
  const openRequests = requests.filter((item) => item.status === "requested");
  /* What a request needs beside it to be answered well (13 December 2026):
     how long it has waited, who else is away, which shifts it empties, what
     was planned and stamped that day, and whether a leader can answer too. */
  const personById = new Map(board.map((person) => [person.id, person]));
  const waitedSince = (at: string) => {
    const days = Math.floor((now.getTime() - Date.parse(at)) / 86_400_000);
    return days < 1 ? "Kom i dag" : days === 1 ? "Har ventet 1 dag" : `Har ventet ${days} dage`;
  };
  const leadersFor = (staffId: string, right: "absence" | "corrections" | "reports") => {
    const department = personById.get(staffId)?.department_id;
    return department
      ? leaders
          .filter(
            (leader) =>
              leader.id !== staffId &&
              leader.rights[right] &&
              leader.departments.some((item) => item.id === department),
          )
          .map((leader) => leader.name)
      : [];
  };
  const shiftsIn = (staffId: string, from: string, to: string) =>
    Object.entries(personById.get(staffId)?.planned ?? {})
      .filter(([date]) => date >= from && date <= to)
      .sort(([a], [b]) => a.localeCompare(b));
  const awayToo = (staffId: string, from: string, to: string) =>
    board
      .filter(
        (person) =>
          person.id !== staffId &&
          person.active &&
          person.absences.some(
            (item) => item.status !== "rejected" && item.from_date <= to && item.to_date >= from,
          ),
      )
      .map((person) => person.name);
  /* A swap waits for the manager once the colleague has said yes. */
  const swapsWaiting = swaps.filter((swap) => swap.status === "accepted");
  const unread = threads.reduce((sum, thread) => sum + thread.unread, 0);
  /* Shortages and faults: open ones first; a new one waits for someone to take it. */
  const openReports = reports.filter((item) => item.status !== "done");
  const newReports = openReports.filter((item) => item.status === "new");
  /* A count beside a tab is work waiting (13 December 2026): the number of
     people, departments and tablets beside the others read as a to-do and
     "Stempelure 0" as a zero to act on. */
  const tabCounts: Partial<Record<View, number>> = {
    fravaer:
      pending.length +
      openRequests.length +
      swapsWaiting.length +
      openAsked.length +
      newReports.length,
    beskeder: unread,
  };
  const waitingAll = (tabCounts.fravaer ?? 0) + unread;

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
  const plannerPartialCost = plannerCosts && planned.some((person) => !person.hourly_rate_ore);
  const leaderIdSet = new Set(leaders.map((leader) => leader.id));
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
      leader: leaderIdSet.has(person.id),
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
      /* More planned than the contract (14 December 2026): 45 of 37 said
         nothing until it passed 48. */
      overContract:
        person.employment !== "timeloen" && Boolean(person.weekly_minutes) && minutes > (person.weekly_minutes ?? 0),
      cells,
    };
  });
  /* Each department's own count against its own need, on its heading row
     (13 December 2026): the total under the table mixed them. */
  const groupDays = (rows: typeof plannerRows, department: (typeof departments)[number]) =>
    weekDates.map((date, index) => ({
      /* Planned and not on approved leave, as the day's total counts. */
      people: rows.filter((row) => {
        const cell = row.cells[index];
        return cell.shift && !(cell.off && !cell.off.includes("(ønsket)"));
      }).length,
      needed:
        department.staffing[
          String(((weekday(date) + 6) % 7) + 1) as (typeof WEEKDAY_KEYS)[number]
        ] ?? null,
    }));
  const plannerGroups: PlannerGroup[] =
    departments.length && !departmentFilter
      ? [
          ...departments.map((department) => ({
            name: department.name,
            rows: plannerRows.filter((row) => row.department === department.id),
            days: groupDays(
              plannerRows.filter((row) => row.department === department.id),
              department,
            ),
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
  /* Months that can be approved: the last six that are over, but none
     before anyone was employed (13 December 2026: June to October 2026 were
     offered for a team that started in November). */
  const firstMonth = board.reduce(
    (min, person) => (person.started_on.slice(0, 7) < min ? person.started_on.slice(0, 7) : min),
    today.slice(0, 7),
  );
  const lockMonths = [
    ...new Set([
      ...Array.from({ length: 6 }, (_, index) => {
        const [y, m] = today.slice(0, 7).split("-").map(Number);
        return new Date(Date.UTC(y, m - 2 - index, 1)).toISOString().slice(0, 7);
      }).filter((month) => month >= firstMonth),
      ...locks.map((lock) => lock.month),
    ]),
  ].sort((a, b) => b.localeCompare(a));
  /* The month payroll reads: the last one that is over. */
  /* The one month this view is about: the one chosen for the preview, else
     the last one that is over. The export form and its note follow it. */
  const payrollMonth =
    exportPreview?.month ??
    (() => {
      const [y, m] = today.slice(0, 7).split("-").map(Number);
      return new Date(Date.UTC(y, m - 2, 1)).toISOString().slice(0, 7);
    })();
  const payrollLocked = locks.some((lock) => lock.month === payrollMonth);
  /* What still waits in a month: it cannot be locked until answered. */
  const openInMonth = (month: string) =>
    openRequests.filter((item) => item.date.slice(0, 7) === month).length +
    pending.filter(
      ({ item }) => item.from_date.slice(0, 7) <= month && item.to_date.slice(0, 7) >= month,
    ).length;

  return (
    <div className="space-y-6">
      <KeepScroll />
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className={PAGE_TITLE}>Medarbejdere</h1>
          {/* Said once, on the first view: the others go straight to their work. */}
          {view === "personale" && (
            <p className="mt-2 max-w-2xl text-sm leading-6 text-paper/75">
              <span className="hidden sm:inline">
                Stempelur, arbejdstid, fravær og løntimer. Medarbejderne logger ind på{" "}
              </span>
              <span className="sm:hidden">Log ind: </span>
              <span className="font-semibold text-paper">
                {SITE_ORIGIN.replace(/^https?:\/\//, "")}/medarbejder
              </span>
              <span className="hidden sm:inline">
                {" "}
                med nummer eller brugernavn og PIN-kode, eller stempler på kontorets tablet.
              </span>
            </p>
          )}
        </div>
        {/* Where people are added and leaders named (13 December 2026): on
            every view the pair pushed the plan and the payroll a row down on
            a phone. They stay together, as the owner set them. */}
        {(view === "personale" || view === "ledere") && (
          <div className="flex flex-wrap gap-2">
            <Link href={`${href("ledere")}#ny-leder`} className={BUTTON}>
              Ny leder
            </Link>
            <Link href="/admin/medarbejdere/ny" className={PRIMARY_BUTTON}>
              Ny medarbejder
            </Link>
          </div>
        )}
      </header>

      {(saved || problem) && (
        <p
          role="status"
          className={`${CARD} px-4 py-3 text-sm ${problem ? "text-amber-200" : "text-paper"}`}
        >
          {problem ?? saved}
        </p>
      )}

      {/* One row on a phone, scrolling sideways, the two parts divided by a
          hairline (13 December 2026): two rows, each cut at the edge, took
          140px before any work. The part names show from lg. */}
      <nav
        aria-label="Visninger"
        className="relative -mx-4 flex overflow-x-auto border-b border-white/10 px-4 [mask-image:linear-gradient(to_right,#000_calc(100%_-_28px),transparent)] [scrollbar-width:none] sm:mx-0 sm:px-0 sm:[mask-image:none] lg:items-end lg:gap-10 lg:overflow-visible"
      >
        {VIEW_PARTS.map((part, index) => (
          <div
            key={part.label}
            role="group"
            aria-label={part.label}
            className={`flex flex-none flex-col ${index ? "ml-2 border-l border-white/10 pl-2 lg:ml-0 lg:border-0 lg:pl-0" : ""}`}
          >
            <p
              aria-hidden="true"
              className="mb-1 hidden px-3 text-[13px] font-medium text-paper/65 lg:block"
            >
              {part.label}
            </p>
            <div className="flex gap-1">
              {VIEWS.filter(([key]) => (part.views as readonly string[]).includes(key)).map(
                ([key, label]) => (
                  <Link
                    key={key}
                    href={href(key)}
                    aria-current={view === key ? "page" : undefined}
                    className={tabClass(view === key)}
                  >
                    {label}
                    {Boolean(tabCounts[key]) && (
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
            {/* Three to a row on a phone (13 December 2026): two to a row
                made the six tiles three rows and pushed the list a screen and
                a half down. */}
            <dl className="grid grid-cols-3 gap-2 sm:gap-3 xl:grid-cols-6">
              {(["in", "break", "out"] as const).map((key) => (
                <div key={key} className={`${CARD} min-w-0 px-3 py-2 sm:p-4`}>
                  <dt className={`${EYEBROW} inline-flex items-center gap-2`}>
                    <span aria-hidden="true" className={`h-2 w-2 rounded-full ${STATE[key].dot}`} />
                    <Link
                      href={overviewHref(key === "in" ? "inde" : key === "break" ? "pause" : "ude")}
                      className="inline-flex min-h-[44px] items-center hover:text-paper"
                    >
                      {STATE[key].label} nu
                    </Link>
                  </dt>
                  <dd className={`${FIGURE} text-xl sm:mt-1 sm:text-2xl`} data-staff-count={key}>
                    {counts[key]}
                  </dd>
                  <dd className="mt-1 line-clamp-2 text-[13px] leading-5 text-paper/75">
                    {names(
                      active.filter((person) => person.state.state === key),
                      3,
                    )}
                  </dd>
                </div>
              ))}
              <div className={`${CARD} min-w-0 px-3 py-2 sm:p-4`}>
                <dt className={EYEBROW}>
                  <Link
                    href={overviewHref("mangler")}
                    className="inline-flex min-h-[44px] items-center hover:text-paper"
                  >
                    <span className="sm:hidden">Ikke mødt</span>
                    <span className="hidden sm:inline">Ikke mødt efter planen</span>
                  </Link>
                </dt>
                <dd
                  className={`${FIGURE} text-xl sm:mt-1 sm:text-2xl ${missingToday.length ? "text-amber-200" : ""}`}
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
              <div className={`${CARD} min-w-0 px-3 py-2 sm:p-4`}>
                <dt className={EYEBROW}>
                  <Link
                    href={overviewHref("fravaer")}
                    className="inline-flex min-h-[44px] items-center hover:text-paper"
                  >
                    Fravær i dag
                  </Link>
                </dt>
                <dd
                  className={`${FIGURE} text-xl sm:mt-1 sm:text-2xl`}
                  data-today-off={offToday.length}
                >
                  {offToday.length}
                </dd>
                <dd className="mt-1 line-clamp-2 text-[13px] leading-5 text-paper/75">
                  {names(offToday, 3)}
                </dd>
              </div>
              <div className={`${CARD} min-w-0 px-3 py-2 sm:p-4`}>
                <dt className={EYEBROW}>
                  <Link
                    href={href("fravaer")}
                    className="inline-flex min-h-[44px] items-center hover:text-paper"
                  >
                    Venter på dig
                  </Link>
                </dt>
                {/* The same number as the two tabs added up (14 December
                    2026): the tile said 7, Anmodninger 5 and a link "2
                    ulæste beskeder", three counts of one thing. */}
                <dd
                  className={`${FIGURE} text-xl sm:mt-1 sm:text-2xl ${waitingAll ? "text-brand-200" : ""}`}
                  data-today-waiting={waitingAll}
                >
                  {waitingAll}
                </dd>
                <dd className="mt-1 line-clamp-2 text-[13px] leading-5 text-paper/75">
                  {waitingAll
                    ? [
                        tabCounts.fravaer
                          ? `${tabCounts.fravaer} ${tabCounts.fravaer === 1 ? "anmodning" : "anmodninger"}`
                          : "",
                        unread ? `${unread} ${unread === 1 ? "besked" : "beskeder"}` : "",
                      ]
                        .filter(Boolean)
                        .join(", ")
                    : forgot.length
                      ? `Glemt udstempling: ${names(forgot, 2)}`
                      : "Intet venter"}
                </dd>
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
            leaderIds={leaders.map((leader) => leader.id)}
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
                  <span className="hidden sm:inline">
                    {" "}
                    Tryk på en dag for at lægge en vagt. Ændringer når først medarbejderne, når du
                    sender dem.
                  </span>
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
                {/* One form, one button (13 December 2026): "Gå til uge" and
                    "Vis" were two forms side by side, and which one moved the
                    week and which the department was a guess. */}
                <form
                  method="get"
                  action="/admin/medarbejdere"
                  className="flex min-w-0 basis-full flex-wrap items-center gap-2 sm:basis-auto"
                  data-week-jump
                >
                  <input type="hidden" name="vis" value="vagtplan" />
                  <label htmlFor="plan-week" className="sr-only">
                    Uge med dato
                  </label>
                  <input
                    id="plan-week"
                    name="uge"
                    type="date"
                    required
                    defaultValue={week}
                    className={`${INPUT} min-w-0 flex-1 sm:flex-none`}
                  />
                  {departments.length > 0 && (
                    <>
                      <label className="sr-only" htmlFor="plan-department">
                        Afdeling
                      </label>
                      <select
                        id="plan-department"
                        name="afdeling"
                        defaultValue={departmentFilter ?? ""}
                        className={`${INPUT} min-w-0 flex-1 sm:flex-none`}
                      >
                        <option value="">Alle afdelinger</option>
                        {departments.map((department) => (
                          <option key={department.id} value={department.id}>
                            {department.name}
                          </option>
                        ))}
                      </select>
                    </>
                  )}
                  <button className={BUTTON}>Vis</button>
                </form>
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
                  <span className="mt-1 block text-[13px] text-paper/85">
                    Gælder alle uger og afdelinger, også uden for denne visning.
                  </span>
                  {shortNotice > 0 && (
                    <span className="mt-1 block text-[13px] text-amber-200" data-short-notice>
                      {shortNotice === 1
                        ? `1 ændring ligger inden for varslet på ${reminders.noticeDays} dage.`
                        : `${shortNotice} ændringer ligger inden for varslet på ${reminders.noticeDays} dage.`}{" "}
                      Sig det til medarbejderne, før du sender.
                    </span>
                  )}
                  <span className="mt-1 block text-[13px] text-paper/85" id="draft-publish-status">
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
                            <span className="block text-[13px] text-amber-200">
                              Låst måned, forbliver kladde
                            </span>
                          )}
                          {withinNotice(draft.date) && (
                            <span className="block text-[13px] text-amber-200">
                              Inden for varslet
                            </span>
                          )}
                        </span>
                      </li>
                    ))}
                  </ul>
                </details>
              </div>
            )}

            {/* The legend and the week's tools on one line (13 December
                2026): "Fyld eller ryd ugen" stood alone on a row of its own. */}
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
              {types.length > 0 && (
                <ul
                  aria-label="Vagttyper"
                  className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-paper/85"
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
                    <span aria-hidden="true" className="h-2.5 w-2.5 rounded-full bg-white/25" />
                    Andet tidspunkt
                  </li>
                  <li className="inline-flex items-center gap-1.5">
                    <span aria-hidden="true" className="h-2 w-2 rounded-full bg-amber-300" />
                    Ikke sendt
                  </li>
                  <li>
                    <a
                      href="#vagttyper"
                      className="inline-flex min-h-11 items-center font-semibold text-brand-200 hover:text-paper"
                    >
                      Ret vagttyperne
                    </a>
                  </li>
                </ul>
              )}
              {plan.locked ? (
                <p className="mt-3 text-sm text-amber-200">
                  Ugen ligger i en godkendt måned og kan ikke ændres.
                </p>
              ) : (
                <details className="group/tools open:basis-full" data-week-tools>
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
            </div>
          </div>

          <>
            <ShiftPlanner
              week={week}
              days={plannerDays}
              groups={plannerGroups}
              types={types}
              locked={plan.locked}
              costs={plannerCosts}
              partialCost={plannerPartialCost}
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

          <details id="vagttyper" className={`${CARD} scroll-mt-6 p-5`} data-shift-types>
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
            Hver medarbejder har én samtale med lederen; kun medarbejderen og panelet kan læse den.
            Svar her, eller åbn samtalen.
          </p>
          {threads.length ? (
            <ul className="mt-4 divide-y divide-white/10">
              {threads.map((thread) => (
                <li key={thread.staff_id} data-thread-row={thread.name} className="py-2.5">
                  <Link
                    href={`/admin/medarbejdere/${thread.staff_id}#beskeder`}
                    className="flex min-h-[44px] items-start justify-between gap-3 hover:text-brand-200"
                  >
                    <span className="min-w-0">
                      <span className="block truncate font-semibold">{thread.name}</span>
                      {/* The newest words, so a message is known before it is
                          opened (13 December 2026). */}
                      <span className="mt-0.5 block line-clamp-2 text-sm text-paper/85">
                        {thread.last_sender === "admin" ? "Dig: " : ""}
                        {thread.last_body}
                      </span>
                      <span className="block text-[13px] text-paper/70">
                        {localDate(thread.last_at) === today
                          ? `I dag kl. ${localTime(thread.last_at)}`
                          : `${shortDate(localDate(thread.last_at), "da")} kl. ${localTime(thread.last_at)}`}
                      </span>
                    </span>
                    {thread.unread > 0 && (
                      <span className="flex-none rounded-full bg-brand-600 px-2.5 py-1 text-[13px] font-bold text-white">
                        {thread.unread} {thread.unread === 1 ? "ny" : "nye"}
                      </span>
                    )}
                  </Link>
                  <details className="group mt-1">
                    <summary className="inline-flex min-h-[44px] cursor-pointer list-none items-center text-sm font-semibold text-brand-200 hover:text-paper [&::-webkit-details-marker]:hidden">
                      Svar {thread.name.split(/\s+/)[0]}
                    </summary>
                    <form
                      method="post"
                      action="/api/admin/medarbejdere/message"
                      className="grid gap-2 sm:max-w-2xl"
                    >
                      <input type="hidden" name="id" value={thread.staff_id} />
                      <input type="hidden" name="back" value="list" />
                      <label htmlFor={`reply-${thread.staff_id}`} className="sr-only">
                        Svar til {thread.name}
                      </label>
                      <textarea
                        id={`reply-${thread.staff_id}`}
                        name="body"
                        required
                        maxLength={2000}
                        rows={2}
                        className={`${INPUT} min-h-[72px]`}
                      />
                      <div>
                        <button className={PRIMARY_BUTTON}>Send svar</button>
                      </div>
                    </form>
                  </details>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 text-sm text-paper/75">Ingen beskeder endnu.</p>
          )}
          {active.length > 0 && (
            /* Folded until wanted (14 December 2026): the form stood open
               under the conversations on every visit. */
            <details className="group mt-5 border-t border-white/10 pt-3" data-new-message>
            <summary className={`${FILTER_SUMMARY} w-fit`}>
              Ny besked til en medarbejder
              <ChevronDownIcon className={FILTER_CHEVRON} />
            </summary>
            <form
              method="post"
              action="/api/admin/medarbejdere/message"
              className="mt-3 grid gap-2 sm:max-w-2xl"
            >
              <input type="hidden" name="back" value="list" />
              <label htmlFor="new-message-to" className={EYEBROW}>
                Skriv til
              </label>
              {/* Nobody is chosen until the manager chooses (13 December
                  2026): the first name stood ready, and a message could go
                  to the wrong person. */}
              <select id="new-message-to" name="id" required defaultValue="" className={INPUT}>
                <option value="" disabled>
                  Vælg en medarbejder
                </option>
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
            </details>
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
          {/* Labels that stay when the field is filled, and the width of
              the message form above (13 December 2026). */}
          <form
            method="post"
            action="/api/admin/medarbejdere/news"
            className="mt-3 grid gap-x-2 gap-y-1 sm:max-w-2xl sm:grid-cols-[minmax(0,1fr)_12rem]"
          >
            <label htmlFor="news-heading" className={EYEBROW}>
              Overskrift
            </label>
            <label htmlFor="news-for" className={`${EYEBROW} hidden sm:block`}>
              Til
            </label>
            <input id="news-heading" name="title" required maxLength={120} className={INPUT} />
            <label htmlFor="news-for" className={`${EYEBROW} mt-1 sm:hidden`}>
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
            <label htmlFor="news-body" className={`${EYEBROW} mt-2 sm:col-span-2`}>
              Hvad skal medarbejderne vide?
            </label>
            <textarea
              id="news-body"
              name="body"
              required
              maxLength={2000}
              rows={3}
              className={`${INPUT} sm:col-span-2`}
            />
            <button
              name="op"
              value="post"
              className={`${PRIMARY_BUTTON} mt-2 sm:col-span-2 sm:justify-self-start`}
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
                    <span className="block text-[13px] text-paper/75">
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
                        {/* Nobody has read it: said, not six names listed
                            (14 December 2026). */}
                        {item.readers.read.length === 0
                          ? `Ikke læst endnu af nogen af de ${item.readers.unread.length}`
                          : `Læst af ${item.readers.read.length} af ${item.readers.read.length + item.readers.unread.length}`}
                        {item.readers.read.length > 0 &&
                          item.readers.unread.length > 0 &&
                          item.readers.unread.length <= 12 &&
                          `. Ikke læst endnu: ${item.readers.unread.join(", ")}`}
                      </span>
                    )}
                  </span>
                  <div className="flex flex-wrap items-start gap-2">
                    <details className="group" data-news-edit>
                      <summary
                        className={`${BUTTON} cursor-pointer list-none group-open:border-brand-300 [&::-webkit-details-marker]:hidden`}
                      >
                        Ret
                      </summary>
                      <form
                        method="post"
                        action="/api/admin/medarbejdere/news"
                        className={`${CARD} mt-2 grid w-full max-w-md gap-2 p-4`}
                      >
                        <input type="hidden" name="id" value={item.id} />
                        <label htmlFor={`edit-title-${item.id}`} className={EYEBROW}>
                          Overskrift
                        </label>
                        <input
                          id={`edit-title-${item.id}`}
                          name="title"
                          required
                          maxLength={120}
                          defaultValue={item.title}
                          className={INPUT}
                        />
                        <label htmlFor={`edit-body-${item.id}`} className={EYEBROW}>
                          Tekst
                        </label>
                        <textarea
                          id={`edit-body-${item.id}`}
                          name="body"
                          required
                          maxLength={2000}
                          rows={4}
                          defaultValue={item.body}
                          className={INPUT}
                        />
                        <div>
                          <button name="op" value="edit" className={PRIMARY_BUTTON}>
                            Gem rettelsen
                          </button>
                        </div>
                      </form>
                    </details>
                    <Confirm
                      label="Slet"
                      action="/api/admin/medarbejdere/news"
                      fields={{ op: "delete", id: item.id }}
                      note="Nyheden forsvinder fra stempeluret hos alle, der kunne se den."
                      tick={`Slet »${item.title}«`}
                      align="right"
                      tone="danger"
                    />
                  </div>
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
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <h2 id="pending-title" className="font-semibold">
                    Fravær, der venter på svar
                  </h2>
                  {pending.length > 1 && (
                    <Confirm
                      label={`Godkend alle ${pending.length}`}
                      action="/api/admin/medarbejdere/absence"
                      fields={{ op: "approve_all" }}
                      tick="Jeg har læst dem alle"
                      note="Det er det samme som at godkende dem en ad gangen, uden besked med svaret."
                      align="right"
                    >
                      {pending.map(({ item }) => (
                        <input key={item.id} type="hidden" name="absence" value={item.id} />
                      ))}
                    </Confirm>
                  )}
                </div>
                {pending.length ? (
                  <ul className="mt-3 space-y-3">
                    {pending.map(({ person, item }) => (
                      <li
                        key={item.id}
                        className="flex gap-3 rounded-lg bg-[var(--admin-inset)] p-3 text-sm"
                        data-pending-absence={item.id}
                        data-absence-of={person.name}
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
                          <AbsenceContext
                            item={item}
                            person={person}
                            left={holidayLeft[person.id]}
                            waited={waitedSince(item.requested_at)}
                            shifts={shiftsIn(person.id, item.from_date, item.to_date)}
                            awayToo={awayToo(person.id, item.from_date, item.to_date)}
                            leaders={leadersFor(person.id, "absence")}
                          />
                          <Decide
                            action="/api/admin/medarbejdere/absence"
                            fields={{ absence: item.id }}
                            id={item.id}
                          />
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
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <h2 id="corrections-title" className="font-semibold">
                    Rettelser fra medarbejdere
                  </h2>
                  {openRequests.length > 1 && (
                    <Confirm
                      label={`Godkend alle ${openRequests.length}`}
                      action="/api/admin/medarbejdere/request"
                      fields={{ op: "approve_all" }}
                      tick="Jeg har læst dem alle"
                      note="Hver rettelse skrives i tidsregistreringen med medarbejderens begrundelse."
                      align="right"
                    >
                      {openRequests.map((item) => (
                        <input key={item.id} type="hidden" name="request" value={item.id} />
                      ))}
                    </Confirm>
                  )}
                </div>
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
                          <CorrectionContext
                            item={item}
                            person={personById.get(item.staff_id) ?? null}
                            eventsFrom={firstDay}
                            waited={waitedSince(item.requested_at)}
                            leaders={leadersFor(item.staff_id, "corrections")}
                          />
                          <Decide
                            action="/api/admin/medarbejdere/request"
                            fields={{ request: item.id }}
                            id={item.id}
                          />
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
                              className={`ml-2 inline-flex rounded-full px-2 py-0.5 text-[13px] font-semibold ${
                                item.status === "new"
                                  ? "bg-brand-600 text-white"
                                  : "bg-amber-400/15 text-amber-100"
                              }`}
                            >
                              {/* From the manager's side a new report is new,
                                  not "Sendt" as the employee reads it. */}
                              {item.status === "new" ? "Ny" : REPORT_STATUS_LABEL.da[item.status]}
                            </span>
                          </p>
                          <p className="mt-1 whitespace-pre-line break-words">{item.body}</p>
                          <p className="mt-1 text-[13px] text-paper/75">
                            {shortDate(localDate(item.created_at), "da")} kl.{" "}
                            {localTime(item.created_at)}.{" "}
                            {leadersFor(item.staff_id, "reports").length > 0 &&
                              `${leadersFor(item.staff_id, "reports").join(" og ")} kan også svare, som leder.`}
                          </p>
                          {item.reply && <p className="mt-1 text-paper/85">Svar: {item.reply}</p>}
                          <form
                            method="post"
                            action="/api/admin/medarbejdere/report"
                            className="mt-2 flex flex-wrap items-center gap-2"
                          >
                            <input type="hidden" name="report" value={item.id} />
                            <label
                              className="basis-full text-[13px] text-paper/75"
                              htmlFor={`report-${item.id}`}
                            >
                              Svar til medarbejderen (valgfrit)
                            </label>
                            <input
                              id={`report-${item.id}`}
                              name="reply"
                              maxLength={300}
                              className={`${INPUT} min-w-0 basis-full sm:basis-48 sm:flex-1`}
                            />
                            {item.status === "new" && (
                              <button name="status" value="working" className={BUTTON}>
                                Sæt i gang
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
                {/* Sickness is reported, not approved (13 December 2026): the
                    heading said "approved" over a sick day. */}
                <h2 id="upcoming-title" className="font-semibold">
                  Fravær de næste 30 dage
                </h2>
                {upcoming.length ? (
                  <ul className="mt-3 divide-y divide-white/10 text-sm">
                    {upcoming.map(({ person, item }) => (
                      <li
                        key={item.id}
                        className="flex flex-wrap items-center justify-between gap-x-2 py-1"
                      >
                        <Link
                          href={`/admin/medarbejdere/${person.id}#fravaer`}
                          className="inline-flex min-h-11 items-center font-semibold hover:text-brand-200"
                        >
                          {person.name}
                        </Link>
                        <span className="text-paper/75">
                          {ABSENCE_LABEL.da[item.kind]}
                          {item.kind === "syg" || item.kind === "barn_syg"
                            ? " (meldt)"
                            : " (godkendt)"}
                          ,{" "}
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
          {/* A heading and its lead, not a card of text on its own
              (13 December 2026). */}
          <div>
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
                        <Initials name={leader.name} tone="dark" />
                        <div className="min-w-0 flex-1">
                          <Link
                            href={`/admin/medarbejdere/${leader.id}`}
                            className="inline-flex min-h-11 items-center gap-1.5 font-semibold hover:text-brand-200"
                          >
                            {leader.name}
                            <LeaderCrown />
                          </Link>
                          <p className="text-sm text-paper/75">
                            Leder af {leader.departments.map((item) => item.name).join(", ")}
                          </p>
                        </div>
                      </div>
                      {/* Rights as a list, not pills that look tappable
                          (14 December 2026). */}
                      <ul
                        className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-paper/85"
                        aria-label="Rettigheder"
                      >
                        {LEADER_RIGHTS.filter((right) => leader.rights[right]).map((right) => (
                          <li key={right} className="inline-flex items-center gap-1.5">
                            <CheckIcon className="h-3.5 w-3.5 flex-none text-emerald-300" />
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
                      <div className="mt-2">
                        <Confirm
                          label="Fjern som leder"
                          action="/api/admin/medarbejdere/leader"
                          fields={{ op: "remove", staff: leader.id }}
                          note="Din afdeling forsvinder fra lederens stempelur med det samme. Rettighederne glemmes."
                          tick={`${leader.name} er ikke længere leder`}
                          tone="quiet"
                        />
                      </div>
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
                  {/* The name is a heading, renamed behind its own step, and
                      deleting asks once (13 December 2026): the name stood
                      in an open field with two buttons, every visit. */}
                  <div className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-2">
                    <h3 className="min-w-0 font-semibold">
                      {department.name}
                      <span className="ml-2 text-sm font-normal text-paper/75">
                        {department.members} {department.members === 1 ? "aktiv" : "aktive"}
                        {department.former
                          ? `, ${department.former} ${department.former === 1 ? "fratrådt" : "fratrådte"}`
                          : ""}
                      </span>
                    </h3>
                    <div className="flex flex-nowrap items-start gap-2">
                      <details className="group">
                        <summary
                          className={`${BUTTON} cursor-pointer list-none group-open:border-brand-300 [&::-webkit-details-marker]:hidden`}
                        >
                          Omdøb
                        </summary>
                        <form
                          method="post"
                          action="/api/admin/medarbejdere/department"
                          className={`${CARD} mt-2 flex w-full max-w-sm flex-wrap items-end gap-2 p-4`}
                        >
                          <input type="hidden" name="department" value={department.id} />
                          <div className="min-w-0 flex-1">
                            <label className={EYEBROW} htmlFor={`dep-${department.id}`}>
                              Nyt navn
                            </label>
                            <input
                              id={`dep-${department.id}`}
                              name="name"
                              required
                              maxLength={60}
                              defaultValue={department.name}
                              className={`${INPUT} mt-1 block w-full`}
                            />
                          </div>
                          <button name="op" value="rename" className={PRIMARY_BUTTON}>
                            Gem navnet
                          </button>
                        </form>
                      </details>
                      {/* No dead button (14 December 2026): a department
                          with people in it cannot be deleted, and the row
                          only offers what can be done. */}
                      {department.members + department.former === 0 && (
                        <Confirm
                          label="Slet"
                          action="/api/admin/medarbejdere/department"
                          fields={{ op: "delete", department: department.id }}
                          tick={`Slet afdelingen ${department.name}`}
                          align="right"
                          tone="quiet"
                        />
                      )}
                    </div>
                  </div>
                  {/* How many it needs each weekday (11 December 2026): the plan
                      shows planned against needed under each day. */}
                  <div className="basis-full" data-department-staffing={department.name}>
                    <fieldset>
                      <legend className="text-sm text-paper/75">Bemanding pr. dag</legend>
                      <div className="mt-1 grid grid-cols-7 gap-1.5 sm:max-w-md">
                        {WEEKDAY_KEYS.map((day) => (
                          <label
                            key={day}
                            className="grid gap-0.5 text-center text-[13px] text-paper/75"
                          >
                            {upperFirst(DAY_SHORT[Number(day) % 7])}
                            <input
                              form="staffing-all"
                              name={`need_${department.id}_${day}`}
                              type="number"
                              inputMode="numeric"
                              min={0}
                              max={99}
                              defaultValue={department.staffing[day] ?? 0}
                              aria-label={`${department.name}, ${DAY_SHORT[Number(day) % 7]}`}
                              className={`${INPUT} w-full !px-1 text-center tabular-nums [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none`}
                            />
                          </label>
                        ))}
                      </div>
                    </fieldset>
                  </div>
                  {/* Who leads it, with a crown; leaders and their rights are
                      set in one place, under Ledere (13 December 2026): here
                      a leader was made without rights and could differ from
                      what Ledere showed. */}
                  <div className="basis-full" data-department-leaders={department.leaders.length}>
                    <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-paper/80">
                      {department.leaders.length ? (
                        department.leaders.map((leader) => (
                          <span key={leader.id} className="inline-flex items-center gap-1.5">
                            <LeaderCrown />
                            <span className="font-semibold text-paper">{leader.name}</span>
                          </span>
                        ))
                      ) : (
                        <span>Ingen leder endnu.</span>
                      )}
                      <Link
                        href={`${href("ledere")}#ny-leder`}
                        className="inline-flex min-h-11 items-center font-semibold text-brand-200 hover:text-paper"
                      >
                        {department.leaders.length ? "Ret ledere og rettigheder" : "Vælg en leder"}
                      </Link>
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          )}
          {departments.length > 0 && (
            <form
              id="staffing-all"
              method="post"
              action="/api/admin/medarbejdere/department"
              className="mt-3"
            >
              <button name="op" value="staffing_a" className={BUTTON}>
                Gem bemanding
              </button>
            </form>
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
          {/* Whether the sweep runs, said first and once (13 December 2026):
              it stood under the save button, after a second amber line. */}
          <p
            className={`mt-3 text-[13px] ${runHealth === "ok" ? "text-paper/75" : "rounded-lg bg-amber-400/[0.08] p-3 text-amber-200"}`}
            data-reminder-last-run={runHealth}
          >
            {reminders.lastRun
              ? `Senest kørt ${shortDate(localDate(reminders.lastRun), "da")} kl. ${localTime(reminders.lastRun)}`
              : "Har ikke kørt endnu"}
            {runHealth !== "ok" &&
              ". Den skal køre hvert 20. minut fra kl. 4.00 til 23.40 (om sommeren 5.00 til 0.40), og indtil den gør, sendes ingen påmindelser."}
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
              <div
                className={`text-[13px] leading-5 ${
                  !reminders.push.configured || reminders.push.on < reminders.push.active
                    ? "text-amber-300"
                    : "text-paper/75"
                }`}
                data-push-reach={reminders.push.configured ? reminders.push.on : "off"}
              >
                <p>
                {!reminders.push.configured
                  ? "Beskeder til telefonen er ikke sat op på serveren, så ingen påmindelser kan sendes."
                  : reminders.push.active === 0
                    ? "Ingen aktive medarbejdere endnu."
                    : reminders.push.on === reminders.push.active
                      ? `Alle ${reminders.push.active} medarbejdere har slået beskeder til på telefonen.`
                      : `${reminders.push.on} af ${reminders.push.active} medarbejdere har slået beskeder til på telefonen. De andre får ingen påmindelser, før de slår dem til under Mig.`}
                </p>
                {/* The link on its own line (14 December 2026): its 44px
                    target inside the sentence pushed the lines apart. */}
                {reminders.push.configured &&
                  reminders.push.active > 0 &&
                  reminders.push.on < reminders.push.active && (
                    <Link
                      href={`${href("beskeder")}#nyt`}
                      className="inline-flex min-h-11 items-center font-semibold text-brand-200 underline hover:text-paper"
                    >
                      Bed dem om det i et firmanyt
                    </Link>
                  )}
              </div>
            )}
            <div>
              <button className={PRIMARY_BUTTON}>Gem påmindelserne</button>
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
                defaultValue={payrollMonth}
                max={today.slice(0, 7)}
                required
                className={`${INPUT} mt-1 block`}
              />
            </div>
            {departments.length > 0 && (
              <div>
                <label htmlFor="export-department" className={EYEBROW}>
                  Afdeling
                </label>
                <select
                  id="export-department"
                  name="afdeling"
                  defaultValue=""
                  className={`${INPUT} mt-1 block`}
                >
                  <option value="">Alle</option>
                  {departments.map((department) => (
                    <option key={department.id} value={department.id}>
                      {department.name}
                    </option>
                  ))}
                  <option value="ingen">Uden afdeling</option>
                </select>
              </div>
            )}
            <button name="type" value="summary" className={PRIMARY_BUTTON}>
              Hent oversigt
            </button>
            <button name="type" value="days" className={BUTTON}>
              Hent dag for dag
            </button>
          </form>
          {/* Payroll reads a month that is over and approved (13 December
              2026: the form opened on the running month, whose hours still
              move, and said nothing of whether it was approved). */}
          <p
            className="mt-2 text-[13px] text-paper/75"
            data-export-locked={payrollLocked ? "yes" : "no"}
          >
            {upperFirst(monthName(payrollMonth, "da"))}{" "}
            {payrollLocked
              ? "er godkendt og låst: tallene ændrer sig ikke."
              : "er ikke godkendt endnu: tallene kan stadig ændre sig. Godkend den herunder, før den sendes til løn."}
          </p>
          {exportPreview && <ExportPreview preview={exportPreview} />}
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
                          minLength={3}
                          maxLength={300}
                          placeholder="Begrundelse"
                          className={`${INPUT} placeholder:text-paper/65`}
                        />
                        <button name="op" value="unlock" className={BUTTON}>
                          Åbn måneden
                        </button>
                      </form>
                    </details>
                  ) : openInMonth(month) ? (
                    <Link
                      href={href("fravaer")}
                      className="inline-flex min-h-11 items-center text-sm font-semibold text-amber-200 hover:text-paper"
                      data-lock-blocked={openInMonth(month)}
                    >
                      {openInMonth(month)}{" "}
                      {openInMonth(month) === 1 ? "anmodning venter" : "anmodninger venter"}
                    </Link>
                  ) : (
                    <Confirm
                      label="Godkend og lås"
                      action="/api/admin/medarbejdere/lock"
                      fields={{ month, op: "lock" }}
                      tick={`Timerne for ${monthName(month, "da")} er tjekket`}
                      note="Ingen rettelse, intet fravær og ingen anmodning kan derefter ændre måneden, før den åbnes igen med en begrundelse."
                    />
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
