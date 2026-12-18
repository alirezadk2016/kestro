"use client";

import { Crown } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { BUTTON, INPUT, PRIMARY_BUTTON } from "@/components/admin/tokens";
import { SWATCH, type PlannerColor } from "@/components/staff/shift-colors";
import { makeT, type PanelLang, type T } from "@/lib/panel-i18n";
import { PLANNER } from "@/lib/panel-i18n/planner";

/*
 * The manager's week as one table (29 November 2026): a row per employee, a
 * column per day, the whole team on one screen, as the large planning tools
 * lay out a schedule. It replaced a card per employee with seven boxes each,
 * which took two thousand pixels for six people and would not have worked
 * for twenty.
 *
 * A day opens one dialog: a shift type is one tap, the whole Monday to
 * Friday is one more, a time of its own is a step further in. The dialog
 * posts the same forms the page always posted, so nothing here holds state
 * that matters; it only decides which day the dialog is about.
 */

export type { PlannerColor };

export type PlannerType = {
  id: string;
  name: string;
  color: PlannerColor;
  start: string;
  end: string;
  break: number;
};

export type PlannerCell = {
  date: string;
  shift: {
    start: string;
    end: string;
    break: number;
    note: string | null;
    typeId: string | null;
    /** What the person does that day: "Kasse". */
    task: string | null;
  } | null;
  /** A change the employees have not been sent. */
  changed: boolean;
  /** Leave on the day: "Ferie", or "Ferie (ønsket)" while it is asked for. */
  off: string | null;
  /** The leave is approved: the person is planned but not there. */
  offApproved?: boolean;
  holiday: string | null;
  /** "Kan ikke 14:00–18:00 (fast)": what the employee said, or nothing. */
  unavailable: string | null;
  /** What applies on an empty day: "Fast 08–16" or "Normtid 7:24". */
  norm: string | null;
  fixed: { start: string; end: string; break: number } | null;
  warnings: string[];
  /** The day is over: a change rewrites that day's norm, so it is said. */
  past: boolean;
};

export type PlannerRow = {
  id: string;
  name: string;
  /** A department leader: a crown beside the name (13 December 2026). */
  leader?: boolean;
  /** "37:00 t." planned this week. */
  planned: string;
  cost: string | null;
  over48: boolean;
  /** Planned past the contracted week. */
  overContract?: boolean;
  cells: PlannerCell[];
};

export type PlannerGroup = {
  name: string | null;
  rows: PlannerRow[];
  /** Per day, the department's own count against its need (13 December 2026). */
  days?: { people: number; needed: number | null }[];
};

/** An open shift on the plan: posted by the manager, or released by its owner. */
export type PlannerOpen = {
  id: string;
  start: string;
  end: string;
  typeId: string | null;
  note: string | null;
  task: string | null;
  /** Who released it; null when the manager posted it. */
  owner: string | null;
  /** Who has asked to take it, waiting for the manager. */
  requester: string | null;
  /** The department it is for, or null for everyone. */
  department: string | null;
};

export type PlannerDay = {
  date: string;
  label: string;
  holiday: string | null;
  today: boolean;
  people: number;
  /** How many the departments need that day; null where none is set. */
  needed?: number | null;
  hours: string;
  cost: string | null;
};

const TINT: Record<PlannerColor | "none", string> = {
  blue: "bg-sky-400/15 ring-sky-300/45",
  green: "bg-emerald-400/15 ring-emerald-300/45",
  amber: "bg-amber-400/15 ring-amber-300/45",
  violet: "bg-violet-400/15 ring-violet-300/45",
  rose: "bg-rose-400/15 ring-rose-300/45",
  teal: "bg-teal-400/15 ring-teal-300/45",
  none: "bg-brand-500/15 ring-brand-400/40",
};

const ENDPOINT = "/api/admin/medarbejdere/shift";

export default function ShiftPlanner({
  week,
  days,
  groups,
  types,
  locked,
  costs,
  partialCost = false,
  department,
  title,
  openDays,
  departments,
  tasks,
  lang = "da",
}: {
  /** The staff section's language (lib/panel-i18n). */
  lang?: PanelLang;
  /** Some planned people have no hourly rate, so the kroner are not the whole cost. */
  partialCost?: boolean;
  /** Tasks used lately ("Kasse", "Lager"): offered as the manager types one. */
  tasks: string[];
  /** "Vagtplan, uge 49, 30. nov. – 6. dec.": the printed page's heading. */
  title: string;
  /** The week's open shifts by date, in the order of `days`. */
  openDays: PlannerOpen[][];
  departments: { id: string; name: string }[];
  week: string;
  days: PlannerDay[];
  groups: PlannerGroup[];
  types: PlannerType[];
  locked: boolean;
  costs: boolean;
  /** The department the table is filtered to, kept across a save. */
  department: string | null;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState<{ row: PlannerRow; cell: PlannerCell; day: PlannerDay } | null>(
    null,
  );
  const [wholeWeek, setWholeWeek] = useState(false);
  const [openDay, setOpenDay] = useState<number | null>(null);
  const typeOf = new Map(types.map((type) => [type.id, type]));
  const t = makeT(lang, PLANNER);

  useEffect(() => {
    if ((open || openDay !== null) && dialog.current && !dialog.current.open) {
      dialog.current.showModal();
    }
  }, [open, openDay]);

  const print = () => window.print();
  const close = () => {
    dialog.current?.close();
    setOpen(null);
    setOpenDay(null);
    setWholeWeek(false);
  };

  return (
    <>
      {/* The week's own bar (13 December 2026): "Udskriv ugen" floated alone
          between the tools and the table, and on a phone, where nobody
          prints, it sat under the bottom bar. A phone is told the week
          scrolls sideways instead. */}
      <div className="flex min-h-11 items-center justify-between gap-3 print:hidden">
        <p className="text-[13px] text-paper/75 sm:hidden" data-plan-scroll-hint>
          {t("Stryg til siden for resten af ugen")}
        </p>
        {/* The week's name beside the print button on a desktop (14 December
            2026): the button stood alone on its row. */}
        <p className="hidden text-sm font-semibold text-paper sm:block">{title}</p>
        <button
          type="button"
          onClick={print}
          className={`${BUTTON} ms-auto hidden sm:inline-flex`}
          data-plan-print
        >
          {t("Udskriv ugen")}
        </button>
      </div>
      {/* The table alone on paper: the panel around it is hidden by
          [data-print-area] in globals.css. */}
      <div
        className="relative overflow-x-auto rounded-xl border border-[color:var(--admin-border)] bg-[var(--admin-panel)] [mask-image:linear-gradient(to_right,#000_calc(100%_-_24px),transparent)] rtl:[mask-image:linear-gradient(to_left,#000_calc(100%_-_24px),transparent)] sm:[mask-image:none] sm:rtl:[mask-image:none]"
        data-print-area
      >
        <p className="hidden px-3 pt-3 text-lg font-bold print:block">{title}</p>
        <table
          className="w-full min-w-[880px] sm:min-w-[960px] table-fixed border-collapse text-sm"
          data-planner
        >
          <caption className="sr-only">{title}</caption>
          <colgroup>
            <col className="w-[140px] sm:w-[200px]" />
            {days.map((day) => (
              <col key={day.date} />
            ))}
          </colgroup>
          <thead>
            <tr className="border-b border-[color:var(--admin-border)]">
              <th
                scope="col"
                className="sticky start-0 z-10 bg-[var(--admin-panel)] px-3 py-2.5 text-start text-[13px] font-medium text-[color:var(--admin-muted)]"
              >
                {t("Medarbejder")}
              </th>
              {days.map((day) => (
                <th
                  key={day.date}
                  scope="col"
                  className={`px-1.5 py-2.5 text-start text-[13px] font-semibold ${day.today ? "text-brand-200" : "text-paper"}`}
                >
                  {day.label}
                  {day.holiday && (
                    <span className="block truncate font-normal text-amber-200">{day.holiday}</span>
                  )}
                </th>
              ))}
            </tr>
          </thead>
          {/* Open shifts first, as the planning apps list "Ledige vagter":
              nobody's yet, so above everybody. */}
          <tbody data-open-row>
            <tr className="border-b border-[color:var(--admin-border)]">
              <th
                scope="row"
                className="sticky start-0 z-10 bg-[var(--admin-panel)] px-3 py-2 text-start align-top font-normal"
              >
                <span className="flex min-h-[44px] items-center font-semibold text-paper">
                  {t("Ledige vagter")}
                </span>
                <span className="block text-[13px] text-paper/75">{t("Til den, der beder om dem")}</span>
              </th>
              {days.map((day, index) => {
                const items = openDays[index] ?? [];
                return (
                  <td key={day.date} className="p-1 align-top" data-open-cell={day.date}>
                    <button
                      type="button"
                      disabled={locked}
                      onClick={() => setOpenDay(index)}
                      aria-label={t("Ledige vagter, {day}: {count}", {
                        day: day.label,
                        count: items.length ? t.num(items.length) : t("ingen"),
                      })}
                      className={`relative block min-h-[60px] w-full rounded-lg border border-dashed px-2 py-1.5 text-start transition-colors disabled:cursor-default ${
                        /* Amber only where an open shift waits (13 December
                           2026): seven empty amber boxes warned about nothing. */
                        items.length
                          ? "border-amber-300/60 hover:border-amber-300"
                          : "border-white/15 hover:border-white/40"
                      }`}
                      data-open-day
                    >
                      {items.length ? (
                        items.map((item) => (
                          <span key={item.id} className="block">
                            <span className="block whitespace-nowrap text-[13px] font-semibold tabular-nums text-paper">
                              {t.d(`${item.start}–${item.end}`)}
                            </span>
                            <span
                              className="block text-[13px] leading-tight text-amber-200 [overflow-wrap:anywhere]"
                              title={item.requester ?? item.owner ?? undefined}
                            >
                              {/* First names fit a cell (14 December 2026):
                                  "Frigivet af Ali R…" was cut. */}
                              {item.requester
                                ? t("{name} beder om den", { name: item.requester.split(/\s+/)[0] })
                                : item.owner
                                  ? t("Frigivet af {name}", { name: item.owner.split(/\s+/)[0] })
                                  : t("Ledig")}
                            </span>
                          </span>
                        ))
                      ) : (
                        <span
                          aria-hidden="true"
                          className="block text-lg leading-none text-paper/65"
                        >
                          +
                        </span>
                      )}
                    </button>
                  </td>
                );
              })}
            </tr>
          </tbody>
          {groups.map((group) => (
            <tbody key={group.name ?? "none"}>
              {groups.length > 1 && (
                <tr>
                  <th
                    scope="row"
                    className="sticky start-0 z-10 bg-[var(--admin-inset)] px-3 py-1.5 text-start text-[13px] font-semibold text-paper/85"
                  >
                    {group.name ?? t("Uden afdeling")}
                  </th>
                  {days.map((day, index) => {
                    const own = group.days?.[index];
                    const short = own && typeof own.needed === "number" && own.people < own.needed;
                    /* Over-staffed is said too (14 December 2026): "2 af 1"
                       looked like any other day. */
                    const over = own && typeof own.needed === "number" && own.people > own.needed;
                    return (
                      <td
                        key={day.date}
                        className={`bg-[var(--admin-inset)] px-1.5 py-1.5 text-[13px] tabular-nums ${short ? "font-semibold text-amber-200" : over ? "text-brand-200" : "text-paper/75"}`}
                        data-group-day={`${group.name ?? "none"}:${day.date}`}
                      >
                        {own && typeof own.needed === "number"
                          ? short
                            ? t("{people} af {needed}, mangler", { people: own.people, needed: own.needed })
                            : over
                              ? t("{people} af {needed}, over", { people: own.people, needed: own.needed })
                              : t("{people} af {needed}", { people: own.people, needed: own.needed })
                          : ""}
                      </td>
                    );
                  })}
                </tr>
              )}
              {group.rows.map((row) => (
                <tr
                  key={row.id}
                  className="border-b border-[color:var(--admin-border)] last:border-b-0"
                  data-plan-person={row.name}
                >
                  <th
                    scope="row"
                    className="sticky start-0 z-10 bg-[var(--admin-panel)] px-3 py-2 text-start align-top font-normal"
                  >
                    <a
                      href={`/admin/medarbejdere/${row.id}`}
                      className="inline-flex min-h-[44px] items-center font-semibold text-paper hover:text-brand-200"
                    >
                      {row.name}
                      {row.leader && (
                        <Crown
                          aria-label={t("Leder")}
                          role="img"
                          className="ms-1.5 h-4 w-4 flex-none text-amber-300"
                          strokeWidth={2}
                        />
                      )}
                    </a>
                    <span
                      className={`block text-[13px] tabular-nums ${row.overContract ? "text-amber-200" : "text-paper/75"}`}
                      data-plan-over-contract={row.overContract ? "yes" : undefined}
                    >
                      {row.planned}
                      {row.cost ? `${t.lang === "fa" ? "، " : ", "}${row.cost}` : ""}
                    </span>
                    {row.over48 ? (
                      <span className="block text-[13px] text-amber-200">{t("Over 48 timer")}</span>
                    ) : (
                      row.overContract && (
                        <span className="block text-[13px] text-amber-200">{t("Over kontrakten")}</span>
                      )
                    )}
                  </th>
                  {row.cells.map((cell, index) => (
                    <td key={cell.date} className="p-1 align-top" data-plan-cell={cell.date}>
                      <Cell
                        t={t}
                        cell={cell}
                        type={cell.shift?.typeId ? typeOf.get(cell.shift.typeId) : undefined}
                        label={t.join([row.name, days[index].label])}
                        locked={locked}
                        onOpen={() => setOpen({ row, cell, day: days[index] })}
                      />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          ))}
          <tfoot>
            <tr className="border-t border-[color:var(--admin-border)] bg-[var(--admin-inset)]">
              <th
                scope="row"
                className="sticky start-0 z-10 bg-[var(--admin-inset)] px-3 py-2.5 text-start text-[13px] font-semibold"
              >
                {t("I alt")}
                {costs && partialCost && (
                  <span className="block font-normal text-paper/70" data-plan-cost-partial>
                    {t("Kr. kun for dem med timeløn")}
                  </span>
                )}
              </th>
              {days.map((day) => (
                <td
                  key={day.date}
                  className="px-1.5 py-2.5 text-[13px] tabular-nums text-paper/85"
                  data-plan-total={day.date}
                >
                  <span className="block font-semibold text-paper">
                    {typeof day.needed === "number"
                      ? t("{people} af {needed}", { people: day.people, needed: day.needed })
                      : t.n("{n} person", "{n} personer", day.people)}
                  </span>
                  {typeof day.needed === "number" && day.people < day.needed && (
                    <span className="block font-semibold text-amber-200" data-plan-short={day.date}>
                      {t("Mangler {n}", { n: day.needed - day.people })}
                    </span>
                  )}
                  {typeof day.needed === "number" && day.people > day.needed && (
                    <span className="block text-brand-200" data-plan-over={day.date}>
                      {t("{n} over", { n: day.people - day.needed })}
                    </span>
                  )}
                  {/* A day nobody works says so once, not "0:00 t." and
                      "0,00 kr." under it (13 December 2026). */}
                  {day.people > 0 && day.hours}
                  {costs && day.cost && day.people > 0 && <span className="block">{day.cost}</span>}
                </td>
              ))}
            </tr>
          </tfoot>
        </table>
      </div>

      <dialog
        ref={dialog}
        onClose={() => {
          setOpen(null);
          setOpenDay(null);
          setWholeWeek(false);
        }}
        aria-labelledby="shift-dialog-title"
        className="bottom-0 top-auto m-0 max-h-[92vh] w-full max-w-none overflow-y-auto rounded-t-2xl border border-[color:var(--admin-border)] bg-[var(--admin-panel)] p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] text-paper backdrop:bg-black/60 sm:bottom-auto sm:top-[12vh] sm:mx-auto sm:max-h-[80vh] sm:max-w-md sm:rounded-2xl"
        data-shift-dialog
      >
        {open && (
          <DayEditor
            t={t}
            key={`${open.row.id}:${open.cell.date}`}
            week={week}
            row={open.row}
            cell={open.cell}
            day={open.day}
            types={types}
            wholeWeek={wholeWeek}
            onWholeWeek={setWholeWeek}
            onClose={close}
            department={department}
          />
        )}
        <datalist id="plan-tasks">
          {tasks.map((task) => (
            <option key={task} value={task} />
          ))}
        </datalist>
        {openDay !== null && days[openDay] && (
          <OpenEditor
            t={t}
            day={days[openDay]}
            items={openDays[openDay] ?? []}
            types={types}
            departments={departments}
            department={department}
            onClose={close}
          />
        )}
      </dialog>
    </>
  );
}

function Cell({
  t,
  cell,
  type,
  label,
  locked,
  onOpen,
}: {
  t: T;
  cell: PlannerCell;
  type: PlannerType | undefined;
  label: string;
  locked: boolean;
  onOpen: () => void;
}) {
  const body = (
    <>
      {cell.shift ? (
        <span className="block">
          <span className="block whitespace-nowrap text-[13px] font-semibold tabular-nums text-paper">
            {t.d(`${cell.shift.start}–${cell.shift.end}`)}
          </span>
          <span className="block truncate text-[13px] text-paper/85">
            {type ? t.typeName(type.name) : cell.shift.break ? t("Pause {min} min.", { min: cell.shift.break }) : ""}
          </span>
          {cell.shift.task && (
            <span
              className="block truncate text-[13px] font-semibold text-brand-200"
              data-plan-task
            >
              {cell.shift.task}
            </span>
          )}
          {cell.shift.note && (
            <span className="block truncate text-[13px] text-paper/75" data-plan-note>
              {cell.shift.note}
            </span>
          )}
        </span>
      ) : cell.norm ? (
        /* A norm is what applies without a shift, not a shift (14 December
           2026): dashed and plain, so it does not read as one planned. */
        <span className="block text-[13px] tabular-nums text-paper/70">
          <span className="sr-only">{t("Ingen vagt,")} </span>
          {cell.norm}
        </span>
      ) : cell.off ? null : (
        /* No plus on a day of leave or sickness (13 December 2026): it read
           as an invitation to plan over it. The cell still opens. */
        <span aria-hidden="true" className="block text-lg leading-none text-paper/65">
          +
        </span>
      )}
      {cell.off && <span className="block truncate text-[13px] text-amber-200">{cell.off}</span>}
      {cell.unavailable && (
        <span className="block text-[13px] leading-tight text-rose-200" data-plan-unavailable>
          {cell.unavailable}
        </span>
      )}
      {cell.warnings.length > 0 && (
        <span
          className="mt-0.5 block truncate text-[13px] font-semibold text-amber-200"
          data-plan-warning
        >
          {cell.warnings[0]}
          {cell.warnings.length > 1 ? ` +${t.d(cell.warnings.length - 1)}` : ""}
        </span>
      )}
      {cell.changed && (
        <span
          className="absolute end-1.5 top-1.5 h-2 w-2 rounded-full bg-amber-300"
          aria-hidden="true"
        />
      )}
      {cell.changed && <span className="sr-only">{t("Ikke sendt")}</span>}
    </>
  );
  const surface = cell.shift
    ? `${TINT[type?.color ?? "none"]} ring-1`
    : cell.unavailable
      ? "bg-rose-400/[0.06]"
      : "border border-dashed border-white/10 bg-transparent";
  /* A past day is faded, not washed out: at 60% its paper/75 lines fell to
     4.46:1 on the panel (8 December 2026); at 80% they keep 6.9:1. */
  const className = `relative block min-h-[60px] w-full rounded-lg px-2 py-1.5 text-start ${surface} ${
    cell.past ? "opacity-80" : ""
  }`;
  if (locked) return <div className={className}>{body}</div>;
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={t.join(
        [
          cell.shift ? t("Ret vagt") : t("Tilføj vagt"),
          label,
          cell.shift
            ? t("{from} til {to}", { from: t.d(cell.shift.start), to: t.d(cell.shift.end) })
            : cell.norm,
          /* The name the cell shows: the seeded types in the language. */
          type ? t.typeName(type.name) : null,
          cell.shift?.task ? t("opgave {task}", { task: cell.shift.task }) : null,
          cell.shift?.note,
          cell.off,
          cell.unavailable ? cell.unavailable.toLocaleLowerCase(t.lang === "fa" ? "fa" : "da-DK") : null,
          ...cell.warnings,
          cell.changed ? t("ikke sendt") : null,
        ].filter((part): part is string => Boolean(part)),
      )}
      title={t.join(cell.warnings) || undefined}
      className={`${className} transition-colors hover:ring-2 hover:ring-brand-300/60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-300`}
      data-plan-open
    >
      {body}
    </button>
  );
}

function DayEditor({
  t,
  week,
  row,
  cell,
  day,
  types,
  wholeWeek,
  onWholeWeek,
  onClose,
  department,
}: {
  t: T;
  department: string | null;
  week: string;
  row: PlannerRow;
  cell: PlannerCell;
  day: PlannerDay;
  types: PlannerType[];
  wholeWeek: boolean;
  onWholeWeek: (value: boolean) => void;
  onClose: () => void;
}) {
  const suggestion = cell.shift ?? cell.fixed ?? { start: "08:00", end: "16:00", break: 30 };
  /* The day's task rides with whichever shift is chosen below, and can be
     saved alone on a shift that is already planned. */
  const [task, setTask] = useState(cell.shift?.task ?? "");
  const hidden = (
    <>
      <input type="hidden" name="id" value={row.id} />
      <input type="hidden" name="date" value={wholeWeek ? week : cell.date} />
      <input type="hidden" name="task" value={task.trim()} />
      {department && <input type="hidden" name="afdeling" value={department} />}
    </>
  );
  return (
    <div className="grid gap-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 id="shift-dialog-title" className="font-display text-lg font-extrabold">
            {row.name}
          </h2>
          <p className="text-sm text-paper/85">
            {day.label}
            {cell.shift
              ? `${t.lang === "fa" ? "، " : ", "}${t("nu {from}–{to}", {
                  from: t.d(cell.shift.start),
                  to: t.d(cell.shift.end),
                })}`
              : ""}
          </p>
        </div>
        <button type="button" onClick={onClose} className={BUTTON}>
          {t("Luk")}
        </button>
      </div>

      {(cell.warnings.length > 0 || cell.off || cell.unavailable || cell.past) && (
        <ul
          className="grid gap-1 rounded-lg bg-amber-400/[0.08] p-3 text-sm text-amber-100"
          data-dialog-warnings
        >
          {cell.past && <li>{t("Dagen er gået. En ændring ændrer dagens normtid og saldo.")}</li>}
          {cell.off && <li>{cell.off}</li>}
          {cell.unavailable && (
            <li>
              {t("Har meldt: {what}", {
                what: cell.unavailable.toLocaleLowerCase(t.lang === "fa" ? "fa" : "da-DK"),
              })}
            </li>
          )}
          {cell.warnings.map((warning) => (
            <li key={warning}>{warning}</li>
          ))}
        </ul>
      )}

      <div>
        <label htmlFor="plan-task" className="text-sm font-semibold">
          {t("Opgave (valgfri)")}
        </label>
        <p className="text-[13px] text-paper/85">
          {wholeWeek
            ? t("Hvad {name} laver hver dag, fx kasse eller lager. Holdet ser det.", {
                name: row.name.split(" ")[0],
              })
            : t("Hvad {name} laver den dag, fx kasse eller lager. Holdet ser det.", {
                name: row.name.split(" ")[0],
              })}
        </p>
        <div className="mt-1.5 flex flex-wrap gap-2">
          <input
            id="plan-task"
            list="plan-tasks"
            value={task}
            onChange={(event) => setTask(event.target.value)}
            maxLength={60}
            placeholder={t("Fx Kasse")}
            className={`${INPUT} min-w-0 basis-full sm:basis-48 sm:flex-1`}
            data-plan-task-input
          />
          {cell.shift && !wholeWeek && task.trim() !== (cell.shift.task ?? "") && (
            <form method="post" action={ENDPOINT}>
              {hidden}
              <input type="hidden" name="start" value={cell.shift.start} />
              <input type="hidden" name="end" value={cell.shift.end} />
              <input type="hidden" name="break" value={cell.shift.break} />
              {cell.shift.note && <input type="hidden" name="note" value={cell.shift.note} />}
              {cell.shift.typeId && <input type="hidden" name="type" value={cell.shift.typeId} />}
              <button name="op" value="set" className={PRIMARY_BUTTON} data-plan-task-save>
                {t("Gem opgaven")}
              </button>
            </form>
          )}
        </div>
      </div>

      <div>
        <p className="text-sm font-semibold">{wholeWeek ? t("Mandag til fredag") : t("Vælg vagt")}</p>
        <div className="mt-2 grid grid-cols-2 gap-2">
          {types.map((type) => (
            <form key={type.id} method="post" action={ENDPOINT}>
              {hidden}
              <input type="hidden" name="type" value={type.id} />
              <input type="hidden" name="start" value={type.start} />
              <input type="hidden" name="end" value={type.end} />
              <input type="hidden" name="break" value={type.break} />
              <button
                name="op"
                value={wholeWeek ? "weekdays" : "set"}
                className={`flex min-h-[52px] w-full items-center gap-2 rounded-lg px-3 text-start text-sm ring-1 transition-colors hover:ring-2 ${TINT[type.color]}`}
                data-shift-type={type.name}
              >
                <span
                  aria-hidden="true"
                  className={`h-2.5 w-2.5 flex-none rounded-full ${SWATCH[type.color]}`}
                />
                <span className="min-w-0">
                  <span className="block font-semibold">{t.typeName(type.name)}</span>
                  <span className="block text-[13px] tabular-nums text-paper/85">
                    {t.d(`${type.start}–${type.end}`)}
                  </span>
                </span>
              </button>
            </form>
          ))}
          {cell.fixed && !wholeWeek && (
            <form method="post" action={ENDPOINT}>
              {hidden}
              <input type="hidden" name="start" value={cell.fixed.start} />
              <input type="hidden" name="end" value={cell.fixed.end} />
              <input type="hidden" name="break" value={cell.fixed.break} />
              <button
                name="op"
                value="set"
                className={`${BUTTON} min-h-[52px] w-full justify-start text-start`}
              >
                <span>
                  <span className="block">{t("Fast tid")}</span>
                  <span className="block text-[13px] font-normal tabular-nums text-paper/85">
                    {t.d(`${cell.fixed.start}–${cell.fixed.end}`)}
                  </span>
                </span>
              </button>
            </form>
          )}
        </div>
        {types.length > 0 && (
          <label className="mt-3 flex min-h-[44px] cursor-pointer items-center gap-3 text-sm">
            <input
              type="checkbox"
              checked={wholeWeek}
              onChange={(event) => onWholeWeek(event.target.checked)}
              className="check"
              data-whole-week
            />
            {t("Læg vagttypen mandag til fredag i hele ugen")}
          </label>
        )}
      </div>

      {!wholeWeek && (
        <details className="rounded-lg bg-[var(--admin-inset)] p-3" data-own-time>
          <summary className="flex min-h-[44px] cursor-pointer items-center text-sm font-semibold">
            {t("Andet tidspunkt")}
          </summary>
          <form method="post" action={ENDPOINT} className="mt-2 grid grid-cols-2 gap-2">
            {hidden}
            <label className="text-[13px] text-paper/85">
              {t("Møder")}
              <input
                name="start"
                type="time"
                required
                defaultValue={suggestion.start}
                className={`${INPUT} mt-1 block w-full`}
              />
            </label>
            <label className="text-[13px] text-paper/85">
              {t("Går")}
              <input
                name="end"
                type="time"
                required
                defaultValue={suggestion.end}
                className={`${INPUT} mt-1 block w-full`}
              />
            </label>
            <label className="text-[13px] text-paper/85">
              {t("Pause (min.)")}
              <input
                name="break"
                inputMode="numeric"
                maxLength={3}
                defaultValue={t.input(suggestion.break)}
                className={`${INPUT} mt-1 block w-full`}
              />
            </label>
            <label className="text-[13px] text-paper/85">
              {t("Note (valgfri)")}
              <input
                name="note"
                maxLength={120}
                defaultValue={cell.shift?.note ?? ""}
                className={`${INPUT} mt-1 block w-full`}
              />
            </label>
            <button name="op" value="set" className={`${PRIMARY_BUTTON} col-span-2`}>
              {t("Gem vagt")}
            </button>
          </form>
        </details>
      )}

      {cell.shift && !wholeWeek && (
        <form method="post" action={ENDPOINT}>
          {hidden}
          <button name="op" value="remove" className={`${BUTTON} w-full`} data-remove-shift>
            {t("Fjern vagten")}
          </button>
        </form>
      )}
    </div>
  );
}

/*
 * The open shifts of one day: the ones on offer, each to take down, and one
 * to post: a shift type or a time of its own, for everyone or one
 * department. A colleague's request to take one is answered under
 * Anmodninger, beside the swaps.
 */
function OpenEditor({
  t,
  day,
  items,
  types,
  departments,
  department,
  onClose,
}: {
  t: T;
  day: PlannerDay;
  items: PlannerOpen[];
  types: PlannerType[];
  departments: { id: string; name: string }[];
  department: string | null;
  onClose: () => void;
}) {
  const first = types[0];
  const [type, setType] = useState(first?.id ?? "");
  const chosen = types.find((item) => item.id === type);
  const [start, setStart] = useState(first?.start ?? "08:00");
  const [end, setEnd] = useState(first?.end ?? "16:00");
  const [rest, setRest] = useState(t.input(first?.break ?? 30));
  const typeName = new Map(types.map((item) => [item.id, item.name]));
  const hidden = (
    <>
      <input type="hidden" name="date" value={day.date} />
      {department && <input type="hidden" name="afdeling" value={department} />}
    </>
  );
  return (
    <div className="grid gap-4" data-open-editor>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 id="shift-dialog-title" className="font-display text-lg font-extrabold">
            {t("Ledige vagter")}
          </h2>
          <p className="text-sm text-paper/85">{day.label}</p>
        </div>
        <button type="button" onClick={onClose} className={BUTTON}>
          {t("Luk")}
        </button>
      </div>

      {items.length > 0 && (
        <ul className="grid gap-2">
          {items.map((item) => (
            <li
              key={item.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[var(--admin-inset)] p-3 text-sm"
              data-open-item
            >
              <span className="min-w-0">
                <span className="block font-semibold tabular-nums">
                  {t.d(`${item.start}–${item.end}`)}
                  {item.typeId && typeName.get(item.typeId) ? ` ${typeName.get(item.typeId)}` : ""}
                </span>
                <span className="block text-[13px] text-paper/85">
                  {item.owner ? t("Frigivet af {name}", { name: item.owner }) : t("Lagt op af dig")}
                  {item.department
                    ? t(", for {department}", {
                        department:
                          departments.find((entry) => entry.id === item.department)?.name ??
                          t("en afdeling"),
                      })
                    : ""}
                </span>
                {item.requester && (
                  <span className="block text-[13px] text-amber-200">
                    {t("{name} beder om den. Svar under Anmodninger.", { name: item.requester })}
                  </span>
                )}
                {item.task && (
                  <span className="block text-[13px] font-semibold text-brand-200">
                    {item.task}
                  </span>
                )}
                {item.note && <span className="block text-[13px] text-paper/75">{item.note}</span>}
              </span>
              <form method="post" action="/api/admin/medarbejdere/open">
                {hidden}
                <input type="hidden" name="id" value={item.id} />
                <button name="op" value="cancel" className={BUTTON}>
                  {t("Tag ned")}
                </button>
              </form>
            </li>
          ))}
        </ul>
      )}

      <form method="post" action="/api/admin/medarbejdere/open" className="grid grid-cols-2 gap-2">
        {hidden}
        <p className="col-span-2 text-sm font-semibold">{t("Læg en ledig vagt op")}</p>
        <label className="col-span-2 text-[13px] text-paper/85">
          {t("Vagt")}
          <select
            name="type"
            value={type}
            onChange={(event) => {
              setType(event.target.value);
              const next = types.find((item) => item.id === event.target.value);
              if (next) {
                setStart(next.start);
                setEnd(next.end);
                setRest(t.input(next.break));
              }
            }}
            className={`${INPUT} mt-1 block w-full`}
          >
            {types.map((item) => (
              <option key={item.id} value={item.id}>
                {t.typeName(item.name)} {t.d(`${item.start}–${item.end}`)}
              </option>
            ))}
            <option value="">{t("Andet tidspunkt")}</option>
          </select>
        </label>
        <label className="text-[13px] text-paper/85">
          {t("Møder")}
          <input
            name="start"
            type="time"
            required
            value={start}
            onChange={(event) => setStart(event.target.value)}
            readOnly={Boolean(chosen)}
            className={`${INPUT} mt-1 block w-full`}
          />
        </label>
        <label className="text-[13px] text-paper/85">
          {t("Går")}
          <input
            name="end"
            type="time"
            required
            value={end}
            onChange={(event) => setEnd(event.target.value)}
            readOnly={Boolean(chosen)}
            className={`${INPUT} mt-1 block w-full`}
          />
        </label>
        <label className="text-[13px] text-paper/85">
          {t("Pause (min.)")}
          <input
            name="break"
            inputMode="numeric"
            maxLength={3}
            value={rest}
            onChange={(event) => setRest(event.target.value)}
            readOnly={Boolean(chosen)}
            className={`${INPUT} mt-1 block w-full`}
          />
        </label>
        <label className="text-[13px] text-paper/85">
          {t("For")}
          <select name="for" defaultValue="" className={`${INPUT} mt-1 block w-full`}>
            <option value="">{t("Alle")}</option>
            {departments.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
        </label>
        <label className="col-span-2 text-[13px] text-paper/85">
          {t("Opgave (valgfri)")}
          <input
            name="task"
            list="plan-tasks"
            maxLength={60}
            placeholder={t("Fx Kasse")}
            className={`${INPUT} mt-1 block w-full`}
          />
        </label>
        <label className="col-span-2 text-[13px] text-paper/85">
          {t("Note (valgfri)")}
          <input name="note" maxLength={120} className={`${INPUT} mt-1 block w-full`} />
        </label>
        <button name="op" value="add" className={`${PRIMARY_BUTTON} col-span-2`} data-open-add>
          {t("Læg vagten op")}
        </button>
      </form>
    </div>
  );
}
