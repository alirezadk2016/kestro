import { NextResponse } from "next/server";

import { myAbsenceCancel, myAbsenceRequest } from "@/lib/staff-db";
import { denied, reply, staffJson, text } from "@/lib/staff-request";
import { localDate } from "@/lib/staff-time";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const body = await staffJson(request);
  if (body instanceof NextResponse) return body;
  try {
    if (typeof body.cancel === "string") {
      if (!/^[0-9a-f-]{36}$/.test(body.cancel)) return reply({ ok: false, reason: "id" }, 422);
      const done = await myAbsenceCancel(body.cancel);
      return reply({ ok: done }, done ? 200 : 409);
    }
    /* "Syg i dag" on the clock: today, the server's today, one tap. */
    const today = localDate(new Date());
    const sickToday = body.sickToday === true;
    const problem = await myAbsenceRequest(
      sickToday
        ? { kind: "syg", from: today, to: today, halfDay: false, note: "" }
        : {
            kind: text(body.kind, 20),
            from: text(body.from, 10),
            to: text(body.to, 10),
            halfDay: body.halfDay === true,
            note: text(body.note, 500),
          },
    );
    return problem ? reply({ ok: false, reason: problem }, 422) : reply({ ok: true });
  } catch (error) {
    return denied(error);
  }
}
