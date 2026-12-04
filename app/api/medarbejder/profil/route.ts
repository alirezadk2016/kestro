import { NextResponse } from "next/server";

import { mySetPhoneShared } from "@/lib/staff-db";
import { denied, reply, staffJson } from "@/lib/staff-request";

export const runtime = "nodejs";

/*
 * The employee's own choices about their profile (1 December 2026): for now,
 * whether colleagues see their phone number. Always the employee the cookie
 * names; the number itself is the manager's to set.
 */
export async function POST(request: Request) {
  const body = await staffJson(request);
  if (body instanceof NextResponse) return body;
  if (body.op !== "phone" || typeof body.shared !== "boolean") {
    return reply({ ok: false, reason: "op" }, 422);
  }
  try {
    await mySetPhoneShared(body.shared);
    return reply({ ok: true });
  } catch (error) {
    return denied(error);
  }
}
