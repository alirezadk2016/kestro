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
import { ABSENCE_LABEL, EMPLOYMENT_LABEL, shortDate } from "@/lib/staff-copy";
import { adminDepartments, adminStaffBoard, adminTerminals, type BoardRow } from "@/lib/staff-db";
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
const VIEWS = [
  ["personale", "Personale"],
  ["fravaer", "Fravær"],
  ["afdelinger", "Afdelinger"],
  ["stempelure", "Stempelure"],
  ["eksport", "Løn-eksport"],
] as const;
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
  const since = (copenhagenInstant(addDays(monday, -1), "00:00") as Date).toISOString();
  const [board, departments, terminals] = await Promise.all([
    adminStaffBoard(since),
    adminDepartments(),
    adminTerminals(),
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
  const tabCounts: Partial<Record<View, number>> = {
    personale: active.length,
    fravaer: pending.length,
    afdelinger: departments.length,
    stempelure: terminals.filter((terminal) => !terminal.revoked_at).length,
  };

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

      <dl className="grid grid-cols-3 gap-3">
        {(["in", "break", "out"] as const).map((key) => (
          <div key={key} className={`${CARD} p-4`}>
            <dt className={`${EYEBROW} inline-flex items-center gap-2`}>
              <span aria-hidden="true" className={`h-2 w-2 rounded-full ${STATE[key].dot}`} />
              {STATE[key].label} nu
            </dt>
            <dd className={`${FIGURE} mt-1 text-2xl`} data-staff-count={key}>
              {counts[key]}
            </dd>
          </div>
        ))}
      </dl>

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
          board={board}
          departments={departments}
          departmentName={departmentName}
          params={params}
          today={today}
          monday={monday}
          now={now}
        />
      )}

      {view === "fravaer" && (
        <div className="space-y-6">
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
    </div>
  );
}

function Directory({
  board,
  departments,
  departmentName,
  params,
  today,
  monday,
  now,
}: {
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
