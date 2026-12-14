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
import { requireAdmin } from "@/lib/admin-auth";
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
  kroner,
  monthName,
  reasonLine,
  shortDate,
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
  weekday,
} from "@/lib/staff-time";

export const metadata: Metadata = { title: "Medarbejder" };
export const dynamic = "force-dynamic";

type Query = Record<string, string | string[] | undefined>;
const scalar = (value: Query[string]) => (typeof value === "string" ? value : "");
const WEEKDAYS = ["søn", "man", "tir", "ons", "tor", "fre", "lør"];

/* Day, start, end, break, hours: one set of columns for the header and the rows. */
const SCHEDULE_COLUMNS = "sm:grid-cols-[6.5rem_minmax(0,1fr)_minmax(0,1fr)_5.5rem_3rem]";

const WEEKDAY_NAMES: Record<(typeof WEEKDAY_KEYS)[number], string> = {
  "1": "Mandag",
  "2": "Tirsdag",
  "3": "Onsdag",
  "4": "Torsdag",
  "5": "Fredag",
  "6": "Lørdag",
  "7": "Søndag",
};
/* Who did it (13 December 2026): the panel was "leder" too, the same word
   as a department's leader, and a line could not say which. */
const ACTOR_TEXT = (actor: string) =>
  actor.startsWith("admin:")
    ? actor.slice(6)
    : actor === "admin"
    ? "administrator"
    : actor === "staff"
      ? "medarbejder"
      : actor.startsWith("terminal:")
        ? `stempelur (${actor.slice(9)})`
        : actor.startsWith("leader:")
          ? "afdelingsleder"
          : "system";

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
    value ? `${shortDate(localDate(value), "da")} kl. ${localTime(value)}` : null;
  const saved =
    scalar(query.gemt) === "laest"
      ? "De viste beskeder er markeret som læst."
      : SAVED[scalar(query.gemt)];
  const problem = PROBLEM[scalar(query.fejl)];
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
    ["regler", "Regler", 0],
    ["ferie", "Ferie", 0],
    ["beskeder", "Beskeder", 0],
    ["anmodninger", "Rettelser", requests.filter((item) => item.status === "requested").length],
    ["vagter", "Vagter", 0],
    ["tidsregistrering", "Tidsregistrering", 0],
    ["fravaer", "Fravær", absences.filter((item) => item.status === "requested").length],
    ["profil", "Profil", 0],
    ["adgang", "Adgang", 0],
    ["arbejdstid", "Arbejdstid", 0],
    ["log", "Log", 0],
  ];

  return (
    <div className="space-y-6">
      <KeepScroll />
      <header>
        <Link
          href="/admin/medarbejdere"
          className="inline-flex min-h-[44px] items-center gap-2 text-sm text-paper/75 hover:text-paper"
        >
          <ArrowLeftIcon />
          Medarbejdere
        </Link>
        <h1 className={`${PAGE_TITLE} mt-1`}>{staff.name}</h1>
        {/* Two short lines instead of one run of twelve facts (13 December
            2026): the contract first, the login and the balance under it. */}
        <p className="mt-1 flex flex-wrap items-center gap-x-1.5 text-sm text-paper/85">
          {leads.length > 0 && (
            <span className="inline-flex items-center gap-1 font-semibold text-amber-200">
              <LeaderCrown />
              Leder for {leads.join(" og ")}.
            </span>
          )}
          <span>
            {[
              staff.title,
              staff.department_id && departmentName ? departmentName : null,
              EMPLOYMENT_LABEL.da[staff.employment].toLowerCase(),
              staff.employment === "timeloen"
                ? null
                : `${formatMinutes(staff.weekly_minutes)} timer om ugen`,
              staff.country === "DK" ? "Danmark" : "Norge",
            ]
              .filter(Boolean)
              .join(", ")}
            {staff.active ? "" : ", fratrådt"}
          </span>
        </p>
        <p className="mt-0.5 text-[13px] text-paper/70">
          Nr. {staff.number}
          {staff.username ? `, brugernavn ${staff.username}` : ""}
          {staff.counts_from > staff.started_on
            ? `. Saldoen tæller fra ${shortDate(staff.counts_from, "da")}`
            : ""}
          {staff.locked_until && Date.parse(staff.locked_until) > Date.now()
            ? ". Låst efter forkerte PIN-koder"
            : ""}
        </p>
        {/* One row that scrolls sideways on a phone (13 December 2026):
            eleven links wrapped into three rows before any content. */}
        <nav
          aria-label="Gå til"
          className="relative -mx-4 mt-4 overflow-x-auto px-4 [mask-image:linear-gradient(to_right,#000_calc(100%_-_28px),transparent)] [scrollbar-width:none] sm:mx-0 sm:overflow-visible sm:px-0 sm:[mask-image:none]"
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
                      {count}
                      <span className="sr-only"> venter på dig</span>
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
            PIN-kode til {staff.name.split(/\s+/)[0]}
          </h2>
          <p className={`${FIGURE} mt-2 text-4xl tracking-[0.2em]`} data-pin-value>
            {newPin}
          </p>
          <p className="mt-3 max-w-2xl text-sm text-paper/75">
            Giv den kun til medarbejderen selv. Den vises ikke igen; glemmer medarbejderen den,
            laver du en ny. Medarbejderen logger ind på{" "}
            <span className="font-semibold text-paper">
              {SITE_ORIGIN.replace(/^https?:\/\//, "")}/medarbejder
            </span>{" "}
            med nummer <span className="font-semibold text-paper">{staff.number}</span> og koden, og
            kan selv skifte den bagefter.
          </p>
          {/* What to type at the login, side by side: the owner typed the
              name once, which is neither. */}
          <dl className="mt-3 grid max-w-md grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1 text-sm">
            <dt className="text-paper/75">Medarbejdernummer</dt>
            <dd className="font-semibold tabular-nums" data-login-number>
              {staff.number}
            </dd>
            {staff.username && (
              <>
                <dt className="text-paper/75">Eller brugernavn</dt>
                <dd className="font-semibold" data-login-username>
                  {staff.username}
                </dd>
              </>
            )}
            <dt className="text-paper/75">PIN-kode</dt>
            <dd className="font-semibold tabular-nums">{newPin}</dd>
          </dl>
          {/* The step the new-employee form cannot take (13 December 2026). */}
          {!staff.schedule && staff.employment !== "timeloen" && (
            <a
              href="#arbejdstid"
              className="mt-3 inline-flex min-h-11 items-center font-semibold text-brand-200 hover:text-paper"
            >
              Sæt fast arbejdstid nu, hvis dagene ligger fast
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
            Venter på dig
          </h2>
          <ul className="mt-1 flex flex-wrap gap-x-4 text-sm">
            {waitingAbsences.map((item) => (
              <li key={item.id}>
                <a
                  href="#fravaer"
                  className="inline-flex min-h-11 items-center font-semibold text-brand-200 hover:text-paper"
                >
                  {ABSENCE_LABEL.da[item.kind]}{" "}
                  {item.from_date === item.to_date
                    ? shortDate(item.from_date, "da")
                    : `${shortDate(item.from_date, "da")} – ${shortDate(item.to_date, "da")}`}
                </a>
              </li>
            ))}
            {waitingRequests.map((item) => (
              <li key={item.id}>
                <a
                  href="#anmodninger"
                  className="inline-flex min-h-11 items-center font-semibold text-brand-200 hover:text-paper"
                >
                  Rettelse {shortDate(item.date, "da")}
                </a>
              </li>
            ))}
            {unreadMessages.length > 0 && (
              <li>
                <a
                  href="#beskeder"
                  className="inline-flex min-h-11 items-center font-semibold text-brand-200 hover:text-paper"
                >
                  {unreadMessages.length === 1
                    ? "1 ulæst besked"
                    : `${unreadMessages.length} ulæste beskeder`}
                </a>
              </li>
            )}
          </ul>
        </section>
      )}

      <dl className="grid grid-cols-2 gap-2 sm:gap-3 xl:grid-cols-4">
        <div className={`${CARD} min-w-0 p-3 sm:p-4`}>
          <dt className={EYEBROW}>Nu</dt>
          <dd className={`${FIGURE} mt-1 text-2xl`}>
            {state.state === "in" ? "Inde" : state.state === "break" ? "Pause" : "Ude"}
            {state.since && (
              <span className="ml-2 text-base font-semibold text-paper/75">
                siden {localTime(state.since)}
              </span>
            )}
          </dd>
        </div>
        <div className={`${CARD} min-w-0 p-3 sm:p-4`}>
          <dt className={EYEBROW}>Saldo til og med i dag</dt>
          <dd
            className={`${FIGURE} mt-1 text-2xl ${balance < 0 ? "text-amber-300" : balance > 0 ? "text-emerald-300" : ""}`}
          >
            {formatMinutes(balance, true)}
          </dd>
        </div>
        <div className={`${CARD} min-w-0 p-3 sm:p-4`}>
          <dt className={EYEBROW}>{monthName(month, "da")}</dt>
          <dd className={`${FIGURE} mt-1 text-2xl`}>
            {formatMinutes(summary.workedMinutes)}
            <span className="ml-1 text-base font-semibold text-paper/70">
              / {formatMinutes(summary.owedMinutes)}
            </span>
            {staff.hourly_rate_ore ? (
              <span className="mt-1 block text-sm font-semibold text-paper/85" data-pay-month>
                {kroner(Math.round((summary.workedMinutes / 60) * staff.hourly_rate_ore), "da")} før
                skat, {kroner(staff.hourly_rate_ore, "da")} i timen
              </span>
            ) : null}
          </dd>
        </div>
        <div className={`${CARD} min-w-0 p-3 sm:p-4`}>
          <dt className={EYEBROW}>Fravær i {today.slice(0, 4)}</dt>
          <dd className="mt-1 text-sm leading-6">
            {/* A number and its unit never part over two lines; a year
                without any says so in two words (13 December 2026). */}
            {Object.values(year.absenceDays).every((value) => !value)
              ? "Intet fravær endnu"
              : [
                  ["Ferie", year.absenceDays.ferie + year.absenceDays.feriefridag],
                  ["sygdom", year.absenceDays.syg + year.absenceDays.barn_syg],
                  ["afspadsering", year.absenceDays.afspadsering],
                  [
                    "andet",
                    year.absenceDays.omsorgsdag +
                      year.absenceDays.kursus +
                      year.absenceDays.barsel +
                      year.absenceDays.fri,
                  ],
                ]
                  .map(([label, days]) => `${label} ${String(days).replace(".", ",")}\u00a0d.`)
                  .join(", ")}
          </dd>
        </div>
      </dl>

      {/* What the rules ask of the manager, and the holiday balance. */}
      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 xl:grid-cols-2">
        <section id="regler" aria-labelledby="rules-title" className={`${CARD} min-w-0 p-5`}>
          <h2 id="rules-title" className="font-semibold">
            Arbejdstidsregler
          </h2>
          <dl className="mt-3 grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-2 text-sm">
            <dt className="text-paper/75">Gennemsnit pr. uge, de sidste {AVERAGE_WEEKS} uger</dt>
            <dd
              className={`text-right font-semibold tabular-nums ${average > AVERAGE_LIMIT_MINUTES ? "text-amber-300" : ""}`}
              data-average-week={average}
            >
              {formatMinutes(average)}
            </dd>
            <dt className="text-paper/75">Dage uden 11 timers hvile, {monthName(month, "da")}</dt>
            <dd className="text-right font-semibold tabular-nums">{flagCount("short_rest")}</dd>
            <dt className="text-paper/75">7. dag i træk uden fridag, {monthName(month, "da")}</dt>
            <dd className="text-right font-semibold tabular-nums">{flagCount("no_day_off")}</dd>
          </dl>
          <p className="mt-3 text-sm text-paper/75">
            {average > AVERAGE_LIMIT_MINUTES
              ? "Over 48 timer om ugen i gennemsnit over fire måneder. Det tillader loven ikke."
              : "Højst 48 timer om ugen i gennemsnit over fire måneder, 11 timers hvile i døgnet og en fridag hver uge."}
          </p>
        </section>

        <section id="ferie" aria-labelledby="holiday-title" className={`${CARD} min-w-0 p-5`}>
          <h2 id="holiday-title" className="font-semibold">
            Ferie
          </h2>
          {holiday ? (
            <>
              <p className={`${FIGURE} mt-2 text-3xl`} data-holiday-left={holiday.left}>
                {String(holiday.left).replace(".", ",")}{" "}
                <span className="text-base font-semibold text-paper/75">dage tilbage</span>
              </p>
              <p className="mt-1 text-sm text-paper/75">
                Ferieåret {shortDate(holiday.start, "da")} – {shortDate(holiday.end, "da")}: optjent{" "}
                {String(holiday.earned).replace(".", ",")}, afholdt og godkendt{" "}
                {String(holiday.used).replace(".", ",")}
                {holiday.adjustment
                  ? `, rettet ${String(holiday.adjustment).replace(".", ",")}`
                  : ""}
                . 2,08 dage pr. måneds ansættelse.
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
                    Overført eller rettet (dage)
                  </label>
                  <input
                    id="holiday-days"
                    name="days"
                    inputMode="decimal"
                    maxLength={8}
                    defaultValue={String(staff.holiday_adjustment).replace(".", ",")}
                    className={`${INPUT} mt-1 block w-32`}
                  />
                </div>
                <button className={BUTTON}>Gem</button>
              </form>
            </>
          ) : (
            <p className="mt-2 text-sm text-paper/75">
              Ansat i Norge: feriedagene følger den norske ferielov og tælles ikke her. Afholdt
              ferie i år: {String(year.absenceDays.ferie).replace(".", ",")} dage.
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
            Beskeder
          </h2>
          {messages.length > 0 && (
            <a
              href="#staff-latest-message"
              className="inline-flex min-h-[44px] items-center text-sm font-semibold text-brand-200 hover:text-paper"
              data-latest-message-link
            >
              Gå til nyeste besked
            </a>
          )}
          {messages.length ? (
            <ol className="mt-3 max-h-[28rem] space-y-2.5 overflow-y-auto pr-1" data-admin-thread>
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
                          ? "rounded-br-md bg-brand-600 text-white"
                          : "rounded-bl-md bg-[var(--admin-inset)] text-paper"
                      }`}
                      data-message={item.sender}
                    >
                      <p className="whitespace-pre-wrap break-words">{item.body}</p>
                      <p className={`mt-1 text-[13px] ${mine ? "text-white/80" : "text-paper/75"}`}>
                        {mine ? "Dig" : staff.name.split(/\s+/)[0]}, {when(item.at)}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ol>
          ) : (
            <p className="mt-2 text-sm text-paper/75">Ingen beskeder endnu.</p>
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
                {unreadMessages.length === 1
                  ? "1 ulæst besked"
                  : `${unreadMessages.length} ulæste beskeder`}
                . Et svar herunder markerer {unreadMessages.length === 1 ? "den" : "dem"} som læst.
              </p>
              <button className={BUTTON}>Markér som læst uden at svare</button>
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
              Skriv til {staff.name.split(/\s+/)[0]}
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
              <button className={PRIMARY_BUTTON}>Send</button>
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
              Rettelser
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
                      {KIND_LABEL.da[item.event_kind]} kl. {item.time},{" "}
                      {WEEKDAYS[weekday(item.date)]} {shortDate(item.date, "da")}
                    </p>
                    <p className="text-paper/75">{item.reason}</p>
                    {item.status === "requested" ? (
                      <div>
                        {!absenceLocked(item.date, item.date) && (
                          <Decide
                            action="/api/admin/medarbejdere/request"
                            fields={{ request: item.id, from: "staff", staff: id }}
                            id={`req-${item.id}`}
                          />
                        )}
                        {absenceLocked(item.date, item.date) && (
                          <p className="basis-full text-sm text-amber-200">
                            Måneden er låst.{" "}
                            <Link
                              href="/admin/medarbejdere?vis=eksport#laas"
                              className="inline-flex min-h-[44px] items-center underline"
                            >
                              Åbn den under Løn-eksport
                            </Link>{" "}
                            for at godkende.
                          </p>
                        )}
                      </div>
                    ) : (
                      <p className="mt-1 text-paper/75">
                        {item.status === "approved" ? "Godkendt" : "Afvist"}
                        {item.decision_note ? `: ${item.decision_note}` : ""}
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-sm text-paper/75">Ingen rettelser fra medarbejderen.</p>
            )}
          </section>

          <section id="vagter" aria-labelledby="shifts-title" className={`${CARD} min-w-0 p-5`}>
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 id="shifts-title" className="font-semibold">
                Vagter de næste 14 dage
              </h2>
              <p className="w-full text-[13px] text-paper/75">
                Som medarbejderen har dem. Ændringer, der ikke er sendt, står kun i vagtplanen.
              </p>
              <Link
                href={`/admin/medarbejdere?vis=vagtplan&uge=${weekStart(today)}#vagtplan`}
                className="inline-flex min-h-[44px] items-center text-sm font-semibold text-brand-300 hover:text-paper"
              >
                Ret i vagtplanen
              </Link>
            </div>
            <ul className="mt-2 divide-y divide-white/10 text-sm">
              {Array.from({ length: 14 }, (_, index) => addDays(today, index)).map((date) => {
                const dayPlan = planFor(date, staff);
                const norm = expectedMinutes(date, staff);
                return (
                  <li key={date} className="flex justify-between gap-3 py-1.5">
                    <span>
                      <span className="capitalize">{WEEKDAYS[weekday(date)]}</span>{" "}
                      {shortDate(date, "da")}
                    </span>
                    <span className="text-right tabular-nums text-paper/85">
                      {dayPlan
                        ? `${dayPlan.start}–${dayPlan.end}${staff.planned[date] ? "" : " (fast)"}`
                        : norm > 0
                          ? `Normtid ${formatMinutes(norm)}`
                          : "Ingen vagt"}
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
                            Kan ikke {item.start ? `${item.start}–${item.end}` : "hele dagen"}
                            {item.repeating ? " (fast)" : ""}
                          </span>
                        ))}
                    </span>
                  </li>
                );
              })}
            </ul>
            {availabilityRules.length > 0 && (
              <div className="mt-4" data-detail-rules>
                <h3 className="text-sm font-semibold">Faste tider, medarbejderen ikke kan</h3>
                <ul className="mt-1 space-y-1 text-sm text-paper/85">
                  {availabilityRules.map((rule) => (
                    <li key={rule.id}>
                      {[
                        rule.weeks === "all"
                          ? `Hver ${STAFF_COPY.da.weekdayNames[rule.weekday - 1]}`
                          : STAFF_COPY.da.availInWeeks[rule.weeks].replace(
                              "{days}",
                              STAFF_COPY.da.weekdayPlural[rule.weekday - 1],
                            ),
                        rule.start ? `${rule.start}–${rule.end}` : "hele dagen",
                        rule.from > today ? `fra ${shortDate(rule.from, "da")}` : null,
                        rule.until ? `til og med ${shortDate(rule.until, "da")}` : null,
                      ]
                        .filter(Boolean)
                        .join(", ")}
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
            Tidsregistrering, {monthName(month, "da")}
          </h2>
          {/* ml-auto keeps the month buttons beside the month field on the
              right; with three items spread apart, "Forrige" stood alone in
              the middle of the header (round 6). */}
          <nav aria-label="Måned" className="ml-auto flex flex-wrap gap-2">
            <Link
              href={`/admin/medarbejdere/${id}?maaned=${previous}#tidsregistrering`}
              className={BUTTON}
            >
              Forrige
            </Link>
            {next <= thisMonth && (
              <Link
                href={`/admin/medarbejdere/${id}?maaned=${next}#tidsregistrering`}
                className={BUTTON}
              >
                Næste
              </Link>
            )}
            {month !== thisMonth && (
              <Link href={`/admin/medarbejdere/${id}#tidsregistrering`} className={BUTTON}>
                Denne måned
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
              Gå til måned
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
            <button className={BUTTON}>Gå til måned</button>
          </form>
        </div>
        {monthLocked && (
          <p className="mx-5 mt-3 text-sm text-amber-200" data-timesheet-locked>
            Måneden er godkendt til løn og låst.{" "}
            <Link
              href="/admin/medarbejdere?vis=eksport#laas"
              className="inline-flex min-h-[44px] items-center font-semibold underline"
            >
              Åbn måneden under Løn-eksport
            </Link>{" "}
            for at rette registreringerne.
          </p>
        )}
        {/* Reachable by keyboard when it scrolls sideways on a phone
            (axe, 13 December 2026: scrollable-region-focusable). */}
        <div
          className="relative mt-3 overflow-x-auto focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand-300"
          tabIndex={0}
          role="region"
          aria-label={`Tabel over stemplinger, ${monthName(month, "da")}`}
        >
          <table className="w-full min-w-[46rem] text-left text-sm">
            <thead className="text-paper/75">
              <tr className="border-b border-white/10">
                <th scope="col" className="px-5 py-2 font-medium">
                  Dag
                </th>
                <th scope="col" className="px-3 py-2 font-medium">
                  Registreringer
                </th>
                <th scope="col" className="px-3 py-2 font-medium">
                  Pause
                </th>
                <th scope="col" className="px-3 py-2 font-medium">
                  Arbejdet
                </th>
                <th scope="col" className="px-3 py-2 font-medium">
                  Normtid
                </th>
                <th scope="col" className="px-5 py-2 font-medium">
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
                      <th scope="row" className="px-5 py-2.5 font-semibold">
                        {/* The weekday raised, not the month: »Ons 25. nov.« */}
                        <span className="capitalize">{WEEKDAYS[weekday(day.date)]}</span>{" "}
                        {shortDate(day.date, "da")}
                        {(day.absence || day.holiday) && (
                          <span className="block font-normal normal-case text-paper/75">
                            {day.absence
                              ? `${ABSENCE_LABEL.da[day.absence.kind]}${day.absence.half_day ? " (halv dag)" : ""}`
                              : day.holiday}
                          </span>
                        )}
                        {day.flags.map((flag) => (
                          <span key={flag} className="block font-normal normal-case text-amber-300">
                            {FLAG_LABEL.da[flag]}
                          </span>
                        ))}
                      </th>
                      <td className="px-3 py-2.5">
                        {!dayEvents.length && shiftOn.get(day.date) && (
                          <span className="text-paper/75" data-day-planned>
                            Planlagt {shiftOn.get(day.date)?.start}–{shiftOn.get(day.date)?.end},
                            ingen stempling
                          </span>
                        )}
                        <ul className="space-y-1">
                          {dayEvents.map((event) => (
                            <li key={event.id} className={event.voided_at ? "text-paper/65" : ""}>
                              <span
                                className={`tabular-nums ${event.voided_at ? "line-through" : "font-semibold"}`}
                              >
                                {localTime(event.at)}
                              </span>{" "}
                              <span className={event.voided_at ? "line-through" : ""}>
                                {KIND_LABEL.da[event.kind]}
                              </span>{" "}
                              <span className="text-paper/65">
                                ({SOURCE_LABEL.da[event.source].toLowerCase()})
                              </span>
                              {reasonLine(event, "da") && (
                                <span className="block text-amber-200" data-event-reason>
                                  {reasonLine(event, "da")}
                                </span>
                              )}
                              {event.note && event.reason !== "other" && (
                                <span className="block text-paper/75">{event.note}</span>
                              )}
                              {event.voided_at ? (
                                <span className="block text-paper/75">
                                  Annulleret: {event.voided_reason}
                                </span>
                              ) : !monthLocked ? (
                                <details className="mt-0.5">
                                  <summary className="inline-flex min-h-[44px] cursor-pointer items-center text-[13px] text-brand-200 hover:text-paper">
                                    Annullér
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
                                      Begrundelse
                                    </label>
                                    <input
                                      id={`void-${event.id}`}
                                      name="reason"
                                      required
                                      maxLength={300}
                                      placeholder="Begrundelse"
                                      className={`${INPUT} min-w-0 basis-full sm:basis-48 sm:flex-1 placeholder:text-paper/65`}
                                    />
                                    <button className={BUTTON}>Annullér</button>
                                  </form>
                                </details>
                              ) : null}
                            </li>
                          ))}
                        </ul>
                      </td>
                      <td className="px-3 py-2.5 tabular-nums">
                        {day.breakMinutes ? formatMinutes(day.breakMinutes) : "–"}
                      </td>
                      <td className="px-3 py-2.5 tabular-nums">
                        {formatMinutes(day.workedMinutes)}
                      </td>
                      <td className="px-3 py-2.5 tabular-nums">{formatMinutes(day.owedMinutes)}</td>
                      <td
                        className={`px-5 py-2.5 tabular-nums ${
                          day.balanceMinutes < 0
                            ? "text-amber-300"
                            : day.balanceMinutes > 0
                              ? "text-emerald-300"
                              : ""
                        }`}
                      >
                        {formatMinutes(day.balanceMinutes, true)}
                      </td>
                    </tr>
                  );
                })}
            </tbody>
            <tfoot>
              <tr className="border-t border-white/20 font-semibold">
                <th scope="row" colSpan={3} className="px-5 py-2.5 text-left">
                  I alt
                </th>
                <td className="px-3 py-2.5 tabular-nums">{formatMinutes(summary.workedMinutes)}</td>
                <td className="px-3 py-2.5 tabular-nums">{formatMinutes(summary.owedMinutes)}</td>
                <td className="px-5 py-2.5 tabular-nums">
                  {formatMinutes(summary.balanceMinutes, true)}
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
              Tilføj en glemt registrering
              <ChevronDownIcon className="h-4 w-4 text-brand-200 transition-transform group-open:rotate-180" />
            </summary>
            <form
              method="post"
              action="/api/admin/medarbejdere/entry"
              className="grid gap-3 px-5 pb-5 sm:grid-cols-2 lg:grid-cols-5"
              aria-label="Tilføj en glemt registrering"
            >
              <input type="hidden" name="op" value="add" />
              <input type="hidden" name="id" value={id} />
              <input type="hidden" name="month" value={month} />
              <div>
                <label htmlFor="add-kind" className={EYEBROW}>
                  Type
                </label>
                <select id="add-kind" name="kind" className={`${INPUT} mt-1 block w-full`}>
                  {(["in", "out", "break_start", "break_end"] as const).map((kind) => (
                    <option key={kind} value={kind}>
                      {KIND_LABEL.da[kind]}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="add-date" className={EYEBROW}>
                  Dato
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
                  Klokken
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
                  Begrundelse (medarbejderen kan se den)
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
                <button className={PRIMARY_BUTTON}>Tilføj registrering</button>
              </div>
            </form>
          </details>
        )}
      </section>

      <section id="fravaer" aria-labelledby="absence-title" className={`${CARD} p-5`}>
        <h2 id="absence-title" className="font-semibold">
          Fravær
        </h2>
        {absences.length ? (
          <ul className="mt-3 divide-y divide-white/10 text-sm">
            {absences.slice(0, 30).map((item) => (
              <li
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-2 py-2.5"
              >
                <span>
                  <span className="font-semibold">{ABSENCE_LABEL.da[item.kind]}</span>{" "}
                  <span className="text-paper/75">
                    {item.from_date === item.to_date
                      ? shortDate(item.from_date, "da")
                      : `${shortDate(item.from_date, "da")} – ${shortDate(item.to_date, "da")}`}
                    {item.half_day ? " (halv dag)" : ""},{" "}
                    {STATUS_LABEL.da[item.status].toLowerCase()}
                    {item.requested_by === "admin" ? ", registreret af administrator" : ""}
                  </span>
                  {item.note && <span className="block text-paper/75">{item.note}</span>}
                </span>
                {absenceLocked(item.from_date, item.to_date) ? (
                  <span className="text-sm text-amber-200">
                    Låst måned.{" "}
                    <Link
                      href="/admin/medarbejdere?vis=eksport#laas"
                      className="inline-flex min-h-[44px] items-center underline"
                    >
                      Åbn under Løn-eksport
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
                    />
                  </div>
                ) : item.status === "approved" ? (
                  <Confirm
                    label="Annullér"
                    action="/api/admin/medarbejdere/absence"
                    fields={{ op: "cancel", id, absence: item.id }}
                    note="Fraværet fjernes, og dagene tæller igen som arbejdsdage."
                    tick={`Annullér ${ABSENCE_LABEL.da[item.kind].toLowerCase()} ${shortDate(item.from_date, "da")}`}
                    align="right"
                  />
                ) : null}
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-2 text-sm text-paper/75">Intet fravær registreret.</p>
        )}
        <details className="group mt-4 border-t border-white/10" data-add-absence>
          <summary className="flex min-h-[56px] cursor-pointer list-none items-center justify-between gap-3 font-semibold hover:text-brand-200 [&::-webkit-details-marker]:hidden">
            Registrér fravær
            <ChevronDownIcon className="h-4 w-4 text-brand-200 transition-transform group-open:rotate-180" />
          </summary>
          <form
            method="post"
            action="/api/admin/medarbejdere/absence"
            className="grid gap-3 pb-1 sm:grid-cols-2 lg:grid-cols-4"
            aria-label="Registrér fravær"
          >
            <input type="hidden" name="op" value="add" />
            <input type="hidden" name="id" value={id} />
            <div>
              <label htmlFor="abs-kind" className={EYEBROW}>
                Type
              </label>
              <select id="abs-kind" name="kind" className={`${INPUT} mt-1 block w-full`}>
                {ABSENCE_KINDS.map((kind) => (
                  <option key={kind} value={kind}>
                    {ABSENCE_LABEL.da[kind]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="abs-from" className={EYEBROW}>
                Fra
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
                Til og med
              </label>
              <input id="abs-to" name="to" type="date" className={`${INPUT} mt-1 block w-full`} />
            </div>
            <label className="flex min-h-11 items-center gap-2 self-end text-sm">
              <input type="checkbox" name="half" className="check" /> Halv dag
            </label>
            <div className="sm:col-span-2 lg:col-span-3">
              <label htmlFor="abs-note" className={EYEBROW}>
                Bemærkning (valgfri)
              </label>
              <input
                id="abs-note"
                name="note"
                maxLength={500}
                className={`${INPUT} mt-1 block w-full`}
              />
            </div>
            <div className="self-end">
              <button className={PRIMARY_BUTTON}>Registrér</button>
            </div>
          </form>
        </details>
      </section>

      <section id="profil" aria-labelledby="profile-title" className={`${CARD} p-5`}>
        <h2 id="profile-title" className="font-semibold">
          Profil og kontrakt
        </h2>
        <form
          method="post"
          action="/api/admin/medarbejdere/staff"
          className="mt-4 grid gap-3 sm:grid-cols-2"
        >
          <input type="hidden" name="op" value="update" />
          <input type="hidden" name="id" value={id} />
          <StaffFields today={today} departments={departments} values={staff} />
          <label className="flex min-h-11 items-center gap-2 self-end text-sm">
            <input
              id="staff-active"
              type="checkbox"
              name="active"
              defaultChecked={staff.active}
              className="check"
            />{" "}
            Aktiv (kan stemple)
          </label>
          {staff.active && (
            <>
              <input type="hidden" name="was_active" value="1" />
              <LeaveConfirm
                name={staff.name}
                leads={leads.length > 0}
                coming={shifts.filter((shift) => shift.date > today).length}
              />
            </>
          )}
          <div className="sm:col-span-2">
            <button className={PRIMARY_BUTTON}>Gem profil</button>
          </div>
        </form>
      </section>

      {/* Access is a short list; the week needs room for five columns. */}
      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 xl:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <section id="adgang" aria-labelledby="access-title" className={`${CARD} min-w-0 p-5`}>
          <h2 id="access-title" className="font-semibold">
            Login og adgang
          </h2>
          <dl className="mt-3 grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-2 text-sm">
            <dt className="text-paper/75">Medarbejdernummer</dt>
            <dd className="font-semibold tabular-nums">{staff.number}</dd>
            <dt className="text-paper/75">Brugernavn</dt>
            <dd className="font-semibold" data-username>
              {staff.username ?? "Intet"}
            </dd>
            <dt className="text-paper/75">PIN-kode</dt>
            <dd>
              {staff.pin_changed_at
                ? `Valgt af medarbejderen ${when(staff.pin_changed_at)}`
                : "Udleveret af administrator, ikke skiftet endnu"}
            </dd>
            <dt className="text-paper/75">Sidste login</dt>
            <dd>{when(staff.last_login_at) ?? "Aldrig"}</dd>
            <dt className="text-paper/75">Forkerte forsøg</dt>
            <dd
              className={locked ? "text-amber-300" : ""}
              data-access-lock={locked ? "locked" : "open"}
            >
              {locked
                ? `Låst til kl. ${localTime(staff.locked_until as string)} efter fem forkerte PIN-koder`
                : staff.failed_pins
                  ? `${staff.failed_pins} siden sidste rigtige`
                  : "Ingen"}
            </dd>
            <dt className="text-paper/75">Glemt PIN-kode</dt>
            <dd className={staff.email ? "" : "text-amber-300"} data-access-email>
              {staff.email ? (
                <>
                  Koden sendes kun til{" "}
                  <span className="block [overflow-wrap:anywhere]">{staff.email}</span>
                </>
              ) : (
                "Ingen e-mail: medarbejderen kan ikke selv få en ny PIN-kode. Tilføj den under profilen."
              )}
            </dd>
            {/* Reminders and notices go to the phone only (11 December 2026):
                without this line the manager could not know who gets none. */}
            <dt className="text-paper/75">Beskeder</dt>
            <dd
              className={pushOn && detail.pushDevices === 0 && staff.active ? "text-amber-300" : ""}
              data-access-push={detail.pushDevices}
            >
              {!pushOn
                ? "Ikke sat op på serveren"
                : detail.pushDevices === 0
                  ? "Ikke slået til: påmindelser og beskeder når ikke frem. Medarbejderen slår dem til under Mig."
                  : detail.pushDevices === 1
                    ? "Slået til på én telefon"
                    : `Slået til på ${detail.pushDevices} telefoner`}
            </dd>
            <dt className="text-paper/75">Logger ind på</dt>
            <dd className="[overflow-wrap:anywhere]">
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
                Brugernavn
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
                className={`${INPUT} mt-1 block w-full`}
              />
            </div>
            <button className={BUTTON}>Gem brugernavn</button>
            <p id="access-username-rule" className="basis-full text-[13px] text-paper/75">
              2 til 32 tegn: a–z, tal, punktum og bindestreg, mindst ét bogstav. Gemmes med små
              bogstaver.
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
                <button className={BUTTON}>Ophæv lås</button>
              </form>
            )}
            {staff.email && staffEmailConfigured() && (
              <form method="post" action="/api/admin/medarbejdere/staff">
                <input type="hidden" name="op" value="invite" />
                <input type="hidden" name="id" value={id} />
                <button className={BUTTON} data-staff-invite>
                  Send invitation
                </button>
              </form>
            )}
            <Confirm
              label="Lav ny PIN-kode"
              action="/api/admin/medarbejdere/staff"
              fields={{ op: "pin", id }}
              note="Den nye kode vises én gang her. Den gamle holder op med at virke, og medarbejderen logges ud på alle telefoner og tablets."
              tick={`${staff.name} skal have en ny PIN-kode`}
            />
            <Confirm
              label="Log ud på alle enheder"
              action="/api/admin/medarbejdere/staff"
              fields={{ op: "signout", id }}
              note="Til en mistet telefon. PIN-koden er den samme; medarbejderen logger ind igen på sin nye."
              tick={`Log ${staff.name} ud overalt`}
            />
          </div>
          <p className="mt-3 text-sm text-paper/75">
            En invitation sender en kode, så medarbejderen selv vælger sin PIN-kode.
          </p>
        </section>

        <section id="arbejdstid" aria-labelledby="schedule-title" className={`${CARD} min-w-0 p-5`}>
          <h2 id="schedule-title" className="font-semibold">
            Arbejdstid
          </h2>
          <p className="mt-1 text-sm text-paper/75">
            {staff.employment === "timeloen"
              ? "Timelønnet: ingen normtid. En fast arbejdstid bruges kun til at vise planen."
              : staff.schedule
                ? `Fast arbejdstid, ${formatMinutes(staff.weekly_minutes)} timer om ugen. Normtiden og »mødt for sent« følger den; helligdage er fri.`
                : `Ingen fast arbejdstid: ${formatMinutes(staff.weekly_minutes)} timer om ugen fordelt på mandag til fredag. Sæt dage og tider her for deltid, skæve uger eller »mødt for sent«.`}
          </p>
          <p className="mt-1 text-[13px] text-paper/75">
            Kun dage med hak tæller; tiderne på de andre er et forslag.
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
                <span>Dag</span>
                <span>Møder</span>
                <span>Går</span>
                <span>Pause (min.)</span>
                <span className="text-right">Timer</span>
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
                  const name = WEEKDAY_NAMES[key];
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
                      <span className="self-center text-right tabular-nums text-paper/85 sm:order-last">
                        {plan ? formatMinutes(planMinutes(plan)) : "–"}
                      </span>
                      <div className="min-w-0">
                        <label
                          htmlFor={`d${key}-start`}
                          className="text-[13px] text-paper/75 sm:sr-only"
                        >
                          <span className="sr-only">{name}, </span>Møder
                        </label>
                        <input
                          id={`d${key}-start`}
                          name={`d${key}_start`}
                          type="time"
                          defaultValue={plan?.start ?? (weekday ? "08:00" : "")}
                          className={`${INPUT} block w-full min-w-0 pl-2.5 pr-1.5`}
                        />
                      </div>
                      <div className="min-w-0">
                        <label
                          htmlFor={`d${key}-end`}
                          className="text-[13px] text-paper/75 sm:sr-only"
                        >
                          <span className="sr-only">{name}, </span>Går
                        </label>
                        <input
                          id={`d${key}-end`}
                          name={`d${key}_end`}
                          type="time"
                          defaultValue={plan?.end ?? (weekday ? (suggestedDay ?? "") : "")}
                          className={`${INPUT} block w-full min-w-0 pl-2.5 pr-1.5`}
                        />
                      </div>
                      <div className="min-w-0">
                        <label
                          htmlFor={`d${key}-break`}
                          className="text-[13px] text-paper/75 sm:sr-only"
                        >
                          <span className="sr-only">{name}, </span>Pause (min.)
                        </label>
                        <input
                          id={`d${key}-break`}
                          name={`d${key}_break`}
                          inputMode="numeric"
                          maxLength={3}
                          defaultValue={String(plan?.break ?? (weekday ? 30 : 0))}
                          className={`${INPUT} block w-full min-w-0`}
                        />
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              <button className={PRIMARY_BUTTON}>Gem arbejdstid</button>
            </div>
          </form>
          {staff.schedule && (
            <form method="post" action="/api/admin/medarbejdere/staff" className="mt-2">
              <input type="hidden" name="op" value="schedule" />
              <input type="hidden" name="id" value={id} />
              <button className={BUTTON}>Fjern fast arbejdstid</button>
            </form>
          )}
        </section>
      </div>

      <section id="log" aria-labelledby="log-title" className={`${CARD} p-5`}>
        <h2 id="log-title" className="font-semibold">
          Log
        </h2>
        <p className="mt-1 text-sm text-paper/75">
          De seneste 60 hændelser. Intet her kan rettes eller slettes.
        </p>
        {/* The ten newest open, the rest folded (14 December 2026): sixty
            lines made this page over 8,000px on a phone. */}
        <AuditList lines={audit.slice(0, 10)} />
        {audit.length > 10 && (
          <details className="mt-2">
            <summary className="inline-flex min-h-11 cursor-pointer items-center text-sm font-medium text-brand-200">
              Vis {audit.length - 10} ældre
            </summary>
            <AuditList lines={audit.slice(10)} />
          </details>
        )}
      </section>
    </div>
  );
}

function AuditList({ lines }: { lines: { at: string; action: string; actor: string; detail: Record<string, unknown> }[] }) {
  return (
    <ol className="mt-3 divide-y divide-white/10 text-sm">
      {lines.map((line, index) => (
        <li key={`${line.at}-${index}`} className="flex flex-wrap gap-x-3 py-1.5">
          <span className="tabular-nums text-paper/70">
            {shortDate(localDate(line.at), "da")} {localTime(line.at)}
          </span>
          <span>{auditLabel(line.action)}</span>
          <span className="text-paper/70">af {ACTOR_TEXT(line.actor)}</span>
          {typeof line.detail.reason === "string" && (
            <span className="w-full text-paper/75">{line.detail.reason}</span>
          )}
        </li>
      ))}
    </ol>
  );
}
