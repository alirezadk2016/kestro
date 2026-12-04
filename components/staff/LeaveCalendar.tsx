"use client";

import { useState } from "react";

import { STAFF_COPY, type StaffLang } from "@/lib/staff-copy";
import { Icon } from "./look";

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
       44px fit across a 390px screen. A blue bar with the month and its
       arrows, the weekdays on a white strip, the days on hairlines: the
       month calendar of the staff apps the owner showed, in Kestro blue. */
    <div
      className="-mx-5 overflow-hidden bg-white sm:mx-0 sm:rounded-2xl sm:ring-1 sm:ring-ink-200"
      data-leave-calendar
    >
      <div className="bg-brand-600 px-2 pb-2 pt-1.5 text-white">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            className="grid h-11 w-11 place-items-center rounded-full transition hover:bg-white/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white disabled:opacity-40"
            disabled={index === 0}
            onClick={() => setIndex((value) => Math.max(0, value - 1))}
          >
            <Icon name="chevron" className="h-6 w-6 rotate-180" />
            <span className="sr-only">{t.calPrev}</span>
          </button>
          <p
            className="min-w-0 whitespace-nowrap text-center font-display text-lg font-extrabold"
            aria-live="polite"
            data-calendar-month
          >
            {month.label}
          </p>
          <button
            type="button"
            className="grid h-11 w-11 place-items-center rounded-full transition hover:bg-white/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white disabled:opacity-40"
            disabled={index >= months.length - 1}
            onClick={() => setIndex((value) => Math.min(months.length - 1, value + 1))}
            data-calendar-next
          >
            <Icon name="chevron" className="h-6 w-6" />
            <span className="sr-only">{t.calNext}</span>
          </button>
        </div>
        <div
          className="mt-1.5 grid grid-cols-7 rounded-full bg-white py-2 text-center text-xs font-bold text-ink-900"
          aria-hidden="true"
        >
          {t.calWeekdays.map((name) => (
            <span key={name}>{name}</span>
          ))}
        </div>
      </div>
      <div
        className="grid grid-cols-7 gap-px border-b border-ink-200 bg-ink-200"
        role="group"
        aria-label={month.label}
      >
        {Array.from({ length: lead }, (_, blank) => (
          <span key={`blank-${blank}`} aria-hidden="true" className="bg-white" />
        ))}
        {month.days.map((day) => {
          const picked = Boolean(from) && day.date >= from && day.date <= end;
          const sick = day.absence && SICK.has(day.absence.kind);
          const surface = picked
            ? "bg-brand-600"
            : day.absence?.status === "approved"
              ? sick
                ? "bg-rose-100"
                : "bg-emerald-100"
              : day.absence
                ? "bg-amber-50 ring-1 ring-inset ring-amber-300"
                : "bg-white hover:bg-brand-50";
          /* One text colour per day, so a holiday's amber is not lost to the default. */
          const ink = picked
            ? "text-white"
            : day.holiday
              ? "font-semibold text-amber-800"
              : "text-ink-900";
          return (
            <button
              key={day.date}
              type="button"
              onClick={() => onPick(day.date)}
              aria-pressed={picked}
              aria-label={day.label}
              title={day.holiday ?? undefined}
              className={`relative flex h-12 min-w-0 flex-col items-center justify-center text-[15px] tabular-nums transition-colors focus-visible:z-10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-500 ${surface} ${ink}`}
              data-cal-day={day.date}
              data-absence={day.absence?.status}
            >
              <span
                className={`grid h-9 w-9 place-items-center rounded-full ${
                  day.date === today && !picked ? "font-extrabold ring-2 ring-brand-600" : ""
                }`}
              >
                {Number(day.date.slice(8))}
              </span>
              {day.shift && (
                <span
                  aria-hidden="true"
                  className={`absolute bottom-1 right-1.5 h-2 w-2 rounded-full ${picked ? "bg-white" : "bg-sky-400"}`}
                />
              )}
            </button>
          );
        })}
        {/* White to the end of the last week, so the grid closes as a block. */}
        {Array.from({ length: (7 - ((lead + month.days.length) % 7)) % 7 }, (_, blank) => (
          <span key={`tail-${blank}`} aria-hidden="true" className="bg-white" />
        ))}
      </div>
      <ul className="flex flex-wrap gap-x-4 gap-y-1.5 px-3 py-3 text-xs text-ink-700">
        <li className="flex items-center gap-1.5">
          <span
            aria-hidden="true"
            className="h-3 w-3 rounded bg-emerald-100 ring-1 ring-emerald-300"
          />
          {t.calApproved}
        </li>
        <li className="flex items-center gap-1.5">
          <span aria-hidden="true" className="h-3 w-3 rounded bg-rose-100 ring-1 ring-rose-300" />
          {t.calSick}
        </li>
        <li className="flex items-center gap-1.5">
          <span
            aria-hidden="true"
            className="h-3 w-3 rounded bg-amber-50 ring-1 ring-inset ring-amber-300"
          />
          {t.calRequested}
        </li>
        <li className="flex items-center gap-1.5">
          <span aria-hidden="true" className="h-2 w-2 rounded-full bg-sky-400" />
          {t.calShift}
        </li>
        <li className="flex items-center gap-1.5">
          <span aria-hidden="true" className="font-semibold text-amber-800">
            24
          </span>
          {t.calHoliday}
        </li>
      </ul>
    </div>
  );
}
