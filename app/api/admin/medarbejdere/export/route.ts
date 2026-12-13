import { adminAuthed } from "@/lib/admin-auth";
import { reasonLine } from "@/lib/staff-copy";
import { kronerCell as kr, signedDecimal, staffCsv as csv } from "@/lib/staff-csv";
import { adminDepartments, adminExportMonth } from "@/lib/staff-db";
import {
  copenhagenInstant,
  decimalHours,
  isMonth,
  localDate,
  localTime,
  monthDays,
  summarize,
} from "@/lib/staff-time";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const KIND_LABEL: Record<string, string> = {
  ferie: "Ferie",
  syg: "Sygdom",
  barn_syg: "Barns 1. sygedag",
  afspadsering: "Afspadsering",
  fri: "Fri uden løn",
  feriefridag: "Feriefridag",
  omsorgsdag: "Omsorgsdag",
  barsel: "Barsel og orlov",
  kursus: "Kursus og uddannelse",
};
const FLAG_LABEL: Record<string, string> = {
  missing_end: "Mangler udstempling",
  short_rest: "Hviletid under 11 timer",
  long_shift: "Vagt over 13 timer",
  late: "Mødt for sent",
  early: "Gået før tid",
  no_day_off: "7. dag i træk uden fridag",
};

/*
 * The month for payroll (28 November 2026), as a spreadsheet in the time
 * clock's format (lib/staff-csv.ts). Hours as decimal hours ("7,40") for
 * payroll and as h:mm beside them for a person.
 *
 *   ?maaned=2026-11&type=summary   one row per employee
 *   ?maaned=2026-11&type=days      one row per employee per day
 *
 * The hourly rate and the gross it gives (29 November 2026) are the last two
 * columns of the summary, so a sheet built on the earlier columns still
 * reads; the gross is hours times rate, before supplements and tax. The day
 * rows end with the reasons the employee gave for a late, early or extra
 * clock event.
 */

export async function GET(request: Request) {
  if (!(await adminAuthed())) return new Response("forbidden", { status: 403 });
  const query = new URL(request.url).searchParams;
  const month = query.get("maaned") ?? "";
  const type = query.get("type") === "days" ? "days" : "summary";
  if (!isMonth(month)) return new Response("invalid month", { status: 422 });

  const days = monthDays(month);
  const first = days[0];
  const last = days.at(-1) as string;
  const [y, m] = month.split("-").map(Number);
  const next = `${m === 12 ? y + 1 : y}-${String(m === 12 ? 1 : m + 1).padStart(2, "0")}-01`;
  const fromIso = (copenhagenInstant(first, "00:00") as Date).toISOString();
  const toIso = (copenhagenInstant(next, "00:00") as Date).toISOString();
  const [data, departments] = await Promise.all([
    adminExportMonth(fromIso, toIso),
    adminDepartments(),
  ]);
  const department = new Map(departments.map((item) => [item.id, item.name]));
  const EMPLOYMENT: Record<string, string> = {
    fuldtid: "Fuldtid",
    deltid: "Deltid",
    timeloen: "Timelønnet",
  };

  /* One department, "ingen" for those in none, or everyone (13 December 2026). */
  const only = query.get("afdeling") ?? "";
  const people = data.staff.filter(
    (person) =>
      person.started_on <= last &&
      (!person.ended_on || person.ended_on >= first) &&
      (!only || (only === "ingen" ? !person.department_id : person.department_id === only)),
  );
  const rows: (string | number | null)[][] = [];

  if (type === "summary") {
    rows.push([
      "Medarbejdernr.",
      "Navn",
      "Afdeling",
      "Ansættelse",
      "Land",
      "Ugentlige timer",
      "Arbejdet (timer)",
      "Arbejdet (t:mm)",
      "Normtid efter fravær (timer)",
      "Over-/undertid (timer)",
      "Pauser (timer)",
      "Ferie (dage)",
      "Sygdom (dage)",
      "Barns 1. sygedag (dage)",
      "Afspadsering (dage)",
      "Fri uden løn (dage)",
      "Feriefridage (dage)",
      "Omsorgsdage (dage)",
      "Barsel og orlov (dage)",
      "Kursus og uddannelse (dage)",
      "Dage med bemærkning",
      "Rettede registreringer",
      "Timeløn (kr.)",
      "Bruttoløn (kr.)",
    ]);
    for (const person of people) {
      const events = data.events.filter((event) => event.staff_id === person.id);
      const absences = data.absences.filter((item) => item.staff_id === person.id);
      const s = summarize(first, last, events, absences, person);
      const corrected = events.filter(
        (event) =>
          event.at >= fromIso && event.at < toIso && (event.source === "admin" || event.voided_at),
      ).length;
      rows.push([
        person.number,
        person.name,
        person.department_id ? (department.get(person.department_id) ?? null) : null,
        EMPLOYMENT[person.employment],
        person.country,
        person.employment === "timeloen" ? null : decimalHours(person.weekly_minutes),
        decimalHours(s.workedMinutes),
        `${Math.floor(s.workedMinutes / 60)}:${String(s.workedMinutes % 60).padStart(2, "0")}`,
        decimalHours(s.owedMinutes),
        signedDecimal(s.balanceMinutes),
        decimalHours(s.breakMinutes),
        String(s.absenceDays.ferie).replace(".", ","),
        String(s.absenceDays.syg).replace(".", ","),
        String(s.absenceDays.barn_syg).replace(".", ","),
        String(s.absenceDays.afspadsering).replace(".", ","),
        String(s.absenceDays.fri).replace(".", ","),
        String(s.absenceDays.feriefridag).replace(".", ","),
        String(s.absenceDays.omsorgsdag).replace(".", ","),
        String(s.absenceDays.barsel).replace(".", ","),
        String(s.absenceDays.kursus).replace(".", ","),
        s.flagged,
        corrected,
        person.hourly_rate_ore ? kr(person.hourly_rate_ore) : null,
        person.hourly_rate_ore
          ? kr(Math.round((s.workedMinutes / 60) * person.hourly_rate_ore))
          : null,
      ]);
    }
  } else {
    rows.push([
      "Dato",
      "Medarbejdernr.",
      "Navn",
      "Afdeling",
      "Ind",
      "Ud",
      "Pause (min.)",
      "Arbejdet (timer)",
      "Normtid (timer)",
      "Over-/undertid (timer)",
      "Fravær",
      "Helligdag",
      "Bemærkning",
      "Rettet af leder",
      "Grund fra medarbejder",
    ]);
    for (const person of people) {
      const events = data.events.filter((event) => event.staff_id === person.id);
      const absences = data.absences.filter((item) => item.staff_id === person.id);
      const s = summarize(first, last, events, absences, person);
      for (const day of s.days) {
        if (!day.shifts.length && !day.owedMinutes && !day.absence) continue;
        const firstShift = day.shifts[0];
        const lastShift = day.shifts.at(-1);
        const reasons = events
          .filter((event) => !event.voided_at && localDate(event.at) === day.date)
          .map((event) => reasonLine(event, "da"))
          .filter(Boolean);
        const touched = events.some(
          (event) =>
            localDate(event.at) === day.date && (event.source === "admin" || event.voided_at),
        );
        rows.push([
          day.date,
          person.number,
          person.name,
          person.department_id ? (department.get(person.department_id) ?? null) : null,
          firstShift ? localTime(firstShift.start) : null,
          lastShift?.end ? localTime(lastShift.end) : null,
          day.breakMinutes,
          decimalHours(day.workedMinutes),
          decimalHours(day.owedMinutes),
          signedDecimal(day.balanceMinutes),
          day.absence
            ? `${KIND_LABEL[day.absence.kind]}${day.absence.half_day ? " (halv dag)" : ""}`
            : null,
          day.holiday,
          day.flags.map((flag) => FLAG_LABEL[flag]).join(", ") || null,
          touched ? "Ja" : null,
          reasons.join(", ") || null,
        ]);
      }
    }
  }

  const scope = !only
    ? ""
    : `-${
        (only === "ingen" ? "uden-afdeling" : (department.get(only) ?? "afdeling"))
          .toLowerCase()
          .replace(/æ/g, "ae")
          .replace(/ø/g, "oe")
          .replace(/å/g, "aa")
          .normalize("NFKD")
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-+|-+$/g, "") || "afdeling"
      }`;
  return new Response(csv(rows), {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      /* A file for one department says so in its name (13 December 2026):
         one department's file sent as the whole payroll leaves people out. */
      "content-disposition": `attachment; filename="kestro-tid-${month}-${type === "days" ? "dage" : "oversigt"}${scope}.csv"`,
      "cache-control": "no-store",
      "x-content-type-options": "nosniff",
      "x-robots-tag": "noindex, nofollow",
    },
  });
}
