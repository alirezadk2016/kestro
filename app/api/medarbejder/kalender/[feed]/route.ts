import { feedShifts, isStaffDenied } from "@/lib/staff-db";
import { shiftsCalendar } from "@/lib/staff-calendar";
import { STAFF_COPY, shiftTypeName } from "@/lib/staff-copy";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/*
 * The employee's calendar link (30 November 2026, the owner's request: the
 * phone's calendar follows the plan by itself). A calendar app fetches this
 * with no cookie, now and every time it refreshes; the link is the key, and
 * lib/staff-db.ts (feedOnly) checks it against the employee's row on every
 * fetch. It gives that employee's sent shifts and nothing else. A link that
 * is wrong, stopped, replaced, or outlived by a new PIN answers the same 404
 * as one that never existed.
 */
const HEADERS = {
  "cache-control": "private, no-store",
  "x-robots-tag": "noindex, nofollow",
  "referrer-policy": "no-referrer",
};

const gone = () =>
  new Response("Not found", {
    status: 404,
    headers: { ...HEADERS, "content-type": "text/plain; charset=utf-8" },
  });

export async function GET(_request: Request, { params }: { params: Promise<{ feed: string }> }) {
  const { feed } = await params;
  const token = /^([0-9a-f]{32}[A-Za-z0-9_-]{43})\.ics$/.exec(feed)?.[1];
  if (!token) return gone();
  try {
    const { number, lang, shifts } = await feedShifts(token);
    /* In the language the employee's clock shows (19 December 2026). */
    const named = shifts.map((shift) => ({
      ...shift,
      type: shift.type ? shiftTypeName(shift.type, lang) : shift.type,
    }));
    return new Response(
      shiftsCalendar(named, number, new Date(), STAFF_COPY[lang].calendarTitle, {
        refresh: true,
        lang,
      }),
      { headers: { ...HEADERS, "content-type": "text/calendar; charset=utf-8" } },
    );
  } catch (error) {
    if (isStaffDenied(error)) return gone();
    console.error("time clock calendar link", error);
    return new Response("Unavailable", { status: 503, headers: HEADERS });
  }
}
