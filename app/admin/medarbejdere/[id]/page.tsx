import type { Metadata } from "next";
import Link from "next/link";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";

import Confirm from "@/components/admin/Confirm";
import LeaveConfirm from "@/components/staff/LeaveConfirm";
import KeepScroll from "@/components/admin/KeepScroll";
import ScheduleSuggest from "@/components/staff/ScheduleSuggest";
import Decide from "@/components/admin/Decide";
import LeaderCrown from "@/components/admin/LeaderCrown";
import { ArrowLeftIcon, ChevronDownIcon } from "@/components/admin/icons";
import {
  BUTTON,
  CARD,
  EYEBROW,
  FIGURE,
  INPUT,
  PAGE_TITLE,
  PRIMARY_BUTTON,
} from "@/components/admin/tokens";
import { PROBLEM, SAVED } from "@/components/staff/admin-notices";
import StaffFields from "@/components/staff/StaffFields";
import PanelFrame from "@/components/admin/PanelFrame";
import PanelLanguageSwitch from "@/components/admin/PanelLanguageSwitch";
import { requireAdmin } from "@/lib/admin-auth";
import { k, type T } from "@/lib/panel-i18n";
import { COMMON } from "@/lib/panel-i18n/common";
import { EMPLOYEE } from "@/lib/panel-i18n/employee";
import { FORMS } from "@/lib/panel-i18n/forms";
import { reasonText } from "@/lib/panel-i18n/labels";
import { rich } from "@/lib/panel-i18n/rich";
import { panelT } from "@/lib/panel-i18n/server";
import { SITE_ORIGIN } from "@/lib/site";
import { PIN_COOKIE } from "@/lib/staff-admin-form";
import { auditLabel } from "@/lib/staff-audit-labels";
import {
  ABSENCE_LABEL,
  EMPLOYMENT_LABEL,
  FLAG_LABEL,
  KIND_LABEL,
  SOURCE_LABEL,
  STAFF_COPY,
  STATUS_LABEL,
} from "@/lib/staff-copy";
import {
  adminDepartments,
  adminLeaderships,
  adminLockedMonths,
  adminMessages,
  adminRequests,
  adminStaffDetail,
} from "@/lib/staff-db";
import { staffEmailConfigured } from "@/lib/staff-notify";
import { pushPublicKey } from "@/lib/web-push";
import {
  ABSENCE_KINDS,
  AVERAGE_LIMIT_MINUTES,
  AVERAGE_WEEKS,
  WEEKDAY_KEYS,
  addDays,
  averageWeeklyMinutes,
  expectedMinutes,
  holidayBalance,
  planFor,
  planMinutes,
  weekStart,
  clockState,
  formatMinutes,
  isMonth,
  localDate,
  localTime,
  monthDays,
  summarize,
  type Deviation,
  type ReasonCode,
} from "@/lib/staff-time";

export async function generateMetadata(): Promise<Metadata> {
  const t = await panelT(COMMON, EMPLOYEE, FORMS);
  return { title: t("Medarbejder") };
}
export const dynamic = "force-dynamic";

type Query = Record<string, string | string[] | undefined>;
const scalar = (value: Query[string]) => (typeof value === "string" ? value : "");

/* Day, start, end, break, hours: one set of columns for the header and the rows. */
const SCHEDULE_COLUMNS = "sm:grid-cols-[6.5rem_minmax(0,1fr)_minmax(0,1fr)_5.5rem_3rem]";

/* The fixed week's days, Monday first: "1" is Monday, "7" Sunday. */
const WEEKDAY_DATE: Record<(typeof WEEKDAY_KEYS)[number], string> = {
  "1": "2026-01-05",
  "2": "2026-01-06",
  "3": "2026-01-07",
  "4": "2026-01-08",
  "5": "2026-01-09",
  "6": "2026-01-10",
  "7": "2026-01-11",
};
/* Who did it (13 December 2026): the panel was "leder" too, the same word
   as a department's leader, and a line could not say which. */
const SHARED_NAME = k("Fælles adgangskode");
const ACTOR_TEXT = (t: T, actor: string) =>
  actor.startsWith("admin:")
    ? /* A person's name stays theirs; the shared login's is the panel's word. */
      actor.slice(6) === SHARED_NAME
      ? t(SHARED_NAME)
      : actor.slice(6)
    : actor === "admin"
      ? t("administrator")
      : actor === "staff"
        ? t("medarbejder")
        : actor.startsWith("terminal:")
          ? t("stempelur ({name})", { name: t.deviceName(actor.slice(9)) })
          : actor.startsWith("leader:")
            ? t("afdelingsleder")
            : t("system");
/** A number of days as the language writes a decimal: "2,5", "2.5", "۲٫۵". */
const dec = (t: T, value: number) =>
  t.lang === "da"
    ? String(value).replace(".", ",")
    : t.lang === "fa"
      ? t.d(String(value)).replace(".", "٫")
      : String(value);

/*
 * One employee (28 November 2026). requireAdmin() first; the record comes
 * from adminStaffDetail(), which asks for the panel session again.
 *
 * Corrections are made here and only as additions: a forgotten clock-out is
 * a new event at the time the manager types, and a wrong one is voided with
 * a reason. Both show on the employee's own screen, with the reason, and
 * both are in the log at the foot of this page.
 */
export default async function StaffDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Query>;
}) {
  await requireAdmin();
  const t = await panelT(COMMON, EMPLOYEE, FORMS);
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  /* One wave, not two: none of these waits on another (11 December 2026). */
  const [detail, departments, locks, requests, messages, leads] = await Promise.all([
    adminStaffDetail(id),
    adminDepartments(),
    adminLockedMonths(),
    adminRequests(id),
    adminMessages(id),
    adminLeaderships(id),
  ]);
  if (!detail) notFound();
  const pushOn = pushPublicKey() !== null;
  const query = await searchParams;

  const { events, absences, audit, shifts, unavailable, availabilityRules } = detail;
  /* The employee as the rules read them: with the shift plan in. */
  const staff = {
    ...detail.staff,
    planned: Object.fromEntries(
      shifts.map((shift) => [
        shift.date,
        { start: shift.start, end: shift.end, break: shift.break },
      ]),
    ),
  };
  const now = new Date();
  const today = localDate(now);
  const thisMonth = today.slice(0, 7);
  const requested = scalar(query.maaned);
  const month = isMonth(requested) && requested <= thisMonth ? requested : thisMonth;
  const monthLocked = locks.some((lock) => lock.month === month);
  const absenceLocked = (from: string, to: string) =>
    locks.some((lock) => lock.month >= from.slice(0, 7) && lock.month <= to.slice(0, 7));
  const days = monthDays(month);
  const summary = summarize(days[0], days.at(-1) as string, events, absences, staff, now);
  const balance = summarize(
    staff.counts_from <= today ? staff.counts_from : today,
    today,
    events,
    absences,
    staff,
    now,
  ).balanceMinutes;
  const year = summarize(`${today.slice(0, 4)}-01-01`, today, events, absences, staff, now);
  const state = clockState(events, now);
  const [y, m] = month.split("-").map(Number);
  const previous = `${m === 1 ? y - 1 : y}-${String(m === 1 ? 12 : m - 1).padStart(2, "0")}`;
  const next = `${m === 12 ? y + 1 : y}-${String(m === 12 ? 1 : m + 1).padStart(2, "0")}`;

  /* A PIN made in the last two minutes, for this employee only. */
  const pinCookie = (await cookies()).get(PIN_COOKIE)?.value ?? "";
  const newPin = pinCookie.startsWith(`${id}:`) ? pinCookie.slice(id.length + 1) : null;
  const departmentName = departments.find((item) => item.id === staff.department_id)?.name ?? null;
  const shiftOn = new Map(shifts.map((shift) => [shift.date, shift]));
  const waitingAbsences = absences.filter((item) => item.status === "requested");
  const waitingRequests = requests.filter((item) => item.status === "requested");
  const shiftDates = new Set(shiftOn.keys());
  const requestDates = new Set(requests.map((item) => item.date));
  /* The fixed week's suggested end time on a weekday, from the contract. */
  const suggestedDay = (() => {
    if (staff.employment === "timeloen" || !staff.weekly_minutes) return null;
    const work = Math.round(staff.weekly_minutes / 5 / 15) * 15;
    const end = 8 * 60 + work + 30;
    if (end >= 24 * 60) return null;
    return `${String(Math.floor(end / 60)).padStart(2, "0")}:${String(end % 60).padStart(2, "0")}`;
  })();
  const locked = Boolean(staff.locked_until && Date.parse(staff.locked_until) > Date.now());
  const when = (value: string | null) =>
    value
      ? t("{date} kl. {time}", { date: t.date(localDate(value)), time: t.d(localTime(value)) })
      : null;
  const saved =
    scalar(query.gemt) === "laest"
      ? t("De viste beskeder er markeret som læst.")
      : SAVED[scalar(query.gemt)]
        ? t(SAVED[scalar(query.gemt)])
        : undefined;
  const problem = PROBLEM[scalar(query.fejl)] ? t(PROBLEM[scalar(query.fejl)]) : undefined;
  const unreadMessages = messages.filter(
    (message) => message.sender === "staff" && !message.read_at,
  );
  const monthEvents = events.filter((event) => localDate(event.at).slice(0, 7) === month);
  const average = averageWeeklyMinutes(events, now);
  const flagCount = (flag: string) =>
    summary.days.filter((day) => day.flags.includes(flag as (typeof day.flags)[number])).length;
  const holiday = holidayBalance(staff, absences, today, staff.holiday_adjustment);
  /* The page is long (on a phone nine screens), so its parts are one tap
     away, in the order they come, and what waits for an answer says so. */
  const jumps: [string, string, number][] = [
    ["regler", t("Regler"), 0],
    ["ferie", t("Ferie"), 0],
    ["beskeder", t("Beskeder"), 0],
    ["anmodninger", t("Rettelser"), requests.filter((item) => item.status === "requested").length],
    ["vagter", t("Vagter"), 0],
    ["tidsregistrering", t("Tidsregistrering"), 0],
    ["fravaer", t("Fravær"), absences.filter((item) => item.status === "requested").length],
    ["profil", t("Profil"), 0],
    ["adgang", t("Adgang"), 0],
    ["arbejdstid", t("Arbejdstid"), 0],
    ["log", t("Log"), 0],
  ];

  return (
    <PanelFrame t={t}>
    <div className="space-y-6">
      <KeepScroll />
      <header>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Link
            href="/admin/medarbejdere"
            className="inline-flex min-h-[44px] items-center gap-2 text-sm text-paper/75 hover:text-paper"
          >
            <ArrowLeftIcon />
            {t("Medarbejdere")}
          </Link>
          <PanelLanguageSwitch current={t.lang} label={t("Sprog")} />
        </div>
        <h1 className={`${PAGE_TITLE} mt-1`}>{staff.name}</h1>
        {/* Two short lines instead of one run of twelve facts (13 December
            2026): the contract first, the login and the balance under it. */}
        <p className="mt-1 flex flex-wrap items-center gap-x-1.5 text-sm text-paper/85">
          {leads.length > 0 && (
            <span className="inline-flex items-center gap-1 font-semibold text-amber-200">
              <LeaderCrown label={t("Leder")} />
              {t("Leder for {departments}.", { departments: t.list(leads) })}
            </span>
          )}
          <span>
            {t.join(
              [
                staff.title,
                staff.department_id && departmentName ? departmentName : null,
                t(EMPLOYMENT_LABEL.da[staff.employment]).toLocaleLowerCase(
                  t.lang === "fa" ? "fa" : "da-DK",
                ),
                staff.employment === "timeloen"
                  ? null
                  : t("{time} timer om ugen", {
                      /* Danish keeps its "37:00"; English and Persian say
                         hours as a number, "37.5", "۳۷٫۵". */
                      time:
                        t.lang === "da"
                          ? formatMinutes(staff.weekly_minutes)
                          : t.num(Math.round((staff.weekly_minutes / 60) * 100) / 100),
                    }),
                staff.country === "DK" ? t("Danmark") : t("Norge"),
                staff.active ? null : t("fratrådt"),
              ].filter((part): part is string => Boolean(part)),
            )}
          </span>
        </p>
        <p className="mt-0.5 text-[13px] text-paper/70">
          {t("Nr. {number}", { number: staff.number })}
          {staff.username
            ? `${t.lang === "fa" ? "، " : ", "}${t("brugernavn {name}", { name: staff.username })}`
            : ""}
          {staff.counts_from > staff.started_on
            ? `. ${t("Saldoen tæller fra {date}", { date: t.date(staff.counts_from) })}`
            : ""}
          {staff.locked_until && Date.parse(staff.locked_until) > Date.now()
            ? `. ${t("Låst efter forkerte PIN-koder")}`
            : ""}
        </p>
        {/* One row that scrolls sideways on a phone (13 December 2026):
            eleven links wrapped into three rows before any content. */}
        <nav
          aria-label={t("Gå til")}
          className="relative -mx-4 mt-4 overflow-x-auto px-4 [mask-image:linear-gradient(to_right,#000_calc(100%_-_28px),transparent)] [scrollbar-width:none] rtl:[mask-image:linear-gradient(to_left,#000_calc(100%_-_28px),transparent)] sm:mx-0 sm:overflow-visible sm:px-0 sm:[mask-image:none] sm:rtl:[mask-image:none]"
          data-profile-jumps
        >
          <ul className="flex gap-2 sm:flex-wrap">
            {jumps.map(([anchor, label, count]) => (
              <li key={anchor}>
                <a
                  href={`#${anchor}`}
                  className="inline-flex min-h-[44px] flex-none items-center gap-2 whitespace-nowrap rounded-full px-3.5 text-sm text-paper/80 ring-1 ring-inset ring-white/10 transition-colors hover:bg-white/[0.06] hover:text-paper"
                  data-jump={anchor}
                >
                  {label}
                  {count > 0 && (
                    <span className="grid h-5 min-w-5 place-items-center rounded-full bg-brand-600 px-1.5 text-[13px] font-bold text-white">
                      {t.num(count)}
                      <span className="sr-only"> {t("venter på dig")}</span>
                    </span>
                  )}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      </header>

      {newPin && (
        <section
          aria-labelledby="newpin-title"
          className={`${CARD} border-brand-400/60 p-5`}
          data-new-pin
        >
          <h2 id="newpin-title" className="font-semibold">
            {t("PIN-kode til {name}", { name: staff.name.split(/\s+/)[0] })}
          </h2>
          <p dir="ltr" className={`${FIGURE} mt-2 text-4xl tracking-[0.2em]`} data-pin-value>
            {newPin}
          </p>
          <p className="mt-3 max-w-2xl text-sm text-paper/75">
            {rich(
              t("Giv den kun til medarbejderen selv. Den vises ikke igen; glemmer medarbejderen den, laver du en ny. Medarbejderen logger ind på {site} med nummer {number} og koden, og kan selv skifte den bagefter."),
              {
                site: (
                  <span dir="ltr" className="font-semibold text-paper">
                    {SITE_ORIGIN.replace(/^https?:\/\//, "")}/medarbejder
                  </span>
                ),
                number: <span className="font-semibold text-paper">{staff.number}</span>,
              },
            )}
          </p>
          {/* What to type at the login, side by side: the owner typed the
              name once, which is neither. */}
          <dl className="mt-3 grid max-w-md grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1 text-sm">
            <dt className="text-paper/75">{t("Medarbejdernummer")}</dt>
            <dd className="font-semibold tabular-nums" data-login-number>
              {staff.number}
            </dd>
            {staff.username && (
              <>
                <dt className="text-paper/75">{t("Eller brugernavn")}</dt>
                <dd className="font-semibold" data-login-username>
                  {staff.username}
                </dd>
              </>
            )}
            <dt className="text-paper/75">{t("PIN-kode")}</dt>
            <dd dir="ltr" className="text-start font-semibold tabular-nums">{newPin}</dd>
          </dl>
          {/* The step the new-employee form cannot take (13 December 2026). */}
          {!staff.schedule && staff.employment !== "timeloen" && (
            <a
              href="#arbejdstid"
              className="mt-3 inline-flex min-h-11 items-center font-semibold text-brand-200 hover:text-paper"
            >
              {t("Sæt fast arbejdstid nu, hvis dagene ligger fast")}
            </a>
          )}
        </section>
      )}

      {(problem || (saved && !newPin)) && (
        <p
          role="status"
          className={`${CARD} px-4 py-3 text-sm ${problem ? "text-amber-200" : "text-paper"}`}
        >
          {problem ?? saved}
        </p>
      )}

      {/* What waits for an answer, first (13 December 2026): a leave request
          sat halfway down, below the time table and the working-time rules. */}
      {(waitingAbsences.length > 0 || waitingRequests.length > 0 || unreadMessages.length > 0) && (
        <section
          aria-labelledby="waiting-title"
          className={`${CARD} border-brand-400/40 p-4`}
          data-profile-waiting
        >
          <h2 id="waiting-title" className="text-sm font-semibold">
            {t("Venter på dig")}
          </h2>
          <ul className="mt-1 flex flex-wrap gap-x-4 text-sm">
            {waitingAbsences.map((item) => (
              <li key={item.id}>
                <a
                  href="#fravaer"
                  className="inline-flex min-h-11 items-center font-semibold text-brand-200 hover:text-paper"
                >
                  {t(ABSENCE_LABEL.da[item.kind])}{" "}
                  {item.from_date === item.to_date
                    ? t.date(item.from_date)
                    : `${t.date(item.from_date)} – ${t.date(item.to_date)}`}
                </a>
              </li>
            ))}
            {waitingRequests.map((item) => (
              <li key={item.id}>
                <a
                  href="#anmodninger"
                  className="inline-flex min-h-11 items-center font-semibold text-brand-200 hover:text-paper"
                >
                  {t("Rettelse {date}", { date: t.date(item.date) })}
                </a>
              </li>
            ))}
            {unreadMessages.length > 0 && (
              <li>
                <a
                  href="#beskeder"
                  className="inline-flex min-h-11 items-center font-semibold text-brand-200 hover:text-paper"
                >
                  {t.n("{n} ulæst besked", "{n} ulæste beskeder", unreadMessages.length)}
                </a>
              </li>
            )}
          </ul>
        </section>
      )}

      <dl className="grid grid-cols-2 gap-2 sm:gap-3 xl:grid-cols-4">
        <div className={`${CARD} min-w-0 p-3 sm:p-4`}>
          <dt className={EYEBROW}>{t("Nu")}</dt>
          <dd className={`${FIGURE} mt-1 text-2xl`}>
            {state.state === "in" ? t("Inde") : state.state === "break" ? t("Pause") : t("Ude")}
            {state.since && (
              <span className="ms-2 text-base font-semibold text-paper/75">
                {t("siden {time}", { time: t.d(localTime(state.since)) })}
              </span>
            )}
          </dd>
        </div>
        <div className={`${CARD} min-w-0 p-3 sm:p-4`}>
          <dt className={EYEBROW}>{t("Saldo til og med i dag")}</dt>
          <dd
            className={`${FIGURE} mt-1 text-2xl ${balance < 0 ? "text-amber-300" : balance > 0 ? "text-emerald-300" : ""}`}
          >
            {t.d(formatMinutes(balance, true))}
          </dd>
        </div>
        <div className={`${CARD} min-w-0 p-3 sm:p-4`}>
          <dt className={EYEBROW}>{t.month(month)}</dt>
          <dd className={`${FIGURE} mt-1 text-2xl`}>
            {t.d(formatMinutes(summary.workedMinutes))}
            <span className="ms-1 text-base font-semibold text-paper/70">
              / {t.d(formatMinutes(summary.owedMinutes))}
            </span>
            {staff.hourly_rate_ore ? (
              <span className="mt-1 block text-sm font-semibold text-paper/85" data-pay-month>
                {t("{gross} før skat, {rate} i timen", {
                  gross: t.kr(Math.round((summary.workedMinutes / 60) * staff.hourly_rate_ore)),
                  rate: t.kr(staff.hourly_rate_ore),
                })}
              </span>
            ) : null}
          </dd>
        </div>
        <div className={`${CARD} min-w-0 p-3 sm:p-4`}>
          <dt className={EYEBROW}>{t("Fravær i {year}", { year: t.d(today.slice(0, 4)) })}</dt>
          <dd className="mt-1 text-sm leading-6">
            {/* A number and its unit never part over two lines; a year
                without any says so in two words (13 December 2026). */}
            {Object.values(year.absenceDays).every((value) => !value)
              ? t("Intet fravær endnu")
              : t.join(
                  (
                    [
                      [t("Ferie"), year.absenceDays.ferie + year.absenceDays.feriefridag],
                      [t("sygdom"), year.absenceDays.syg + year.absenceDays.barn_syg],
                      [t("afspadsering"), year.absenceDays.afspadsering],
                      [
                        t("andet"),
                        year.absenceDays.omsorgsdag +
                          year.absenceDays.kursus +
                          year.absenceDays.barsel +
                          year.absenceDays.fri,
                      ],
                    ] as const
                  ).map(([label, days]) =>
                    t("{label} {days}\u00a0d.", { label, days: dec(t, Number(days)) }),
                  ),
                )}
          </dd>
        </div>
      </dl>

      {/* What the rules ask of the manager, and the holiday balance. */}
      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 xl:grid-cols-2">
        <section id="regler" aria-labelledby="rules-title" className={`${CARD} min-w-0 p-5`}>
          <h2 id="rules-title" className="font-semibold">
            {t("Arbejdstidsregler")}
          </h2>
          <dl className="mt-3 grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-2 text-sm">
            <dt className="text-paper/75">
              {t("Gennemsnit pr. uge, de sidste {weeks} uger", { weeks: AVERAGE_WEEKS })}
            </dt>
            <dd
              className={`text-end font-semibold tabular-nums ${average > AVERAGE_LIMIT_MINUTES ? "text-amber-300" : ""}`}
              data-average-week={average}
            >
              {t.d(formatMinutes(average))}
            </dd>
            <dt className="text-paper/75">
              {t("Dage uden 11 timers hvile, {month}", { month: t.month(month) })}
            </dt>
            <dd className="text-end font-semibold tabular-nums">{t.num(flagCount("short_rest"))}</dd>
            <dt className="text-paper/75">
              {t("7. dag i træk uden fridag, {month}", { month: t.month(month) })}
            </dt>
            <dd className="text-end font-semibold tabular-nums">{t.num(flagCount("no_day_off"))}</dd>
          </dl>
          <p className="mt-3 text-sm text-paper/75">
            {average > AVERAGE_LIMIT_MINUTES
              ? t("Over 48 timer om ugen i gennemsnit over fire måneder. Det tillader loven ikke.")
              : t("Højst 48 timer om ugen i gennemsnit over fire måneder, 11 timers hvile i døgnet og en fridag hver uge.")}
          </p>
        </section>

        <section id="ferie" aria-labelledby="holiday-title" className={`${CARD} min-w-0 p-5`}>
          <h2 id="holiday-title" className="font-semibold">
            {t("Ferie")}
          </h2>
          {holiday ? (
            <>
              <p className={`${FIGURE} mt-2 text-3xl`} data-holiday-left={holiday.left}>
                {dec(t, holiday.left)}{" "}
                <span className="text-base font-semibold text-paper/75">{t("dage tilbage")}</span>
              </p>
              <p className="mt-1 text-sm text-paper/75">
                {t("Ferieåret {from} – {to}: optjent {earned}, afholdt og godkendt {used}", {
                  from: t.date(holiday.start),
                  to: t.date(holiday.end),
                  earned: dec(t, holiday.earned),
                  used: dec(t, holiday.used),
                })}
                {holiday.adjustment
                  ? t(", rettet {days}", { days: dec(t, holiday.adjustment) })
                  : ""}
                . {t("{days} dage pr. måneds ansættelse.", { days: dec(t, 2.08) })}
              </p>
              <form
                method="post"
                action="/api/admin/medarbejdere/staff"
                className="mt-3 flex flex-wrap items-end gap-2"
              >
                <input type="hidden" name="op" value="holiday" />
                <input type="hidden" name="id" value={id} />
                <div>
                  <label htmlFor="holiday-days" className={EYEBROW}>
                    {t("Overført eller rettet (dage)")}
                  </label>
                  <input
                    id="holiday-days"
                    name="days"
                    inputMode="decimal"
                    maxLength={8}
                    defaultValue={t.input(String(staff.holiday_adjustment))}
                    className={`${INPUT} mt-1 block w-32`}
                  />
                </div>
                <button className={BUTTON}>{t("Gem")}</button>
              </form>
            </>
          ) : (
            <p className="mt-2 text-sm text-paper/75">
              {t("Ansat i Norge: feriedagene følger den norske ferielov og tælles ikke her. Afholdt ferie i år: {days} dage.", {
                days: dec(t, year.absenceDays.ferie),
              })}
            </p>
          )}
        </section>
      </div>

      {/* The cards keep their own height (13 December 2026): stretched to
          the column beside it, the messages card had 400px of nothing
          between the thread and the reply box. */}
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 xl:grid-cols-2">
        <section id="beskeder" aria-labelledby="messages-title" className={`${CARD} min-w-0 p-5`}>
          <h2 id="messages-title" className="font-semibold">
            {t("Beskeder")}
          </h2>
          {messages.length > 0 && (
            <a
              href="#staff-latest-message"
              className="inline-flex min-h-[44px] items-center text-sm font-semibold text-brand-200 hover:text-paper"
              data-latest-message-link
            >
              {t("Gå til nyeste besked")}
            </a>
          )}
          {messages.length ? (
            <ol className="mt-3 max-h-[28rem] space-y-2.5 overflow-y-auto pe-1" data-admin-thread>
              {messages.map((item, index) => {
                const mine = item.sender === "admin";
                return (
                  <li
                    key={item.id}
                    id={index === messages.length - 1 ? "staff-latest-message" : undefined}
                    className={`flex ${mine ? "justify-end" : "justify-start"}`}
                  >
                    <div
                      className={`max-w-[85%] rounded-2xl px-3.5 py-2 text-sm ${
                        mine
                          ? "rounded-ee-md bg-brand-600 text-white"
                          : "rounded-es-md bg-[var(--admin-inset)] text-paper"
                      }`}
                      data-message={item.sender}
                    >
                      <p className="whitespace-pre-wrap break-words">{item.body}</p>
                      <p className={`mt-1 text-[13px] ${mine ? "text-white/80" : "text-paper/75"}`}>
                        {t.join([mine ? t("Dig") : staff.name.split(/\s+/)[0], when(item.at) ?? ""])}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ol>
          ) : (
            <p className="mt-2 text-sm text-paper/75">{t("Ingen beskeder endnu.")}</p>
          )}
          {unreadMessages.length > 0 && (
            <form
              method="post"
              action="/api/admin/medarbejdere/message"
              className="mt-3"
              data-mark-messages-read
            >
              <input type="hidden" name="op" value="read" />
              <input type="hidden" name="id" value={id} />
              {unreadMessages.map((message) => (
                <input key={message.id} type="hidden" name="message" value={message.id} />
              ))}
              <p className="mb-2 text-sm text-paper/75">
                {t.n(
                  "{n} ulæst besked. Et svar herunder markerer den som læst.",
                  "{n} ulæste beskeder. Et svar herunder markerer dem som læst.",
                  unreadMessages.length,
                )}
              </p>
              <button className={BUTTON}>{t("Markér som læst uden at svare")}</button>
            </form>
          )}
          <form method="post" action="/api/admin/medarbejdere/message" className="mt-4 grid gap-2">
            <input type="hidden" name="id" value={id} />
            {/* Answering reads what was shown, and only that: a message that
                arrives while this is typed stays unread. */}
            {unreadMessages.map((message) => (
              <input key={message.id} type="hidden" name="message" value={message.id} />
            ))}
            <label htmlFor="reply-body" className={EYEBROW}>
              {t("Skriv til {name}", { name: staff.name.split(/\s+/)[0] })}
            </label>
            <textarea
              id="reply-body"
              name="body"
              required
              maxLength={2000}
              rows={3}
              className={`${INPUT} min-h-[88px]`}
            />
            <div>
              <button className={PRIMARY_BUTTON}>{t("Send")}</button>
            </div>
          </form>
        </section>

        <div className="min-w-0 space-y-6">
          <section
            id="anmodninger"
            aria-labelledby="requests-title"
            className={`${CARD} min-w-0 p-5`}
          >
            <h2 id="requests-title" className="font-semibold">
              {t("Rettelser")}
            </h2>
            {requests.length ? (
              <ul className="mt-3 space-y-2.5">
                {requests.map((item) => (
                  <li
                    key={item.id}
                    className="rounded-lg bg-[var(--admin-inset)] p-3 text-sm"
                    data-request-row={item.status}
                  >
                    <p className="font-semibold">
                      {t("{what} kl. {time}", {
                        what: t(KIND_LABEL.da[item.event_kind]),
                        time: t.d(item.time),
                      })}
                      {t.lang === "fa" ? "، " : ", "}
                      {t.day(item.date)} {t.date(item.date)}
                    </p>
                    <p className="text-paper/75">{item.reason}</p>
                    {item.status === "requested" ? (
                      <div>
                        {!absenceLocked(item.date, item.date) && (
                          <Decide
                            action="/api/admin/medarbejdere/request"
                            fields={{ request: item.id, from: "staff", staff: id }}
                            id={`req-${item.id}`}
                            lang={t.lang}
                          />
                        )}
                        {absenceLocked(item.date, item.date) && (
                          <p className="basis-full text-sm text-amber-200">
                            {rich(t("Måneden er låst. {link} for at godkende."), {
                              link: (
                                <Link
                                  href="/admin/medarbejdere?vis=eksport#laas"
                                  className="inline-flex min-h-[44px] items-center underline"
                                >
                                  {t("Åbn den under Løn-eksport")}
                                </Link>
                              ),
                            })}
                          </p>
                        )}
                      </div>
                    ) : (
                      <p className="mt-1 text-paper/75">
                        {item.status === "approved" ? t("Godkendt") : t("Afvist")}
                        {item.decision_note ? `: ${item.decision_note}` : ""}
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-sm text-paper/75">{t("Ingen rettelser fra medarbejderen.")}</p>
            )}
          </section>

          <section id="vagter" aria-labelledby="shifts-title" className={`${CARD} min-w-0 p-5`}>
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 id="shifts-title" className="font-semibold">
                {t("Vagter de næste 14 dage")}
              </h2>
              <p className="w-full text-[13px] text-paper/75">
                {t("Som medarbejderen har dem. Ændringer, der ikke er sendt, står kun i vagtplanen.")}
              </p>
              <Link
                href={`/admin/medarbejdere?vis=vagtplan&uge=${weekStart(today)}#vagtplan`}
                className="inline-flex min-h-[44px] items-center text-sm font-semibold text-brand-300 hover:text-paper"
              >
                {t("Ret i vagtplanen")}
              </Link>
            </div>
            <ul className="mt-2 divide-y divide-white/10 text-sm">
              {Array.from({ length: 14 }, (_, index) => addDays(today, index)).map((date) => {
                const dayPlan = planFor(date, staff);
                const norm = expectedMinutes(date, staff);
                return (
                  <li key={date} className="flex justify-between gap-3 py-1.5">
                    <span>
                      {t.day(date)} {t.date(date)}
                    </span>
                    <span className="text-end tabular-nums text-paper/85">
                      {dayPlan
                        ? staff.planned[date]
                          ? t.d(`${dayPlan.start}–${dayPlan.end}`)
                          : t("{text} (fast)", { text: t.d(`${dayPlan.start}–${dayPlan.end}`) })
                        : norm > 0
                          ? t("Normtid {time}", { time: t.d(formatMinutes(norm)) })
                          : t("Ingen vagt")}
                      {shifts.find((shift) => shift.date === date)?.task && (
                        <span className="block text-[13px] font-semibold text-brand-200">
                          {shifts.find((shift) => shift.date === date)?.task}
                        </span>
                      )}
                      {unavailable
                        .filter((item) => item.date === date)
                        .map((item) => (
                          <span
                            key={`${item.start}`}
                            className="block text-[13px] text-rose-200"
                            data-detail-unavailable
                          >
                            {(() => {
                              const what = item.start
                                ? t("Kan ikke {from}–{to}", { from: t.d(item.start), to: t.d(item.end ?? "") })
                                : t("Kan ikke hele dagen");
                              return item.repeating ? t("{text} (fast)", { text: what }) : what;
                            })()}
                          </span>
                        ))}
                    </span>
                  </li>
                );
              })}
            </ul>
            {availabilityRules.length > 0 && (
              <div className="mt-4" data-detail-rules>
                <h3 className="text-sm font-semibold">{t("Faste tider, medarbejderen ikke kan")}</h3>
                <ul className="mt-1 space-y-1 text-sm text-paper/85">
                  {availabilityRules.map((rule) => (
                    <li key={rule.id}>
                      {t.join(
                        [
                          rule.weeks === "all"
                            ? t("Hver {day}", {
                                day:
                                  t.lang === "da"
                                    ? STAFF_COPY.da.weekdayNames[rule.weekday - 1]
                                    : t.weekday(
                                        WEEKDAY_DATE[String(rule.weekday) as (typeof WEEKDAY_KEYS)[number]],
                                      ),
                              })
                            : t(rule.weeks === "even" ? "{days} i lige uger" : "{days} i ulige uger", {
                                days:
                                  t.lang === "fa"
                                    ? `${t.weekday(WEEKDAY_DATE[String(rule.weekday) as (typeof WEEKDAY_KEYS)[number]])}\u200cها`
                                    : STAFF_COPY[t.staff].weekdayPlural[rule.weekday - 1],
                              }),
                          rule.start ? t.d(`${rule.start}–${rule.end}`) : t("hele dagen"),
                          rule.from > today ? t("fra {date}", { date: t.date(rule.from) }) : null,
                          rule.until ? t("til og med {date}", { date: t.date(rule.until) }) : null,
                        ].filter((part): part is string => Boolean(part)),
                      )}
                      {rule.note && (
                        <span className="block text-[13px] text-paper/75">{rule.note}</span>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>
        </div>
      </div>

      <section
        id="tidsregistrering"
        aria-labelledby="sheet-title"
        className={`${CARD} overflow-hidden`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2 px-5 pt-5">
          <h2 id="sheet-title" className="font-semibold">
            {t("Tidsregistrering, {month}", { month: t.month(month) })}
          </h2>
          {/* ml-auto keeps the month buttons beside the month field on the
              right; with three items spread apart, "Forrige" stood alone in
              the middle of the header (round 6). */}
          <nav aria-label={t("Måned")} className="ms-auto flex flex-wrap gap-2">
            <Link
              href={`/admin/medarbejdere/${id}?maaned=${previous}#tidsregistrering`}
              className={BUTTON}
            >
              {t("Forrige")}
            </Link>
            {next <= thisMonth && (
              <Link
                href={`/admin/medarbejdere/${id}?maaned=${next}#tidsregistrering`}
                className={BUTTON}
              >
                {t("Næste")}
              </Link>
            )}
            {month !== thisMonth && (
              <Link href={`/admin/medarbejdere/${id}#tidsregistrering`} className={BUTTON}>
                {t("Denne måned")}
              </Link>
            )}
          </nav>
          <form
            method="get"
            action={`/admin/medarbejdere/${id}#tidsregistrering`}
            className="flex min-w-0 items-center gap-2"
            data-month-jump
          >
            <label htmlFor="timesheet-month" className="sr-only">
              {t("Gå til måned")}
            </label>
            <input
              id="timesheet-month"
              name="maaned"
              type="month"
              required
              max={thisMonth}
              defaultValue={month}
              className={`${INPUT} min-w-0`}
            />
            <button className={BUTTON}>{t("Gå til måned")}</button>
          </form>
        </div>
        {monthLocked && (
          <p className="mx-5 mt-3 text-sm text-amber-200" data-timesheet-locked>
            {rich(t("Måneden er godkendt til løn og låst. {link} for at rette registreringerne."), {
              link: (
                <Link
                  href="/admin/medarbejdere?vis=eksport#laas"
                  className="inline-flex min-h-[44px] items-center font-semibold underline"
                >
                  {t("Åbn måneden under Løn-eksport")}
                </Link>
              ),
            })}
          </p>
        )}
        {/* Reachable by keyboard when it scrolls sideways on a phone
            (axe, 13 December 2026: scrollable-region-focusable). */}
        <div
          className="relative mt-3 overflow-x-auto focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand-300"
          tabIndex={0}
          role="region"
          aria-label={t("Tabel over stemplinger, {month}", { month: t.month(month) })}
        >
          <table className="w-full min-w-[46rem] text-start text-sm">
            <thead className="text-paper/75">
              <tr className="border-b border-white/10">
                <th scope="col" className="px-5 py-2 text-start font-medium">
                  {t("Dag")}
                </th>
                <th scope="col" className="px-3 py-2 text-start font-medium">
                  {t("Registreringer")}
                </th>
                <th scope="col" className="px-3 py-2 text-start font-medium">
                  {t("Pause|kolonne")}
                </th>
                <th scope="col" className="px-3 py-2 text-start font-medium">
                  {t("Arbejdet")}
                </th>
                <th scope="col" className="px-3 py-2 text-start font-medium">
                  {t("Normtid")}
                </th>
                <th scope="col" className="px-5 py-2 text-start font-medium">
                  +/−
                </th>
              </tr>
            </thead>
            <tbody>
              {summary.days
                .filter((day) => day.date <= today)
                .map((day) => {
                  const dayEvents = monthEvents.filter((event) => localDate(event.at) === day.date);
                  /* A planned day or a day with a request shows even before
                     the balance counts it (13 December 2026): the day a
                     correction was asked for was missing from the table. */
                  if (
                    !dayEvents.length &&
                    !day.owedMinutes &&
                    !day.absence &&
                    !day.holiday &&
                    !shiftDates.has(day.date) &&
                    !requestDates.has(day.date)
                  )
                    return null;
                  return (
                    <tr
                      key={day.date}
                      className="border-b border-white/10 align-top last:border-b-0"
                      data-day={day.date}
                    >
                      <th scope="row" className="px-5 py-2.5 text-start font-semibold">
                        {/* The weekday raised, not the month: »Ons 25. nov.« */}
                        {t.day(day.date)} {t.date(day.date)}
                        {(day.absence || day.holiday) && (
                          <span className="block font-normal normal-case text-paper/75">
                            {day.absence
                              ? `${t(ABSENCE_LABEL.da[day.absence.kind])}${day.absence.half_day ? ` ${t("(halv dag)")}` : ""}`
                              : day.holiday
                                ? t(day.holiday)
                                : null}
                          </span>
                        )}
                        {day.flags.map((flag) => (
                          <span key={flag} className="block font-normal normal-case text-amber-300">
                            {t(FLAG_LABEL.da[flag])}
                          </span>
                        ))}
                      </th>
                      <td className="px-3 py-2.5">
                        {!dayEvents.length && shiftOn.get(day.date) && (
                          <span className="text-paper/75" data-day-planned>
                            {t("Planlagt {from}–{to}, ingen stempling", {
                              from: t.d(shiftOn.get(day.date)?.start ?? ""),
                              to: t.d(shiftOn.get(day.date)?.end ?? ""),
                            })}
                          </span>
                        )}
                        <ul className="space-y-1">
                          {dayEvents.map((event) => (
                            <li key={event.id} className={event.voided_at ? "text-paper/65" : ""}>
                              <span
                                className={`tabular-nums ${event.voided_at ? "line-through" : "font-semibold"}`}
                              >
                                {t.d(localTime(event.at))}
                              </span>{" "}
                              <span className={event.voided_at ? "line-through" : ""}>
                                {t(KIND_LABEL.da[event.kind])}
                              </span>{" "}
                              <span className="text-paper/65">
                                ({t(SOURCE_LABEL.da[event.source]).toLocaleLowerCase(t.lang === "fa" ? "fa" : "da-DK")})
                              </span>
                              {reasonText(t, event) && (
                                <span className="block text-amber-200" data-event-reason>
                                  {reasonText(t, event)}
                                </span>
                              )}
                              {event.note && event.reason !== "other" && (
                                <span className="block text-paper/75">{event.note}</span>
                              )}
                              {event.voided_at ? (
                                <span className="block text-paper/75">
                                  {t("Annulleret: {reason}", { reason: event.voided_reason ?? "" })}
                                </span>
                              ) : !monthLocked ? (
                                <details className="mt-0.5">
                                  <summary className="inline-flex min-h-[44px] cursor-pointer items-center text-[13px] text-brand-200 hover:text-paper">
                                    {t("Annullér")}
                                  </summary>
                                  <form
                                    method="post"
                                    action="/api/admin/medarbejdere/entry"
                                    className="mt-1 flex flex-wrap gap-2"
                                  >
                                    <input type="hidden" name="op" value="void" />
                                    <input type="hidden" name="id" value={id} />
                                    <input type="hidden" name="month" value={month} />
                                    <input type="hidden" name="event" value={event.id} />
                                    <label className="sr-only" htmlFor={`void-${event.id}`}>
                                      {t("Begrundelse")}
                                    </label>
                                    <input
                                      id={`void-${event.id}`}
                                      name="reason"
                                      required
                                      maxLength={300}
                                      placeholder={t("Begrundelse")}
                                      className={`${INPUT} min-w-0 basis-full sm:basis-48 sm:flex-1 placeholder:text-paper/65`}
                                    />
                                    <button className={BUTTON}>{t("Annullér")}</button>
                                  </form>
                                </details>
                              ) : null}
                            </li>
                          ))}
                        </ul>
                      </td>
                      <td className="px-3 py-2.5 tabular-nums">
                        {day.breakMinutes ? t.d(formatMinutes(day.breakMinutes)) : "–"}
                      </td>
                      <td className="px-3 py-2.5 tabular-nums">
                        {t.d(formatMinutes(day.workedMinutes))}
                      </td>
                      <td className="px-3 py-2.5 tabular-nums">{t.d(formatMinutes(day.owedMinutes))}</td>
                      <td
                        className={`px-5 py-2.5 tabular-nums ${
                          day.balanceMinutes < 0
                            ? "text-amber-300"
                            : day.balanceMinutes > 0
                              ? "text-emerald-300"
                              : ""
                        }`}
                      >
                        {t.d(formatMinutes(day.balanceMinutes, true))}
                      </td>
                    </tr>
                  );
                })}
            </tbody>
            <tfoot>
              <tr className="border-t border-white/20 font-semibold">
                <th scope="row" colSpan={3} className="px-5 py-2.5 text-start">
                  {t("I alt")}
                </th>
                <td className="px-3 py-2.5 tabular-nums">{t.d(formatMinutes(summary.workedMinutes))}</td>
                <td className="px-3 py-2.5 tabular-nums">{t.d(formatMinutes(summary.owedMinutes))}</td>
                <td className="px-5 py-2.5 tabular-nums">
                  {t.d(formatMinutes(summary.balanceMinutes, true))}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
        {/* Folded until it is needed (13 December 2026): open, the two
            forms of this page made it nine screens long on a phone. */}
        {!monthLocked && (
          <details className="group border-t border-white/10" data-add-entry>
            <summary className="flex min-h-[56px] cursor-pointer list-none items-center justify-between gap-3 px-5 font-semibold hover:text-brand-200 [&::-webkit-details-marker]:hidden">
              {t("Tilføj en glemt registrering")}
              <ChevronDownIcon className="h-4 w-4 text-brand-200 transition-transform group-open:rotate-180" />
            </summary>
            <form
              method="post"
              action="/api/admin/medarbejdere/entry"
              className="grid gap-3 px-5 pb-5 sm:grid-cols-2 lg:grid-cols-5"
              aria-label={t("Tilføj en glemt registrering")}
            >
              <input type="hidden" name="op" value="add" />
              <input type="hidden" name="id" value={id} />
              <input type="hidden" name="month" value={month} />
              <div>
                <label htmlFor="add-kind" className={EYEBROW}>
                  {t("Type")}
                </label>
                <select id="add-kind" name="kind" className={`${INPUT} mt-1 block w-full`}>
                  {(["in", "out", "break_start", "break_end"] as const).map((kind) => (
                    <option key={kind} value={kind}>
                      {t(KIND_LABEL.da[kind])}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="add-date" className={EYEBROW}>
                  {t("Dato")}
                </label>
                <input
                  id="add-date"
                  name="date"
                  type="date"
                  required
                  max={today}
                  defaultValue={today}
                  className={`${INPUT} mt-1 block w-full`}
                />
              </div>
              <div>
                <label htmlFor="add-time" className={EYEBROW}>
                  {t("Klokken")}
                </label>
                <input
                  id="add-time"
                  name="time"
                  type="time"
                  required
                  className={`${INPUT} mt-1 block w-full`}
                />
              </div>
              <div className="lg:col-span-2">
                <label htmlFor="add-reason" className={EYEBROW}>
                  {t("Begrundelse (medarbejderen kan se den)")}
                </label>
                <input
                  id="add-reason"
                  name="reason"
                  required
                  maxLength={300}
                  className={`${INPUT} mt-1 block w-full`}
                />
              </div>
              <div className="sm:col-span-2 lg:col-span-5">
                <button className={PRIMARY_BUTTON}>{t("Tilføj registrering")}</button>
              </div>
            </form>
          </details>
        )}
      </section>

      <section id="fravaer" aria-labelledby="absence-title" className={`${CARD} p-5`}>
        <h2 id="absence-title" className="font-semibold">
          {t("Fravær")}
        </h2>
        {absences.length ? (
          <ul className="mt-3 divide-y divide-white/10 text-sm">
            {absences.slice(0, 30).map((item) => (
              <li
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-2 py-2.5"
              >
                <span>
                  <span className="font-semibold">{t(ABSENCE_LABEL.da[item.kind])}</span>{" "}
                  <span className="text-paper/75">
                    {t.join(
                      [
                        `${
                          item.from_date === item.to_date
                            ? t.date(item.from_date)
                            : `${t.date(item.from_date)} – ${t.date(item.to_date)}`
                        }${item.half_day ? ` ${t("(halv dag)")}` : ""}`,
                        t(STATUS_LABEL.da[item.status]).toLocaleLowerCase(
                          t.lang === "fa" ? "fa" : "da-DK",
                        ),
                        item.requested_by === "admin" ? t("registreret af administrator") : "",
                      ].filter(Boolean),
                    )}
                  </span>
                  {item.note && <span className="block text-paper/75">{item.note}</span>}
                </span>
                {absenceLocked(item.from_date, item.to_date) ? (
                  <span className="text-sm text-amber-200">
                    {t("Låst måned.")}{" "}
                    <Link
                      href="/admin/medarbejdere?vis=eksport#laas"
                      className="inline-flex min-h-[44px] items-center underline"
                    >
                      {t("Åbn under Løn-eksport")}
                    </Link>
                  </span>
                ) : item.status === "requested" ? (
                  /* The same answer as under Anmodninger, with a message and a
                     reason to reject (13 December 2026). */
                  <div className="basis-full">
                    <Decide
                      action="/api/admin/medarbejdere/absence"
                      fields={{ absence: item.id, back: "staff", staff: id }}
                      id={item.id}
                      lang={t.lang}
                    />
                  </div>
                ) : item.status === "approved" ? (
                  <Confirm
                    label={t("Annullér")}
                    action="/api/admin/medarbejdere/absence"
                    fields={{ op: "cancel", id, absence: item.id }}
                    note={t("Fraværet fjernes, og dagene tæller igen som arbejdsdage.")}
                    tick={t("Annullér {kind} {date}", {
                      kind: t(ABSENCE_LABEL.da[item.kind]).toLocaleLowerCase(
                        t.lang === "fa" ? "fa" : "da-DK",
                      ),
                      date: t.date(item.from_date),
                    })}
                    align="right"
                  />
                ) : null}
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-2 text-sm text-paper/75">{t("Intet fravær registreret.")}</p>
        )}
        <details className="group mt-4 border-t border-white/10" data-add-absence>
          <summary className="flex min-h-[56px] cursor-pointer list-none items-center justify-between gap-3 font-semibold hover:text-brand-200 [&::-webkit-details-marker]:hidden">
            {t("Registrér fravær")}
            <ChevronDownIcon className="h-4 w-4 text-brand-200 transition-transform group-open:rotate-180" />
          </summary>
          <form
            method="post"
            action="/api/admin/medarbejdere/absence"
            className="grid gap-3 pb-1 sm:grid-cols-2 lg:grid-cols-4"
            aria-label={t("Registrér fravær")}
          >
            <input type="hidden" name="op" value="add" />
            <input type="hidden" name="id" value={id} />
            <div>
              <label htmlFor="abs-kind" className={EYEBROW}>
                {t("Type")}
              </label>
              <select id="abs-kind" name="kind" className={`${INPUT} mt-1 block w-full`}>
                {ABSENCE_KINDS.map((kind) => (
                  <option key={kind} value={kind}>
                    {t(ABSENCE_LABEL.da[kind])}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="abs-from" className={EYEBROW}>
                {t("Fra")}
              </label>
              <input
                id="abs-from"
                name="from"
                type="date"
                required
                className={`${INPUT} mt-1 block w-full`}
              />
            </div>
            <div>
              <label htmlFor="abs-to" className={EYEBROW}>
                {t("Til og med")}
              </label>
              <input id="abs-to" name="to" type="date" className={`${INPUT} mt-1 block w-full`} />
            </div>
            <label className="flex min-h-11 items-center gap-2 self-end text-sm">
              <input type="checkbox" name="half" className="check" /> {t("Halv dag")}
            </label>
            <div className="sm:col-span-2 lg:col-span-3">
              <label htmlFor="abs-note" className={EYEBROW}>
                {t("Bemærkning (valgfri)")}
              </label>
              <input
                id="abs-note"
                name="note"
                maxLength={500}
                className={`${INPUT} mt-1 block w-full`}
              />
            </div>
            <div className="self-end">
              <button className={PRIMARY_BUTTON}>{t("Registrér")}</button>
            </div>
          </form>
        </details>
      </section>

      <section id="profil" aria-labelledby="profile-title" className={`${CARD} p-5`}>
        <h2 id="profile-title" className="font-semibold">
          {t("Profil og kontrakt")}
        </h2>
        <form
          method="post"
          action="/api/admin/medarbejdere/staff"
          className="mt-4 grid gap-3 sm:grid-cols-2"
        >
          <input type="hidden" name="op" value="update" />
          <input type="hidden" name="id" value={id} />
          <StaffFields t={t} today={today} departments={departments} values={staff} />
          <label className="flex min-h-11 items-center gap-2 self-end text-sm">
            <input
              id="staff-active"
              type="checkbox"
              name="active"
              defaultChecked={staff.active}
              className="check"
            />{" "}
            {t("Aktiv (kan stemple)")}
          </label>
          {staff.active && (
            <>
              <input type="hidden" name="was_active" value="1" />
              <LeaveConfirm
                lang={t.lang}
                name={staff.name}
                leads={leads.length > 0}
                coming={shifts.filter((shift) => shift.date > today).length}
              />
            </>
          )}
          <div className="sm:col-span-2">
            <button className={PRIMARY_BUTTON}>{t("Gem profil")}</button>
          </div>
        </form>
      </section>

      {/* Access is a short list; the week needs room for five columns. */}
      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 xl:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <section id="adgang" aria-labelledby="access-title" className={`${CARD} min-w-0 p-5`}>
          <h2 id="access-title" className="font-semibold">
            {t("Login og adgang")}
          </h2>
          <dl className="mt-3 grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-2 text-sm">
            <dt className="text-paper/75">{t("Medarbejdernummer")}</dt>
            <dd className="font-semibold tabular-nums">{staff.number}</dd>
            <dt className="text-paper/75">{t("Brugernavn")}</dt>
            <dd className="font-semibold" data-username>
              {staff.username ?? t("Intet")}
            </dd>
            <dt className="text-paper/75">{t("PIN-kode")}</dt>
            <dd>
              {staff.pin_changed_at
                ? t("Valgt af medarbejderen {when}", { when: when(staff.pin_changed_at) ?? "" })
                : t("Udleveret af administrator, ikke skiftet endnu")}
            </dd>
            <dt className="text-paper/75">{t("Sidste login")}</dt>
            <dd>{when(staff.last_login_at) ?? t("Aldrig")}</dd>
            <dt className="text-paper/75">{t("Forkerte forsøg")}</dt>
            <dd
              className={locked ? "text-amber-300" : ""}
              data-access-lock={locked ? "locked" : "open"}
            >
              {locked
                ? t("Låst til kl. {time} efter fem forkerte PIN-koder", {
                    time: t.d(localTime(staff.locked_until as string)),
                  })
                : staff.failed_pins
                  ? t("{n} siden sidste rigtige", { n: staff.failed_pins })
                  : t("Ingen|forsøg")}
            </dd>
            <dt className="text-paper/75">{t("Glemt PIN-kode")}</dt>
            <dd className={staff.email ? "" : "text-amber-300"} data-access-email>
              {staff.email ? (
                <>
                  {t("Koden sendes kun til")}{" "}
                  <span dir="ltr" className="block text-start [overflow-wrap:anywhere]">
                    {staff.email}
                  </span>
                </>
              ) : (
                t("Ingen e-mail: medarbejderen kan ikke selv få en ny PIN-kode. Tilføj den under profilen.")
              )}
            </dd>
            {/* Reminders and notices go to the phone only (11 December 2026):
                without this line the manager could not know who gets none. */}
            <dt className="text-paper/75">{t("Beskeder")}</dt>
            <dd
              className={pushOn && detail.pushDevices === 0 && staff.active ? "text-amber-300" : ""}
              data-access-push={detail.pushDevices}
            >
              {!pushOn
                ? t("Ikke sat op på serveren")
                : detail.pushDevices === 0
                  ? t("Ikke slået til: påmindelser og beskeder når ikke frem. Medarbejderen slår dem til under Mig.")
                  : t.n("Slået til på én telefon", "Slået til på {n} telefoner", detail.pushDevices)}
            </dd>
            <dt className="text-paper/75">{t("Logger ind på")}</dt>
            <dd dir="ltr" className="text-start [overflow-wrap:anywhere]">
              {SITE_ORIGIN.replace(/^https?:\/\//, "")}/<wbr />
              medarbejder
            </dd>
          </dl>
          <form
            method="post"
            action="/api/admin/medarbejdere/staff"
            className="mt-4 flex flex-wrap items-end gap-2 border-t border-white/10 pt-4"
          >
            <input type="hidden" name="op" value="username" />
            <input type="hidden" name="id" value={id} />
            <div className="min-w-0 flex-1">
              <label htmlFor="access-username" className={EYEBROW}>
                {t("Brugernavn")}
              </label>
              <input
                id="access-username"
                name="username"
                required
                maxLength={32}
                pattern="(?=[^a-zA-Z]*[a-zA-Z])[a-zA-Z0-9][a-zA-Z0-9._\-]{1,31}"
                aria-describedby="access-username-rule"
                defaultValue={staff.username ?? ""}
                autoComplete="off"
                autoCapitalize="none"
                spellCheck={false}
                dir="ltr"
                className={`${INPUT} mt-1 block w-full text-start`}
              />
            </div>
            <button className={BUTTON}>{t("Gem brugernavn")}</button>
            <p id="access-username-rule" className="basis-full text-[13px] text-paper/75">
              {t("2 til 32 tegn: a–z, tal, punktum og bindestreg, mindst ét bogstav. Gemmes med små bogstaver.")}
            </p>
          </form>
          {/* The everyday action first, the two that sign the employee out
              behind a confirmation (13 December 2026): all four looked
              alike, and one press of either ended every session. */}
          <div className="mt-4 flex flex-wrap items-start gap-2 border-t border-white/10 pt-4">
            {(locked || staff.failed_pins > 0) && (
              <form method="post" action="/api/admin/medarbejdere/staff">
                <input type="hidden" name="op" value="unlock" />
                <input type="hidden" name="id" value={id} />
                <button className={BUTTON}>{t("Ophæv lås")}</button>
              </form>
            )}
            {staff.email && staffEmailConfigured() && (
              <form method="post" action="/api/admin/medarbejdere/staff">
                <input type="hidden" name="op" value="invite" />
                <input type="hidden" name="id" value={id} />
                <button className={BUTTON} data-staff-invite>
                  {t("Send invitation")}
                </button>
              </form>
            )}
            <Confirm
              label={t("Lav ny PIN-kode")}
              action="/api/admin/medarbejdere/staff"
              fields={{ op: "pin", id }}
              note={t("Den nye kode vises én gang her. Den gamle holder op med at virke, og medarbejderen logges ud på alle telefoner og tablets.")}
              tick={t("{name} skal have en ny PIN-kode", { name: staff.name })}
            />
            <Confirm
              label={t("Log ud på alle enheder")}
              action="/api/admin/medarbejdere/staff"
              fields={{ op: "signout", id }}
              note={t("Til en mistet telefon. PIN-koden er den samme; medarbejderen logger ind igen på sin nye.")}
              tick={t("Log {name} ud overalt", { name: staff.name })}
            />
          </div>
          <p className="mt-3 text-sm text-paper/75">
            {t("En invitation sender en kode, så medarbejderen selv vælger sin PIN-kode.")}
          </p>
        </section>

        <section id="arbejdstid" aria-labelledby="schedule-title" className={`${CARD} min-w-0 p-5`}>
          <h2 id="schedule-title" className="font-semibold">
            {t("Arbejdstid")}
          </h2>
          <p className="mt-1 text-sm text-paper/75">
            {staff.employment === "timeloen"
              ? t("Timelønnet: ingen normtid. En fast arbejdstid bruges kun til at vise planen.")
              : staff.schedule
                ? t("Fast arbejdstid, {time} timer om ugen. Normtiden og »mødt for sent« følger den; helligdage er fri.", {
                    time: t.d(formatMinutes(staff.weekly_minutes)),
                  })
                : t("Ingen fast arbejdstid: {time} timer om ugen fordelt på mandag til fredag. Sæt dage og tider her for deltid, skæve uger eller »mødt for sent«.", {
                    time: t.d(formatMinutes(staff.weekly_minutes)),
                  })}
          </p>
          <p className="mt-1 text-[13px] text-paper/75">
            {t("Kun dage med hak tæller; tiderne på de andre er et forslag.")}
          </p>
          <form method="post" action="/api/admin/medarbejdere/staff" className="mt-3">
            <input type="hidden" name="op" value="schedule" />
            <input type="hidden" name="id" value={id} />
            {/* A row per day. On a phone the day and its hours sit on one
                line and the three fields under it, so nothing hides off the
                card's edge; from sm the rows line up under one header. */}
            <div className="text-sm">
              <div
                aria-hidden="true"
                className={`hidden gap-x-2 pb-1.5 text-paper/75 sm:grid ${SCHEDULE_COLUMNS}`}
              >
                <span>{t("Dag")}</span>
                <span>{t("Møder")}</span>
                <span>{t("Går")}</span>
                <span>{t("Pause (min.)")}</span>
                <span className="text-end">{t("Timer")}</span>
              </div>
              {staff.employment !== "timeloen" && staff.weekly_minutes ? (
                <ScheduleSuggest weeklyMinutes={staff.weekly_minutes} />
              ) : null}
              <ul>
                {WEEKDAY_KEYS.map((key) => {
                  const plan = staff.schedule?.[key];
                  /* A suggestion from the contract, not 08–16 for everyone
                     (13 December 2026): the weekly hours over Monday to
                     Friday from 08:00 with half an hour's break, so a
                     30-hour week proposes 08:00–14:30. Hourly staff get none. */
                  const weekday = Number(key) <= 5 && suggestedDay !== null;
                  const name = t.weekday(WEEKDAY_DATE[key]);
                  return (
                    <li
                      key={key}
                      data-schedule-day={key}
                      className={`grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_4.5rem] items-end gap-x-2 gap-y-1 border-t border-white/10 py-2 transition-opacity has-[.check:not(:checked)]:opacity-80 sm:items-center ${SCHEDULE_COLUMNS}`}
                    >
                      <label className="col-span-2 inline-flex min-h-11 items-center gap-2 sm:col-span-1">
                        <input
                          type="checkbox"
                          name={`d${key}`}
                          defaultChecked={Boolean(plan)}
                          className="check"
                        />
                        {name}
                      </label>
                      <span className="self-center text-end tabular-nums text-paper/85 sm:order-last">
                        {plan ? t.d(formatMinutes(planMinutes(plan))) : "–"}
                      </span>
                      <div className="min-w-0">
                        <label
                          htmlFor={`d${key}-start`}
                          className="text-[13px] text-paper/75 sm:sr-only"
                        >
                          <span className="sr-only">{name}{t.lang === "fa" ? "، " : ", "}</span>
                          {t("Møder")}
                        </label>
                        <input
                          id={`d${key}-start`}
                          name={`d${key}_start`}
                          type="time"
                          defaultValue={plan?.start ?? (weekday ? "08:00" : "")}
                          className={`${INPUT} block w-full min-w-0 ps-2.5 pe-1.5`}
                        />
                      </div>
                      <div className="min-w-0">
                        <label
                          htmlFor={`d${key}-end`}
                          className="text-[13px] text-paper/75 sm:sr-only"
                        >
                          <span className="sr-only">{name}{t.lang === "fa" ? "، " : ", "}</span>
                          {t("Går")}
                        </label>
                        <input
                          id={`d${key}-end`}
                          name={`d${key}_end`}
                          type="time"
                          defaultValue={plan?.end ?? (weekday ? (suggestedDay ?? "") : "")}
                          className={`${INPUT} block w-full min-w-0 ps-2.5 pe-1.5`}
                        />
                      </div>
                      <div className="min-w-0">
                        <label
                          htmlFor={`d${key}-break`}
                          className="text-[13px] text-paper/75 sm:sr-only"
                        >
                          <span className="sr-only">{name}{t.lang === "fa" ? "، " : ", "}</span>
                          {t("Pause (min.)")}
                        </label>
                        <input
                          id={`d${key}-break`}
                          name={`d${key}_break`}
                          inputMode="numeric"
                          maxLength={3}
                          defaultValue={t.input(plan?.break ?? (weekday ? 30 : 0))}
                          className={`${INPUT} block w-full min-w-0`}
                        />
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              <button className={PRIMARY_BUTTON}>{t("Gem arbejdstid")}</button>
            </div>
          </form>
          {staff.schedule && (
            <form method="post" action="/api/admin/medarbejdere/staff" className="mt-2">
              <input type="hidden" name="op" value="schedule" />
              <input type="hidden" name="id" value={id} />
              <button className={BUTTON}>{t("Fjern fast arbejdstid")}</button>
            </form>
          )}
        </section>
      </div>

      <section id="log" aria-labelledby="log-title" className={`${CARD} p-5`}>
        <h2 id="log-title" className="font-semibold">
          {t("Log")}
        </h2>
        <p className="mt-1 text-sm text-paper/75">
          {t("De seneste 60 hændelser. Intet her kan rettes eller slettes.")}
        </p>
        {/* The ten newest open, the rest folded (14 December 2026): sixty
            lines made this page over 8,000px on a phone. */}
        <AuditList t={t} lines={audit.slice(0, 10)} />
        {audit.length > 10 && (
          <details className="mt-2">
            <summary className="inline-flex min-h-11 cursor-pointer items-center text-sm font-medium text-brand-200">
              {t("Vis {n} ældre", { n: audit.length - 10 })}
            </summary>
            <AuditList t={t} lines={audit.slice(10)} />
          </details>
        )}
      </section>
    </div>
    </PanelFrame>
  );
}

function AuditList({
  t,
  lines,
}: {
  t: T;
  lines: { at: string; action: string; actor: string; detail: Record<string, unknown> }[] }) {
  return (
    <ol className="mt-3 divide-y divide-white/10 text-sm">
      {lines.map((line, index) => (
        <li key={`${line.at}-${index}`} className="flex flex-wrap gap-x-3 py-1.5">
          <span className="tabular-nums text-paper/70">
            {t.date(localDate(line.at))} {t.d(localTime(line.at))}
          </span>
          <span>{t(auditLabel(line.action))}</span>
          <span className="text-paper/70">{t("af {who}", { who: ACTOR_TEXT(t, line.actor) })}</span>
          {typeof line.detail.reason === "string" && (
            <span className="w-full text-paper/75">
              {/* A stamp off the plan logs its reason as a code ("sorry",
                  "agreed", "other"), said here as the manager reads it beside
                  the time; any other reason is the words someone typed. */}
              {line.action.startsWith("stamp:") && typeof line.detail.deviation === "string"
                ? reasonText(t, {
                    deviation: line.detail.deviation as Deviation,
                    reason: line.detail.reason as ReasonCode,
                    note: typeof line.detail.note === "string" ? line.detail.note : null,
                  })
                : line.detail.reason}
            </span>
          )}
        </li>
      ))}
    </ol>
  );
}
