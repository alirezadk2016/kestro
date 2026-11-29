import Link from "next/link";

import {
  BUTTON,
  CARD,
  EYEBROW,
  FIGURE,
  INPUT,
  PAGE_TITLE,
  PRIMARY_BUTTON,
  TAB_BAR,
  tabClass,
  tabCount,
} from "@/components/admin/tokens";
import { PROBLEM, SAVED } from "@/components/staff/admin-notices";
import { requireAdmin } from "@/lib/admin-auth";
import { SITE_ORIGIN } from "@/lib/site";
import {
  ABSENCE_LABEL,
  EMPLOYMENT_LABEL,
  KIND_LABEL,
  monthName,
  reasonLine,
  shortDate,
} from "@/lib/staff-copy";
import {
  adminDepartments,
  adminLockedMonths,
  adminRequests,
  adminShiftTypes,
  adminStaffBoard,
  adminTerminals,
  adminThreads,
  adminWaiting,
  adminWeekPlan,
  type BoardRow,
} from "@/lib/staff-db";
import {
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
  summarize,
  weekStart,
  weekday,
} from "@/lib/staff-time";

export const dynamic = "force-dynamic";

type Query = Record<string, string | string[] | undefined>;
const scalar = (value: Query[string]) => (typeof value === "string" ? value : "");

const STATE: Record<BoardRow["state"]["state"], { label: string; dot: string }> = {
  in: { label: "Inde", dot: "bg-emerald-400" },
  break: { label: "Pause", dot: "bg-amber-400" },
  out: { label: "Ude", dot: "bg-white/40" },
};
const VIEWS = [
  ["personale", "Personale"],
  ["vagtplan", "Vagtplan"],
  ["fravaer", "Anmodninger"],
  ["beskeder", "Beskeder"],
  ["afdelinger", "Afdelinger"],
  ["stempelure", "Stempelure"],
  ["eksport", "Løn-eksport"],
] as const;
const DAY_SHORT = ["søn", "man", "tir", "ons", "tor", "fre", "lør"];
/* A shift-type button in a day of the plan: one line, however narrow the day. */
const PICK =
  "inline-flex min-h-[44px] w-full items-center justify-center whitespace-nowrap rounded-md border border-[color:var(--admin-control-border)] px-2 text-xs font-semibold text-paper transition-colors hover:border-brand-300 hover:text-brand-100";
/** "08:00" as "08", "07:30" as it is. */
const hm = (time: string) => (time.endsWith(":00") ? time.slice(0, 2) : time);
const upperFirst = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
const names = (people: { name: string }[], max = 4) =>
  people.length
    ? `${people
        .slice(0, max)
        .map((person) => person.name)
        .join(", ")}${people.length > max ? ` og ${people.length - max} mere` : ""}`
    : "Ingen";
type View = (typeof VIEWS)[number][0];

const initials = (name: string) => {
  const words = name.trim().split(/\s+/);
  return (
    (words[0]?.[0] ?? "?") + (words.length > 1 ? (words.at(-1)?.[0] ?? "") : "")
  ).toLocaleUpperCase("da-DK");
};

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
  const [board, departments, terminals, waiting, requests, threads, plan, locks, types] =
    await Promise.all([
      adminStaffBoard(since),
      adminDepartments(),
      adminTerminals(),
      adminWaiting(),
      adminRequests(),
      adminThreads(),
      adminWeekPlan(week),
      adminLockedMonths(),
      adminShiftTypes(),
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
    out: active.filter((person) => person.state.state === "out").length,
  };
  const href = (next: View, extra = "") => `/admin/medarbejdere?vis=${next}${extra}`;
  const openRequests = requests.filter((item) => item.status === "requested");
  const unread = threads.reduce((sum, thread) => sum + thread.unread, 0);
  const tabCounts: Partial<Record<View, number>> = {
    personale: active.length,
    fravaer: pending.length + openRequests.length,
    beskeder: unread,
    afdelinger: departments.length,
    stempelure: terminals.filter((terminal) => !terminal.revoked_at).length,
  };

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
  const waitingTotal = Object.values(waiting).reduce(
    (sum, item) => sum + item.requests + item.absences + item.unread,
    0,
  );

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className={PAGE_TITLE}>Medarbejdere</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-paper/75">
            Stempelur, arbejdstid, fravær og løntimer. Medarbejderne logger ind på{" "}
            <span className="font-semibold text-paper">
              {SITE_ORIGIN.replace(/^https?:\/\//, "")}/medarbejder
            </span>{" "}
            med nummer eller brugernavn og PIN-kode, eller stempler på kontorets tablet.
          </p>
        </div>
        <Link href="/admin/medarbejdere/ny" className={PRIMARY_BUTTON}>
          Ny medarbejder
        </Link>
      </header>

      {(saved || problem) && (
        <p
          role="status"
          className={`${CARD} px-4 py-3 text-sm ${problem ? "text-amber-200" : "text-paper"}`}
        >
          {problem ?? saved}
        </p>
      )}

      <section aria-labelledby="today-title" data-today-overview>
        <h2 id="today-title" className="sr-only">
          I dag
        </h2>
        <dl className="grid grid-cols-[minmax(0,1fr)] gap-3 sm:grid-cols-3 xl:grid-cols-6">
          {(["in", "break", "out"] as const).map((key) => (
            <div key={key} className={`${CARD} min-w-0 p-4`}>
              <dt className={`${EYEBROW} inline-flex items-center gap-2`}>
                <span aria-hidden="true" className={`h-2 w-2 rounded-full ${STATE[key].dot}`} />
                {STATE[key].label} nu
              </dt>
              <dd className={`${FIGURE} mt-1 text-2xl`} data-staff-count={key}>
                {counts[key]}
              </dd>
              {key !== "out" && (
                <dd className="mt-1 truncate text-xs text-paper/75">
                  {names(active.filter((person) => person.state.state === key))}
                </dd>
              )}
            </div>
          ))}
          <div className={`${CARD} min-w-0 p-4`}>
            <dt className={EYEBROW}>Ikke mødt efter planen</dt>
            <dd
              className={`${FIGURE} mt-1 text-2xl ${missingToday.length ? "text-amber-200" : ""}`}
              data-today-missing={missingToday.length}
            >
              {missingToday.length}
            </dd>
            <dd className="mt-1 truncate text-xs text-paper/75">
              {missingToday.length
                ? names(missingToday)
                : lateToday.length
                  ? `Sent: ${names(lateToday)}`
                  : "Alle efter planen"}
            </dd>
          </div>
          <div className={`${CARD} min-w-0 p-4`}>
            <dt className={EYEBROW}>Fravær i dag</dt>
            <dd className={`${FIGURE} mt-1 text-2xl`} data-today-off={offToday.length}>
              {offToday.length}
            </dd>
            <dd className="mt-1 truncate text-xs text-paper/75">{names(offToday)}</dd>
          </div>
          <div className={`${CARD} min-w-0 p-4`}>
            <dt className={EYEBROW}>Venter på dig</dt>
            <dd
              className={`${FIGURE} mt-1 text-2xl ${waitingTotal ? "text-brand-200" : ""}`}
              data-today-waiting={waitingTotal}
            >
              {waitingTotal}
            </dd>
            <dd className="mt-1 truncate text-xs text-paper/75">
              {forgot.length ? `Glemt udstempling: ${names(forgot, 2)}` : "Anmodninger og beskeder"}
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

      <nav aria-label="Visninger" className={TAB_BAR}>
        {VIEWS.map(([key, label]) => (
          <Link
            key={key}
            href={href(key)}
            aria-current={view === key ? "page" : undefined}
            className={tabClass(view === key)}
          >
            {label}
            {tabCounts[key] !== undefined && (
              <span className={tabCount(view === key)}>{tabCounts[key]}</span>
            )}
          </Link>
        ))}
      </nav>

      {view === "personale" && (
        <Directory
          waiting={waiting}
          board={board}
          departments={departments}
          departmentName={departmentName}
          params={params}
          today={today}
          monday={monday}
          now={now}
        />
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
                  {shortDate(week, "da")} – {shortDate(addDays(week, 6), "da")} Medarbejderne ser
                  deres vagter med det samme. En uge med vagter følger planen, og dage uden vagt er
                  fri; uden vagter gælder den faste arbejdstid.
                </p>
              </div>
              <nav aria-label="Uge" className="flex flex-wrap gap-2">
                <Link href={href("vagtplan", `&uge=${addDays(week, -7)}`)} className={BUTTON}>
                  Forrige uge
                </Link>
                {week !== monday && (
                  <Link href={href("vagtplan")} className={BUTTON}>
                    Denne uge
                  </Link>
                )}
                <Link href={href("vagtplan", `&uge=${addDays(week, 7)}`)} className={BUTTON}>
                  Næste uge
                </Link>
              </nav>
            </div>
            {plan.locked ? (
              <p className="mt-3 text-sm text-amber-200">
                Ugen ligger i en godkendt måned og kan ikke ændres.
              </p>
            ) : (
              <div className="mt-4 flex flex-wrap items-start gap-2">
                <form method="post" action="/api/admin/medarbejdere/shift">
                  <input type="hidden" name="date" value={week} />
                  <input type="hidden" name="from" value="schedule" />
                  <button name="op" value="fill" className={BUTTON}>
                    Fyld ud fra fast arbejdstid
                  </button>
                </form>
                <form method="post" action="/api/admin/medarbejdere/shift">
                  <input type="hidden" name="date" value={week} />
                  <input type="hidden" name="from" value="previous" />
                  <button name="op" value="fill" className={BUTTON}>
                    Kopiér forrige uge
                  </button>
                </form>
                <form
                  method="post"
                  action="/api/admin/medarbejdere/shift"
                  className="flex flex-wrap items-center gap-2"
                >
                  <input type="hidden" name="date" value={week} />
                  <label className="sr-only" htmlFor="repeat-weeks">
                    Antal uger
                  </label>
                  <select id="repeat-weeks" name="weeks" defaultValue="4" className={INPUT}>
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
                <details>
                  <summary className={`${BUTTON} cursor-pointer list-none`}>Ryd ugen</summary>
                  <form
                    method="post"
                    action="/api/admin/medarbejdere/shift"
                    className="mt-2 rounded-lg bg-[var(--admin-inset)] p-3 text-sm"
                  >
                    <input type="hidden" name="date" value={week} />
                    <p>Fjern alle vagter i uge {isoWeek(week)}?</p>
                    <button name="op" value="clear" className={`${BUTTON} mt-2`}>
                      Ja, ryd ugen
                    </button>
                  </form>
                </details>
              </div>
            )}
          </div>

          <details className={`${CARD} p-5`} data-shift-types>
            <summary className="flex min-h-[44px] cursor-pointer items-center font-semibold">
              Vagttyper ({types.length})
            </summary>
            <p className="mt-1 max-w-2xl text-sm text-paper/75">
              Vagttyperne er knapperne i hver dag. Ét tryk lægger vagten.
            </p>
            {types.length > 0 && (
              <ul className="mt-3 divide-y divide-white/10 text-sm">
                {types.map((type) => (
                  <li
                    key={type.id}
                    className="flex flex-wrap items-center justify-between gap-2 py-2"
                  >
                    <span>
                      <span className="font-semibold">{type.name}</span>{" "}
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
              className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-[minmax(0,1fr)_auto_auto_auto_auto] sm:items-end"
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
              <button name="op" value="type-save" className={`${PRIMARY_BUTTON} self-end`}>
                Tilføj vagttype
              </button>
            </form>
          </details>

          {plan.staff.length ? (
            plan.staff.map((person) => {
              const own = new Map(
                plan.shifts
                  .filter((shift) => shift.staff_id === person.id)
                  .map((shift) => [shift.date, shift]),
              );
              const days = Array.from({ length: 7 }, (_, index) => addDays(week, index));
              const planned = days.reduce((sum, date) => {
                const shift = own.get(date);
                return sum + (shift ? planMinutes(shift) : 0);
              }, 0);
              const absences = board.find((row) => row.id === person.id)?.absences ?? [];
              /* What applies on a day without a shift: in a planned week the
                 day is off; otherwise the fixed week, or the weekly hours
                 spread over Monday to Friday. It said "Fri" for all of them. */
              const contract = {
                ...person,
                planned: Object.fromEntries(
                  [...own.values()].map((shift) => [
                    shift.date,
                    { start: shift.start, end: shift.end, break: shift.break },
                  ]),
                ),
              };
              return (
                <section
                  key={person.id}
                  aria-labelledby={`plan-${person.id}`}
                  className={`${CARD} p-4`}
                  data-plan-person={person.name}
                >
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h3 id={`plan-${person.id}`} className="font-semibold">
                      <Link
                        href={`/admin/medarbejdere/${person.id}`}
                        className="hover:text-brand-200"
                      >
                        {person.name}
                      </Link>
                    </h3>
                    <p className="text-sm tabular-nums text-paper/75">
                      {own.size
                        ? `${formatMinutes(planned)} timer planlagt`
                        : person.schedule
                          ? "Ingen vagter: den faste arbejdstid gælder"
                          : "Ingen vagter planlagt"}
                    </p>
                  </div>
                  {!plan.locked && types.length > 0 && (
                    <form
                      method="post"
                      action="/api/admin/medarbejdere/shift"
                      className="mt-2 flex flex-wrap items-center gap-2"
                      data-weekdays-form
                    >
                      <input type="hidden" name="id" value={person.id} />
                      <input type="hidden" name="date" value={week} />
                      <label className="sr-only" htmlFor={`wk-${person.id}`}>
                        Vagttype for hele ugen
                      </label>
                      <select id={`wk-${person.id}`} name="type" className={INPUT}>
                        {types.map((type) => (
                          <option key={type.id} value={type.id}>
                            {type.name} {type.start}–{type.end}
                          </option>
                        ))}
                      </select>
                      <button name="op" value="weekdays" className={BUTTON}>
                        Sæt mandag til fredag
                      </button>
                    </form>
                  )}
                  <ul className="mt-3 grid grid-cols-[minmax(0,1fr)] items-start gap-2 sm:grid-cols-2 lg:grid-cols-7">
                    {days.map((date) => {
                      const shift = own.get(date);
                      const holiday = holidayName(date, person.country);
                      const absence = absenceOn(date, absences);
                      const fixed =
                        person.schedule?.[String(((weekday(date) + 6) % 7) + 1) as "1"] ?? null;
                      const suggestion = shift ??
                        fixed ?? { start: "08:00", end: "16:00", break: 30 };
                      return (
                        <li
                          key={date}
                          data-plan-cell={date}
                          className={`min-w-0 rounded-lg p-2.5 text-sm ${
                            shift
                              ? "bg-brand-500/15 ring-1 ring-brand-400/30"
                              : "bg-[var(--admin-inset)]"
                          }`}
                        >
                          <p className="text-xs text-paper/75">
                            {upperFirst(DAY_SHORT[weekday(date)])} {shortDate(date, "da")}
                          </p>
                          {shift ? (
                            <p className="font-semibold tabular-nums">
                              {shift.start}–{shift.end}
                            </p>
                          ) : planFor(date, contract) ? (
                            <p className="tabular-nums text-paper/85">
                              Fast {planFor(date, contract)?.start}–{planFor(date, contract)?.end}
                            </p>
                          ) : expectedMinutes(date, contract) > 0 ? (
                            <p className="tabular-nums text-paper/85">
                              Normtid {formatMinutes(expectedMinutes(date, contract))}
                            </p>
                          ) : (
                            <p className="font-semibold">Fri</p>
                          )}
                          {shift && shift.break > 0 && (
                            <p className="text-xs text-paper/75">Pause {shift.break} min.</p>
                          )}
                          {shift?.note && (
                            <p className="truncate text-xs text-paper/75">{shift.note}</p>
                          )}
                          {(holiday || absence) && (
                            <p className="text-xs text-amber-200">
                              {absence ? ABSENCE_LABEL.da[absence.kind] : holiday}
                            </p>
                          )}
                          {!plan.locked && (
                            <details className="mt-1" data-cell-editor>
                              <summary className="inline-flex min-h-[44px] cursor-pointer items-center text-xs font-semibold text-brand-300 hover:text-paper">
                                {shift ? "Ret" : "Tilføj"}
                              </summary>
                              {/* One tap for a shift type, as planning tools do it;
                                  a time of its own one step further in. */}
                              <div className="mt-1 grid gap-1.5">
                                {types.map((type) => (
                                  <form
                                    key={type.id}
                                    method="post"
                                    action="/api/admin/medarbejdere/shift"
                                  >
                                    <input type="hidden" name="id" value={person.id} />
                                    <input type="hidden" name="date" value={date} />
                                    <input type="hidden" name="start" value={type.start} />
                                    <input type="hidden" name="end" value={type.end} />
                                    <input type="hidden" name="break" value={type.break} />
                                    <button
                                      name="op"
                                      value="set"
                                      className={PICK}
                                      data-shift-type={type.name}
                                    >
                                      {type.name} {hm(type.start)}–{hm(type.end)}
                                    </button>
                                  </form>
                                ))}
                                {fixed && (
                                  <form method="post" action="/api/admin/medarbejdere/shift">
                                    <input type="hidden" name="id" value={person.id} />
                                    <input type="hidden" name="date" value={date} />
                                    <input type="hidden" name="start" value={fixed.start} />
                                    <input type="hidden" name="end" value={fixed.end} />
                                    <input type="hidden" name="break" value={fixed.break} />
                                    <button name="op" value="set" className={PICK}>
                                      Fast {hm(fixed.start)}–{hm(fixed.end)}
                                    </button>
                                  </form>
                                )}
                                <details>
                                  <summary className="inline-flex min-h-[44px] cursor-pointer items-center text-xs font-semibold text-paper/85 hover:text-paper">
                                    Andet tidspunkt
                                  </summary>
                                  <form
                                    method="post"
                                    action="/api/admin/medarbejdere/shift"
                                    className="mt-1 grid gap-1.5"
                                  >
                                    <input type="hidden" name="id" value={person.id} />
                                    <input type="hidden" name="date" value={date} />
                                    <label
                                      className="text-xs text-paper/75"
                                      htmlFor={`s-${person.id}-${date}`}
                                    >
                                      Møder
                                    </label>
                                    <input
                                      id={`s-${person.id}-${date}`}
                                      name="start"
                                      type="time"
                                      required
                                      defaultValue={suggestion.start}
                                      className={`${INPUT} w-full min-w-0 pl-2 pr-1`}
                                    />
                                    <label
                                      className="text-xs text-paper/75"
                                      htmlFor={`e-${person.id}-${date}`}
                                    >
                                      Går
                                    </label>
                                    <input
                                      id={`e-${person.id}-${date}`}
                                      name="end"
                                      type="time"
                                      required
                                      defaultValue={suggestion.end}
                                      className={`${INPUT} w-full min-w-0 pl-2 pr-1`}
                                    />
                                    <label
                                      className="text-xs text-paper/75"
                                      htmlFor={`b-${person.id}-${date}`}
                                    >
                                      Pause (min.)
                                    </label>
                                    <input
                                      id={`b-${person.id}-${date}`}
                                      name="break"
                                      inputMode="numeric"
                                      maxLength={3}
                                      defaultValue={String(suggestion.break)}
                                      className={`${INPUT} w-full min-w-0`}
                                    />
                                    <label
                                      className="text-xs text-paper/75"
                                      htmlFor={`n-${person.id}-${date}`}
                                    >
                                      Note (valgfri)
                                    </label>
                                    <input
                                      id={`n-${person.id}-${date}`}
                                      name="note"
                                      maxLength={120}
                                      defaultValue={shift?.note ?? ""}
                                      className={`${INPUT} w-full min-w-0`}
                                    />
                                    <button
                                      name="op"
                                      value="set"
                                      className={`${PRIMARY_BUTTON} w-full`}
                                    >
                                      Gem vagt
                                    </button>
                                  </form>
                                </details>
                                {shift && (
                                  <form method="post" action="/api/admin/medarbejdere/shift">
                                    <input type="hidden" name="id" value={person.id} />
                                    <input type="hidden" name="date" value={date} />
                                    <button
                                      name="op"
                                      value="remove"
                                      className={PICK}
                                      data-remove-shift
                                    >
                                      Fjern vagt
                                    </button>
                                  </form>
                                )}
                              </div>
                            </details>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                </section>
              );
            })
          ) : (
            <p className={`${CARD} p-5 text-sm text-paper/75`}>Ingen aktive medarbejdere i ugen.</p>
          )}
        </section>
      )}

      {view === "beskeder" && (
        <section id="beskeder" aria-labelledby="threads-title" className={`${CARD} p-5`}>
          <h2 id="threads-title" className="font-semibold">
            Beskeder fra medarbejdere
          </h2>
          <p className="mt-1 max-w-2xl text-sm text-paper/75">
            Hver medarbejder har én samtale med lederen. Svar på medarbejderens side; kun
            medarbejderen og panelet kan læse den.
          </p>
          {threads.length ? (
            <ul className="mt-4 divide-y divide-white/10">
              {threads.map((thread) => (
                <li key={thread.staff_id} data-thread-row={thread.name}>
                  <Link
                    href={`/admin/medarbejdere/${thread.staff_id}#beskeder`}
                    className="flex min-h-[56px] items-center justify-between gap-3 py-2.5 hover:text-brand-200"
                  >
                    <span className="min-w-0">
                      <span className="block truncate font-semibold">{thread.name}</span>
                      <span className="block text-xs text-paper/75">
                        {thread.last_sender === "staff" ? "Medarbejderen skrev" : "Du skrev"}{" "}
                        {localDate(thread.last_at) === today
                          ? `i dag kl. ${localTime(thread.last_at)}`
                          : `${shortDate(localDate(thread.last_at), "da")} kl. ${localTime(thread.last_at)}`}
                      </span>
                    </span>
                    {thread.unread > 0 && (
                      <span className="flex-none rounded-full bg-brand-500 px-2.5 py-1 text-xs font-bold text-white">
                        {thread.unread} {thread.unread === 1 ? "ny" : "nye"}
                      </span>
                    )}
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 text-sm text-paper/75">Ingen beskeder endnu.</p>
          )}
          {active.length > 0 && (
            <form
              method="post"
              action="/api/admin/medarbejdere/message"
              className="mt-5 grid gap-2 border-t border-white/10 pt-4 sm:max-w-xl"
            >
              <label htmlFor="new-message-to" className={EYEBROW}>
                Skriv til
              </label>
              <select id="new-message-to" name="id" required className={INPUT}>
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
          )}
        </section>
      )}

      {view === "fravaer" && (
        <div className="space-y-6">
          <section id="anmodninger" aria-labelledby="corrections-title" className={`${CARD} p-5`}>
            <h2 id="corrections-title" className="font-semibold">
              Rettelser fra medarbejdere
            </h2>
            <p className="mt-1 max-w-2xl text-sm text-paper/75">
              En godkendt rettelse skrives i tidsregistreringen som din, med medarbejderens
              begrundelse.
            </p>
            {openRequests.length ? (
              <ul className="mt-3 space-y-3">
                {openRequests.map((item) => (
                  <li
                    key={item.id}
                    className="rounded-lg bg-[var(--admin-inset)] p-3 text-sm"
                    data-correction-request={item.name}
                  >
                    <p>
                      <Link
                        href={`/admin/medarbejdere/${item.staff_id}#tidsregistrering`}
                        className="font-semibold hover:text-brand-200"
                      >
                        {item.name}
                      </Link>
                      : {KIND_LABEL.da[item.event_kind]} kl. {item.time},{" "}
                      {DAY_SHORT[weekday(item.date)]} {shortDate(item.date, "da")}
                    </p>
                    <p className="mt-1 text-paper/75">{item.reason}</p>
                    <form
                      method="post"
                      action="/api/admin/medarbejdere/request"
                      className="mt-2 flex flex-wrap items-center gap-2"
                    >
                      <input type="hidden" name="request" value={item.id} />
                      <label className="sr-only" htmlFor={`rnote-${item.id}`}>
                        Bemærkning til medarbejderen
                      </label>
                      <input
                        id={`rnote-${item.id}`}
                        name="note"
                        maxLength={300}
                        placeholder="Bemærkning (valgfri)"
                        className={`${INPUT} min-w-0 flex-1 placeholder:text-paper/65`}
                      />
                      <button name="op" value="approve" className={PRIMARY_BUTTON}>
                        Godkend
                      </button>
                      <button name="op" value="reject" className={BUTTON}>
                        Afvis
                      </button>
                    </form>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-sm text-paper/75">Ingen rettelser venter.</p>
            )}
          </section>
          <section id="fravaer" aria-labelledby="pending-title" className={`${CARD} p-5`}>
            <h2 id="pending-title" className="font-semibold">
              Venter på svar
            </h2>
            {pending.length ? (
              <ul className="mt-3 space-y-3">
                {pending.map(({ person, item }) => (
                  <li key={item.id} className="rounded-lg bg-[var(--admin-inset)] p-3 text-sm">
                    <p>
                      <Link
                        href={`/admin/medarbejdere/${person.id}#fravaer`}
                        className="font-semibold hover:text-brand-200"
                      >
                        {person.name}
                      </Link>
                      : {ABSENCE_LABEL.da[item.kind]},{" "}
                      {item.from_date === item.to_date
                        ? shortDate(item.from_date, "da")
                        : `${shortDate(item.from_date, "da")} – ${shortDate(item.to_date, "da")}`}
                      {item.half_day ? " (halv dag)" : ""}
                    </p>
                    {item.note && <p className="mt-1 text-paper/75">{item.note}</p>}
                    <form
                      method="post"
                      action="/api/admin/medarbejdere/absence"
                      className="mt-2 flex flex-wrap items-center gap-2"
                    >
                      <input type="hidden" name="absence" value={item.id} />
                      <label className="sr-only" htmlFor={`note-${item.id}`}>
                        Bemærkning til medarbejderen
                      </label>
                      <input
                        id={`note-${item.id}`}
                        name="note"
                        maxLength={300}
                        placeholder="Bemærkning (valgfri)"
                        className={`${INPUT} min-w-0 flex-1 placeholder:text-paper/65`}
                      />
                      <button name="op" value="approve" className={PRIMARY_BUTTON}>
                        Godkend
                      </button>
                      <button name="op" value="reject" className={BUTTON}>
                        Afvis
                      </button>
                    </form>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-sm text-paper/75">Ingen anmodninger venter.</p>
            )}
          </section>
          <section aria-labelledby="upcoming-title" className={`${CARD} p-5`}>
            <h2 id="upcoming-title" className="font-semibold">
              Godkendt fravær de næste 30 dage
            </h2>
            {upcoming.length ? (
              <ul className="mt-3 divide-y divide-white/10 text-sm">
                {upcoming.map(({ person, item }) => (
                  <li key={item.id} className="flex flex-wrap justify-between gap-2 py-2">
                    <Link
                      href={`/admin/medarbejdere/${person.id}#fravaer`}
                      className="font-semibold hover:text-brand-200"
                    >
                      {person.name}
                    </Link>
                    <span className="text-paper/75">
                      {ABSENCE_LABEL.da[item.kind]},{" "}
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
      )}

      {view === "afdelinger" && (
        <section id="afdelinger" aria-labelledby="departments-title" className={`${CARD} p-5`}>
          <h2 id="departments-title" className="font-semibold">
            Afdelinger
          </h2>
          <p className="mt-1 max-w-2xl text-sm text-paper/75">
            Grupper medarbejderne, som virksomheden er delt op, fx klargøring, lager og salg.
            Oversigten og løn-eksporten viser afdelingen.
          </p>
          {departments.length > 0 && (
            <ul className="mt-4 divide-y divide-white/10">
              {departments.map((department) => (
                <li
                  key={department.id}
                  className="flex flex-wrap items-center gap-2 py-3"
                  data-department={department.name}
                >
                  <form
                    method="post"
                    action="/api/admin/medarbejdere/department"
                    className="flex min-w-0 flex-1 flex-wrap items-center gap-2"
                  >
                    <input type="hidden" name="department" value={department.id} />
                    <label className="sr-only" htmlFor={`dep-${department.id}`}>
                      Navn
                    </label>
                    <input
                      id={`dep-${department.id}`}
                      name="name"
                      required
                      maxLength={60}
                      defaultValue={department.name}
                      className={`${INPUT} min-w-0 flex-1`}
                    />
                    <span className="text-sm text-paper/75">
                      {department.members} {department.members === 1 ? "aktiv" : "aktive"}
                      {department.former
                        ? `, ${department.former} ${department.former === 1 ? "fratrådt" : "fratrådte"}`
                        : ""}
                    </span>
                    <button name="op" value="rename" className={BUTTON}>
                      Omdøb
                    </button>
                    <button
                      name="op"
                      value="delete"
                      className={BUTTON}
                      disabled={department.members + department.former > 0}
                    >
                      Slet
                    </button>
                  </form>
                </li>
              ))}
            </ul>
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
                defaultValue={today.slice(0, 7)}
                max={today.slice(0, 7)}
                required
                className={`${INPUT} mt-1 block`}
              />
            </div>
            <button name="type" value="summary" className={PRIMARY_BUTTON}>
              Hent oversigt
            </button>
            <button name="type" value="days" className={BUTTON}>
              Hent dag for dag
            </button>
          </form>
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
            {Array.from({ length: 6 }, (_, index) => {
              const [y, m] = today.slice(0, 7).split("-").map(Number);
              const date = new Date(Date.UTC(y, m - 2 - index, 1));
              return date.toISOString().slice(0, 7);
            }).map((month) => {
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
                          maxLength={300}
                          placeholder="Begrundelse"
                          className={`${INPUT} placeholder:text-paper/65`}
                        />
                        <button name="op" value="unlock" className={BUTTON}>
                          Åbn måneden
                        </button>
                      </form>
                    </details>
                  ) : (
                    <form method="post" action="/api/admin/medarbejdere/lock">
                      <input type="hidden" name="month" value={month} />
                      <button name="op" value="lock" className={BUTTON}>
                        Godkend og lås
                      </button>
                    </form>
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

function Directory({
  waiting,
  board,
  departments,
  departmentName,
  params,
  today,
  monday,
  now,
}: {
  waiting: Record<string, { requests: number; absences: number; unread: number }>;
  board: BoardRow[];
  departments: { id: string; name: string }[];
  departmentName: Map<string, string>;
  params: Query;
  today: string;
  monday: string;
  now: Date;
}) {
  const q = scalar(params.q).trim().toLowerCase().slice(0, 80);
  const department = scalar(params.afdeling);
  const status = ["aktive", "inde", "fratraadte", "alle"].includes(scalar(params.status))
    ? scalar(params.status)
    : "aktive";
  const shown = board.filter((person) => {
    if (status === "aktive" && !person.active) return false;
    if (status === "fratraadte" && person.active) return false;
    if (status === "inde" && (!person.active || person.state.state === "out")) return false;
    if (department === "ingen" && person.department_id) return false;
    if (department && department !== "ingen" && person.department_id !== department) return false;
    if (q) {
      const haystack = [
        person.name,
        person.title,
        person.username,
        String(person.number),
        person.email,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    return true;
  });
  const groups = [
    ...departments.map((item) => ({ key: item.id, name: item.name })),
    { key: "", name: "Uden afdeling" },
  ]
    .map((group) => ({
      ...group,
      people: shown.filter((person) => (person.department_id ?? "") === group.key),
    }))
    .filter((group) => group.people.length);

  return (
    <div className="space-y-5">
      <form
        role="search"
        aria-label="Søg i medarbejdere"
        method="get"
        action="/admin/medarbejdere"
        className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto_auto_auto]"
      >
        <input type="hidden" name="vis" value="personale" />
        <div className="min-w-0">
          <label htmlFor="staff-search" className="sr-only">
            Søg efter navn, nummer, brugernavn eller stilling
          </label>
          <input
            id="staff-search"
            type="search"
            name="q"
            defaultValue={q}
            maxLength={80}
            placeholder="Navn, nummer, brugernavn eller stilling"
            className={`${INPUT} w-full placeholder:text-paper/65`}
          />
        </div>
        <label className="sr-only" htmlFor="staff-department-filter">
          Afdeling
        </label>
        <select
          id="staff-department-filter"
          name="afdeling"
          defaultValue={department}
          className={INPUT}
        >
          <option value="">Alle afdelinger</option>
          {departments.map((item) => (
            <option key={item.id} value={item.id}>
              {item.name}
            </option>
          ))}
          <option value="ingen">Uden afdeling</option>
        </select>
        <label className="sr-only" htmlFor="staff-status-filter">
          Status
        </label>
        <select id="staff-status-filter" name="status" defaultValue={status} className={INPUT}>
          <option value="aktive">Aktive</option>
          <option value="inde">Inde lige nu</option>
          <option value="fratraadte">Fratrådte</option>
          <option value="alle">Alle</option>
        </select>
        <button className={BUTTON}>Vis</button>
      </form>

      <p className="text-sm tabular-nums text-paper/75" data-staff-shown={shown.length}>
        {shown.length} {shown.length === 1 ? "medarbejder" : "medarbejdere"}, uge {isoWeek(today)}{" "}
        indtil nu
      </p>

      {groups.length ? (
        groups.map((group) => (
          <section
            key={group.key || "none"}
            aria-labelledby={`group-${group.key || "none"}`}
            className={`${CARD} overflow-hidden`}
          >
            <h2
              id={`group-${group.key || "none"}`}
              className="flex items-baseline justify-between gap-2 px-5 pt-4 font-semibold"
            >
              {group.name}
              <span className="text-sm font-normal text-paper/70">{group.people.length}</span>
            </h2>
            <ul className="mt-2">
              {group.people.map((person) => {
                const week = summarize(monday, today, person.events, person.absences, person, now);
                const todayMinutes = buildShifts(person.events, now)
                  .filter((shift) => shift.date === today)
                  .reduce((sum, shift) => sum + shift.workedMinutes, 0);
                const locked =
                  person.locked_until && Date.parse(person.locked_until) > now.getTime();
                const waits = waiting[person.id];
                const waitText = waits
                  ? [
                      waits.unread
                        ? `${waits.unread} ${waits.unread === 1 ? "ny besked" : "nye beskeder"}`
                        : "",
                      waits.requests + waits.absences
                        ? `${waits.requests + waits.absences} ${waits.requests + waits.absences === 1 ? "anmodning" : "anmodninger"}`
                        : "",
                    ]
                      .filter(Boolean)
                      .join(", ")
                  : "";
                return (
                  <li
                    key={person.id}
                    className="border-t border-white/10"
                    data-staff-row={person.name}
                  >
                    <Link
                      href={`/admin/medarbejdere/${person.id}`}
                      className="grid grid-cols-[2.5rem_minmax(0,1fr)] items-center gap-x-3 gap-y-1 px-5 py-3 transition-colors hover:bg-white/[0.035] focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand-300 sm:grid-cols-[2.5rem_minmax(0,1fr)_auto_auto]"
                    >
                      <span
                        aria-hidden="true"
                        className={`grid h-10 w-10 place-items-center rounded-full text-sm font-semibold ${
                          person.active
                            ? "bg-brand-500/15 text-brand-200"
                            : "bg-white/5 text-paper/70"
                        }`}
                      >
                        {initials(person.name)}
                      </span>
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-semibold">
                          {person.name}
                          {!person.active && (
                            <span className="font-normal text-paper/70"> (fratrådt)</span>
                          )}
                        </span>
                        <span className="block truncate text-xs leading-5 text-paper/70">
                          Nr. {person.number}
                          {person.username ? `, ${person.username}` : ""}
                          {person.title ? `, ${person.title}` : ""}
                          {`, ${EMPLOYMENT_LABEL.da[person.employment].toLowerCase()}`}
                          {locked ? ", låst" : ""}
                        </span>
                      </span>
                      <span className="col-start-2 inline-flex items-center gap-2 text-sm sm:col-start-auto">
                        <span
                          aria-hidden="true"
                          className={`h-2 w-2 rounded-full ${STATE[person.state.state].dot}`}
                        />
                        {STATE[person.state.state].label}
                        {person.state.since ? ` siden ${localTime(person.state.since)}` : ""}
                      </span>
                      <span className="col-start-2 text-sm tabular-nums text-paper/85 sm:col-start-auto sm:text-right">
                        I dag {formatMinutes(todayMinutes)}, ugen{" "}
                        {formatMinutes(week.workedMinutes)}
                        {person.employment !== "timeloen" && (
                          <>
                            {" "}
                            af {formatMinutes(week.owedMinutes)}, saldo{" "}
                            <span
                              className={
                                week.balanceMinutes < 0
                                  ? "text-amber-300"
                                  : week.balanceMinutes > 0
                                    ? "text-emerald-300"
                                    : ""
                              }
                            >
                              {formatMinutes(week.balanceMinutes, true)}
                            </span>
                          </>
                        )}
                        {waitText && (
                          <span
                            className="block text-xs font-semibold text-brand-200"
                            data-waiting={waitText}
                          >
                            {waitText}
                          </span>
                        )}
                        {week.flagged ? (
                          <span className="block text-xs text-amber-300">
                            {week.flagged === 1 ? "1 dag" : `${week.flagged} dage`} med bemærkning
                          </span>
                        ) : null}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>
        ))
      ) : (
        <p className={`${CARD} p-5 text-sm text-paper/75`}>
          {board.length
            ? "Ingen medarbejdere passer til søgningen."
            : "Der er ingen medarbejdere endnu. Opret den første med knappen øverst."}
        </p>
      )}
      {departmentName.size === 0 && board.length > 0 && (
        <p className="text-sm text-paper/75">
          Tip: opret afdelinger under fanen Afdelinger, så oversigten grupperes efter dem.
        </p>
      )}
    </div>
  );
}
