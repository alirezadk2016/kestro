import { NextResponse } from "next/server";

import { myPushSubscribe, myPushTest, myPushUnsubscribe } from "@/lib/staff-db";
import { denied, reply, staffJson, text } from "@/lib/staff-request";

export const runtime = "nodejs";

/*
 * The employee's push notices (30 November 2026): this phone's subscription
 * kept or forgotten, and a test notice to their own phones. The browser makes
 * the subscription; the server checks where it points (lib/web-push.ts) and
 * keeps it for the employee the cookie names, nobody else.
 */
export async function POST(request: Request) {
  const body = await staffJson(request);
  if (body instanceof NextResponse) return body;
  const done = (problem: string | null) =>
    problem ? reply({ ok: false, reason: problem }, 422) : reply({ ok: true });
  try {
    switch (body.op) {
      case "subscribe": {
        const subscription = (body.subscription ?? {}) as Record<string, unknown>;
        const keys = (subscription.keys ?? {}) as Record<string, unknown>;
        return done(
          await myPushSubscribe({
            endpoint: text(subscription.endpoint, 1000),
            p256dh: text(keys.p256dh, 200),
            auth: text(keys.auth, 100),
          }),
        );
      }
      case "unsubscribe":
        await myPushUnsubscribe(text(body.endpoint, 1000));
        return reply({ ok: true });
      case "test":
        return done(await myPushTest());
      default:
        return reply({ ok: false, reason: "op" }, 422);
    }
  } catch (error) {
    return denied(error);
  }
}
