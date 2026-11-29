import { NextResponse } from "next/server";

import { myMarkRead, myNewsSeen, mySendMessage } from "@/lib/staff-db";
import { denied, reply, staffJson } from "@/lib/staff-request";

export const runtime = "nodejs";

/* A message to the manager, or "I have read yours". */
export async function POST(request: Request) {
  const body = await staffJson(request);
  if (body instanceof NextResponse) return body;
  try {
    /* The company news has been looked at: its mark goes. */
    if (body.newsSeen === true) {
      await myNewsSeen();
      return reply({ ok: true });
    }
    if (body.read === true) {
      await myMarkRead();
      return reply({ ok: true });
    }
    const problem = await mySendMessage(typeof body.body === "string" ? body.body : "");
    return problem
      ? reply({ ok: false, reason: problem }, problem === "too_many" ? 429 : 422)
      : reply({ ok: true });
  } catch (error) {
    return denied(error);
  }
}
