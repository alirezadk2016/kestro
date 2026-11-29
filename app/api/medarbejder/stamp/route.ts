import { NextResponse } from "next/server";

import { myStamp } from "@/lib/staff-db";
import { denied, reply, staffJson, stampReason, text } from "@/lib/staff-request";
import type { EventKind } from "@/lib/staff-time";

export const runtime = "nodejs";

const KINDS: EventKind[] = ["in", "out", "break_start", "break_end"];

/* The time is the server's, never the phone's: the body says what, not when. */
export async function POST(request: Request) {
  const body = await staffJson(request);
  if (body instanceof NextResponse) return body;
  if (!KINDS.includes(body.kind as EventKind)) return reply({ ok: false, reason: "kind" }, 422);
  try {
    const result = await myStamp(
      body.kind as EventKind,
      text(body.note, 200) || null,
      stampReason(body.reason),
    );
    /* A reason asked for is not a refusal: 422, and the screen asks. */
    return reply(result, result.ok ? 200 : result.reason === "not_allowed" ? 409 : 422);
  } catch (error) {
    return denied(error);
  }
}
