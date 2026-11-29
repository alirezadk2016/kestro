import Link from "next/link";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";

import { ArrowLeftIcon } from "@/components/admin/icons";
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
import {
  ABSENCE_LABEL,
  EMPLOYMENT_LABEL,
  FLAG_LABEL,
  KIND_LABEL,
  SOURCE_LABEL,
  STATUS_LABEL,
  monthName,
  shortDate,
} from "@/lib/staff-copy";
import { adminDepartments, adminStaffDetail } from "@/lib/staff-db";
import {
  ABSENCE_KINDS,
  WEEKDAY_KEYS,
  planMinutes,
  clockState,
  formatMinutes,
  isMonth,
  localDate,
  localTime,
  monthDays,
  summarize,
  weekday,
} from "@/lib/staff-time";

export const dynamic = "force-dynamic";

type Query = Record<string, string | string[] | undefined>;
const scalar = (value: Query[string]) => (typeof value === "string" ? value : "");
const WEEKDAYS = ["søn", "man", "tir", "ons", "tor", "fre", "lør"];

const ACTION_TEXT: Record<string, string> = {
  login: "Loggede ind",
  "pin:wrong": "Forkert PIN-kode",
  "pin:change": "Skiftede PIN-kode",
  "pin:reset": "Ny PIN-kode fra leder",
  "staff:create": "Oprettet",
  "staff:update": "Profil ændret",
  "stamp:in": "Stemplede ind",
  "stamp:out": "Stemplede ud",
  "stamp:break_start": "Startede pause",
  "stamp:break_end": "Afsluttede pause",
  "event:add": "Registrering tilføjet af leder",
  "event:void": "Registrering annulleret af leder",
  "absence:request": "Bad om fravær",
  "absence:report": "Meldte sygdom",
  "absence:cancel": "Fravær trukket tilbage",
  "absence:add": "Fravær registreret af leder",
  "absence:approve": "Fravær godkendt",
  "absence:reject": "Fravær afvist",
  "username:set": "Brugernavn ændret",
  "pin:unlock": "Lås ophævet af leder",
  "session:revoke": "Logget ud på alle enheder af leder",
  "schedule:set": "Arbejdstid ændret",
};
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
const ACTOR_TEXT = (actor: string) =>
  actor === "admin"
    ? "leder"
    : actor === "staff"
      ? "medarbejder"
      : actor.startsWith("terminal:")
        ? `stempelur (${actor.slice(9)})`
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
  const [detail, departments] = await Promise.all([adminStaffDetail(id), adminDepartments()]);
  if (!detail) notFound();
  const query = await searchParams;

  const { staff, events, absences, audit } = detail;
  const now = new Date();
  const today = localDate(now);
  const thisMonth = today.slice(0, 7);
  const requested = scalar(query.maaned);
  const month = isMonth(requested) && requested <= thisMonth ? requested : thisMonth;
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
  const locked = Boolean(staff.locked_until && Date.parse(staff.locked_until) > Date.now());
  const when = (value: string | null) =>
    value ? `${shortDate(localDate(value), "da")} kl. ${localTime(value)}` : null;
  const saved = SAVED[scalar(query.gemt)];
  const problem = PROBLEM[scalar(query.fejl)];
  const monthEvents = events.filter((event) => localDate(event.at).slice(0, 7) === month);

  return (
    <div className="space-y-6">
      <header>
        <Link
          href="/admin/medarbejdere"
          className="inline-flex min-h-[44px] items-center gap-2 text-sm text-paper/75 hover:text-paper"
        >
          <ArrowLeftIcon />
          Medarbejdere
        </Link>
        <h1 className={`${PAGE_TITLE} mt-1`}>{staff.name}</h1>
        <p className="mt-1 text-sm text-paper/75">
          Nr. {staff.number}
          {staff.username ? `, brugernavn ${staff.username}` : ""}
          {staff.title ? `, ${staff.title}` : ""}
          {staff.department_id && departmentName ? `, ${departmentName}` : ""},{" "}
          {EMPLOYMENT_LABEL.da[staff.employment].toLowerCase()},{" "}
          {staff.country === "DK" ? "Danmark" : "Norge"}
          {staff.employment === "timeloen"
            ? ""
            : `, ${formatMinutes(staff.weekly_minutes)} timer om ugen`}
          {staff.active ? "" : ", fratrådt"}
          {staff.counts_from > staff.started_on
            ? `, saldoen tæller fra ${shortDate(staff.counts_from, "da")}, da medarbejderen kom på stempeluret`
            : ""}
          {staff.locked_until && Date.parse(staff.locked_until) > Date.now()
            ? ", låst efter forkerte PIN-koder"
            : ""}
        </p>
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
        </section>
      )}

      {(saved || problem) && !newPin && (
        <p
          role="status"
          className={`${CARD} px-4 py-3 text-sm ${problem ? "text-amber-200" : "text-paper"}`}
        >
          {problem ?? saved}
        </p>
      )}

      <dl className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <div className={`${CARD} p-4`}>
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
        <div className={`${CARD} p-4`}>
          <dt className={EYEBROW}>Saldo til og med i dag</dt>
          <dd
            className={`${FIGURE} mt-1 text-2xl ${balance < 0 ? "text-amber-300" : balance > 0 ? "text-emerald-300" : ""}`}
          >
            {formatMinutes(balance, true)}
          </dd>
        </div>
        <div className={`${CARD} p-4`}>
          <dt className={EYEBROW}>{monthName(month, "da")}</dt>
          <dd className={`${FIGURE} mt-1 text-2xl`}>
            {formatMinutes(summary.workedMinutes)}
            <span className="ml-1 text-base font-semibold text-paper/70">
              / {formatMinutes(summary.owedMinutes)}
            </span>
          </dd>
        </div>
        <div className={`${CARD} p-4`}>
          <dt className={EYEBROW}>Fravær i {today.slice(0, 4)}</dt>
          <dd className="mt-1 text-sm leading-6">
            Ferie {String(year.absenceDays.ferie).replace(".", ",")} d., sygdom{" "}
            {String(year.absenceDays.syg + year.absenceDays.barn_syg).replace(".", ",")} d.,
            afspadsering {String(year.absenceDays.afspadsering).replace(".", ",")} d.
          </dd>
        </div>
      </dl>

      <section
        id="tidsregistrering"
        aria-labelledby="sheet-title"
        className={`${CARD} overflow-hidden`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2 px-5 pt-5">
          <h2 id="sheet-title" className="font-semibold">
            Tidsregistrering, {monthName(month, "da")}
          </h2>
          <nav aria-label="Måned" className="flex gap-2">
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
          </nav>
        </div>
        <div className="mt-3 overflow-x-auto">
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
                  if (!dayEvents.length && !day.owedMinutes && !day.absence && !day.holiday)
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
                              {event.note && (
                                <span className="block text-paper/75">{event.note}</span>
                              )}
                              {event.voided_at ? (
                                <span className="block text-paper/75">
                                  Annulleret: {event.voided_reason}
                                </span>
                              ) : (
                                <details className="mt-0.5">
                                  <summary className="inline-flex min-h-[44px] cursor-pointer items-center text-xs text-brand-200 hover:text-paper">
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
                                      className={`${INPUT} min-w-0 flex-1 placeholder:text-paper/65`}
                                    />
                                    <button className={BUTTON}>Annullér</button>
                                  </form>
                                </details>
                              )}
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
        <form
          method="post"
          action="/api/admin/medarbejdere/entry"
          className="grid gap-3 border-t border-white/10 p-5 sm:grid-cols-2 lg:grid-cols-5"
          aria-labelledby="add-title"
        >
          <h3 id="add-title" className="font-semibold sm:col-span-2 lg:col-span-5">
            Tilføj en glemt registrering
          </h3>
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
                    {item.requested_by === "admin" ? ", registreret af leder" : ""}
                  </span>
                  {item.note && <span className="block text-paper/75">{item.note}</span>}
                </span>
                {item.status === "requested" ? (
                  <form
                    method="post"
                    action="/api/admin/medarbejdere/absence"
                    className="flex gap-2"
                  >
                    <input type="hidden" name="absence" value={item.id} />
                    <input type="hidden" name="back" value="staff" />
                    <button name="op" value="approve" className={PRIMARY_BUTTON}>
                      Godkend
                    </button>
                    <button name="op" value="reject" className={BUTTON}>
                      Afvis
                    </button>
                  </form>
                ) : item.status === "approved" ? (
                  <form method="post" action="/api/admin/medarbejdere/absence">
                    <input type="hidden" name="op" value="cancel" />
                    <input type="hidden" name="id" value={id} />
                    <input type="hidden" name="absence" value={item.id} />
                    <button className={BUTTON}>Annullér</button>
                  </form>
                ) : null}
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-2 text-sm text-paper/75">Intet fravær registreret.</p>
        )}
        <form
          method="post"
          action="/api/admin/medarbejdere/absence"
          className="mt-4 grid gap-3 border-t border-white/10 pt-4 sm:grid-cols-2 lg:grid-cols-4"
        >
          <h3 className="font-semibold sm:col-span-2 lg:col-span-4">Registrér fravær</h3>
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
            <input type="checkbox" name="half" className="h-5 w-5 accent-brand-500" /> Halv dag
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
              type="checkbox"
              name="active"
              defaultChecked={staff.active}
              className="h-5 w-5 accent-brand-500"
            />{" "}
            Aktiv (kan stemple)
          </label>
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
                : "Udleveret af leder, ikke skiftet endnu"}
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
            <dt className="text-paper/75">Logger ind på</dt>
            <dd className="break-all">{SITE_ORIGIN.replace(/^https?:\/\//, "")}/medarbejder</dd>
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
                pattern="(?=[^a-zA-Z]*[a-zA-Z])[a-zA-Z0-9][a-zA-Z0-9._\-]{2,31}"
                aria-describedby="access-username-rule"
                defaultValue={staff.username ?? ""}
                autoComplete="off"
                autoCapitalize="none"
                spellCheck={false}
                className={`${INPUT} mt-1 block w-full`}
              />
            </div>
            <button className={BUTTON}>Gem brugernavn</button>
            <p id="access-username-rule" className="basis-full text-xs text-paper/75">
              3 til 32 tegn: a–z, tal, punktum og bindestreg, mindst ét bogstav. Gemmes med små
              bogstaver.
            </p>
          </form>
          <div className="mt-4 flex flex-wrap gap-2 border-t border-white/10 pt-4">
            <form method="post" action="/api/admin/medarbejdere/staff">
              <input type="hidden" name="op" value="pin" />
              <input type="hidden" name="id" value={id} />
              <button className={BUTTON}>Lav ny PIN-kode</button>
            </form>
            {(locked || staff.failed_pins > 0) && (
              <form method="post" action="/api/admin/medarbejdere/staff">
                <input type="hidden" name="op" value="unlock" />
                <input type="hidden" name="id" value={id} />
                <button className={BUTTON}>Ophæv lås</button>
              </form>
            )}
            <form method="post" action="/api/admin/medarbejdere/staff">
              <input type="hidden" name="op" value="signout" />
              <input type="hidden" name="id" value={id} />
              <button className={BUTTON}>Log ud på alle enheder</button>
            </form>
          </div>
          <p className="mt-3 text-sm text-paper/75">
            En ny PIN-kode vises én gang og logger ud overalt. Log ud på alle enheder bruges ved en
            mistet telefon, uden ny kode.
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
              <ul>
                {WEEKDAY_KEYS.map((key) => {
                  const plan = staff.schedule?.[key];
                  const weekday = Number(key) <= 5;
                  const name = WEEKDAY_NAMES[key];
                  return (
                    <li
                      key={key}
                      data-schedule-day={key}
                      className={`grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_4.5rem] items-end gap-x-2 gap-y-1 border-t border-white/10 py-2 sm:items-center ${SCHEDULE_COLUMNS}`}
                    >
                      <label className="col-span-2 inline-flex min-h-11 items-center gap-2 sm:col-span-1">
                        <input
                          type="checkbox"
                          name={`d${key}`}
                          defaultChecked={Boolean(plan)}
                          className="h-5 w-5 accent-brand-500"
                        />
                        {name}
                      </label>
                      <span className="self-center text-right tabular-nums text-paper/85 sm:order-last">
                        {plan ? formatMinutes(planMinutes(plan)) : "–"}
                      </span>
                      <div className="min-w-0">
                        <label htmlFor={`d${key}-start`} className="text-xs text-paper/75 sm:sr-only">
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
                        <label htmlFor={`d${key}-end`} className="text-xs text-paper/75 sm:sr-only">
                          <span className="sr-only">{name}, </span>Går
                        </label>
                        <input
                          id={`d${key}-end`}
                          name={`d${key}_end`}
                          type="time"
                          defaultValue={plan?.end ?? (weekday ? "16:00" : "")}
                          className={`${INPUT} block w-full min-w-0 pl-2.5 pr-1.5`}
                        />
                      </div>
                      <div className="min-w-0">
                        <label htmlFor={`d${key}-break`} className="text-xs text-paper/75 sm:sr-only">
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
        <ol className="mt-3 divide-y divide-white/10 text-sm">
          {audit.map((line, index) => (
            <li key={index} className="flex flex-wrap gap-x-3 py-1.5">
              <span className="tabular-nums text-paper/70">
                {shortDate(localDate(line.at), "da")} {localTime(line.at)}
              </span>
              <span>{ACTION_TEXT[line.action] ?? line.action}</span>
              <span className="text-paper/70">af {ACTOR_TEXT(line.actor)}</span>
              {typeof line.detail.reason === "string" && (
                <span className="w-full text-paper/75">{line.detail.reason}</span>
              )}
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
