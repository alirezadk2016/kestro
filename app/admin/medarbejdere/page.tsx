import Link from "next/link";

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
import { ABSENCE_LABEL, shortDate } from "@/lib/staff-copy";
import { adminStaffBoard, adminTerminals, type BoardRow } from "@/lib/staff-db";
import {
  addDays,
  buildShifts,
  copenhagenInstant,
  formatMinutes,
  isoWeek,
  localDate,
  localTime,
  summarize,
  weekStart,
} from "@/lib/staff-time";

export const dynamic = "force-dynamic";

type Query = Record<string, string | string[] | undefined>;
const scalar = (value: Query[string]) => (typeof value === "string" ? value : "");

const STATE: Record<BoardRow["state"]["state"], { label: string; dot: string }> = {
  in: { label: "Inde", dot: "bg-emerald-400" },
  break: { label: "Pause", dot: "bg-amber-400" },
  out: { label: "Ude", dot: "bg-white/40" },
};

/*
 * The staff overview (28 November 2026): who is in right now, what waits for
 * a decision, everyone's week so far, the payroll file, a new employee and
 * the office tablet. requireAdmin() first, as on every page under /admin;
 * the functions in lib/staff-db.ts ask again.
 */
export default async function StaffOverview({ searchParams }: { searchParams: Promise<Query> }) {
  await requireAdmin();
  const params = await searchParams;
  const now = new Date();
  const today = localDate(now);
  const monday = weekStart(today);
  const since = (copenhagenInstant(addDays(monday, -1), "00:00") as Date).toISOString();
  const [board, terminals] = await Promise.all([adminStaffBoard(since), adminTerminals()]);
  const active = board.filter((person) => person.active);
  const saved = SAVED[scalar(params.gemt)];
  const problem = PROBLEM[scalar(params.fejl)];
  const pending = board.flatMap((person) =>
    person.absences.filter((item) => item.status === "requested").map((item) => ({ person, item })),
  );
  const counts = {
    in: active.filter((person) => person.state.state === "in").length,
    break: active.filter((person) => person.state.state === "break").length,
    out: active.filter((person) => person.state.state === "out").length,
  };
  const thisMonth = today.slice(0, 7);

  return (
    <div className="space-y-6">
      <header>
        <h1 className={PAGE_TITLE}>Medarbejdere</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-paper/75">
          Stempelur, fravær og løntimer. Medarbejderne stempler på{" "}
          <span className="font-semibold text-paper">
            {SITE_ORIGIN.replace(/^https?:\/\//, "")}/medarbejder
          </span>{" "}
          med deres nummer og PIN-kode, eller på kontorets tablet.
        </p>
      </header>

      {(saved || problem) && (
        <p
          role="status"
          className={`${CARD} px-4 py-3 text-sm ${problem ? "text-amber-200" : "text-paper"}`}
        >
          {problem ?? saved}
        </p>
      )}

      <section aria-labelledby="now-title" className={`${CARD} p-5`}>
        <h2 id="now-title" className="font-semibold">
          Lige nu
        </h2>
        <dl className="mt-3 grid grid-cols-3 gap-3">
          {(["in", "break", "out"] as const).map((key) => (
            <div key={key} className="rounded-lg bg-[var(--admin-inset)] p-3">
              <dt className={EYEBROW}>{STATE[key].label}</dt>
              <dd className={`${FIGURE} mt-1 text-2xl`} data-staff-count={key}>
                {counts[key]}
              </dd>
            </div>
          ))}
        </dl>
        {active.some((person) => person.state.state !== "out") && (
          <ul className="mt-4 divide-y divide-white/10">
            {active
              .filter((person) => person.state.state !== "out")
              .map((person) => (
                <li
                  key={person.id}
                  className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm"
                >
                  <Link
                    href={`/admin/medarbejdere/${person.id}`}
                    className="font-semibold hover:text-brand-200"
                  >
                    {person.name}
                  </Link>
                  <span className="inline-flex items-center gap-2 text-paper/75">
                    <span
                      aria-hidden="true"
                      className={`h-2 w-2 rounded-full ${STATE[person.state.state].dot}`}
                    />
                    {STATE[person.state.state].label} siden{" "}
                    {person.state.since ? localTime(person.state.since) : ""}
                  </span>
                </li>
              ))}
          </ul>
        )}
      </section>

      {pending.length > 0 && (
        <section id="fravaer" aria-labelledby="pending-title" className={`${CARD} p-5`}>
          <h2 id="pending-title" className="font-semibold">
            Fravær, der venter på svar
          </h2>
          <ul className="mt-3 space-y-3">
            {pending.map(({ person, item }) => (
              <li key={item.id} className="rounded-lg bg-[var(--admin-inset)] p-3 text-sm">
                <p>
                  <span className="font-semibold">{person.name}</span>:{" "}
                  {ABSENCE_LABEL.da[item.kind]},{" "}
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
        </section>
      )}

      <section aria-labelledby="people-title" className={`${CARD} overflow-hidden`}>
        <div className="flex flex-wrap items-baseline justify-between gap-2 px-5 pt-5">
          <h2 id="people-title" className="font-semibold">
            Uge {isoWeek(today)} indtil nu
          </h2>
          <a href="#ny" className="text-sm font-semibold text-brand-200 hover:text-paper">
            Ny medarbejder
          </a>
        </div>
        {board.length ? (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[40rem] text-left text-sm">
              <thead className="text-paper/75">
                <tr className="border-b border-white/10">
                  <th scope="col" className="px-5 py-2 font-medium">
                    Medarbejder
                  </th>
                  <th scope="col" className="px-3 py-2 font-medium">
                    Nu
                  </th>
                  <th scope="col" className="px-3 py-2 font-medium">
                    I dag
                  </th>
                  <th scope="col" className="px-3 py-2 font-medium">
                    Ugen
                  </th>
                  <th scope="col" className="px-3 py-2 font-medium">
                    Over-/undertid
                  </th>
                  <th scope="col" className="px-5 py-2 font-medium">
                    Bemærkninger
                  </th>
                </tr>
              </thead>
              <tbody>
                {board.map((person) => {
                  const week = summarize(
                    monday,
                    today,
                    person.events,
                    person.absences,
                    person,
                    now,
                  );
                  const todayMinutes = buildShifts(person.events, now)
                    .filter((shift) => shift.date === today)
                    .reduce((sum, shift) => sum + shift.workedMinutes, 0);
                  return (
                    <tr
                      key={person.id}
                      className={`border-b border-white/10 last:border-b-0 ${person.active ? "" : "text-paper/65"}`}
                    >
                      <th scope="row" className="px-5 py-2.5 font-semibold">
                        <Link
                          href={`/admin/medarbejdere/${person.id}`}
                          className="hover:text-brand-200"
                        >
                          {person.name}
                        </Link>
                        <span className="block text-xs font-normal text-paper/70">
                          Nr. {person.number}
                          {person.title ? `, ${person.title}` : ""}
                          {person.active ? "" : ", fratrådt"}
                        </span>
                      </th>
                      <td className="px-3 py-2.5">
                        <span className="inline-flex items-center gap-2">
                          <span
                            aria-hidden="true"
                            className={`h-2 w-2 rounded-full ${STATE[person.state.state].dot}`}
                          />
                          {STATE[person.state.state].label}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 tabular-nums">{formatMinutes(todayMinutes)}</td>
                      <td className="px-3 py-2.5 tabular-nums">
                        {formatMinutes(week.workedMinutes)}
                        <span className="text-paper/65"> / {formatMinutes(week.owedMinutes)}</span>
                      </td>
                      <td
                        className={`px-3 py-2.5 tabular-nums ${
                          week.balanceMinutes < 0
                            ? "text-amber-300"
                            : week.balanceMinutes > 0
                              ? "text-emerald-300"
                              : ""
                        }`}
                      >
                        {formatMinutes(week.balanceMinutes, true)}
                      </td>
                      <td className="px-5 py-2.5 text-paper/75">
                        {week.flagged ? `${week.flagged} dag(e)` : "–"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="px-5 pb-5 pt-2 text-sm text-paper/75">
            Der er ingen medarbejdere endnu. Opret den første herunder.
          </p>
        )}
      </section>

      <section aria-labelledby="export-title" className={`${CARD} p-5`}>
        <h2 id="export-title" className="font-semibold">
          Løn-eksport
        </h2>
        <p className="mt-1 text-sm text-paper/75">
          Et regneark pr. måned med arbejdstimer, normtid, over-/undertid, pauser og fravær.
          Semikolon og decimalkomma, så det åbner direkte i dansk Excel.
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
              defaultValue={thisMonth}
              max={thisMonth}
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

      <section id="ny" aria-labelledby="new-title" className={`${CARD} p-5`}>
        <h2 id="new-title" className="font-semibold">
          Ny medarbejder
        </h2>
        <p className="mt-1 text-sm text-paper/75">
          Medarbejderen får et nummer og en PIN-kode på seks cifre. PIN-koden vises én gang, på
          næste side.
        </p>
        <form
          method="post"
          action="/api/admin/medarbejdere/staff"
          className="mt-4 grid gap-3 sm:grid-cols-2"
        >
          <input type="hidden" name="op" value="create" />
          <StaffFields today={today} />
          <div className="sm:col-span-2">
            <button className={PRIMARY_BUTTON}>Opret medarbejder</button>
          </div>
        </form>
      </section>

      <section id="terminaler" aria-labelledby="terminal-title" className={`${CARD} p-5`}>
        <h2 id="terminal-title" className="font-semibold">
          Kontorets stempelur
        </h2>
        <p className="mt-1 max-w-2xl text-sm text-paper/75">
          Åbn panelet på den tablet, der skal hænge på kontoret, og tryk på knappen her. Så bliver
          tabletten et stempelur, hvor medarbejderne trykker på deres navn og taster deres PIN-kode.
          Tabletten får ikke adgang til panelet.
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
    </div>
  );
}
