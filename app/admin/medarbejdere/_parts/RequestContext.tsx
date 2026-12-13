import { KIND_LABEL, shortDate } from "@/lib/staff-copy";
import { type BoardRow } from "@/lib/staff-db";
import { absenceDays, localDate, localTime, planFor, weekday } from "@/lib/staff-time";
import { DAY_SHORT, hm, names } from "./shared";

const daysDa = (value: number) =>
  `${value.toLocaleString("da-DK", { maximumFractionDigits: 2 })} ${value === 1 ? "dag" : "dage"}`;

/** Beside a leave request: what answering it means (13 December 2026). */
export function AbsenceContext({
  item,
  person,
  left,
  waited,
  shifts,
  awayToo,
  leaders,
}: {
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
          Ferie tilbage {daysDa(left)}, anmodningen er {daysDa(asked)}
          {over ? ": mere end saldoen" : ""}
        </li>
      )}
      <li>
        {shifts.length
          ? `Har vagt ${shifts
              .slice(0, 3)
              .map(
                ([date, plan]) =>
                  `${DAY_SHORT[weekday(date)]} ${shortDate(date, "da")} ${hm(plan.start)}–${hm(plan.end)}`,
              )
              .join(", ")}${shifts.length > 3 ? ` og ${shifts.length - 3} mere` : ""}`
          : "Ingen vagter i perioden"}
      </li>
      {awayToo.length > 0 && (
        <li>
          Også væk i perioden:{" "}
          {names(
            awayToo.map((name) => ({ name })),
            3,
          )}
        </li>
      )}
      {leaders.length > 0 && <li>{leaders.join(" og ")} kan også svare, som leder</li>}
    </ul>
  );
}

/** Beside a correction: what was planned and stamped that day (13 December 2026). */
export function CorrectionContext({
  item,
  person,
  eventsFrom,
  waited,
  leaders,
}: {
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
      <li>{plan ? `Planlagt ${plan.start}–${plan.end}` : "Ingen vagt planlagt den dag"}</li>
      <li>
        {item.date < eventsFrom
          ? "Dagens stemplinger står på medarbejderens side"
          : stamps.length
            ? `Stemplet: ${stamps
                .map((event) => `${KIND_LABEL.da[event.kind].toLowerCase()} ${localTime(event.at)}`)
                .join(", ")}`
            : "Ingen stemplinger den dag"}
      </li>
      {leaders.length > 0 && <li>{leaders.join(" og ")} kan også svare, som leder</li>}
    </ul>
  );
}
