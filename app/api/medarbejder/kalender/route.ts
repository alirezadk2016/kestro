import { myRecord } from "@/lib/staff-db";
import { shiftsCalendar } from "@/lib/staff-calendar";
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
export async function GET() {
  const record = await myRecord();
  if (!record) return reply({ ok: false, reason: "session" }, 401);
  const from = addDays(localDate(new Date()), -7);
  const body = shiftsCalendar(
    record.shifts.filter((shift) => shift.date >= from),
    record.me.number,
    new Date(),
    "Vagt hos Kestro",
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
