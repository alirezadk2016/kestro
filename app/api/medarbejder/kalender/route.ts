import { myRecord } from "@/lib/staff-db";
import { shiftsCalendar } from "@/lib/staff-calendar";
import { STAFF_COPY, staffLang } from "@/lib/staff-copy";
import { reply } from "@/lib/staff-request";
import { addDays, localDate } from "@/lib/staff-time";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/*
 * The signed-in employee's shifts from a week back, as a calendar file to
 * add to the phone's calendar (29 November 2026). Only their own: the record
 * is read through the employee's own gate. A GET another site can start but
 * never read.
 */
export async function GET(request: Request) {
  const record = await myRecord();
  if (!record) return reply({ ok: false, reason: "session" }, 401);
  const from = addDays(localDate(new Date()), -7);
  /* In the language the clock showed when the file was asked for (19
     December 2026), sent with the link as the timesheet's is: the clock's
     language cookie lives on /medarbejder and does not reach /api. */
  const lang = staffLang(new URL(request.url).searchParams.get("sprog") ?? "");
  const body = shiftsCalendar(
    record.shifts.filter((shift) => shift.date >= from),
    record.me.number,
    new Date(),
    STAFF_COPY[lang].calendarTitle,
    { lang },
  );
  return new Response(body, {
    headers: {
      "content-type": "text/calendar; charset=utf-8",
      "content-disposition": 'attachment; filename="kestro-vagter.ics"',
      "cache-control": "no-store",
      "x-robots-tag": "noindex, nofollow",
    },
  });
}
