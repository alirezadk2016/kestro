import type { T } from "@/lib/panel-i18n";
import { KIND_LABEL } from "@/lib/staff-copy";
import { type BoardRow } from "@/lib/staff-db";
import { absenceDays, localDate, localTime, planFor } from "@/lib/staff-time";
import { hm, names } from "./shared";

const days = (t: T, value: number) =>
  t.n("{days} dag", "{days} dage", value, {
    /* The language's own decimal sign: "2,5", "2.5", «۲٫۵» (Persian had
       a Latin point between Persian digits until 19 December 2026). */
    days: t.num(Math.round(value * 100) / 100),
  });

/** Beside a leave request: what answering it means (13 December 2026). */
export function AbsenceContext({
  t,
  item,
  person,
  left,
  waited,
  shifts,
  awayToo,
  leaders,
}: {
  t: T;
  item: BoardRow["absences"][number];
  person: BoardRow;
  left: number | undefined;
  waited: string;
  shifts: [string, { start: string; end: string }][];
  awayToo: string[];
  leaders: string[];
}) {
  const asked =
    item.kind === "ferie"
      ? (absenceDays(person, [{ ...item, status: "approved" }], item.from_date, item.to_date)
          .ferie ?? 0)
      : null;
  const over = asked !== null && left !== undefined && asked > left;
  return (
    <ul className="mt-2 space-y-0.5 text-[13px] leading-5 text-paper/75" data-request-context>
      <li>{waited}</li>
      {asked !== null && left !== undefined && (
        <li className={over ? "text-amber-200" : ""} data-holiday-left={left}>
          {t("Ferie tilbage {left}, anmodningen er {asked}", {
            left: days(t, left),
            asked: days(t, asked),
          })}
          {over ? t(": mere end saldoen") : ""}
        </li>
      )}
      <li>
        {shifts.length
          ? t("Har vagt {shifts}", {
              shifts: `${t.join(
                shifts
                  .slice(0, 3)
                  .map(
                    ([date, plan]) =>
                      `${t.day(date)} ${t.date(date)} ${t.d(`${hm(plan.start)}–${hm(plan.end)}`)}`,
                  ),
              )}${shifts.length > 3 ? ` ${t("og {n} mere", { n: shifts.length - 3 })}` : ""}`,
            })
          : t("Ingen vagter i perioden")}
      </li>
      {awayToo.length > 0 && (
        <li>
          {t("Også væk i perioden: {names}", {
            names: names(
              t,
              awayToo.map((name) => ({ name })),
              3,
            ),
          })}
        </li>
      )}
      {leaders.length > 0 && (
        <li>{t("{names} kan også svare, som leder", { names: t.list(leaders) })}</li>
      )}
    </ul>
  );
}

/** Beside a correction: what was planned and stamped that day (13 December 2026). */
export function CorrectionContext({
  t,
  item,
  person,
  eventsFrom,
  waited,
  leaders,
}: {
  t: T;
  item: { date: string };
  person: BoardRow | null;
  eventsFrom: string;
  waited: string;
  leaders: string[];
}) {
  const plan = person ? (person.planned[item.date] ?? planFor(item.date, person)) : null;
  const stamps = person
    ? person.events.filter((event) => !event.voided_at && localDate(event.at) === item.date)
    : [];
  return (
    <ul className="mt-2 space-y-0.5 text-[13px] leading-5 text-paper/75" data-request-context>
      <li>{waited}</li>
      <li>
        {plan
          ? t("Planlagt {from}–{to}", { from: t.d(plan.start), to: t.d(plan.end) })
          : t("Ingen vagt planlagt den dag")}
      </li>
      <li>
        {item.date < eventsFrom
          ? t("Dagens stemplinger står på medarbejderens side")
          : stamps.length
            ? t("Stemplet: {stamps}", {
                stamps: t.join(
                  stamps.map(
                    (event) =>
                      `${t(KIND_LABEL.da[event.kind]).toLocaleLowerCase(t.lang === "fa" ? "fa" : "da-DK")} ${t.d(localTime(event.at))}`,
                  ),
                ),
              })
            : t("Ingen stemplinger den dag")}
      </li>
      {leaders.length > 0 && (
        <li>{t("{names} kan også svare, som leder", { names: t.list(leaders) })}</li>
      )}
    </ul>
  );
}
