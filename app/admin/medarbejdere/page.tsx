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
import ActiveTabInView from "@/components/admin/ActiveTabInView";
import PanelFrame from "@/components/admin/PanelFrame";
import PanelLanguageSwitch from "@/components/admin/PanelLanguageSwitch";
import { requireAdmin } from "@/lib/admin-auth";
import { k } from "@/lib/panel-i18n";
import { COMMON } from "@/lib/panel-i18n/common";
import { reasonText } from "@/lib/panel-i18n/labels";
import { rich } from "@/lib/panel-i18n/rich";
import { OVERVIEW } from "@/lib/panel-i18n/overview";
import { panelT } from "@/lib/panel-i18n/server";
import { SITE_ORIGIN } from "@/lib/site";
import {
  ABSENCE_LABEL,
  KIND_LABEL,
  REPORT_KIND_LABEL,
  REPORT_STATUS_LABEL,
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
  hm,
  names,
  VIEWS,
  VIEW_PARTS,
  WARNING_TEXT,
  SWAP_STATUS,
  COLOR_NAME,
} from "./_parts/shared";

const VIEW_TITLE: Record<string, string> = {
  personale: k("Personale"),
  vagtplan: k("Vagtplan"),
  fravaer: k("Anmodninger"),
  beskeder: k("Beskeder fra medarbejdere"),
  ledere: k("Ledere"),
  afdelinger: k("Afdelinger"),
  stempelure: k("Påmindelser og ure"),
  eksport: k("Løn-eksport"),
};

/* A date on each weekday, Sunday first as weekday() counts, for its name in
   the panel's language. */
const DAY_DATE = [
  "2026-01-04",
  "2026-01-05",
  "2026-01-06",
  "2026-01-07",
  "2026-01-08",
  "2026-01-09",
  "2026-01-10",
];
const upper = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
const NOW_LABEL = { in: k("Inde nu"), break: k("Pause nu"), out: k("Ude nu") } as const;

/* Every tab says where it is (14 December 2026: all fifteen pages were
   "Kestro admin" in the browser's tabs and history). */
export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}): Promise<Metadata> {
  const view = (await searchParams).vis;
  const t = await panelT(COMMON, OVERVIEW);
  const name = typeof view === "string" ? VIEW_TITLE[view] : undefined;
  return {
    title: name
      ? t("{view} – Medarbejdere", { view: t(name) })
      : t("Medarbejdere"),
  };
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
  const t = await panelT(COMMON, OVERVIEW);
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
  const saved = SAVED[scalar(params.gemt)] ? t(SAVED[scalar(params.gemt)]) : undefined;
  const problem = PROBLEM[scalar(params.fejl)] ? t(PROBLEM[scalar(params.fejl)]) : undefined;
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
    return days < 1
      ? t("Kom i dag")
      : t.n("Har ventet {n} dag", "Har ventet {n} dage", days);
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
            ? t("Fast {from}–{to}", {
                from: t.d(hm(planFor(date, contract)?.start ?? "")),
                to: t.d(hm(planFor(date, contract)?.end ?? "")),
              })
            : expectedMinutes(date, contract) > 0
              ? t("Normtid {time}", { time: t.d(formatMinutes(expectedMinutes(date, contract))) })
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
          ? absence.status === "requested"
            ? t("{kind} (ønsket)", { kind: t(ABSENCE_LABEL.da[absence.kind]) })
            : t(ABSENCE_LABEL.da[absence.kind])
          : null,
        offApproved: absence?.status === "approved",
        holiday: holidayName(date, person.country)
          ? t(holidayName(date, person.country) as string)
          : null,
        unavailable:
          unavailable
            .filter((item) => item.date === date)
            .map((item) => {
              const when = item.start
                ? t("Kan ikke {from}–{to}", { from: t.d(item.start), to: t.d(item.end ?? "") })
                : t("Kan ikke");
              return item.repeating ? t("{text} (fast)", { text: when }) : when;
            })
            .join(t.lang === "fa" ? "، " : ", ") || null,
        norm,
        fixed: fixedDay,
        /* "Kan ikke" and the leave are said in the cell already; the warning
           is that a shift sits on them, or breaks a rule. */
        warnings: (warnings[date] ?? []).map((warning) => t(WARNING_TEXT[warning])),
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
          ? t("{time} t.", { time: t.d(formatMinutes(minutes)) })
          : t("{time} af {of} t.", {
              time: t.d(formatMinutes(minutes)),
              of: t.d(formatMinutes(person.weekly_minutes)),
            }),
      cost:
        person.hourly_rate_ore && minutes
          ? t.kr(Math.round((minutes / 60) * person.hourly_rate_ore))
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
        return cell.shift && !cell.offApproved;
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
    label: `${t.day(date)} ${t.date(date)}`,
    holiday: holidayName(date, "DK") ? t(holidayName(date, "DK") as string) : null,
    today: date === today,
    people: dayTotals[index].people,
    needed: neededOn(date),
    hours: t("{time} t.", { time: t.d(formatMinutes(dayTotals[index].minutes)) }),
    cost: plannerCosts ? t.kr(dayTotals[index].ore) : null,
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
      t.join(
        [
          missingToday.some((item) => item.id === person.id) ? t("Ikke mødt efter planen") : "",
          forgot.some((item) => item.id === person.id) ? t("Glemt udstempling") : "",
          swapsWaiting.some((swap) => swap.from_staff === person.id || swap.to_staff === person.id)
            ? t("Vagtbytte venter")
            : "",
          openAsked.some((shift) => shift.requested_by === person.id)
            ? t("Beder om ledig vagt")
            : "",
          newReports.some((report) => report.staff_id === person.id) ? t("Ny indmelding") : "",
        ].filter(Boolean),
      ),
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
    <PanelFrame t={t}>
    <div className="space-y-6">
      <KeepScroll />
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className={PAGE_TITLE}>{t("Medarbejdere")}</h1>
          {/* Said once, on the first view: the others go straight to their work. */}
          {view === "personale" && (
            <p className="mt-2 max-w-2xl text-sm leading-6 text-paper/75">
              <span className="hidden sm:inline">
                {t("Stempelur, arbejdstid, fravær og løntimer. Medarbejderne logger ind på")}{" "}
              </span>
              <span className="sm:hidden">{t("Log ind:")} </span>
              <span dir="ltr" className="font-semibold text-paper">
                {SITE_ORIGIN.replace(/^https?:\/\//, "")}/medarbejder
              </span>
              <span className="hidden sm:inline">
                {" "}
                {t("med nummer eller brugernavn og PIN-kode, eller stempler på kontorets tablet.")}
              </span>
            </p>
          )}
        </div>
        {/* Where people are added and leaders named (13 December 2026): on
            every view the pair pushed the plan and the payroll a row down on
            a phone. They stay together, as the owner set them. */}
        <div className="flex flex-wrap items-center gap-2">
          <PanelLanguageSwitch current={t.lang} label={t("Sprog")} />
          {(view === "personale" || view === "ledere") && (
            <>
              <Link href={`${href("ledere")}#ny-leder`} className={BUTTON}>
                {t("Ny leder")}
              </Link>
              <Link href="/admin/medarbejdere/ny" className={PRIMARY_BUTTON}>
                {t("Ny medarbejder")}
              </Link>
            </>
          )}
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

      {/* One row on a phone, scrolling sideways, the two parts divided by a
          hairline (13 December 2026): two rows, each cut at the edge, took
          140px before any work. The part names show from lg. */}
      <nav
        aria-label={t("Visninger")}
        className="relative -mx-4 flex overflow-x-auto border-b border-white/10 px-4 [mask-image:linear-gradient(to_right,#000_calc(100%_-_28px),transparent)] [scrollbar-width:none] rtl:[mask-image:linear-gradient(to_left,#000_calc(100%_-_28px),transparent)] sm:mx-0 sm:px-0 sm:[mask-image:none] sm:rtl:[mask-image:none] lg:items-end lg:gap-10 lg:overflow-visible"
      >
        {VIEW_PARTS.map((part, index) => (
          <div
            key={part.label}
            role="group"
            aria-label={t(part.label)}
            className={`flex flex-none flex-col ${index ? "ms-2 border-s border-white/10 ps-2 lg:ms-0 lg:border-0 lg:ps-0" : ""}`}
          >
            <p
              aria-hidden="true"
              className="mb-1 hidden px-3 text-[13px] font-medium text-paper/65 lg:block"
            >
              {t(part.label)}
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
                    {t(label)}
                    {Boolean(tabCounts[key]) && (
                      <span className={tabCount(view === key)}>{t.num(tabCounts[key] ?? 0)}</span>
                    )}
                  </Link>
                ),
              )}
            </div>
          </div>
        ))}
        <ActiveTabInView active={view} />
      </nav>

      {view === "personale" && (
        <>
          <section aria-labelledby="today-title" data-today-overview>
            <h2 id="today-title" className="sr-only">
              {t("I dag")}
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
                      {t(NOW_LABEL[key])}
                    </Link>
                  </dt>
                  <dd className={`${FIGURE} text-xl sm:mt-1 sm:text-2xl`} data-staff-count={key}>
                    {t.num(counts[key])}
                  </dd>
                  <dd className="mt-1 line-clamp-2 text-[13px] leading-5 text-paper/75">
                    {names(
                      t,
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
                    <span className="sm:hidden">{t("Ikke mødt")}</span>
                    <span className="hidden sm:inline">{t("Ikke mødt efter planen")}</span>
                  </Link>
                </dt>
                <dd
                  className={`${FIGURE} text-xl sm:mt-1 sm:text-2xl ${missingToday.length ? "text-amber-200" : ""}`}
                  data-today-missing={missingToday.length}
                >
                  {t.num(missingToday.length)}
                </dd>
                <dd className="mt-1 line-clamp-2 text-[13px] leading-5 text-paper/75">
                  {missingToday.length
                    ? names(t, missingToday)
                    : lateToday.length
                      ? t("Sent: {names}", { names: names(t, lateToday) })
                      : t("Alle efter planen")}
                </dd>
              </div>
              <div className={`${CARD} min-w-0 px-3 py-2 sm:p-4`}>
                <dt className={EYEBROW}>
                  <Link
                    href={overviewHref("fravaer")}
                    className="inline-flex min-h-[44px] items-center hover:text-paper"
                  >
                    {t("Fravær i dag")}
                  </Link>
                </dt>
                <dd
                  className={`${FIGURE} text-xl sm:mt-1 sm:text-2xl`}
                  data-today-off={offToday.length}
                >
                  {t.num(offToday.length)}
                </dd>
                <dd className="mt-1 line-clamp-2 text-[13px] leading-5 text-paper/75">
                  {names(t, offToday, 3)}
                </dd>
              </div>
              <div className={`${CARD} min-w-0 px-3 py-2 sm:p-4`}>
                <dt className={EYEBROW}>
                  <Link
                    href={href("fravaer")}
                    className="inline-flex min-h-[44px] items-center hover:text-paper"
                  >
                    {t("Venter på dig")}
                  </Link>
                </dt>
                {/* The same number as the two tabs added up (14 December
                    2026): the tile said 7, Anmodninger 5 and a link "2
                    ulæste beskeder", three counts of one thing. */}
                <dd
                  className={`${FIGURE} text-xl sm:mt-1 sm:text-2xl ${waitingAll ? "text-brand-200" : ""}`}
                  data-today-waiting={waitingAll}
                >
                  {t.num(waitingAll)}
                </dd>
                <dd className="mt-1 line-clamp-2 text-[13px] leading-5 text-paper/75">
                  {waitingAll
                    ? t.join(
                        [
                          tabCounts.fravaer
                            ? t.n("{n} anmodning", "{n} anmodninger", tabCounts.fravaer)
                            : "",
                          unread ? t.n("{n} besked", "{n} beskeder", unread) : "",
                        ].filter(Boolean),
                      )
                    : forgot.length
                      ? t("Glemt udstempling: {names}", { names: names(t, forgot, 2) })
                      : t("Intet venter")}
                </dd>
              </div>
            </dl>
            {reasonsToday.length > 0 && (
              <div className={`${CARD} mt-3 p-4`} data-today-reasons>
                <h3 className="text-sm font-semibold">{t("Afvigelser i dag")}</h3>
                <ul className="mt-1 grid text-sm">
                  {reasonsToday.map(({ person, event }) => (
                    <li key={event.id} className="min-w-0" data-today-reason={event.deviation}>
                      <Link
                        href={`/admin/medarbejdere/${person.id}`}
                        className="inline-flex min-h-[44px] items-center font-semibold text-paper hover:text-brand-200"
                      >
                        {person.name}
                      </Link>{" "}
                      <span className="tabular-nums text-paper/75">{t.d(localTime(event.at))}</span>{" "}
                      <span className="text-amber-200">{reasonText(t, event)}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>
          <Directory
            t={t}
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
                  {t("Vagtplan, uge {week}", { week: isoWeek(week) })}
                </h2>
                <p className="mt-1 max-w-2xl text-sm text-paper/75">
                  {t.date(week)} – {t.date(addDays(week, 6)).replace(/\.$/, "")}.
                  <span className="hidden sm:inline">
                    {" "}
                    {t("Tryk på en dag for at lægge en vagt. Ændringer når først medarbejderne, når du sender dem.")}
                  </span>
                </p>
              </div>
              {/* Where to look: the week and, with departments, which of them.
                  Kept when a week is locked, which hid the filter until now. */}
              <div className="flex flex-wrap items-center gap-2 sm:justify-end">
                <nav aria-label={t("Uge")} className="flex flex-wrap gap-2">
                  <Link href={planHref(addDays(week, -7))} className={BUTTON}>
                    {t("Forrige uge")}
                  </Link>
                  {week !== monday && (
                    <Link href={planHref(monday)} className={BUTTON}>
                      {t("Denne uge")}
                    </Link>
                  )}
                  <Link href={planHref(addDays(week, 7))} className={BUTTON}>
                    {t("Næste uge")}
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
                    {t("Uge med dato")}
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
                        {t("Afdeling")}
                      </label>
                      <select
                        id="plan-department"
                        name="afdeling"
                        defaultValue={departmentFilter ?? ""}
                        className={`${INPUT} min-w-0 flex-1 sm:flex-none`}
                      >
                        <option value="">{t("Alle afdelinger")}</option>
                        {departments.map((department) => (
                          <option key={department.id} value={department.id}>
                            {department.name}
                          </option>
                        ))}
                      </select>
                    </>
                  )}
                  <button className={BUTTON}>{t("Vis")}</button>
                </form>
              </div>
            </div>

            {swapsWaiting.length > 0 && (
              <p className="mt-4 text-sm text-paper/85" data-plan-swaps>
                {t.n(
                  "{n} vagtbytte venter på din godkendelse.",
                  "{n} vagtbytter venter på din godkendelse.",
                  swapsWaiting.length,
                )}{" "}
                <Link
                  href={`${href("fravaer")}#bytte`}
                  className="inline-flex min-h-[44px] items-center font-semibold text-brand-200 hover:text-paper"
                >
                  {t("Se vagtbytter")}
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
                    className="me-2 inline-block h-2 w-2 rounded-full bg-amber-300 align-middle"
                  />
                  {t.n(
                    "{n} ændring er ikke sendt til medarbejderne.",
                    "{n} ændringer er ikke sendt til medarbejderne.",
                    plan.pending,
                  )}
                  <span className="mt-1 block text-[13px] text-paper/85">
                    {t("Gælder alle uger og afdelinger, også uden for denne visning.")}
                  </span>
                  {shortNotice > 0 && (
                    <span className="mt-1 block text-[13px] text-amber-200" data-short-notice>
                      {t.n(
                        "{n} ændring ligger inden for varslet på {days} dage.",
                        "{n} ændringer ligger inden for varslet på {days} dage.",
                        shortNotice,
                        { days: reminders.noticeDays },
                      )}{" "}
                      {t("Sig det til medarbejderne, før du sender.")}
                    </span>
                  )}
                  <span className="mt-1 block text-[13px] text-paper/85" id="draft-publish-status">
                    {t("{n} kan sendes nu.", { n: publishableDrafts })}
                    {blockedDrafts > 0 &&
                      ` ${t("{n} ligger i låste måneder og bliver som kladder, indtil måneden åbnes eller du fortryder ændringerne.", { n: blockedDrafts })}`}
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
                      {t("Send til medarbejderne")}
                    </button>
                  </form>
                  <details>
                    <summary className={`${BUTTON} cursor-pointer list-none`}>{t("Fortryd")}</summary>
                    <form
                      method="post"
                      action="/api/admin/medarbejdere/shift"
                      className="mt-2 rounded-lg bg-[var(--admin-inset)] p-3 text-sm"
                    >
                      <input type="hidden" name="date" value={week} />
                      <p>
                        {t("Smid alle ændringer væk i alle uger og afdelinger, der ikke er sendt, også i låste måneder?")}
                      </p>
                      <button name="op" value="discard" className={`${BUTTON} mt-2`}>
                        {t("Ja, fortryd ændringerne")}
                      </button>
                    </form>
                  </details>
                </div>
                <details className="basis-full text-sm" data-draft-review>
                  <summary className="inline-flex min-h-[44px] cursor-pointer items-center font-semibold text-paper">
                    {t("Se alle ændringer før afsendelse ({n})", { n: draftReview.length })}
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
                          {draft.name}{t.lang === "fa" ? "، " : ", "}
                          <time dateTime={draft.date}>{t.dated(draft.date)}</time>
                        </Link>
                        <span className="tabular-nums text-paper/85">
                          {draft.removed ? t("Vagten fjernes") : t.d(`${draft.start}–${draft.end}`)}
                          {lockedPlanMonths.has(draft.date.slice(0, 7)) && (
                            <span className="block text-[13px] text-amber-200">
                              {t("Låst måned, forbliver kladde")}
                            </span>
                          )}
                          {withinNotice(draft.date) && (
                            <span className="block text-[13px] text-amber-200">
                              {t("Inden for varslet")}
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
                  aria-label={t("Vagttyper")}
                  className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-paper/85"
                >
                  {types.map((type) => (
                    <li key={type.id} className="inline-flex items-center gap-1.5">
                      <span
                        aria-hidden="true"
                        className={`h-2.5 w-2.5 rounded-full ${SWATCH[type.color]}`}
                      />
                      {t.typeName(type.name)} {t.d(`${hm(type.start)}–${hm(type.end)}`)}
                    </li>
                  ))}
                  <li className="inline-flex items-center gap-1.5">
                    <span aria-hidden="true" className="h-2.5 w-2.5 rounded-full bg-white/25" />
                    {t("Andet tidspunkt")}
                  </li>
                  <li className="inline-flex items-center gap-1.5">
                    <span aria-hidden="true" className="h-2 w-2 rounded-full bg-amber-300" />
                    {t("Ikke sendt")}
                  </li>
                  <li>
                    <a
                      href="#vagttyper"
                      className="inline-flex min-h-11 items-center font-semibold text-brand-200 hover:text-paper"
                    >
                      {t("Ret vagttyperne")}
                    </a>
                  </li>
                </ul>
              )}
              {plan.locked ? (
                <p className="mt-3 text-sm text-amber-200">
                  {t("Ugen ligger i en godkendt måned og kan ikke ændres.")}
                </p>
              ) : (
                <details className="group/tools open:basis-full" data-week-tools>
                  <summary
                    className={`${BUTTON} cursor-pointer list-none [&::-webkit-details-marker]:hidden`}
                  >
                    {t("Fyld eller ryd ugen")}
                  </summary>
                  <p className="mt-3 text-sm text-paper/75">
                    {departmentFilter
                      ? t("Fyld, kopiér og gentag lægger kun vagter på tomme dage, og kun i {department}.", {
                          department: departmentName.get(departmentFilter) ?? t("afdelingen"),
                        })
                      : t("Fyld, kopiér og gentag lægger kun vagter på tomme dage.")}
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
                          {t("Fyld ud fra fast arbejdstid")}
                        </button>
                      </form>
                      <p className="mt-2 text-[13px] leading-5 text-paper/75">
                        {t("Den faste uge for hver, der har en, uden helligdage.")}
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
                          {t("Kopiér forrige uge")}
                        </button>
                      </form>
                      <p className="mt-2 text-[13px] leading-5 text-paper/75">
                        {t("Vagterne fra uge {week}, på de samme ugedage.", { week: isoWeek(addDays(week, -7)) })}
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
                          {t("Antal uger")}
                        </label>
                        <select
                          id="repeat-weeks"
                          name="weeks"
                          defaultValue="4"
                          className={`${INPUT} min-w-0 flex-1 sm:flex-none`}
                        >
                          {[1, 2, 3, 4, 6, 8].map((count) => (
                            <option key={count} value={count}>
                              {t.n("{n} uge frem", "{n} uger frem", count)}
                            </option>
                          ))}
                        </select>
                        <button name="op" value="repeat" className={BUTTON}>
                          {t("Gentag ugen")}
                        </button>
                      </form>
                      <p className="mt-2 text-[13px] leading-5 text-paper/75">
                        {t("Vagterne fra uge {week} i de næste uger.", { week: isoWeek(week) })}
                      </p>
                    </li>
                    <li className="min-w-0 rounded-lg bg-[var(--admin-inset)] p-3">
                      <details>
                        <summary
                          className={`${BUTTON} w-full cursor-pointer list-none sm:w-auto [&::-webkit-details-marker]:hidden`}
                        >
                          {t("Ryd ugen")}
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
                              ? t("Fjern afdelingens vagter i uge {week}?", { week: isoWeek(week) })
                              : t("Fjern alle vagter i uge {week}?", { week: isoWeek(week) })}
                          </p>
                          <button name="op" value="clear" className={`${BUTTON} mt-2`}>
                            {t("Ja, ryd ugen")}
                          </button>
                        </form>
                      </details>
                      <p className="mt-2 text-[13px] leading-5 text-paper/75">
                        {t("Tømmer ugen for vagter.")}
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
              title={t("Vagtplan, uge {week}, {from} – {to}", {
                week: isoWeek(week),
                from: t.date(week),
                to: t.date(addDays(week, 6)),
              })}
              lang={t.lang}
            />
            {!plannerGroups.some((group) => group.rows.length) && (
              <p className={`${CARD} p-5 text-sm text-paper/75`}>
                {t("Ingen aktive medarbejdere i ugen.")}
              </p>
            )}
          </>

          <details id="vagttyper" className={`${CARD} scroll-mt-6 p-5`} data-shift-types>
            <summary className="flex min-h-[44px] cursor-pointer items-center font-semibold">
              {t("Vagttyper ({n})", { n: types.length })}
            </summary>
            <p className="mt-1 max-w-2xl text-sm text-paper/75">
              {t("Vagttyperne er knapperne, når du trykker på en dag. Ét tryk lægger vagten.")}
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
                      <span className="font-semibold">{t.typeName(type.name)}</span>
                      <span className="tabular-nums text-paper/75">
                        {t("{from}–{to}, pause {min} min.", {
                          from: t.d(type.start),
                          to: t.d(type.end),
                          min: type.break,
                        })}
                      </span>
                    </span>
                    <form method="post" action="/api/admin/medarbejdere/shift">
                      <input type="hidden" name="type" value={type.id} />
                      <input type="hidden" name="date" value={week} />
                      <button name="op" value="type-delete" className={BUTTON}>
                        {t("Slet")}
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
                  {t("Navn")}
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
                  {t("Møder")}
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
                  {t("Går")}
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
                  {t("Pause (min.)")}
                </label>
                <input
                  id="type-break"
                  name="break"
                  inputMode="numeric"
                  maxLength={3}
                  defaultValue={t.input(30)}
                  className={`${INPUT} mt-1 block w-full sm:w-24`}
                />
              </div>
              <div>
                <label htmlFor="type-color" className={EYEBROW}>
                  {t("Farve")}
                </label>
                <select id="type-color" name="color" className={`${INPUT} mt-1 block w-full`}>
                  {Object.entries(COLOR_NAME).map(([key, name]) => (
                    <option key={key} value={key}>
                      {t(name)}
                    </option>
                  ))}
                </select>
              </div>
              <button name="op" value="type-save" className={`${PRIMARY_BUTTON} self-end`}>
                {t("Tilføj vagttype")}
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
            {t("Beskeder fra medarbejdere")}
          </h2>
          <p className="mt-1 max-w-2xl text-sm text-paper/75">
            {t("Hver medarbejder har én samtale med lederen; kun medarbejderen og panelet kan læse den. Svar her, eller åbn samtalen.")}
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
                        {thread.last_sender === "admin" ? `${t("Dig:")} ` : ""}
                        {thread.last_body}
                      </span>
                      <span className="block text-[13px] text-paper/70">
                        {localDate(thread.last_at) === today
                          ? t("I dag kl. {time}", { time: t.d(localTime(thread.last_at)) })
                          : t("{date} kl. {time}", {
                              date: t.date(localDate(thread.last_at)),
                              time: t.d(localTime(thread.last_at)),
                            })}
                      </span>
                    </span>
                    {thread.unread > 0 && (
                      <span className="flex-none rounded-full bg-brand-600 px-2.5 py-1 text-[13px] font-bold text-white">
                        {t.n("{n} ny", "{n} nye", thread.unread)}
                      </span>
                    )}
                  </Link>
                  <details className="group mt-1">
                    <summary className="inline-flex min-h-[44px] cursor-pointer list-none items-center text-sm font-semibold text-brand-200 hover:text-paper [&::-webkit-details-marker]:hidden">
                      {t("Svar {name}", { name: thread.name.split(/\s+/)[0] })}
                    </summary>
                    <form
                      method="post"
                      action="/api/admin/medarbejdere/message"
                      className="grid gap-2 sm:max-w-2xl"
                    >
                      <input type="hidden" name="id" value={thread.staff_id} />
                      <input type="hidden" name="back" value="list" />
                      <label htmlFor={`reply-${thread.staff_id}`} className="sr-only">
                        {t("Svar til {name}", { name: thread.name })}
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
                        <button className={PRIMARY_BUTTON}>{t("Send svar")}</button>
                      </div>
                    </form>
                  </details>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 text-sm text-paper/75">{t("Ingen beskeder endnu.")}</p>
          )}
          {active.length > 0 && (
            /* Folded until wanted (14 December 2026): the form stood open
               under the conversations on every visit. */
            <details className="group mt-5 border-t border-white/10 pt-3" data-new-message>
            <summary className={`${FILTER_SUMMARY} w-fit`}>
              {t("Ny besked til en medarbejder")}
              <ChevronDownIcon className={FILTER_CHEVRON} />
            </summary>
            <form
              method="post"
              action="/api/admin/medarbejdere/message"
              className="mt-3 grid gap-2 sm:max-w-2xl"
            >
              <input type="hidden" name="back" value="list" />
              <label htmlFor="new-message-to" className={EYEBROW}>
                {t("Skriv til")}
              </label>
              {/* Nobody is chosen until the manager chooses (13 December
                  2026): the first name stood ready, and a message could go
                  to the wrong person. */}
              <select id="new-message-to" name="id" required defaultValue="" className={INPUT}>
                <option value="" disabled>
                  {t("Vælg en medarbejder")}
                </option>
                {active.map((person) => (
                  <option key={person.id} value={person.id}>
                    {person.name}
                  </option>
                ))}
              </select>
              <label htmlFor="new-message-body" className={EYEBROW}>
                {t("Besked")}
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
                <button className={PRIMARY_BUTTON}>{t("Send besked")}</button>
              </div>
            </form>
            </details>
          )}
        </section>
      )}
      {view === "beskeder" && (
        <section id="nyt" aria-labelledby="news-title" className={`${CARD} p-5`}>
          <h2 id="news-title" className="font-semibold">
            {t("Firmanyt")}
          </h2>
          <p className="mt-1 max-w-2xl text-sm text-paper/75">
            {t("Nyt til alle medarbejdere eller én afdeling. Det står under Beskeder i stempeluret, med et mærke, til det er læst.")}
          </p>
          {/* Labels that stay when the field is filled, and the width of
              the message form above (13 December 2026). */}
          <form
            method="post"
            action="/api/admin/medarbejdere/news"
            className="mt-3 grid gap-x-2 gap-y-1 sm:max-w-2xl sm:grid-cols-[minmax(0,1fr)_12rem]"
          >
            <label htmlFor="news-heading" className={EYEBROW}>
              {t("Overskrift")}
            </label>
            <label htmlFor="news-for" className={`${EYEBROW} hidden sm:block`}>
              {t("Til")}
            </label>
            <input id="news-heading" name="title" required maxLength={120} className={INPUT} />
            <label htmlFor="news-for" className={`${EYEBROW} mt-1 sm:hidden`}>
              {t("Til")}
            </label>
            <select id="news-for" name="for" defaultValue="" className={INPUT}>
              <option value="">{t("Alle")}</option>
              {departments.map((department) => (
                <option key={department.id} value={department.id}>
                  {department.name}
                </option>
              ))}
            </select>
            <label htmlFor="news-body" className={`${EYEBROW} mt-2 sm:col-span-2`}>
              {t("Hvad skal medarbejderne vide?")}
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
              {t("Læg nyheden op")}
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
                      {t.date(localDate(item.created_at))} {t.d(localTime(item.created_at))}
                      {item.department_id
                        ? t(", til {department}", {
                            department: departmentName.get(item.department_id) ?? t("en afdeling"),
                          })
                        : t(", til alle")}
                    </span>
                    <span className="mt-1 block whitespace-pre-line text-sm text-paper/85">
                      {item.body}
                    </span>
                    {item.readers && (
                      <span className="mt-2 block text-[13px] text-paper/75" data-news-readers>
                        {/* Nobody has read it: said, not six names listed
                            (14 December 2026). */}
                        {item.readers.read.length === 0
                          ? t("Ikke læst endnu af nogen af de {n}", { n: item.readers.unread.length })
                          : t("Læst af {read} af {all}", {
                              read: item.readers.read.length,
                              all: item.readers.read.length + item.readers.unread.length,
                            })}
                        {item.readers.read.length > 0 &&
                          item.readers.unread.length > 0 &&
                          item.readers.unread.length <= 12 &&
                          `. ${t("Ikke læst endnu: {names}", { names: t.join(item.readers.unread) })}`}
                      </span>
                    )}
                  </span>
                  <div className="flex flex-wrap items-start gap-2">
                    <details className="group" data-news-edit>
                      <summary
                        className={`${BUTTON} cursor-pointer list-none group-open:border-brand-300 [&::-webkit-details-marker]:hidden`}
                      >
                        {t("Ret")}
                      </summary>
                      <form
                        method="post"
                        action="/api/admin/medarbejdere/news"
                        className={`${CARD} mt-2 grid w-full max-w-md gap-2 p-4`}
                      >
                        <input type="hidden" name="id" value={item.id} />
                        <label htmlFor={`edit-title-${item.id}`} className={EYEBROW}>
                          {t("Overskrift")}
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
                          {t("Tekst")}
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
                            {t("Gem rettelsen")}
                          </button>
                        </div>
                      </form>
                    </details>
                    <Confirm
                      label={t("Slet")}
                      action="/api/admin/medarbejdere/news"
                      fields={{ op: "delete", id: item.id }}
                      note={t("Nyheden forsvinder fra stempeluret hos alle, der kunne se den.")}
                      tick={t("Slet »{title}«", { title: item.title })}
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
                    {t("Fravær, der venter på svar")}
                  </h2>
                  {pending.length > 1 && (
                    <Confirm
                      label={t("Godkend alle {n}", { n: pending.length })}
                      action="/api/admin/medarbejdere/absence"
                      fields={{ op: "approve_all" }}
                      tick={t("Jeg har læst dem alle")}
                      note={t("Det er det samme som at godkende dem en ad gangen, uden besked med svaret.")}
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
                            {": "}
                            {t(ABSENCE_LABEL.da[item.kind])}
                            {t.lang === "fa" ? "، " : ", "}
                            <time dateTime={item.from_date}>{t.dated(item.from_date)}</time>
                            {item.from_date !== item.to_date && (
                              <>
                                {" – "}
                                <time dateTime={item.to_date}>{t.dated(item.to_date)}</time>
                              </>
                            )}
                            {item.half_day ? ` ${t("(halv dag)")}` : ""}
                          </p>
                          {item.note && <p className="mt-1 text-paper/75">{item.note}</p>}
                          <AbsenceContext
                            t={t}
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
                            lang={t.lang}
                          />
                        </div>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-2 text-sm text-paper/75">{t("Ingen anmodninger venter.")}</p>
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
                    {t("Rettelser fra medarbejdere")}
                  </h2>
                  {openRequests.length > 1 && (
                    <Confirm
                      label={t("Godkend alle {n}", { n: openRequests.length })}
                      action="/api/admin/medarbejdere/request"
                      fields={{ op: "approve_all" }}
                      tick={t("Jeg har læst dem alle")}
                      note={t("Hver rettelse skrives i tidsregistreringen med medarbejderens begrundelse.")}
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
                    {t("En godkendt rettelse skrives i tidsregistreringen som din, med medarbejderens begrundelse.")}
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
                            {": "}
                            {t("{what} kl. {time}", {
                              what: t(KIND_LABEL.da[item.event_kind]),
                              time: t.d(item.time),
                            })}
                            {t.lang === "fa" ? "، " : ", "}
                            {t.day(item.date)}{" "}
                            <time dateTime={item.date}>{t.dated(item.date)}</time>
                          </p>
                          <p className="mt-1 text-paper/75">{item.reason}</p>
                          <CorrectionContext
                            t={t}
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
                            lang={t.lang}
                          />
                        </div>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-2 text-sm text-paper/75">{t("Ingen rettelser venter.")}</p>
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
                  {t("Mangler og fejl")}
                </h2>
                {openReports.length > 0 && (
                  <p className="mt-1 max-w-2xl text-sm text-paper/75">
                    {t("Hvad medarbejderne melder mangler eller er i stykker. Afdelingens ledere ser det samme i stempeluret og kan svare.")}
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
                            {item.department
                              ? `${t.lang === "fa" ? "، " : ", "}${item.department}`
                              : ""}
                            {": "}
                            {t(REPORT_KIND_LABEL.da[item.kind])}
                            <span
                              className={`ms-2 inline-flex rounded-full px-2 py-0.5 text-[13px] font-semibold ${
                                item.status === "new"
                                  ? "bg-brand-600 text-white"
                                  : "bg-amber-400/15 text-amber-100"
                              }`}
                            >
                              {/* From the manager's side a new report is new,
                                  not "Sendt" as the employee reads it. */}
                              {item.status === "new" ? t("Ny") : t(REPORT_STATUS_LABEL.da[item.status])}
                            </span>
                          </p>
                          <p className="mt-1 whitespace-pre-line break-words">{item.body}</p>
                          <p className="mt-1 text-[13px] text-paper/75">
                            {t("{date} kl. {time}.", {
                              date: t.date(localDate(item.created_at)),
                              time: t.d(localTime(item.created_at)),
                            })}{" "}
                            {leadersFor(item.staff_id, "reports").length > 0 &&
                              t("{names} kan også svare, som leder.", {
                                names: t.list(leadersFor(item.staff_id, "reports")),
                              })}
                          </p>
                          {item.reply && (
                            <p className="mt-1 text-paper/85">
                              {t("Svar:")} {item.reply}
                            </p>
                          )}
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
                              {t("Svar til medarbejderen (valgfrit)")}
                            </label>
                            <input
                              id={`report-${item.id}`}
                              name="reply"
                              maxLength={300}
                              className={`${INPUT} min-w-0 basis-full sm:basis-48 sm:flex-1`}
                            />
                            {item.status === "new" && (
                              <button name="status" value="working" className={BUTTON}>
                                {t("Sæt i gang")}
                              </button>
                            )}
                            <button name="status" value="done" className={PRIMARY_BUTTON}>
                              {t("Klaret")}
                            </button>
                          </form>
                        </div>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-2 text-sm text-paper/75">{t("Ingen mangler eller fejl er meldt.")}</p>
                )}
                {reports.some((item) => item.status === "done") && (
                  <details className="mt-3">
                    <summary
                      className={`${BUTTON} cursor-pointer list-none [&::-webkit-details-marker]:hidden`}
                    >
                      {t("Klaret de sidste 30 dage")}
                    </summary>
                    <ul className="mt-2 space-y-1 text-sm">
                      {reports
                        .filter((item) => item.status === "done")
                        .map((item) => (
                          <li key={item.id} className="text-paper/85">
                            <span className="font-semibold text-paper">{item.name}</span>
                            {": "}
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
                  {t("Vagtbytte")}
                </h2>
                {swapsWaiting.length > 0 && (
                  <p className="mt-1 max-w-2xl text-sm text-paper/75">
                    {t("Et bytte kommer her, når kollegaen har sagt ja. Godkender du, flyttes vagterne med det samme, og begge får besked.")}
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
                            {rich(
                              swap.to_date
                                ? t("{from} bytter sin vagt {when} med {to} for vagten {other}. Begge har sagt ja.")
                                : t("{from} giver sin vagt {when} til {to}. Begge har sagt ja."),
                              {
                                from: <span className="font-semibold">{swap.from_name}</span>,
                                to: <span className="font-semibold">{swap.to_name}</span>,
                                when: (
                                  <span className="tabular-nums">
                                    {t.day(swap.from_date)} {t.date(swap.from_date)}{" "}
                                    {t.d(`${swap.from_start}–${swap.from_end}`)}
                                  </span>
                                ),
                                other: swap.to_date ? (
                                  <span className="tabular-nums">
                                    {t.day(swap.to_date)} {t.date(swap.to_date)}{" "}
                                    {t.d(`${swap.to_start}–${swap.to_end}`)}
                                  </span>
                                ) : null,
                              },
                            )}
                          </p>
                          {swap.note && <p className="mt-1 text-paper/75">“{swap.note}”</p>}
                          <form
                            method="post"
                            action="/api/admin/medarbejdere/swap"
                            className="mt-2 flex flex-wrap gap-2"
                          >
                            <input type="hidden" name="id" value={swap.id} />
                            <button name="op" value="approve" className={PRIMARY_BUTTON}>
                              {t("Godkend")}
                            </button>
                            <button name="op" value="reject" className={BUTTON}>
                              {t("Afvis")}
                            </button>
                          </form>
                        </div>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-3 text-sm text-paper/75">{t("Ingen vagtbytter venter på dig.")}</p>
                )}
                {swaps.some((swap) => swap.status !== "accepted") && (
                  <details className="mt-3">
                    <summary className="inline-flex min-h-[44px] cursor-pointer items-center text-sm text-brand-200 hover:text-paper">
                      {t("Seneste vagtbytter")}
                    </summary>
                    <ul className="mt-1 divide-y divide-white/10 text-sm">
                      {swaps
                        .filter((swap) => swap.status !== "accepted")
                        .map((swap) => (
                          <li key={swap.id} className="flex flex-wrap justify-between gap-2 py-2">
                            <span>
                              {t("{from} til {to}, {when}", {
                                from: swap.from_name,
                                to: swap.to_name,
                                when: `${t.day(swap.from_date)} ${t.date(swap.from_date)}`,
                              })}
                            </span>
                            <span className="text-paper/75">{t(SWAP_STATUS[swap.status])}</span>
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
                  {t("Ledige vagter")}
                </h2>
                {openAsked.length > 0 && (
                  <p className="mt-1 max-w-2xl text-sm text-paper/75">
                    {t("En medarbejder har bedt om en ledig vagt. Godkender du, kommer den i medarbejderens vagtplan med det samme; er den frigivet af en kollega, går den fra kollegaen.")}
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
                            {rich(
                              item.owner_name
                                ? t("{who} beder om vagten {when}, frigivet af {owner}.")
                                : t("{who} beder om vagten {when}."),
                              {
                                who: <span className="font-semibold">{item.requester_name}</span>,
                                owner: item.owner_name,
                                when: (
                                  <span className="tabular-nums">
                                    {t.day(item.date)} {t.date(item.date)}{" "}
                                    {t.d(`${item.start}–${item.end}`)}
                                  </span>
                                ),
                              },
                            )}
                          </p>
                          {item.note && <p className="mt-1 text-paper/75">“{item.note}”</p>}
                          <form
                            method="post"
                            action="/api/admin/medarbejdere/open"
                            className="mt-2 flex flex-wrap gap-2"
                          >
                            <input type="hidden" name="id" value={item.id} />
                            <button name="op" value="approve" className={PRIMARY_BUTTON}>
                              {t("Godkend")}
                            </button>
                            <button name="op" value="reject" className={BUTTON}>
                              {t("Afvis")}
                            </button>
                          </form>
                        </div>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-3 text-sm text-paper/75">
                    {t("Ingen beder om en ledig vagt lige nu. Læg en op i vagtplanens øverste række.")}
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
                  {t("Fravær de næste 30 dage")}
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
                          {item.kind === "syg" || item.kind === "barn_syg"
                            ? t("{kind} (meldt)", { kind: t(ABSENCE_LABEL.da[item.kind]) })
                            : t("{kind} (godkendt)", { kind: t(ABSENCE_LABEL.da[item.kind]) })}
                          {t.lang === "fa" ? "، " : ", "}
                          {item.from_date === item.to_date
                            ? t.date(item.from_date)
                            : `${t.date(item.from_date)} – ${t.date(item.to_date)}`}
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-2 text-sm text-paper/75">{t("Intet planlagt fravær.")}</p>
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
              {t("Ledere og rettigheder")}
            </h2>
            <p className="mt-1 max-w-2xl text-sm text-paper/75">
              {t("En leder er en medarbejder, der logger ind i stempeluret med sit eget nummer og sin PIN-kode og får de rettigheder, du sætter hak ved, for de afdelinger, du vælger. Løn, panelet og lederens egne anmodninger er altid dine.")}
            </p>
          </div>

          {departments.length === 0 ? (
            <p className={`${CARD} p-5 text-sm text-paper/75`}>
              {rich(t("En leder leder en afdeling. Opret først en afdeling under {link}."), {
                link: (
                  <Link href={href("afdelinger")} className="font-semibold text-brand-200 underline">
                    {t("Afdelinger")}
                  </Link>
                ),
              })}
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
                            <LeaderCrown label={t("Leder")} />
                          </Link>
                          <p className="text-sm text-paper/75">
                            {t("Leder af {departments}", {
                              departments: t.list(leader.departments.map((item) => item.name)),
                            })}
                          </p>
                        </div>
                      </div>
                      {/* Rights as a list, not pills that look tappable
                          (14 December 2026). */}
                      <ul
                        className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-paper/85"
                        aria-label={t("Rettigheder")}
                      >
                        {LEADER_RIGHTS.filter((right) => leader.rights[right]).map((right) => (
                          <li key={right} className="inline-flex items-center gap-1.5">
                            <CheckIcon className="h-3.5 w-3.5 flex-none text-emerald-300" />
                            {t(RIGHT_COPY[right].label)}
                          </li>
                        ))}
                        {!LEADER_RIGHTS.some((right) => leader.rights[right]) && (
                          <li className="text-sm text-paper/75">
                            {t("Ingen rettigheder: ser kun dagens hold.")}
                          </li>
                        )}
                      </ul>
                      <details className="group mt-3">
                        <summary className={`${FILTER_SUMMARY} w-fit`}>
                          {t("Ret leder og rettigheder")}
                          <ChevronDownIcon className={FILTER_CHEVRON} />
                        </summary>
                        <LeaderForm
                          t={t}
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
                          label={t("Fjern som leder")}
                          action="/api/admin/medarbejdere/leader"
                          fields={{ op: "remove", staff: leader.id }}
                          note={t("Din afdeling forsvinder fra lederens stempelur med det samme. Rettighederne glemmes.")}
                          tick={t("{name} er ikke længere leder", { name: leader.name })}
                          tone="quiet"
                        />
                      </div>
                    </li>
                  ))}
                </ul>
              )}

              <div id="ny-leder" className={`${CARD} scroll-mt-24 p-5`}>
                <h3 className="font-semibold">{t("Ny leder")}</h3>
                <p className="mt-1 max-w-2xl text-sm text-paper/75">
                  {t("Vælg en medarbejder, de afdelinger vedkommende skal lede, og hvad vedkommende må. De tre første er, hvad en leder kunne før rettighederne.")}
                </p>
                {active.some((person) => !leaders.some((leader) => leader.id === person.id)) ? (
                  <LeaderForm
                    t={t}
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
                    {t("Alle aktive medarbejdere er ledere. Opret en ny medarbejder først.")}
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
            {t("Afdelinger")}
          </h2>
          <p className="mt-1 max-w-2xl text-sm text-paper/75">
            {t("Grupper medarbejderne, som virksomheden er delt op, fx klargøring, lager og salg. En leder ser sin afdeling i stempeluret: hvem der er inde, anmodninger at svare på, og mangler og fejl.")}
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
                      <span className="ms-2 text-sm font-normal text-paper/75">
                        {t.n("{n} aktiv", "{n} aktive", department.members)}
                        {department.former
                          ? `${t.lang === "fa" ? "، " : ", "}${t.n("{n} fratrådt", "{n} fratrådte", department.former)}`
                          : ""}
                      </span>
                    </h3>
                    <div className="flex flex-nowrap items-start gap-2">
                      <details className="group">
                        <summary
                          className={`${BUTTON} cursor-pointer list-none group-open:border-brand-300 [&::-webkit-details-marker]:hidden`}
                        >
                          {t("Omdøb")}
                        </summary>
                        <form
                          method="post"
                          action="/api/admin/medarbejdere/department"
                          className={`${CARD} mt-2 flex w-full max-w-sm flex-wrap items-end gap-2 p-4`}
                        >
                          <input type="hidden" name="department" value={department.id} />
                          <div className="min-w-0 flex-1">
                            <label className={EYEBROW} htmlFor={`dep-${department.id}`}>
                              {t("Nyt navn")}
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
                            {t("Gem navnet")}
                          </button>
                        </form>
                      </details>
                      {/* No dead button (14 December 2026): a department
                          with people in it cannot be deleted, and the row
                          only offers what can be done. */}
                      {department.members + department.former === 0 && (
                        <Confirm
                          label={t("Slet")}
                          action="/api/admin/medarbejdere/department"
                          fields={{ op: "delete", department: department.id }}
                          tick={t("Slet afdelingen {name}", { name: department.name })}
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
                      <legend className="text-sm text-paper/75">{t("Bemanding pr. dag")}</legend>
                      <div className="mt-1 grid grid-cols-7 gap-1.5 sm:max-w-md">
                        {WEEKDAY_KEYS.map((day) => (
                          <label
                            key={day}
                            className="grid gap-0.5 text-center text-[13px] text-paper/75"
                          >
                            {t.day(DAY_DATE[Number(day) % 7])}
                            <input
                              form="staffing-all"
                              name={`need_${department.id}_${day}`}
                              /* Persian digits need a text field: a number
                                 field holds only Latin ones. The server
                                 reads both (numberField). */
                              type={t.lang === "fa" ? "text" : "number"}
                              inputMode="numeric"
                              maxLength={2}
                              min={0}
                              max={99}
                              defaultValue={t.input(department.staffing[day] ?? 0)}
                              aria-label={`${department.name}${t.lang === "fa" ? "، " : ", "}${t.day(DAY_DATE[Number(day) % 7])}`}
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
                            <LeaderCrown label={t("Leder")} />
                            <span className="font-semibold text-paper">{leader.name}</span>
                          </span>
                        ))
                      ) : (
                        <span>{t("Ingen leder endnu.")}</span>
                      )}
                      <Link
                        href={`${href("ledere")}#ny-leder`}
                        className="inline-flex min-h-11 items-center font-semibold text-brand-200 hover:text-paper"
                      >
                        {department.leaders.length ? t("Ret ledere og rettigheder") : t("Vælg en leder")}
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
                {t("Gem bemanding")}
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
                {t("Ny afdeling")}
              </label>
              <input
                id="new-department"
                name="name"
                required
                maxLength={60}
                className={`${INPUT} mt-1 block w-full`}
              />
            </div>
            <button className={PRIMARY_BUTTON}>{t("Opret afdeling")}</button>
          </form>
        </section>
      )}

      {view === "stempelure" && (
        /* Reminders on a schedule (11 December 2026): before a shift, when
           nobody has clocked in for one, and when a clock-out is forgotten.
           Push to the employee's phone; the leaders hear who has not come in. */
        <section id="paamindelser" aria-labelledby="reminders-title" className={`${CARD} p-5`}>
          <h2 id="reminders-title" className="font-semibold">
            {t("Påmindelser og varsel")}
          </h2>
          <p className="mt-1 max-w-2xl text-sm text-paper/75">
            {t("Stempeluret sender dem selv som besked til medarbejderens telefon. Afdelingens ledere får besked, når nogen ikke er stemplet ind til en vagt.")}
          </p>
          {/* Whether the sweep runs, said first and once (13 December 2026):
              it stood under the save button, after a second amber line. */}
          <p
            className={`mt-3 text-[13px] ${runHealth === "ok" ? "text-paper/75" : "rounded-lg bg-amber-400/[0.08] p-3 text-amber-200"}`}
            data-reminder-last-run={runHealth}
          >
            {reminders.lastRun
              ? t("Senest kørt {date} kl. {time}", {
                  date: t.date(localDate(reminders.lastRun)),
                  time: t.d(localTime(reminders.lastRun)),
                })
              : t("Har ikke kørt endnu")}
            {runHealth !== "ok" &&
              `. ${t("Den skal køre hvert 20. minut fra kl. 4.00 til 23.40 (om sommeren 5.00 til 0.40), og indtil den gør, sendes ingen påmindelser.")}`}
          </p>
          <form
            method="post"
            action="/api/admin/medarbejdere/reminders"
            className="mt-4 grid max-w-2xl gap-3"
            data-reminder-settings
          >
            <div>
              <label htmlFor="reminder-lead" className={EYEBROW}>
                {t("Påmind om vagten")}
              </label>
              <select
                id="reminder-lead"
                name="lead"
                defaultValue={String(reminders.leadMinutes)}
                className={`${INPUT} mt-1 block w-full sm:w-64`}
              >
                <option value="0">{t("Ikke")}</option>
                <option value="30">{t("{n} minutter før", { n: 30 })}</option>
                <option value="60">{t.n("{n} time før", "{n} timer før", 1)}</option>
                <option value="120">{t.n("{n} time før", "{n} timer før", 2)}</option>
              </select>
            </div>
            <div>
              <label htmlFor="plan-notice" className={EYEBROW}>
                {t("Varsel for vagtplanen")}
              </label>
              <select
                id="plan-notice"
                name="notice"
                defaultValue={String(reminders.noticeDays)}
                className={`${INPUT} mt-1 block w-full sm:w-64`}
              >
                <option value="0">{t("Intet")}</option>
                {[1, 2, 3, 4].map((weeks) => (
                  <option key={weeks} value={weeks * 7}>
                    {t.n("{n} uge", "{n} uger", weeks)}
                  </option>
                ))}
              </select>
              <p className="mt-1 text-[13px] text-paper/75">
                {t("Vagtplanen siger til, når en ændring sendes med kortere varsel, end overenskomsten kræver. Den sendes alligevel.")}
              </p>
            </div>
            {(
              [
                [
                  "not_in",
                  reminders.notIn,
                  t("Sig til, når nogen ikke er stemplet ind {n} minutter efter vagtens start", {
                    n: NOT_IN_AFTER_MINUTES,
                  }),
                ],
                [
                  "not_out",
                  reminders.notOut,
                  t("Mind om udstempling {n} minutter efter vagtens slut, eller {hours} timer efter indstempling uden vagt", {
                    n: NOT_OUT_AFTER_MINUTES,
                    hours: NOT_OUT_WITHOUT_PLAN_HOURS,
                  }),
                ],
                [
                  "manager",
                  reminders.manager,
                  t("Send mig også en e-mail, når nogen ikke er stemplet ind"),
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
                  ? t("Beskeder til telefonen er ikke sat op på serveren, så ingen påmindelser kan sendes.")
                  : reminders.push.active === 0
                    ? t("Ingen aktive medarbejdere endnu.")
                    : reminders.push.on === reminders.push.active
                      ? t("Alle {n} medarbejdere har slået beskeder til på telefonen.", {
                          n: reminders.push.active,
                        })
                      : t("{on} af {all} medarbejdere har slået beskeder til på telefonen. De andre får ingen påmindelser, før de slår dem til under Mig.", {
                          on: reminders.push.on,
                          all: reminders.push.active,
                        })}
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
                      {t("Bed dem om det i et firmanyt")}
                    </Link>
                  )}
              </div>
            )}
            <div>
              <button className={PRIMARY_BUTTON}>{t("Gem påmindelserne")}</button>
            </div>
          </form>
        </section>
      )}
      {view === "stempelure" && (
        <section id="terminaler" aria-labelledby="terminal-title" className={`${CARD} p-5`}>
          <h2 id="terminal-title" className="font-semibold">
            {t("Kontorets stempelur")}
          </h2>
          <p className="mt-1 max-w-2xl text-sm text-paper/75">
            {t("Åbn panelet på den tablet, der skal hænge på kontoret, og tryk på knappen her. Tabletten bliver et stempelur, hvor medarbejderne trykker på deres navn og taster deres PIN-kode, og panelet bliver logget ud på den.")}
          </p>
          <form
            method="post"
            action="/api/admin/medarbejdere/terminal"
            className="mt-3 flex flex-wrap items-end gap-2"
          >
            <input type="hidden" name="op" value="create" />
            <div>
              <label htmlFor="terminal-label" className={EYEBROW}>
                {t("Navn på enheden")}
              </label>
              <input
                id="terminal-label"
                name="label"
                maxLength={60}
                defaultValue={t("Kontoret|enhed")}
                className={`${INPUT} mt-1 block`}
              />
            </div>
            <button className={PRIMARY_BUTTON}>{t("Brug denne enhed som stempelur")}</button>
          </form>
          {terminals.length > 0 && (
            <ul className="mt-4 divide-y divide-white/10 text-sm">
              {terminals.map((terminal) => (
                <li
                  key={terminal.id}
                  className="flex flex-wrap items-center justify-between gap-2 py-2"
                >
                  <span>
                    <span className="font-semibold">{t.deviceName(terminal.label)}</span>{" "}
                    <span className="text-paper/70">
                      {terminal.revoked_at
                        ? t("fjernet")
                        : terminal.last_used_at
                          ? t("sidst brugt {date} kl. {time}", {
                              date: t.date(localDate(terminal.last_used_at)),
                              time: t.d(localTime(terminal.last_used_at)),
                            })
                          : t("ikke brugt endnu")}
                    </span>
                  </span>
                  {!terminal.revoked_at && (
                    <form method="post" action="/api/admin/medarbejdere/terminal">
                      <input type="hidden" name="op" value="revoke" />
                      <input type="hidden" name="terminal" value={terminal.id} />
                      <button className={BUTTON}>{t("Fjern")}</button>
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
            {t("Løn-eksport")}
          </h2>
          <p className="mt-1 max-w-2xl text-sm text-paper/75">
            {t("Et regneark pr. måned med afdeling, arbejdstimer, normtid, over-/undertid, pauser og fravær. Semikolon og decimalkomma, så det åbner direkte i dansk Excel.")}
            {t.lang !== "da" && ` ${t("Filen er på dansk, som lønsystemerne læser den.")}`}
          </p>
          <form
            method="get"
            action="/api/admin/medarbejdere/export"
            className="mt-3 flex flex-wrap items-end gap-2"
          >
            <div>
              <label htmlFor="export-month" className={EYEBROW}>
                {t("Måned")}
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
                  {t("Afdeling")}
                </label>
                <select
                  id="export-department"
                  name="afdeling"
                  defaultValue=""
                  className={`${INPUT} mt-1 block`}
                >
                  <option value="">{t("Alle")}</option>
                  {departments.map((department) => (
                    <option key={department.id} value={department.id}>
                      {department.name}
                    </option>
                  ))}
                  <option value="ingen">{t("Uden afdeling")}</option>
                </select>
              </div>
            )}
            <button name="type" value="summary" className={PRIMARY_BUTTON}>
              {t("Hent oversigt")}
            </button>
            <button name="type" value="days" className={BUTTON}>
              {t("Hent dag for dag")}
            </button>
          </form>
          {/* Payroll reads a month that is over and approved (13 December
              2026: the form opened on the running month, whose hours still
              move, and said nothing of whether it was approved). */}
          <p
            className="mt-2 text-[13px] text-paper/75"
            data-export-locked={payrollLocked ? "yes" : "no"}
          >
            {payrollLocked
              ? t("{month} er godkendt og låst: tallene ændrer sig ikke.", {
                  month: upper(t.month(payrollMonth)),
                })
              : t("{month} er ikke godkendt endnu: tallene kan stadig ændre sig. Godkend den herunder, før den sendes til løn.", {
                  month: upper(t.month(payrollMonth)),
                })}
          </p>
          {exportPreview && <ExportPreview t={t} preview={exportPreview} />}
        </section>
      )}

      {view === "eksport" && (
        <section id="laas" aria-labelledby="lock-title" className={`${CARD} p-5`}>
          <h2 id="lock-title" className="font-semibold">
            {t("Godkend måneden til løn")}
          </h2>
          <p className="mt-1 max-w-2xl text-sm text-paper/75">
            {t("En godkendt måned er låst: ingen rettelse, intet fravær og ingen anmodning kan ændre den, før den åbnes igen med en begrundelse. Kun en måned, der er slut, kan godkendes.")}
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
                    <span className="font-semibold">{upper(t.month(month))}</span>
                    <span className="ms-2 text-paper/75">
                      {lock
                        ? t("Godkendt {date}", { date: t.date(localDate(lock.locked_at)) })
                        : t("Ikke godkendt")}
                    </span>
                  </span>
                  {lock ? (
                    <details>
                      <summary className={`${BUTTON} cursor-pointer list-none`}>{t("Åbn igen")}</summary>
                      <form
                        method="post"
                        action="/api/admin/medarbejdere/lock"
                        className="mt-2 flex flex-wrap items-center gap-2"
                      >
                        <input type="hidden" name="month" value={month} />
                        <label className="sr-only" htmlFor={`unlock-${month}`}>
                          {t("Begrundelse")}
                        </label>
                        <input
                          id={`unlock-${month}`}
                          name="reason"
                          required
                          minLength={3}
                          maxLength={300}
                          placeholder={t("Begrundelse")}
                          className={`${INPUT} placeholder:text-paper/65`}
                        />
                        <button name="op" value="unlock" className={BUTTON}>
                          {t("Åbn måneden")}
                        </button>
                      </form>
                    </details>
                  ) : openInMonth(month) ? (
                    <Link
                      href={href("fravaer")}
                      className="inline-flex min-h-11 items-center text-sm font-semibold text-amber-200 hover:text-paper"
                      data-lock-blocked={openInMonth(month)}
                    >
                      {t.n("{n} anmodning venter", "{n} anmodninger venter", openInMonth(month))}
                    </Link>
                  ) : (
                    <Confirm
                      label={t("Godkend og lås")}
                      action="/api/admin/medarbejdere/lock"
                      fields={{ month, op: "lock" }}
                      tick={t("Timerne for {month} er tjekket", { month: t.month(month) })}
                      note={t("Ingen rettelse, intet fravær og ingen anmodning kan derefter ændre måneden, før den åbnes igen med en begrundelse.")}
                    />
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
    </PanelFrame>
  );
}
