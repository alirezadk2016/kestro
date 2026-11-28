import { NextResponse } from "next/server";

import {
  STAFF_COOKIE,
  issueStaffSession,
  pinShaped,
  readStaffSession,
  secureCookie,
} from "@/lib/staff-auth";
import { myChangePin } from "@/lib/staff-db";
import { denied, reply, staffJson } from "@/lib/staff-request";
import { clientIp } from "@/lib/visits";
import { cookies } from "next/headers";

export const runtime = "nodejs";

/* A new PIN signs out every other device; this one gets a fresh cookie. */
export async function POST(request: Request) {
  const body = await staffJson(request);
  if (body instanceof NextResponse) return body;
  if (!pinShaped(body.current) || !pinShaped(body.next))
    return reply({ ok: false, reason: "wrong" }, 422);
  try {
    const result = await myChangePin(body.current, body.next, clientIp(request.headers));
    if (!result.ok) return reply(result, result.reason === "weak" ? 422 : 401);
    const id = readStaffSession((await cookies()).get(STAFF_COOKIE)?.value)?.id;
    if (!id) return reply({ ok: false, reason: "session" }, 401);
    const session = issueStaffSession(id, result.version);
    const response = reply({ ok: true });
    response.cookies.set(STAFF_COOKIE, session.value, {
      httpOnly: true,
      sameSite: "strict",
      secure: secureCookie(request),
      path: "/",
      maxAge: session.maxAge,
    });
    return response;
  } catch (error) {
    return denied(error);
  }
}
