import { NextResponse } from "next/server";

import { leaderDecideAbsence, leaderDecideRequest, leaderUpdateReport } from "@/lib/staff-db";
import { denied, reply, staffJson, text } from "@/lib/staff-request";

export const runtime = "nodejs";

const ID = /^[0-9a-f-]{36}$/;

/*
 * A department leader's answers (1 December 2026): leave and corrections
 * approved or turned down, a report taken or closed. Each function in
 * lib/staff-db.ts asks first whether the employee signed in leads the
 * department the person belongs to, and refuses their own.
 */
export async function POST(request: Request) {
  const body = await staffJson(request);
  if (body instanceof NextResponse) return body;
  const id = text(body.id, 36);
  if (!ID.test(id)) return reply({ ok: false, reason: "id" }, 422);
  const note = text(body.note, 300);
  try {
    let problem: string | null;
    if (body.op === "absence" || body.op === "request") {
      if (typeof body.approve !== "boolean") return reply({ ok: false, reason: "approve" }, 422);
      problem =
        body.op === "absence"
          ? await leaderDecideAbsence(id, body.approve, note)
          : await leaderDecideRequest(id, body.approve, note);
    } else if (body.op === "report") {
      problem = await leaderUpdateReport(id, text(body.status, 10), note);
    } else {
      return reply({ ok: false, reason: "op" }, 422);
    }
    if (problem === "scope") return reply({ ok: false, reason: problem }, 403);
    return problem ? reply({ ok: false, reason: problem }, 409) : reply({ ok: true });
  } catch (error) {
    return denied(error);
  }
}
