import { NextResponse } from "next/server";

import { myReport } from "@/lib/staff-db";
import { denied, reply, staffJson, text } from "@/lib/staff-request";

export const runtime = "nodejs";

/*
 * Something short or broken, reported by the employee to their leader
 * (1 December 2026). The words stay in the clock; the notice only says that
 * a report is waiting.
 */
export async function POST(request: Request) {
  const body = await staffJson(request);
  if (body instanceof NextResponse) return body;
  try {
    const problem = await myReport(text(body.kind, 12), text(body.body, 600));
    if (problem === "too_many") return reply({ ok: false, reason: problem }, 429);
    return problem ? reply({ ok: false, reason: problem }, 422) : reply({ ok: true });
  } catch (error) {
    return denied(error);
  }
}
