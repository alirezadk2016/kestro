"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";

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

const signedClass = (minutes: number) =>
  minutes > 0 ? "text-emerald-300" : minutes < 0 ? "text-amber-300" : "text-paper";

export default function StaffClock({ view }: { view: StaffView }) {
  const t = STAFF_COPY[view.lang];
  const router = useRouter();
  const offset = useMemo(() => Date.parse(view.serverNow) - Date.now(), [view.serverNow]);
  const [now, setNow] = useState(() => Date.parse(view.serverNow));
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [note, setNote] = useState("");

  useEffect(() => {
    const tick = () => setNow(Date.now() + offset);
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [offset]);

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
      const at =
        typeof data.at === "string" ? clockFormat.format(new Date(data.at)).slice(0, 5) : "";
      setMessage(`${t.saved}: ${KIND_LABEL[view.lang][kind]} ${at}`);
    } else {
      setMessage(status === 409 ? t.notAllowed : t.error);
    }
    router.refresh();
  }

  const status =
    view.state === "out"
      ? t.statusOut
      : `${view.state === "in" ? t.statusIn : t.statusBreak} ${view.sinceTime}`;

  return (
    <div className="mx-auto w-full max-w-6xl px-4 pb-16 pt-5 sm:px-6">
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

      <main id="indhold" className="mt-6 grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-12">
        <div className="min-w-0 space-y-5 lg:col-span-7">
          {/* The clock: what the employee came for, first and largest. */}
          <section aria-labelledby="clock-title" className="plate p-5 sm:p-7">
            <h1 id="clock-title" className="text-sm font-semibold text-paper/85">
              {view.name}
              <span className="font-normal text-paper/75">
                , {view.lang === "da" ? "nr." : "no."} {view.number}
              </span>
            </h1>
            <p className="mt-3 font-display text-5xl font-extrabold tabular-nums tracking-tight text-paper sm:text-6xl">
              {clockFormat.format(new Date(now))}
            </p>
            <p className="mt-1 text-sm text-paper/75">
              <span className="capitalize">{view.todayLabel}</span>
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

            <div className="mt-6 grid gap-3 sm:grid-cols-2">
              {view.allowed.map((kind, index) => (
                <button
                  key={kind}
                  type="button"
                  data-stamp={kind}
                  disabled={busy !== null}
                  onClick={() => stamp(kind)}
                  className={`${index === 0 ? primaryButton : secondaryButton} min-h-[60px] w-full text-lg ${
                    view.allowed.length === 1 ? "sm:col-span-2" : ""
                  }`}
                >
                  {ACTION_LABEL[view.lang][kind]}
                </button>
              ))}
            </div>
            <div className="mt-4">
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
            </div>
            <p aria-live="polite" className="mt-3 min-h-[1.5rem] text-sm text-paper">
              {message}
            </p>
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

          <Section id="week" title={`${t.week} (${t.weekShort.toLowerCase()} ${view.week.number})`}>
            <ul className="space-y-2">
              {view.week.days.map((day) => {
                const scale = Math.max(day.owed, day.worked, 1);
                return (
                  <li
                    key={day.date}
                    className={`rounded-lg px-3 py-2 ${day.today ? "bg-white/[0.06]" : ""}`}
                  >
                    <div className="flex items-baseline justify-between gap-3 text-sm">
                      <span className="font-semibold capitalize text-paper">
                        {day.weekday}{" "}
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

        <div className="min-w-0 space-y-5 lg:col-span-5">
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
            <Section id="balance" title={t.balanceTitle} lead={t.balanceLead}>
              <p
                className={`font-display text-4xl font-extrabold tabular-nums ${signedClass(view.balance)}`}
                data-staff-balance
              >
                {formatMinutes(view.balance, true)}
              </p>
            </Section>
          )}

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

          <AbsenceSection view={view} />
          <PinSection lang={view.lang} />

          <Section id="privacy" title={t.privacyTitle}>
            <div className="space-y-2.5 text-sm leading-[1.6] text-paper/75">
              {t.privacy.map((line) => (
                <p key={line}>{line}</p>
              ))}
            </div>
          </Section>
        </div>

        <div className="min-w-0 lg:col-span-12">
          <Section id="history" title={`${t.history}: ${view.month.label}`}>
            <nav className="flex flex-wrap gap-2" aria-label={t.history}>
              {view.month.previous && (
                <Link
                  href={`/medarbejder?maaned=${view.month.previous}#history-title`}
                  className={smallButton}
                >
                  {t.previous}
                </Link>
              )}
              {view.month.next && (
                <Link
                  href={`/medarbejder?maaned=${view.month.next}#history-title`}
                  className={smallButton}
                >
                  {t.next}
                </Link>
              )}
            </nav>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[40rem] text-left text-sm">
                <thead className="text-paper/75">
                  <tr>
                    <th scope="col" className="py-2 pr-3 font-semibold">
                      {t.date}
                    </th>
                    <th scope="col" className="py-2 pr-3 font-semibold">
                      {t.in}
                    </th>
                    <th scope="col" className="py-2 pr-3 font-semibold">
                      {t.out}
                    </th>
                    <th scope="col" className="py-2 pr-3 font-semibold">
                      {t.breaks}
                    </th>
                    <th scope="col" className="py-2 pr-3 font-semibold">
                      {t.worked}
                    </th>
                    <th scope="col" className="py-2 pr-3 font-semibold">
                      {t.expected}
                    </th>
                    <th scope="col" className="py-2 font-semibold">
                      {t.balance}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {view.month.rows.map((row) => (
                    <tr key={row.date} className="border-t border-white/10 align-top">
                      <th scope="row" className="py-2 pr-3 font-semibold capitalize text-paper">
                        {row.label}
                        {(row.absence || row.holiday) && (
                          <span className="block font-normal normal-case text-paper/75">
                            {row.absence ?? row.holiday}
                          </span>
                        )}
                        {row.flags.map((flag) => (
                          <span key={flag} className="block font-normal normal-case text-amber-300">
                            {flag}
                          </span>
                        ))}
                        {row.corrections.map((item, index) => (
                          <span key={index} className="block font-normal normal-case text-paper/75">
                            {item.voided ? t.voided : t.corrected}:{" "}
                            {KIND_LABEL[view.lang][item.kind]} {item.time}
                            {item.reason ? ` (${item.reason})` : ""}
                          </span>
                        ))}
                      </th>
                      <td className="py-2 pr-3 tabular-nums">{row.in ?? "–"}</td>
                      <td className="py-2 pr-3 tabular-nums">{row.out ?? "–"}</td>
                      <td className="py-2 pr-3 tabular-nums">
                        {row.breakMinutes ? formatMinutes(row.breakMinutes) : "–"}
                      </td>
                      <td className="py-2 pr-3 tabular-nums">{formatMinutes(row.worked)}</td>
                      <td className="py-2 pr-3 tabular-nums">{formatMinutes(row.owed)}</td>
                      <td className={`py-2 tabular-nums ${signedClass(row.balance)}`}>
                        {formatMinutes(row.balance, true)}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="border-t border-white/20 font-semibold">
                    <th scope="row" colSpan={4} className="py-2 pr-3 text-left">
                      {view.month.label}
                    </th>
                    <td className="py-2 pr-3 tabular-nums">{formatMinutes(view.month.worked)}</td>
                    <td className="py-2 pr-3 tabular-nums">{formatMinutes(view.month.owed)}</td>
                    <td className={`py-2 tabular-nums ${signedClass(view.month.balance)}`}>
                      {formatMinutes(view.month.balance, true)}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </Section>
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
