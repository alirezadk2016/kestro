import Link from "next/link";
import { asciiDigits } from "@/lib/digits";
import { BUTTON, CARD, INPUT } from "@/components/admin/tokens";
import AutoSubmit from "@/components/admin/AutoSubmit";
import LeaderCrown from "@/components/admin/LeaderCrown";
import type { T } from "@/lib/panel-i18n";
import { ABSENCE_LABEL, EMPLOYMENT_LABEL } from "@/lib/staff-copy";
import { type BoardRow } from "@/lib/staff-db";
import {
  absenceOn,
  buildShifts,
  formatMinutes,
  isoWeek,
  localTime,
  planFor,
  summarize,
} from "@/lib/staff-time";
import { type Query, scalar, STATE, initials } from "./shared";

export function Directory({
  t,
  waiting,
  attentionIds,
  attentionNotes,
  missingIds,
  offIds,
  leaderIds,
  board,
  departments,
  departmentName,
  params,
  today,
  monday,
  now,
}: {
  t: T;
  waiting: Record<string, { requests: number; absences: number; unread: number }>;
  attentionIds: string[];
  attentionNotes: Record<string, string>;
  missingIds: string[];
  offIds: string[];
  leaderIds: string[];
  board: BoardRow[];
  departments: { id: string; name: string }[];
  departmentName: Map<string, string>;
  params: Query;
  today: string;
  monday: string;
  now: Date;
}) {
  /* A number or a phone typed in Persian digits (۱۲۵) finds the same people. */
  const q = asciiDigits(scalar(params.q)).trim().toLowerCase().slice(0, 80);
  const department = scalar(params.afdeling);
  const status = [
    "aktive",
    "vagt",
    "inde",
    "pause",
    "ude",
    "mangler",
    "fravaer",
    "handling",
    "fratraadte",
    "alle",
  ].includes(scalar(params.status))
    ? scalar(params.status)
    : "aktive";
  /* Who works today, by the plan or the fixed week, and not away (13
     December 2026, the owner: are those with a shift that day marked?). */
  const shiftToday = (person: BoardRow) =>
    absenceOn(today, person.absences) ? null : planFor(today, person);
  const shown = board.filter((person) => {
    if (status === "aktive" && !person.active) return false;
    if (status === "fratraadte" && person.active) return false;
    if (status === "vagt" && (!person.active || !shiftToday(person))) return false;
    if (status === "inde" && (!person.active || person.state.state !== "in")) return false;
    if (status === "pause" && (!person.active || person.state.state !== "break")) return false;
    if (status === "ude" && (!person.active || person.state.state !== "out")) return false;
    if (status === "mangler" && !missingIds.includes(person.id)) return false;
    if (status === "fravaer" && !offIds.includes(person.id)) return false;
    if (status === "handling" && !attentionIds.includes(person.id)) return false;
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
  /* Sorted as the manager chooses (13 December 2026): by name, by who is in
     first, or by the week's balance, lowest first. */
  const sort = ["navn", "status", "saldo"].includes(scalar(params.sort))
    ? scalar(params.sort)
    : "navn";
  const weekOf = new Map(
    shown.map((person) => [
      person.id,
      summarize(monday, today, person.events, person.absences, person, now),
    ]),
  );
  const stateRank = { in: 0, break: 1, out: 2 } as const;
  const sorted = [...shown].sort((a, b) =>
    sort === "status"
      ? stateRank[a.state.state] - stateRank[b.state.state] || a.name.localeCompare(b.name, "da")
      : sort === "saldo"
        ? (weekOf.get(a.id)?.balanceMinutes ?? 0) - (weekOf.get(b.id)?.balanceMinutes ?? 0) ||
          a.name.localeCompare(b.name, "da")
        : a.name.localeCompare(b.name, "da"),
  );
  const groups = [
    ...departments.map((item) => ({ key: item.id, name: item.name })),
    { key: "", name: t("Uden afdeling") },
  ]
    .map((group) => ({
      ...group,
      people: sorted.filter((person) => (person.department_id ?? "") === group.key),
    }))
    .filter((group) => group.people.length);
  const nowTime = localTime(now);
  /* What "Ude" means today (13 December 2026): a sick employee read "Ude"
     while the tile above counted them as away. Away, off today, or the time
     the shift starts, before the clock state. */
  const statusOf = (person: BoardRow) => {
    if (person.state.state !== "out") return null;
    const away = absenceOn(today, person.absences);
    if (away)
      return {
        label: t("{kind} i dag", { kind: t(ABSENCE_LABEL.da[away.kind]) }),
        dot: "bg-amber-300",
      };
    const dayPlan = planFor(today, person);
    if (!dayPlan) return { label: t("Fri i dag"), dot: "bg-white/30" };
    /* The shift chip already says when (14 December 2026): "Møder 07:00"
       beside "Vagt i dag 07:00–15:00" said it twice. */
    if (dayPlan.start > nowTime) return null;
    if (missingIds.includes(person.id)) return { label: t("Ikke mødt"), dot: "bg-amber-300" };
    return null;
  };

  return (
    <div id="personale" className="space-y-5">
      <form
        role="search"
        aria-label={t("Filtrér medarbejdere")}
        method="get"
        action="/admin/medarbejdere"
        className="group grid grid-cols-2 gap-2 sm:grid-cols-[minmax(0,1fr)_auto_auto_auto_auto]"
      >
        <input type="hidden" name="vis" value="personale" />
        <div className="col-span-2 min-w-0 sm:col-span-1">
          <label htmlFor="staff-search" className="sr-only">
            {t("Søg efter navn, nummer, brugernavn eller stilling")}
          </label>
          <input
            id="staff-search"
            type="search"
            name="q"
            defaultValue={q}
            maxLength={80}
            placeholder={t("Navn, nummer, brugernavn eller stilling")}
            className={`${INPUT} w-full placeholder:text-paper/65`}
          />
        </div>
        <label className="sr-only" htmlFor="staff-department-filter">
          {t("Afdeling")}
        </label>
        <select
          id="staff-department-filter"
          name="afdeling"
          defaultValue={department}
          className={INPUT}
        >
          <option value="">{t("Alle afdelinger")}</option>
          {departments.map((item) => (
            <option key={item.id} value={item.id}>
              {item.name}
            </option>
          ))}
          <option value="ingen">{t("Uden afdeling")}</option>
        </select>
        <label className="sr-only" htmlFor="staff-status-filter">
          {t("Status")}
        </label>
        <select id="staff-status-filter" name="status" defaultValue={status} className={INPUT}>
          <option value="aktive">{t("Aktive")}</option>
          <option value="vagt">{t("På vagt i dag")}</option>
          <option value="inde">{t("Inde lige nu")}</option>
          <option value="pause">{t("På pause")}</option>
          <option value="ude">{t("Ude lige nu")}</option>
          <option value="mangler">{t("Ikke mødt efter planen")}</option>
          <option value="fravaer">{t("Fravær i dag")}</option>
          <option value="handling">{t("Kræver handling")}</option>
          <option value="fratraadte">{t("Fratrådte")}</option>
          <option value="alle">{t("Alle")}</option>
        </select>
        <label className="sr-only" htmlFor="staff-sort">
          {t("Sortér")}
        </label>
        <select id="staff-sort" name="sort" defaultValue={sort} className={INPUT}>
          <option value="navn">{t("Navn")}</option>
          <option value="status">{t("Inde først")}</option>
          <option value="saldo">{t("Laveste saldo")}</option>
        </select>
        {/* With script a choice applies at once (AutoSubmit); the button
            sends a typed search, and the form without script. */}
        <button className={BUTTON}>{t("Søg")}</button>
        <AutoSubmit />
      </form>

      {status === "handling" && (
        <p className="text-sm text-paper/75" data-attention-filter>
          {t("Anmodninger, ulæste beskeder, manglende fremmøde og dage med bemærkninger.")}{" "}
          <Link
            href="/admin/medarbejdere?vis=fravaer"
            className="inline-flex min-h-[44px] items-center font-semibold text-brand-200 hover:text-paper"
          >
            {t("Besvar anmodninger")}
          </Link>
        </p>
      )}

      <p className="text-sm tabular-nums text-paper/75" data-staff-shown={shown.length}>
        {t.n("{n} medarbejder, uge {week} indtil nu", "{n} medarbejdere, uge {week} indtil nu", shown.length, {
          week: t.d(isoWeek(today)),
        })}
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
              <span className="text-sm font-normal text-paper/70">{t.num(group.people.length)}</span>
            </h2>
            <ul className="mt-2">
              {group.people.map((person) => {
                const week =
                  weekOf.get(person.id) ??
                  summarize(monday, today, person.events, person.absences, person, now);
                /* A row of zeros said nothing (13 December 2026): the hours
                   show once there are any to show. */
                const quiet =
                  week.workedMinutes === 0 && week.owedMinutes === 0 && week.balanceMinutes === 0;
                const todayMinutes = buildShifts(person.events, now)
                  .filter((shift) => shift.date === today)
                  .reduce((sum, shift) => sum + shift.workedMinutes, 0);
                const locked =
                  person.locked_until && Date.parse(person.locked_until) > now.getTime();
                const waits = waiting[person.id];
                const waitText = waits
                  ? t.join(
                      [
                        waits.unread ? t.n("{n} ny besked", "{n} nye beskeder", waits.unread) : "",
                        waits.requests + waits.absences
                          ? t.n("{n} anmodning", "{n} anmodninger", waits.requests + waits.absences)
                          : "",
                      ].filter(Boolean),
                    )
                  : "";
                return (
                  <li
                    key={person.id}
                    className="border-t border-white/10"
                    data-staff-row={person.name}
                  >
                    <Link
                      href={`/admin/medarbejdere/${person.id}`}
                      className="grid grid-cols-[2.5rem_minmax(0,1fr)] items-center gap-x-3 gap-y-1 px-5 py-3 transition-colors hover:bg-white/[0.035] focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand-300 sm:grid-cols-[2.5rem_minmax(0,1fr)_11rem_12rem] sm:gap-x-5"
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
                            <span className="font-normal text-paper/70"> {t("(fratrådt)")}</span>
                          )}
                          {leaderIds.includes(person.id) && (
                            <span className="ms-1.5 inline-flex align-[-2px]">
                              <LeaderCrown label={t("Leder")} />
                            </span>
                          )}
                        </span>
                        {person.active && shiftToday(person) && (
                          <span
                            className="mt-0.5 inline-flex items-center gap-1.5 rounded-full bg-brand-500/15 px-2 py-0.5 text-[13px] font-semibold tabular-nums text-brand-100"
                            data-shift-today={person.name}
                          >
                            {t("Vagt i dag {from}–{to}", {
                              from: t.d(shiftToday(person)?.start ?? ""),
                              to: t.d(shiftToday(person)?.end ?? ""),
                            })}
                          </span>
                        )}
                        <span className="block truncate text-[13px] leading-5 text-paper/70">
                          {t.join(
                            [
                              t("Nr. {number}", { number: person.number }),
                              person.username ?? "",
                              person.title ?? "",
                              t(EMPLOYMENT_LABEL.da[person.employment]).toLocaleLowerCase(
                                t.lang === "fa" ? "fa" : "da-DK",
                              ),
                              locked ? t("låst") : "",
                            ].filter(Boolean),
                          )}
                        </span>
                      </span>
                      <span className="col-start-2 inline-flex min-w-0 items-center gap-2 whitespace-nowrap text-sm sm:col-start-auto">
                        <span
                          aria-hidden="true"
                          className={`h-2 w-2 rounded-full ${statusOf(person)?.dot ?? STATE[person.state.state].dot}`}
                        />
                        {statusOf(person)?.label ?? (
                          <>
                            {person.state.since
                              ? t("{state} siden {time}", {
                                  state: t(STATE[person.state.state].label),
                                  time: t.d(localTime(person.state.since)),
                                })
                              : t(STATE[person.state.state].label)}
                          </>
                        )}
                      </span>
                      <span
                        className={`col-start-2 text-sm tabular-nums text-paper/85 sm:col-start-auto sm:text-end ${
                          /* Persian says the same in more width: it wraps
                             rather than running out of the card. */
                          t.lang === "fa" ? "" : "sm:whitespace-nowrap"
                        }`}
                      >
                        {quiet && todayMinutes === 0 ? (
                          <span className="text-paper/65">{t("Ingen timer i ugen endnu")}</span>
                        ) : (
                          <>
                            {t("I dag {today}, ugen {week}", {
                              today: t.d(formatMinutes(todayMinutes)),
                              week: t.d(formatMinutes(week.workedMinutes)),
                            })}
                            {person.employment !== "timeloen" && (
                              <>
                                {" "}
                                {t("af {owed}, saldo", { owed: t.d(formatMinutes(week.owedMinutes)) })}{" "}
                                <span
                                  className={
                                    week.balanceMinutes < 0
                                      ? "text-amber-300"
                                      : week.balanceMinutes > 0
                                        ? "text-emerald-300"
                                        : ""
                                  }
                                >
                                  {t.d(formatMinutes(week.balanceMinutes, true))}
                                </span>
                              </>
                            )}
                          </>
                        )}
                        {waitText && (
                          <span
                            className="block text-[13px] font-semibold text-brand-200"
                            data-waiting={waitText}
                          >
                            {waitText}
                          </span>
                        )}
                        {status === "handling" && attentionNotes[person.id] && (
                          <span className="block text-[13px] text-amber-200">
                            {attentionNotes[person.id]}
                          </span>
                        )}
                        {week.flagged ? (
                          <span className="block text-[13px] text-amber-300">
                            {t.n("{n} dag med bemærkning", "{n} dage med bemærkning", week.flagged)}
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
            ? t("Ingen medarbejdere passer til søgningen.")
            : t("Der er ingen medarbejdere endnu. Opret den første med knappen øverst.")}
        </p>
      )}
      {departmentName.size === 0 && board.length > 0 && (
        <p className="text-sm text-paper/75">
          {t("Tip: opret afdelinger under fanen Afdelinger, så oversigten grupperes efter dem.")}
        </p>
      )}
    </div>
  );
}
