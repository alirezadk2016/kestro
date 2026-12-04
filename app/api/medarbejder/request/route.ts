import { NextResponse } from "next/server";

import { myCorrectionRequest, myRequestCancel } from "@/lib/staff-db";
import { denied, reply, staffJson, text } from "@/lib/staff-request";

export const runtime = "nodejs";

/* A correction asked for by the employee, or withdrawn while it is open. */
export async function POST(request: Request) {
  const body = await staffJson(request);
  if (body instanceof NextResponse) return body;
  try {
    if (typeof body.cancel === "string") {
      if (!/^[0-9a-f-]{36}$/.test(body.cancel)) return reply({ ok: false, reason: "id" }, 422);
      const done = await myRequestCancel(body.cancel);
      return reply({ ok: done }, done ? 200 : 409);
    }
    const problem = await myCorrectionRequest({
      date: text(body.date, 10),
      kind: text(body.kind, 20),
      time: text(body.time, 5),
      reason: text(body.reason, 300),
    });
    return problem ? reply({ ok: false, reason: problem }, 422) : reply({ ok: true });
  } catch (error) {
    return denied(error);
  }
}
