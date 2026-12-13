import { NextResponse } from "next/server";

import {
  leaderDecideAbsence,
  leaderDecideOpenShift,
  leaderDecideRequest,
  leaderDeleteNews,
  leaderDiscardPlan,
  leaderPostNews,
  leaderPublishPlan,
  leaderSetShift,
  leaderUpdateReport,
  myLeaderPlan,
} from "@/lib/staff-db";
import { denied, reply, staffJson, text } from "@/lib/staff-request";
import { isIsoDate } from "@/lib/staff-time";

export const runtime = "nodejs";

const ID = /^[0-9a-f-]{36}$/;
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

/*
 * A department leader's answers (1 December 2026): leave and corrections
 * approved or turned down, a report taken or closed; and since 11 December
 * 2026, by the rights the panel gives, the department's shifts planned and
 * sent, and a notice to it; and since 13 December 2026, with the plan right,
 * a colleague's request for a released shift answered. Each function in lib/staff-db.ts asks first
 * whether the employee signed in leads the department the person belongs
 * to, and whether they have that right, and refuses their own.
 */
export async function POST(request: Request) {
  const body = await staffJson(request);
  if (body instanceof NextResponse) return body;
  try {
    let problem: string | null;
    if (body.op === "send") {
      const result = await leaderPublishPlan();
      return reply({ ok: true, ...result });
    }
    if (body.op === "discard") {
      return reply({ ok: true, discarded: await leaderDiscardPlan() });
    }
    if (body.op === "shift") {
      const staff = text(body.staff, 36);
      const date = text(body.date, 10);
      if (!ID.test(staff) || !isIsoDate(date)) return reply({ ok: false, reason: "id" }, 422);
      let plan = null;
      if (body.remove !== true) {
        const start = text(body.start, 5);
        const end = text(body.end, 5);
        const pause = Number(body.break ?? 0);
        if (!TIME.test(start) || !TIME.test(end) || !Number.isInteger(pause) || pause < 0) {
          return reply({ ok: false, reason: "shift" }, 422);
        }
        plan = { start, end, break: pause };
      }
      const type = text(body.type, 36);
      problem = await leaderSetShift(
        staff,
        date,
        plan,
        ID.test(type) ? type : null,
        text(body.task, 60) || null,
      );
    } else if (body.op === "news") {
      const department = text(body.department, 36);
      if (!ID.test(department)) return reply({ ok: false, reason: "id" }, 422);
      problem = await leaderPostNews(text(body.title, 120), text(body.body, 2000), department);
    } else if (body.op === "news_delete") {
      const id = text(body.id, 36);
      if (!ID.test(id)) return reply({ ok: false, reason: "id" }, 422);
      problem = (await leaderDeleteNews(id)) ? null : "news";
    } else {
      const id = text(body.id, 36);
      if (!ID.test(id)) return reply({ ok: false, reason: "id" }, 422);
      const note = text(body.note, 300);
      if (body.op === "absence" || body.op === "request") {
        if (typeof body.approve !== "boolean") return reply({ ok: false, reason: "approve" }, 422);
        problem =
          body.op === "absence"
            ? await leaderDecideAbsence(id, body.approve, note)
            : await leaderDecideRequest(id, body.approve, note);
      } else if (body.op === "open") {
        if (typeof body.approve !== "boolean") return reply({ ok: false, reason: "approve" }, 422);
        problem = await leaderDecideOpenShift(id, body.approve);
      } else if (body.op === "report") {
        problem = await leaderUpdateReport(id, text(body.status, 10), note);
      } else {
        return reply({ ok: false, reason: "op" }, 422);
      }
    }
    if (problem === "scope") return reply({ ok: false, reason: problem }, 403);
    return problem ? reply({ ok: false, reason: problem }, 409) : reply({ ok: true });
  } catch (error) {
    return denied(error);
  }
}

/* A week of the leader's departments to plan: ?uge=<a Monday>. */
export async function GET(request: Request) {
  try {
    const week = new URL(request.url).searchParams.get("uge") ?? "";
    const plan = await myLeaderPlan(isIsoDate(week) ? week : "");
    return plan ? reply({ ok: true, plan }) : reply({ ok: false, reason: "unavailable" }, 503);
  } catch (error) {
    return denied(error);
  }
}
