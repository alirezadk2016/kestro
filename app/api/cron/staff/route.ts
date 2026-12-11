import { isStaffDenied, runReminders } from "@/lib/staff-db";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/*
 * The time clock's reminders, sent when due (11 December 2026): before a
 * shift, when nobody has clocked in for one, and when a clock-out is
 * forgotten. A schedule calls this every few minutes
 * (.github/workflows/staff-reminders.yml). With CRON_SECRET set on the host
 * it must come as "Authorization: Bearer <secret>"; the sweep runs at most
 * once a minute, and the answer is the same empty 204 whether it ran, was
 * refused or had nothing to send.
 */
export async function GET(request: Request) {
  const header = request.headers.get("authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7).trim() || null : null;
  try {
    await runReminders(token);
  } catch (error) {
    if (!isStaffDenied(error)) console.error("Time clock reminders: the sweep failed");
  }
  return new Response(null, { status: 204, headers: { "cache-control": "no-store" } });
}
