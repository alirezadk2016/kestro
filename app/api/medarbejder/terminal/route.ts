import { NextResponse } from "next/server";

import { pinShaped } from "@/lib/staff-auth";
import { terminalCheck, terminalStamp } from "@/lib/staff-db";
import { denied, reply, staffJson, stampReason } from "@/lib/staff-request";
import type { EventKind } from "@/lib/staff-time";
import { clientIp } from "@/lib/visits";
import { asciiDigits } from "@/lib/digits";

export const runtime = "nodejs";

const KINDS: EventKind[] = ["in", "out", "break_start", "break_end"];

/* The office tablet: every request carries the employee's PIN, because the
   tablet holds no session for a person, only for itself. */
export async function POST(request: Request) {
  const body = await staffJson(request);
  if (body instanceof NextResponse) return body;
  const staffId =
    typeof body.staffId === "string" && /^[0-9a-f-]{36}$/.test(body.staffId) ? body.staffId : null;
  /* Typed on a Persian keyboard rather than the tablet's own keys: the same digits. */
  if (typeof body.pin === "string") body.pin = asciiDigits(body.pin);
  if (!staffId || !pinShaped(body.pin)) return reply({ ok: false, reason: "wrong" }, 401);
  const ip = clientIp(request.headers);
  try {
    if (body.op === "check") {
      const result = await terminalCheck(staffId, body.pin, ip);
      return reply(result, result.ok ? 200 : result.reason === "wrong" ? 401 : 429);
    }
    if (body.op === "stamp" && KINDS.includes(body.kind as EventKind)) {
      const result = await terminalStamp(
        staffId,
        body.pin,
        body.kind as EventKind,
        ip,
        stampReason(body.reason),
      );
      if (result.ok) return reply(result);
      const status =
        result.reason === "not_allowed"
          ? 409
          : result.reason === "reason_required" || result.reason === "reason_text"
            ? 422
            : result.reason === "wrong"
              ? 401
              : 429;
      return reply(result, status);
    }
    return reply({ ok: false, reason: "op" }, 422);
  } catch (error) {
    return denied(error);
  }
}
