import { makeT } from "@/lib/panel-i18n";
import { COMMON } from "@/lib/panel-i18n/common";
import { ABSENCE_LABEL, FLAG_LABEL, type StaffLang } from "@/lib/staff-copy";
import { kronerCell, signedDecimal, staffCsv } from "@/lib/staff-csv";
import { myRecord } from "@/lib/staff-db";
import { reply } from "@/lib/staff-request";
import {
  decimalHours,
  formatMinutes,
  isMonth,
  localDate,
  localTime,
  planFor,
  summarize,
} from "@/lib/staff-time";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const HEAD: Record<StaffLang, string[]> = {
  da: [
    "Dato",
    "Planlagt",
    "Ind",
    "Ud",
    "Pause (min.)",
    "Arbejdet (t:mm)",
    "Arbejdet (timer)",
    "Normtid (timer)",
    "Over-/undertid (timer)",
    "Fravær",
    "Helligdag",
    "Bemærkning",
    "Rettet af leder",
  ],
  en: [
    "Date",
    "Planned",
    "In",
    "Out",
    "Break (min.)",
    "Worked (h:mm)",
    "Worked (hours)",
    "Expected (hours)",
    "Over/under (hours)",
    "Absence",
    "Public holiday",
    "Note",
    "Corrected by manager",
  ],
  fa: [
    "تاریخ",
    "برنامه",
    "ورود",
    "خروج",
    "استراحت (دقیقه)",
    "کارکرد (ساعت:دقیقه)",
    "کارکرد (ساعت)",
    "ساعت موظف (ساعت)",
    "اضافه/کسر (ساعت)",
    "مرخصی و غیبت",
    "تعطیل رسمی",
    "یادداشت",
    "اصلاح‌شده توسط مدیر",
  ],
};
const WORDS = {
  da: {
    total: "I alt",
    rate: "Timeløn (kr.)",
    gross: "Brutto før tillæg, pension og skat (kr.)",
    yes: "Ja",
    half: "halv dag",
    file: "timeseddel",
  },
  en: {
    total: "Total",
    rate: "Hourly rate (DKK)",
    gross: "Gross before supplements, pension and tax (DKK)",
    yes: "Yes",
    half: "half day",
    file: "timesheet",
  },
  /* The file name stays Latin: a Persian one needs the encoded form of the
     header, and the name is read by the phone, not by the employee. */
  fa: {
    total: "جمع",
    rate: "دستمزد ساعتی (کرون)",
    gross: "ناخالص پیش از مزایا، بازنشستگی و مالیات (کرون)",
    yes: "بله",
    half: "نیم‌روز",
    file: "timesheet",
  },
} as const;

/*
 * The signed-in employee's own month as a spreadsheet (29 November 2026,
 * after the owner showed two planning apps): every day up to today with what
 * the plan said, the clock-in and clock-out, breaks, hours, the day's norm,
 * the difference, leave and holidays, and at the bottom the totals, the rate
 * and the gross. Read through the employee's own gate; no id is taken, so it
 * is nobody else's month. A GET another site can start but never read.
 *
 *   ?maaned=2026-11&sprog=da
 */
export async function GET(request: Request) {
  const record = await myRecord();
  if (!record) return reply({ ok: false, reason: "session" }, 401);
  const query = new URL(request.url).searchParams;
  const sprog = query.get("sprog");
  const lang: StaffLang = sprog === "en" || sprog === "fa" ? sprog : "da";
  const month = query.get("maaned") ?? "";
  const today = localDate(new Date());
  if (!isMonth(month) || month > today.slice(0, 7) || month < record.me.started_on.slice(0, 7)) {
    return reply({ ok: false, reason: "month" }, 422);
  }
  const words = WORDS[lang];
  const contract = {
    ...record.me,
    planned: Object.fromEntries(
      record.shifts.map((shift) => [
        shift.date,
        { start: shift.start, end: shift.end, break: shift.break },
      ]),
    ),
  };
  const [y, m] = month.split("-").map(Number);
  /* From the first of the month, or the day the employee started if later. */
  const first = record.me.started_on > `${month}-01` ? record.me.started_on : `${month}-01`;
  const end = new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10);
  const last = end < today ? end : today;
  const s = summarize(first, last, record.events, record.absences, contract);

  const rows: (string | number | null)[][] = [HEAD[lang]];
  for (const day of s.days) {
    const plan = planFor(day.date, contract);
    const firstShift = day.shifts[0];
    const lastShift = day.shifts.at(-1);
    const touched = record.events.some(
      (event) => localDate(event.at) === day.date && (event.source === "admin" || event.voided_at),
    );
    rows.push([
      day.date,
      plan ? `${plan.start}–${plan.end}` : null,
      firstShift ? localTime(firstShift.start) : null,
      lastShift?.end ? localTime(lastShift.end) : null,
      day.breakMinutes,
      formatMinutes(day.workedMinutes),
      decimalHours(day.workedMinutes),
      decimalHours(day.owedMinutes),
      signedDecimal(day.balanceMinutes),
      day.absence
        ? `${ABSENCE_LABEL[lang][day.absence.kind]}${day.absence.half_day ? ` (${words.half})` : ""}`
        : null,
      /* The holiday is named in Danish or Norwegian by lib/staff-time.ts; the
         English and Persian sheets name it in their own words, from the
         panel's table of the same names, as the clock's screen does. */
      day.holiday && lang !== "da" ? makeT(lang, COMMON)(day.holiday) : day.holiday,
      day.flags.map((flag) => FLAG_LABEL[lang][flag]).join(lang === "fa" ? "، " : ", ") || null,
      touched ? words.yes : null,
    ]);
  }
  rows.push([]);
  rows.push([
    words.total,
    null,
    null,
    null,
    Math.round(s.breakMinutes),
    formatMinutes(s.workedMinutes),
    decimalHours(s.workedMinutes),
    decimalHours(s.owedMinutes),
    signedDecimal(s.balanceMinutes),
  ]);
  if (record.me.hourly_rate_ore) {
    rows.push([words.rate, kronerCell(record.me.hourly_rate_ore)]);
    rows.push([
      words.gross,
      kronerCell(Math.round((s.workedMinutes / 60) * record.me.hourly_rate_ore)),
    ]);
  }

  return new Response(staffCsv(rows), {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="kestro-${words.file}-${month}.csv"`,
      "cache-control": "no-store",
      "x-content-type-options": "nosniff",
      "x-robots-tag": "noindex, nofollow",
    },
  });
}
