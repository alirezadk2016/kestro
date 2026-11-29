import type { Metadata } from "next";
import { cookies } from "next/headers";

import StaffClock, { type StaffView } from "@/components/staff/StaffClock";
import StaffLogin from "@/components/staff/StaffLogin";
import {
  ABSENCE_LABEL,
  FLAG_LABEL,
  STAFF_LANG_COOKIE,
  longDate,
  monthName,
  shortDate,
  staffLang,
} from "@/lib/staff-copy";
import { myRecord } from "@/lib/staff-db";
import {
  addDays,
  allowedActions,
  buildShifts,
  isMonth,
  isoWeek,
  localDate,
  localTime,
  WEEKDAY_KEYS,
  monthDays,
  planFor,
  planMinutes,
  summarize,
  weekStart,
  weekday,
} from "@/lib/staff-time";

export const metadata: Metadata = {
  title: "Kestro stempelur",
  robots: { index: false, follow: false, nocache: true },
};
export const dynamic = "force-dynamic";

/*
 * The employee's clock (28 November 2026).
 *
 * myRecord() is the gate and it is the first thing this page does: it reads
 * the signed cookie, checks the employee is still active and the PIN
 * generation still matches, and returns that employee's own record or
 * nothing. Nothing means the login form. There is no id in the URL to change.
 */
export default async function StaffPage({
  searchParams,
}: {
  searchParams: Promise<{ maaned?: string }>;
}) {
  const record = await myRecord();
  const lang = staffLang((await cookies()).get(STAFF_LANG_COOKIE)?.value);
  if (!record) return <StaffLogin lang={lang} />;

  const { maaned } = await searchParams;
  const now = new Date();
  const today = localDate(now);
  const thisMonth = today.slice(0, 7);
  const firstMonth = record.me.started_on.slice(0, 7);
  const month = isMonth(maaned) && maaned <= thisMonth && maaned >= firstMonth ? maaned : thisMonth;
  const contract = record.me;
  const weekdays =
    lang === "da"
      ? ["søn", "man", "tir", "ons", "tor", "fre", "lør"]
      : ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

  const monday = weekStart(today);
  const week = summarize(monday, addDays(monday, 6), record.events, record.absences, contract, now);
  const days = monthDays(month);
  const monthSummary = summarize(
    days[0],
    days.at(-1) as string,
    record.events,
    record.absences,
    contract,
    now,
  );
  const since = contract.counts_from <= today ? contract.counts_from : today;
  const balance = summarize(
    since,
    today,
    record.events,
    record.absences,
    contract,
    now,
  ).balanceMinutes;
  const todayShifts = buildShifts(record.events, now).filter((shift) => shift.date === today);

  const [y, m] = month.split("-").map(Number);
  const previous = `${m === 1 ? y - 1 : y}-${String(m === 1 ? 12 : m - 1).padStart(2, "0")}`;
  const next = `${m === 12 ? y + 1 : y}-${String(m === 12 ? 1 : m + 1).padStart(2, "0")}`;

  const plan = planFor(today, contract);
  /* A clock-out forgotten in the last two weeks, said on the clock itself:
     in the history it was a flag a month down the page, and the employee
     whose pay it changes never saw it. */
  const missingEnd = summarize(
    addDays(today, -14),
    addDays(today, -1),
    record.events,
    record.absences,
    contract,
    now,
  )
    .days.filter((day) => day.flags.includes("missing_end"))
    .map((day) => shortDate(day.date, lang));
  const dayNames =
    lang === "da"
      ? ["Mandag", "Tirsdag", "Onsdag", "Torsdag", "Fredag", "Lørdag", "Søndag"]
      : ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

  const view: StaffView = {
    lang,
    plannedToday: plan ? `${plan.start}–${plan.end}` : null,
    workingHours: {
      kind: contract.employment === "timeloen" ? "hourly" : contract.schedule ? "fixed" : "spread",
      weeklyMinutes: contract.weekly_minutes,
      days: WEEKDAY_KEYS.map((key, index) => {
        const day = contract.schedule?.[key];
        return {
          name: dayNames[index],
          time: day ? `${day.start}–${day.end}` : null,
          minutes: day ? planMinutes(day) : 0,
        };
      }),
    },
    name: record.me.name,
    number: record.me.number,
    username: record.me.username,
    missingEnd,
    serverNow: now.toISOString(),
    todayLabel: longDate(today, lang),
    state: record.state.state,
    sinceTime: record.state.since ? localTime(record.state.since) : null,
    allowed: allowedActions(record.state.state),
    todayWorked: todayShifts.reduce((sum, shift) => sum + shift.workedMinutes, 0),
    todayBreak: todayShifts.reduce((sum, shift) => sum + shift.breakMinutes, 0),
    todayEvents: record.events
      .filter((event) => localDate(event.at) === today)
      .map((event) => ({
        id: event.id,
        kind: event.kind,
        time: localTime(event.at),
        source: event.source,
        note: event.note,
        voided: Boolean(event.voided_at),
        voidedReason: event.voided_reason,
      })),
    week: {
      number: isoWeek(today),
      worked: week.workedMinutes,
      owed: week.owedMinutes,
      balance: week.balanceMinutes,
      days: week.days.map((day) => ({
        date: day.date,
        weekday: weekdays[weekday(day.date)],
        dateLabel: shortDate(day.date, lang),
        worked: day.workedMinutes,
        owed: day.owedMinutes,
        absence: day.absence ? ABSENCE_LABEL[lang][day.absence.kind] : null,
        holiday: day.holiday,
        today: day.date === today,
      })),
    },
    balance,
    absences: record.absences.slice(0, 20).map((item) => ({
      id: item.id,
      kind: item.kind,
      label: ABSENCE_LABEL[lang][item.kind],
      range:
        item.from_date === item.to_date
          ? shortDate(item.from_date, lang)
          : `${shortDate(item.from_date, lang)} – ${shortDate(item.to_date, lang)}`,
      halfDay: item.half_day,
      status: item.status,
      note: item.note,
      decisionNote: item.decision_note,
    })),
    month: {
      key: month,
      label: monthName(month, lang),
      previous: previous >= firstMonth ? previous : null,
      next: next <= thisMonth ? next : null,
      worked: monthSummary.workedMinutes,
      owed: monthSummary.owedMinutes,
      balance: monthSummary.balanceMinutes,
      rows: monthSummary.days
        /* Days that owed nothing and held nothing (an ordinary weekend) are
           left out: on a phone they were half the table. A day with any
           entry stays, even one a manager voided: the employee sees every
           correction, and why. */
        .filter(
          (day) =>
            day.date <= today &&
            (day.shifts.length ||
              day.owedMinutes ||
              day.absence ||
              day.holiday ||
              day.flags.length ||
              record.events.some((event) => localDate(event.at) === day.date)),
        )
        .reverse()
        .map((day) => {
          const touched = record.events.filter(
            (event) =>
              localDate(event.at) === day.date && (event.source === "admin" || event.voided_at),
          );
          return {
            date: day.date,
            label: `${weekdays[weekday(day.date)]} ${shortDate(day.date, lang)}`,
            holiday: day.holiday,
            absence: day.absence ? ABSENCE_LABEL[lang][day.absence.kind] : null,
            in: day.shifts[0] ? localTime(day.shifts[0].start) : null,
            /* A shift still running reads "03:26–nu", not "03:26–?". */
            out: day.shifts.at(-1)?.end
              ? localTime(day.shifts.at(-1)?.end as string)
              : day.shifts.at(-1)?.running
                ? lang === "da"
                  ? "nu"
                  : "now"
                : null,
            breakMinutes: day.breakMinutes,
            worked: day.workedMinutes,
            owed: day.owedMinutes,
            balance: day.balanceMinutes,
            flags: day.flags.map((flag) => FLAG_LABEL[lang][flag]),
            corrections: touched.map((event) => ({
              time: localTime(event.at),
              kind: event.kind,
              voided: Boolean(event.voided_at),
              reason: event.voided_at ? event.voided_reason : event.note,
            })),
          };
        }),
    },
  };

  return <StaffClock view={view} />;
}
