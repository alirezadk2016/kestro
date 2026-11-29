"use client";

import { useState } from "react";

import { STAFF_COPY, type StaffLang } from "@/lib/staff-copy";
import { smallButton } from "./ui";

export type CalendarDay = {
  date: string;
  /** Leave or sickness on the day, approved or asked for. */
  absence: { kind: string; status: "approved" | "requested" } | null;
  holiday: string | null;
  /** The employee's planned shift, "08:00–16:00". */
  shift: string | null;
  /** The whole day as a screen reader says it. */
  label: string;
};

export type CalendarMonth = { key: string; label: string; days: CalendarDay[] };

const SICK = new Set(["syg", "barn_syg"]);

/*
 * A month at a glance for leave (29 November 2026, after the owner showed two
 * planning apps): the shifts, the public holidays and the leave already
 * approved or asked for. Tapping the first and the last day fills the
 * request form beside it; the form stays the one way to ask.
 */
export default function LeaveCalendar({
  lang,
  months,
  today,
  from,
  to,
  onPick,
}: {
  lang: StaffLang;
  months: CalendarMonth[];
  today: string;
  from: string;
  to: string;
  onPick: (date: string) => void;
}) {
  const t = STAFF_COPY[lang];
  const [index, setIndex] = useState(0);
  const month = months[index] ?? months[0];
  if (!month) return null;
  const [y, m] = month.key.split("-").map(Number);
  const lead = (new Date(Date.UTC(y, m - 1, 1)).getUTCDay() + 6) % 7;
  const end = to || from;

  return (
    /* On a phone the calendar runs to the panel's edges, so seven days of
       44px fit across a 390px screen; from sm it is a panel of its own. */
    <div
      className="-mx-5 bg-white/[0.03] px-2 py-3 sm:mx-0 sm:rounded-xl sm:p-3 sm:ring-1 sm:ring-white/10"
      data-leave-calendar
    >
      <div className="flex items-center justify-between gap-2 px-1 sm:px-0">
        <button
          type="button"
          className={smallButton}
          disabled={index === 0}
          onClick={() => setIndex((value) => Math.max(0, value - 1))}
        >
          {t.calPrev}
        </button>
        <p
          className="min-w-0 whitespace-nowrap text-center font-semibold text-paper"
          aria-live="polite"
          data-calendar-month
        >
          {month.label}
        </p>
        <button
          type="button"
          className={smallButton}
          disabled={index >= months.length - 1}
          onClick={() => setIndex((value) => Math.min(months.length - 1, value + 1))}
          data-calendar-next
        >
          {t.calNext}
        </button>
      </div>
      <div
        className="mt-3 grid grid-cols-7 gap-1 text-center text-xs text-paper/75"
        aria-hidden="true"
      >
        {t.calWeekdays.map((name) => (
          <span key={name}>{name}</span>
        ))}
      </div>
      <div className="mt-1 grid grid-cols-7 gap-1" role="group" aria-label={month.label}>
        {Array.from({ length: lead }, (_, blank) => (
          <span key={`blank-${blank}`} aria-hidden="true" />
        ))}
        {month.days.map((day) => {
          const picked = Boolean(from) && day.date >= from && day.date <= end;
          const sick = day.absence && SICK.has(day.absence.kind);
          const surface = picked
            ? "bg-brand-600"
            : day.absence?.status === "approved"
              ? sick
                ? "bg-rose-400/25"
                : "bg-emerald-400/25"
              : day.absence
                ? "bg-amber-300/10 ring-1 ring-inset ring-amber-300/70"
                : "bg-white/[0.04]";
          /* One text colour per day, so a holiday's amber is not lost to the default. */
          const ink = picked
            ? "text-white"
            : day.holiday
              ? "font-semibold text-amber-200"
              : "text-paper";
          return (
            <button
              key={day.date}
              type="button"
              onClick={() => onPick(day.date)}
              aria-pressed={picked}
              aria-label={day.label}
              title={day.holiday ?? undefined}
              className={`relative flex h-11 min-w-0 flex-col items-center justify-center rounded-lg text-sm tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-300 ${surface} ${ink} ${
                day.date === today ? "font-extrabold underline underline-offset-4" : ""
              }`}
              data-cal-day={day.date}
              data-absence={day.absence?.status}
            >
              {Number(day.date.slice(8))}
              {day.shift && (
                <span
                  aria-hidden="true"
                  className={`absolute bottom-1 h-1 w-1 rounded-full ${picked ? "bg-white" : "bg-brand-300"}`}
                />
              )}
            </button>
          );
        })}
      </div>
      <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-paper/85">
        <li className="flex items-center gap-1.5">
          <span aria-hidden="true" className="h-3 w-3 rounded bg-emerald-400/40" />
          {t.calApproved}
        </li>
        <li className="flex items-center gap-1.5">
          <span aria-hidden="true" className="h-3 w-3 rounded bg-rose-400/40" />
          {t.calSick}
        </li>
        <li className="flex items-center gap-1.5">
          <span
            aria-hidden="true"
            className="h-3 w-3 rounded ring-1 ring-inset ring-amber-300/80"
          />
          {t.calRequested}
        </li>
        <li className="flex items-center gap-1.5">
          <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-brand-300" />
          {t.calShift}
        </li>
        <li className="flex items-center gap-1.5">
          <span aria-hidden="true" className="font-semibold text-amber-200">
            24
          </span>
          {t.calHoliday}
        </li>
      </ul>
    </div>
  );
}
