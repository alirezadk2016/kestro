import { NextResponse } from "next/server";

import { mySetCalendarFeed } from "@/lib/staff-db";
import { denied, reply, staffJson } from "@/lib/staff-request";

export const runtime = "nodejs";

/*
 * The employee's own calendar link switched on, replaced or stopped
 * (30 November 2026). Always the employee the cookie names; the link itself
 * is built by the page from what lib/staff-db.ts returns.
 */
export async function POST(request: Request) {
  const body = await staffJson(request);
  if (body instanceof NextResponse) return body;
  if (body.op !== "on" && body.op !== "new" && body.op !== "off") {
    return reply({ ok: false, reason: "op" }, 422);
  }
  try {
    await mySetCalendarFeed(body.op);
    return reply({ ok: true });
  } catch (error) {
    return denied(error);
  }
}
