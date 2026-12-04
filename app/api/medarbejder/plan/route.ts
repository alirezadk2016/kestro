import { NextResponse } from "next/server";

import {
  myAddAvailabilityRule,
  myAnswerSwap,
  myCancelSwap,
  myDeleteAvailabilityRule,
  myOfferSwap,
  myPlanSeen,
  myReleaseShift,
  mySetUnavailable,
  myTakeOpenShift,
  myWithdrawOpenShift,
} from "@/lib/staff-db";
import { denied, reply, staffJson, text } from "@/lib/staff-request";

export const runtime = "nodejs";

const ID = /^[0-9a-f-]{36}$/;

/*
 * The employee's side of the plan (29 November 2026): "I have seen it", a
 * day or a time of it they cannot work, a fixed time that repeats, a shift offered to a colleague, the colleague's
 * answer, and taking an offer back; an own shift released to the others,
 * an open shift asked for, and either taken back. The manager decides every
 * swap and every open shift.
 */
export async function POST(request: Request) {
  const body = await staffJson(request);
  if (body instanceof NextResponse) return body;
  const done = (problem: string | null) =>
    problem ? reply({ ok: false, reason: problem }, 422) : reply({ ok: true });
  try {
    switch (body.op) {
      case "seen":
        await myPlanSeen();
        return reply({ ok: true });
      case "unavailable":
        return done(
          await mySetUnavailable(
            text(body.date, 10),
            body.value === true,
            text(body.start, 5) || null,
            text(body.end, 5) || null,
          ),
        );
      case "rule-add":
        return done(
          await myAddAvailabilityRule({
            weekday: Number(body.weekday),
            weeks: text(body.weeks, 4),
            start: text(body.start, 5) || null,
            end: text(body.end, 5) || null,
            from: text(body.from, 10),
            until: text(body.until, 10) || null,
            note: text(body.note, 400),
          }),
        );
      case "rule-remove": {
        const id = text(body.id, 36);
        if (!ID.test(id)) return reply({ ok: false, reason: "gone" }, 422);
        return done(await myDeleteAvailabilityRule(id));
      }
      case "offer": {
        const toStaff = text(body.toStaff, 36);
        if (!ID.test(toStaff)) return reply({ ok: false, reason: "staff" }, 422);
        return done(
          await myOfferSwap({
            fromDate: text(body.fromDate, 10),
            toStaff,
            toDate: typeof body.toDate === "string" && body.toDate ? text(body.toDate, 10) : null,
            note: text(body.note, 200),
          }),
        );
      }
      case "answer": {
        const id = text(body.id, 36);
        if (!ID.test(id)) return reply({ ok: false, reason: "request" }, 422);
        return done(await myAnswerSwap(id, body.accept === true));
      }
      case "cancel": {
        const id = text(body.id, 36);
        if (!ID.test(id)) return reply({ ok: false, reason: "request" }, 422);
        const cancelled = await myCancelSwap(id);
        return reply({ ok: cancelled }, cancelled ? 200 : 409);
      }
      case "release":
        return done(await myReleaseShift(text(body.date, 10), text(body.note, 200)));
      case "take": {
        const id = text(body.id, 36);
        if (!ID.test(id)) return reply({ ok: false, reason: "request" }, 422);
        return done(await myTakeOpenShift(id));
      }
      case "withdraw": {
        const id = text(body.id, 36);
        if (!ID.test(id)) return reply({ ok: false, reason: "request" }, 422);
        const withdrawn = await myWithdrawOpenShift(id);
        return reply({ ok: withdrawn }, withdrawn ? 200 : 409);
      }
      default:
        return reply({ ok: false, reason: "op" }, 422);
    }
  } catch (error) {
    return denied(error);
  }
}
