"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";

import InstallApp from "@/components/InstallApp";
import Logo from "@/components/Logo";
import {
  ABSENCE_LABEL,
  ACTION_LABEL,
  KIND_LABEL,
  SOURCE_LABEL,
  STAFF_COPY,
  STATUS_LABEL,
  type StaffLang,
} from "@/lib/staff-copy";
import { ABSENCE_KINDS, formatMinutes, type EventKind } from "@/lib/staff-time";
import LanguageSwitch from "./LanguageSwitch";
import {
  field,
  fieldLabel,
  post,
  primaryButton,
  quietButton,
  secondaryButton,
  smallButton,
} from "./ui";

export type StaffView = {
  lang: StaffLang;
  plannedToday: string | null;
  workingHours: {
    kind: "fixed" | "spread" | "hourly";
    weeklyMinutes: number;
    days: { name: string; time: string | null; minutes: number }[];
  };
  name: string;
  number: number;
  username: string | null;
  /** Days in the last two weeks with no clock-out, as the employee reads them. */
  missingEnd: string[];
  serverNow: string;
  todayLabel: string;
  state: "out" | "in" | "break";
  sinceTime: string | null;
  allowed: EventKind[];
  todayWorked: number;
  todayBreak: number;
  todayEvents: {
    id: number;
    kind: EventKind;
    time: string;
    source: "phone" | "terminal" | "admin";
    note: string | null;
    voided: boolean;
    voidedReason: string | null;
  }[];
  week: {
    number: number;
    worked: number;
    owed: number;
    balance: number;
    days: {
      date: string;
      weekday: string;
      dateLabel: string;
      worked: number;
      owed: number;
      absence: string | null;
      holiday: string | null;
      today: boolean;
    }[];
  };
  balance: number;
  absences: {
    id: string;
    kind: string;
    label: string;
    range: string;
    halfDay: boolean;
    status: "requested" | "approved" | "rejected";
    note: string | null;
    decisionNote: string | null;
  }[];
  month: {
    key: string;
    label: string;
    previous: string | null;
    next: string | null;
    worked: number;
    owed: number;
    balance: number;
    rows: {
      date: string;
      label: string;
      holiday: string | null;
      absence: string | null;
      in: string | null;
      out: string | null;
      breakMinutes: number;
      worked: number;
      owed: number;
      balance: number;
      flags: string[];
      corrections: { time: string; kind: EventKind; voided: boolean; reason: string | null }[];
    }[];
  };
};

const clockFormat = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Europe/Copenhagen",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
});

/*
 * Four tabs, as a staff app on a phone has them (29 November 2026). The
 * screen was one page of nine sections, three and a half screens long on an
 * iPhone: the clock, then the week, the balance with a paragraph, the working
 * hours, the whole absence form, the whole PIN form, the privacy text and a
 * table wider than the phone. An employee who came to clock out scrolled
 * past all of it to find anything else. Now the clock is the first tab and
 * nothing else is on it but today; the rest is one tap away, in a bar where
 * the thumb is.
 */
const TABS = ["stempl", "timer", "fravaer", "mig"] as const;
type Tab = (typeof TABS)[number];

/* Addresses from before the tabs still land on the right one. */
const HASH_TAB: Record<string, Tab> = {
  stempl: "stempl",
  timer: "timer",
  fravaer: "fravaer",
  mig: "mig",
  history: "timer",
  "history-title": "timer",
  balance: "timer",
  week: "timer",
  absence: "fravaer",
  "absence-title": "fravaer",
  hours: "mig",
  pin: "mig",
};

function TabIcon({ tab }: { tab: Tab }) {
  const props = {
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.5,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true,
    className: "h-6 w-6 flex-none",
  };
  if (tab === "stempl")
    return (
      <svg {...props}>
        <circle cx="12" cy="12" r="8.25" />
        <path d="M12 7.5V12l3 2" />
      </svg>
    );
  if (tab === "timer")
    return (
      <svg {...props}>
        <path d="M4.5 19.5h15" />
        <path d="M7.5 16.5v-4.5M12 16.5V7.5M16.5 16.5v-7" />
      </svg>
    );
  if (tab === "fravaer")
    return (
      <svg {...props}>
        <rect x="4" y="5.5" width="16" height="14" rx="2" />
        <path d="M4 10h16M8.5 3.5v4M15.5 3.5v4" />
      </svg>
    );
  return (
    <svg {...props}>
      <circle cx="12" cy="8.5" r="3.5" />
      <path d="M5 19.5c1.2-3.3 3.8-5 7-5s5.8 1.7 7 5" />
    </svg>
  );
}

function Section({
  id,
  title,
  children,
  lead,
}: {
  id: string;
  title: string;
  lead?: string;
  children: React.ReactNode;
}) {
  return (
    <section aria-labelledby={`${id}-title`} className="plate min-w-0 p-5 sm:p-6">
      <h2
        id={`${id}-title`}
        className="font-display text-lg font-extrabold tracking-tight text-paper"
      >
        {title}
      </h2>
      {lead && <p className="mt-1.5 text-sm leading-[1.6] text-paper/75">{lead}</p>}
      <div className="mt-4">{children}</div>
    </section>
  );
}

/* The first letter only: CSS capitalize also raised the month ("29. Nov."),
   which Danish writes in lower case. */
const upperFirst = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

const signedClass = (minutes: number) =>
  minutes > 0 ? "text-emerald-300" : minutes < 0 ? "text-amber-300" : "text-paper";

/** "den 26. nov. og den 27. nov.": a list as a sentence. */
function daysInWords(days: string[], on: string, and: string): string {
  const words = days.map((day) => `${on} ${day}`);
  return words.length < 2
    ? words.join("")
    : `${words.slice(0, -1).join(", ")} ${and} ${words.at(-1)}`;
}

export default function StaffClock({ view }: { view: StaffView }) {
  const t = STAFF_COPY[view.lang];
  const router = useRouter();
  const offset = useMemo(() => Date.parse(view.serverNow) - Date.now(), [view.serverNow]);
  const [now, setNow] = useState(() => Date.parse(view.serverNow));
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [note, setNote] = useState("");
  const [noteOpen, setNoteOpen] = useState(false);
  const [tab, setTab] = useState<Tab>("stempl");
  const tabButtons = useRef<Partial<Record<Tab, HTMLButtonElement | null>>>({});

  useEffect(() => {
    const tick = () => setNow(Date.now() + offset);
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [offset]);

  useEffect(() => {
    const fromHash = () => {
      const next = HASH_TAB[window.location.hash.slice(1)];
      if (next) setTab(next);
    };
    fromHash();
    window.addEventListener("hashchange", fromHash);
    return () => window.removeEventListener("hashchange", fromHash);
  }, []);

  function choose(next: Tab, focus = false) {
    setTab(next);
    window.history.replaceState(
      window.history.state,
      "",
      `${window.location.pathname}${window.location.search}#${next}`,
    );
    window.scrollTo({ top: 0 });
    if (focus) tabButtons.current[next]?.focus();
  }

  const elapsed = Math.max(0, Math.floor((now - Date.parse(view.serverNow)) / 60_000));
  const workedToday = view.todayWorked + (view.state === "in" ? elapsed : 0);

  async function stamp(kind: EventKind) {
    setBusy(kind);
    setMessage(null);
    const { status, data } = await post("/api/medarbejder/stamp", {
      kind,
      note: note.trim() || null,
    });
    setBusy(null);
    if (status === 401) return router.refresh();
    if (data.ok) {
      setNote("");
      setNoteOpen(false);
      const at =
        typeof data.at === "string" ? clockFormat.format(new Date(data.at)).slice(0, 5) : "";
      setMessage({ ok: true, text: `${KIND_LABEL[view.lang][kind]} ${t.at} ${at}` });
    } else {
      setMessage({ ok: false, text: status === 409 ? t.notAllowed : t.error });
    }
    router.refresh();
  }

  const status =
    view.state === "out"
      ? t.statusOut
      : `${view.state === "in" ? t.statusIn : t.statusBreak} ${view.sinceTime}`;

  return (
    <div className="mx-auto w-full max-w-4xl px-4 pb-32 pt-5 sm:px-6 lg:pb-16">
      <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <span className="inline-flex items-center gap-3">
          <Logo className="h-8 w-auto" idPrefix="staff" />
          <span className="leading-tight">
            <span className="block font-display text-lg font-extrabold tracking-tight">Kestro</span>
            <span className="block text-sm text-paper/75">{t.title}</span>
          </span>
        </span>
        <span className="flex items-center gap-1">
          <LanguageSwitch lang={view.lang} label={t.language} />
          <button
            type="button"
            className={quietButton + " px-2"}
            onClick={async () => {
              await post("/api/medarbejder/logout", {});
              router.refresh();
            }}
          >
            {t.logout}
          </button>
        </span>
      </header>

      {/* At the bottom on a phone, where the thumb is; under the header from lg. */}
      <nav
        aria-label={t.tabsLabel}
        className="fixed inset-x-0 bottom-0 z-30 border-t border-white/10 bg-brand-950/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md lg:static lg:mt-6 lg:rounded-xl lg:border lg:bg-white/[0.03] lg:pb-0 lg:backdrop-blur-none"
      >
        <div role="tablist" aria-label={t.tabsLabel} className="mx-auto grid max-w-md grid-cols-4 lg:max-w-none">
          {TABS.map((id, index) => {
            const selected = tab === id;
            return (
              <button
                key={id}
                ref={(element) => {
                  tabButtons.current[id] = element;
                }}
                type="button"
                role="tab"
                id={`tab-${id}`}
                aria-selected={selected}
                aria-controls={`panel-${id}`}
                tabIndex={selected ? 0 : -1}
                onClick={() => choose(id)}
                onKeyDown={(event) => {
                  const step =
                    event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
                  if (!step) return;
                  event.preventDefault();
                  choose(TABS[(index + step + TABS.length) % TABS.length], true);
                }}
                className={`relative flex min-h-[60px] flex-col items-center justify-center gap-1 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-300 lg:min-h-[52px] lg:flex-row lg:gap-2 lg:text-sm ${
                  selected ? "text-paper" : "text-paper/75 hover:text-paper"
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`absolute inset-x-5 top-0 h-0.5 rounded-full lg:bottom-0 lg:top-auto ${
                    selected ? "bg-brand-400" : "bg-transparent"
                  }`}
                />
                <span className={selected ? "text-brand-300" : ""}>
                  <TabIcon tab={id} />
                </span>
                {t.tabs[id]}
              </button>
            );
          })}
        </div>
      </nav>

      <main id="indhold" className="mt-6">
        <div
          role="tabpanel"
          id="panel-stempl"
          aria-labelledby="tab-stempl"
          hidden={tab !== "stempl"}
        >
          <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-5 lg:grid-cols-2">
            {/* The clock: what the employee came for, first and largest. */}
            <section aria-labelledby="clock-title" className="plate min-w-0 p-5 sm:p-7">
              <h1 id="clock-title" className="text-sm font-semibold text-paper/85">
                {view.name}
                <span className="font-normal text-paper/75">
                  , {view.lang === "da" ? "nr." : "no."} {view.number}
                </span>
              </h1>
              {view.missingEnd.length > 0 && (
                <p
                  className="mt-4 rounded-lg border border-amber-300/30 bg-amber-400/10 px-3 py-2.5 text-sm leading-[1.6] text-amber-100"
                  data-missing-end
                >
                  {t.missingEnd(daysInWords(view.missingEnd, t.on, t.and))}
                </p>
              )}
              <p className="mt-3 font-display text-5xl font-extrabold tabular-nums tracking-tight text-paper sm:text-6xl">
                {clockFormat.format(new Date(now))}
              </p>
              <p className="mt-1 text-sm text-paper/75">
                <span>{upperFirst(view.todayLabel)}</span>
                {view.plannedToday && (
                  <span data-planned-today>
                    {", "}
                    {t.plannedToday.toLowerCase()} {view.plannedToday}
                  </span>
                )}
              </p>
              <p
                className="mt-4 inline-flex items-center gap-2 rounded-full bg-white/[0.06] px-3 py-1.5 text-sm font-semibold text-paper"
                data-staff-state={view.state}
              >
                <span
                  aria-hidden="true"
                  className={`h-2.5 w-2.5 rounded-full ${
                    view.state === "in"
                      ? "bg-emerald-400"
                      : view.state === "break"
                        ? "bg-amber-400"
                        : "bg-white/40"
                  }`}
                />
                {status}
              </p>

              {/* What just happened, said where the eye is: above the buttons
                  that changed, not in small print under a note field. */}
              <div aria-live="polite">
                {message && (
                  <p
                    className={`mt-4 flex items-center gap-2 rounded-lg px-3 py-2.5 text-base font-semibold ${
                      message.ok ? "bg-emerald-400/10 text-emerald-200" : "bg-amber-400/10 text-amber-100"
                    }`}
                    data-stamp-message
                  >
                    {message.ok && (
                      <svg
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth={2}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                        className="h-5 w-5 flex-none"
                      >
                        <path d="M5 12.5l4.5 4.5L19 7.5" />
                      </svg>
                    )}
                    {message.text}
                  </p>
                )}
              </div>

              <div className="mt-5 grid gap-3">
                {view.allowed.map((kind, index) => (
                  <button
                    key={kind}
                    type="button"
                    data-stamp={kind}
                    disabled={busy !== null}
                    onClick={() => stamp(kind)}
                    className={`${index === 0 ? primaryButton : secondaryButton} min-h-[64px] w-full text-lg`}
                  >
                    {ACTION_LABEL[view.lang][kind]}
                  </button>
                ))}
              </div>
              <div className="mt-3">
                {noteOpen ? (
                  <>
                    <label htmlFor="stamp-note" className="text-sm text-paper/75">
                      {t.note}
                    </label>
                    <input
                      id="stamp-note"
                      value={note}
                      maxLength={200}
                      onChange={(event) => setNote(event.target.value)}
                      className={`${field} mt-1.5 min-h-[44px] text-sm`}
                    />
                  </>
                ) : (
                  <button
                    type="button"
                    className={quietButton}
                    onClick={() => setNoteOpen(true)}
                    data-add-note
                  >
                    {t.addNote}
                  </button>
                )}
              </div>
            </section>

            <Section id="today" title={t.today}>
              <dl className="grid grid-cols-2 gap-3">
                <div className="rounded-lg bg-white/[0.04] p-3">
                  <dt className="text-sm text-paper/75">{t.worked}</dt>
                  <dd className="mt-0.5 font-display text-2xl font-extrabold tabular-nums">
                    {formatMinutes(workedToday)}
                  </dd>
                </div>
                <div className="rounded-lg bg-white/[0.04] p-3">
                  <dt className="text-sm text-paper/75">{t.breaks}</dt>
                  <dd className="mt-0.5 font-display text-2xl font-extrabold tabular-nums">
                    {formatMinutes(view.todayBreak)}
                  </dd>
                </div>
              </dl>
              {view.todayEvents.length ? (
                <ol className="mt-4 space-y-2">
                  {view.todayEvents.map((event) => (
                    <li key={event.id} className="flex flex-wrap items-baseline gap-x-3 text-sm">
                      <span
                        className={`font-semibold tabular-nums ${event.voided ? "text-paper/65 line-through" : "text-paper"}`}
                      >
                        {event.time}
                      </span>
                      <span className={event.voided ? "text-paper/65 line-through" : "text-paper/85"}>
                        {KIND_LABEL[view.lang][event.kind]}
                      </span>
                      <span className="text-paper/65">{SOURCE_LABEL[view.lang][event.source]}</span>
                      {event.note && <span className="w-full text-paper/75">{event.note}</span>}
                      {event.voided && (
                        <span className="w-full text-paper/75">
                          {t.voided}: {event.voidedReason}
                        </span>
                      )}
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="mt-4 text-sm text-paper/75">{t.noEvents}</p>
              )}
            </Section>
          </div>
        </div>

        <div
          role="tabpanel"
          id="panel-timer"
          aria-labelledby="tab-timer"
          hidden={tab !== "timer"}
        >
          <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-5 lg:grid-cols-2">
            <div className="min-w-0 space-y-5">
              {view.workingHours.kind === "hourly" ? (
                <Section id="balance" title={`${t.worked}, ${view.month.label}`}>
                  <p
                    className="font-display text-4xl font-extrabold tabular-nums text-paper"
                    data-staff-balance
                  >
                    {formatMinutes(view.month.worked)}
                  </p>
                </Section>
              ) : (
                <Section id="balance" title={t.balanceTitle} lead={t.balanceShort}>
                  <p
                    className={`font-display text-4xl font-extrabold tabular-nums ${signedClass(view.balance)}`}
                    data-staff-balance
                  >
                    {formatMinutes(view.balance, true)}
                  </p>
                  <details className="mt-3 text-sm">
                    <summary className="inline-flex min-h-[44px] cursor-pointer items-center font-semibold text-brand-300 hover:text-paper">
                      {t.balanceHow}
                    </summary>
                    <p className="mt-1 leading-[1.6] text-paper/75">{t.balanceLead}</p>
                  </details>
                </Section>
              )}

              <Section
                id="week"
                title={`${t.week} (${t.weekShort.toLowerCase()} ${view.week.number})`}
              >
                <ul className="space-y-2">
                  {view.week.days.map((day) => {
                    const scale = Math.max(day.owed, day.worked, 1);
                    return (
                      <li
                        key={day.date}
                        className={`rounded-lg px-3 py-2 ${day.today ? "bg-white/[0.06]" : ""}`}
                      >
                        <div className="flex items-baseline justify-between gap-3 text-sm">
                          <span className="font-semibold text-paper">
                            {upperFirst(day.weekday)}{" "}
                            <span className="font-normal text-paper/75">{day.dateLabel}</span>
                          </span>
                          <span className="tabular-nums text-paper/85">
                            {formatMinutes(day.worked)}
                            {day.owed > 0 && (
                              <span className="text-paper/65"> / {formatMinutes(day.owed)}</span>
                            )}
                          </span>
                        </div>
                        {(day.absence || day.holiday) && (
                          <p className="mt-0.5 text-sm text-paper/75">{day.absence ?? day.holiday}</p>
                        )}
                        {day.owed > 0 || day.worked > 0 ? (
                          <div
                            aria-hidden="true"
                            className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/10"
                          >
                            <div
                              className="h-full rounded-full bg-brand-500"
                              style={{ width: `${Math.min(100, (day.worked / scale) * 100)}%` }}
                            />
                          </div>
                        ) : null}
                      </li>
                    );
                  })}
                </ul>
                <dl className="mt-4 grid grid-cols-3 gap-3 border-t border-white/10 pt-4 text-sm">
                  <div>
                    <dt className="text-paper/75">{t.worked}</dt>
                    <dd className="font-semibold tabular-nums">{formatMinutes(view.week.worked)}</dd>
                  </div>
                  <div>
                    <dt className="text-paper/75">{t.expected}</dt>
                    <dd className="font-semibold tabular-nums">{formatMinutes(view.week.owed)}</dd>
                  </div>
                  <div>
                    <dt className="text-paper/75">{t.balance}</dt>
                    <dd className={`font-semibold tabular-nums ${signedClass(view.week.balance)}`}>
                      {formatMinutes(view.week.balance, true)}
                    </dd>
                  </div>
                </dl>
              </Section>
            </div>

            {/* A day is a card, not a table row: the table was 40em wide and
                a phone showed half of it. */}
            <Section id="history" title={`${t.history}: ${view.month.label}`}>
              <nav className="flex flex-wrap gap-2" aria-label={t.history}>
                {view.month.previous && (
                  <Link href={`/medarbejder?maaned=${view.month.previous}#timer`} className={smallButton}>
                    {t.previous}
                  </Link>
                )}
                {view.month.next && (
                  <Link href={`/medarbejder?maaned=${view.month.next}#timer`} className={smallButton}>
                    {t.next}
                  </Link>
                )}
              </nav>
              <dl className="mt-4 grid grid-cols-3 gap-3 rounded-lg bg-white/[0.04] p-3 text-sm">
                <div>
                  <dt className="text-paper/75">{t.worked}</dt>
                  <dd className="font-semibold tabular-nums">{formatMinutes(view.month.worked)}</dd>
                </div>
                <div>
                  <dt className="text-paper/75">{t.expected}</dt>
                  <dd className="font-semibold tabular-nums">{formatMinutes(view.month.owed)}</dd>
                </div>
                <div>
                  <dt className="text-paper/75">{t.balance}</dt>
                  <dd className={`font-semibold tabular-nums ${signedClass(view.month.balance)}`}>
                    {formatMinutes(view.month.balance, true)}
                  </dd>
                </div>
              </dl>
              {view.month.rows.length ? (
                <ul className="mt-4 space-y-2">
                  {view.month.rows.map((row) => (
                    <li key={row.date} className="rounded-lg border border-white/10 px-3 py-2.5 text-sm">
                      <div className="flex items-baseline justify-between gap-3">
                        <span className="font-semibold text-paper">{upperFirst(row.label)}</span>
                        <span className="font-semibold tabular-nums text-paper">
                          {formatMinutes(row.worked)}
                        </span>
                      </div>
                      <p className="mt-0.5 tabular-nums text-paper/75">
                        {row.in ? `${row.in}–${row.out ?? "?"}` : "–"}
                        {row.breakMinutes ? `, ${t.breaks.toLowerCase()} ${formatMinutes(row.breakMinutes)}` : ""}
                        {row.owed ? `, ${t.expected.toLowerCase()} ${formatMinutes(row.owed)}` : ""}
                        {row.owed || row.balance ? (
                          <>
                            {", "}
                            <span className={signedClass(row.balance)}>
                              {formatMinutes(row.balance, true)}
                            </span>
                          </>
                        ) : null}
                      </p>
                      {(row.absence || row.holiday) && (
                        <p className="mt-0.5 text-paper/75">{row.absence ?? row.holiday}</p>
                      )}
                      {row.flags.map((flag) => (
                        <p key={flag} className="mt-0.5 text-amber-300">
                          {flag}
                        </p>
                      ))}
                      {row.corrections.map((item, index) => (
                        <p key={index} className="mt-0.5 text-paper/75">
                          {item.voided ? t.voided : t.corrected}: {KIND_LABEL[view.lang][item.kind]}{" "}
                          {item.time}
                          {item.reason ? ` (${item.reason})` : ""}
                        </p>
                      ))}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-4 text-sm text-paper/75">{t.noHistory}</p>
              )}
            </Section>
          </div>
        </div>

        <div
          role="tabpanel"
          id="panel-fravaer"
          aria-labelledby="tab-fravaer"
          hidden={tab !== "fravaer"}
        >
          <AbsenceSection view={view} />
        </div>

        <div role="tabpanel" id="panel-mig" aria-labelledby="tab-mig" hidden={tab !== "mig"}>
          <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-5 lg:grid-cols-2">
            <div className="min-w-0 space-y-5">
              <Section id="me" title={t.meTitle}>
                <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-2 text-sm">
                  <dt className="text-paper/75">{t.numberLabel}</dt>
                  <dd className="font-semibold tabular-nums">{view.number}</dd>
                  {view.username && (
                    <>
                      <dt className="text-paper/75">{t.username}</dt>
                      <dd className="break-all font-semibold">{view.username}</dd>
                    </>
                  )}
                </dl>
              </Section>

              <InstallApp
                lang={view.lang}
                name="Stempelur"
                frame={(control) => (
                  <Section id="install" title={t.installTitle} lead={t.installLead}>
                    {control}
                  </Section>
                )}
              />

              <Section id="hours" title={t.scheduleTitle}>
                {view.workingHours.kind === "hourly" ? (
                  <p className="text-sm leading-[1.6] text-paper/75">{t.scheduleHourly}</p>
                ) : view.workingHours.kind === "spread" ? (
                  <p className="text-sm leading-[1.6] text-paper/75">
                    {t.scheduleNone} {formatMinutes(view.workingHours.weeklyMinutes)} {t.perWeek}.
                  </p>
                ) : (
                  <>
                    <ul className="divide-y divide-white/10 text-sm">
                      {view.workingHours.days.map((day) => (
                        <li key={day.name} className="flex justify-between gap-3 py-1.5">
                          <span className="text-paper">{day.name}</span>
                          <span className="tabular-nums text-paper/85">
                            {day.time ? `${day.time} (${formatMinutes(day.minutes)})` : t.scheduleOff}
                          </span>
                        </li>
                      ))}
                    </ul>
                    <p className="mt-3 text-sm text-paper/75">
                      {formatMinutes(view.workingHours.weeklyMinutes)} {t.perWeek}
                    </p>
                  </>
                )}
              </Section>
            </div>
            <div className="min-w-0 space-y-5">
              <PinSection lang={view.lang} />
              <Section id="privacy" title={t.privacyTitle}>
                <div className="space-y-2.5 text-sm leading-[1.6] text-paper/75">
                  {t.privacy.map((line) => (
                    <p key={line}>{line}</p>
                  ))}
                </div>
              </Section>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

function AbsenceSection({ view }: { view: StaffView }) {
  const t = STAFF_COPY[view.lang];
  const router = useRouter();
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  return (
    <Section id="absence" title={t.absence} lead={t.absenceLead}>
      <form
        className="grid gap-3 sm:grid-cols-2"
        onSubmit={async (event) => {
          event.preventDefault();
          const formElement = event.currentTarget;
          const form = new FormData(formElement);
          const from = String(form.get("from") ?? "");
          setBusy(true);
          setMessage(null);
          const { status, data } = await post("/api/medarbejder/absence", {
            kind: form.get("kind"),
            from,
            to: String(form.get("to") || from),
            halfDay: form.get("half") === "on",
            note: String(form.get("note") ?? ""),
          });
          setBusy(false);
          if (status === 401) return router.refresh();
          if (data.ok) {
            formElement.reset();
            setMessage(t.saved);
            return router.refresh();
          }
          setMessage(t.absenceProblem[String(data.reason)] ?? t.error);
        }}
      >
        <div className="sm:col-span-2">
          <label htmlFor="absence-kind" className={fieldLabel}>
            {t.kind}
          </label>
          <select id="absence-kind" name="kind" required className={`${field} mt-1.5`}>
            {ABSENCE_KINDS.map((kind) => (
              <option key={kind} value={kind}>
                {ABSENCE_LABEL[view.lang][kind]}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="absence-from" className={fieldLabel}>
            {t.from}
          </label>
          <input id="absence-from" name="from" type="date" required className={`${field} mt-1.5`} />
        </div>
        <div>
          <label htmlFor="absence-to" className={fieldLabel}>
            {t.to}
          </label>
          <input id="absence-to" name="to" type="date" className={`${field} mt-1.5`} />
        </div>
        <label className="flex min-h-[44px] items-center gap-3 text-sm text-paper sm:col-span-2">
          <input type="checkbox" name="half" className="h-5 w-5 accent-brand-500" />
          {t.halfDay}
        </label>
        <div className="sm:col-span-2">
          <label htmlFor="absence-note" className={fieldLabel}>
            {t.absenceNote}
          </label>
          <input id="absence-note" name="note" maxLength={500} className={`${field} mt-1.5`} />
        </div>
        <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
          <button type="submit" disabled={busy} className={smallButton}>
            {t.send}
          </button>
          <p aria-live="polite" className="text-sm text-paper">
            {message}
          </p>
        </div>
      </form>

      {view.absences.length ? (
        <ul className="mt-5 space-y-2 border-t border-white/10 pt-4">
          {view.absences.map((item) => (
            <li key={item.id} className="flex flex-wrap items-center justify-between gap-2 text-sm">
              <span>
                <span className="font-semibold text-paper">{item.label}</span>{" "}
                <span className="text-paper/75">
                  {item.range}
                  {item.halfDay ? ` (${t.halfDay.toLowerCase()})` : ""}
                </span>
                {item.decisionNote && (
                  <span className="block text-paper/75">{item.decisionNote}</span>
                )}
              </span>
              <span className="flex items-center gap-2">
                <span
                  className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                    item.status === "approved"
                      ? "bg-emerald-400/15 text-emerald-200"
                      : item.status === "rejected"
                        ? "bg-white/10 text-paper/75"
                        : "bg-amber-400/15 text-amber-200"
                  }`}
                >
                  {STATUS_LABEL[view.lang][item.status]}
                </span>
                {item.status === "requested" && (
                  <button
                    type="button"
                    className={quietButton}
                    onClick={async () => {
                      await post("/api/medarbejder/absence", { cancel: item.id });
                      router.refresh();
                    }}
                  >
                    {t.cancel}
                  </button>
                )}
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-5 border-t border-white/10 pt-4 text-sm text-paper/75">{t.noAbsence}</p>
      )}
    </Section>
  );
}

function PinSection({ lang }: { lang: StaffLang }) {
  const t = STAFF_COPY[lang];
  const router = useRouter();
  const [message, setMessage] = useState<string | null>(null);
  return (
    <Section id="pin" title={t.pinTitle} lead={t.pinLead}>
      <form
        className="grid gap-3 sm:grid-cols-2"
        onSubmit={async (event) => {
          event.preventDefault();
          const formElement = event.currentTarget;
          const form = new FormData(formElement);
          const { status, data } = await post("/api/medarbejder/pin", {
            current: String(form.get("current") ?? ""),
            next: String(form.get("next") ?? ""),
          });
          if (data.ok) {
            formElement.reset();
            setMessage(t.pinSaved);
            return router.refresh();
          }
          if (status === 401 && data.reason === "session") return router.refresh();
          setMessage(
            data.reason === "weak" ? t.pinWeak : status === 429 ? t.loginLocked : t.pinWrong,
          );
        }}
      >
        <div>
          <label htmlFor="pin-current" className={fieldLabel}>
            {t.currentPin}
          </label>
          <input
            id="pin-current"
            name="current"
            type="password"
            inputMode="numeric"
            pattern="[0-9]{6}"
            autoComplete="current-password"
            required
            minLength={6}
            maxLength={6}
            className={`${field} mt-1.5 tracking-[0.3em]`}
          />
        </div>
        <div>
          <label htmlFor="pin-next" className={fieldLabel}>
            {t.newPin}
          </label>
          <input
            id="pin-next"
            name="next"
            type="password"
            inputMode="numeric"
            pattern="[0-9]{6}"
            autoComplete="new-password"
            required
            minLength={6}
            maxLength={6}
            className={`${field} mt-1.5 tracking-[0.3em]`}
          />
        </div>
        <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
          <button type="submit" className={smallButton}>
            {t.pinTitle}
          </button>
          <p aria-live="polite" className="text-sm text-paper">
            {message}
          </p>
        </div>
      </form>
    </Section>
  );
}
