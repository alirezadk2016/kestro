import { isSalesDenied, runAdminJobs } from "@/lib/sales-db";
import { isStaffDenied, runReminders } from "@/lib/staff-db";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/*
 * The panel's morning jobs ride on the same call since 14 December 2026
 * (lib/sales-db.ts: the follow-up mail, the Search Console report and the
 * enquiries past their 24 months).
 *
 * The time clock's reminders, sent when due (11 December 2026): before a
 * shift, when nobody has clocked in for one, and when a clock-out is
 * forgotten. A schedule calls this every few minutes
 * (.github/workflows/staff-reminders.yml), though GitHub ran it only nine
 * times in its first six days; Vercel's own cron (vercel.json) calls it
 * once a day between 06:00 and 06:59 UTC, so the morning jobs run every
 * day whatever GitHub does. With CRON_SECRET set on the host
 * it must come as "Authorization: Bearer <secret>"; the sweep runs at most
 * once a minute, and the answer is the same empty 204 whether it ran, was
 * refused or had nothing to send.
 */
export async function GET(request: Request) {
  const header = request.headers.get("authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7).trim() || null : null;
  /* The two sweeps do not wait on each other; each has its own gate. */
  await Promise.all([
    runReminders(token).catch((error) => {
      if (!isStaffDenied(error)) console.error("Time clock reminders: the sweep failed");
    }),
    runAdminJobs(token).catch((error) => {
      if (!isSalesDenied(error)) console.error("Panel jobs: the morning run failed");
    }),
  ]);
  return new Response(null, { status: 204, headers: { "cache-control": "no-store" } });
}
