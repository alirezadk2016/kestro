import { NextResponse } from "next/server";

import { STAFF_COOKIE, issueStaffSession, secureCookie, staffConfigured } from "@/lib/staff-auth";
import { loginIdentifier, staffRequestPinCode, staffResetPinWithCode } from "@/lib/staff-db";
import { reply, staffJson, text } from "@/lib/staff-request";
import { clientIp } from "@/lib/visits";
import { asciiDigits } from "@/lib/digits";

export const runtime = "nodejs";

/*
 * A forgotten PIN (30 November 2026). "request" sends a code to the email
 * on the employee's profile, if there is one, and answers the same either
 * way; "reset" takes the code and a new PIN and signs the employee in, as
 * the login does. Both behind the login's address lockout (lib/staff-db.ts)
 * and crossSitePost (staffJson).
 */
export async function POST(request: Request) {
  const body = await staffJson(request);
  if (body instanceof NextResponse) return body;
  if (!staffConfigured) return reply({ ok: false, reason: "unavailable" }, 503);
  const identifier = loginIdentifier(text(body.identifier, 32));
  if (!identifier) return reply({ ok: false, reason: "identifier" }, 422);
  const ip = clientIp(request.headers);

  if (body.op === "request") {
    const result = await staffRequestPinCode(identifier, ip);
    if (result === "ip") return reply({ ok: false, reason: "ip" }, 429);
    if (result === "unavailable") return reply({ ok: false, reason: "unavailable" }, 503);
    return reply({ ok: true });
  }

  if (body.op === "reset") {
    const result = await staffResetPinWithCode(
      identifier,
      /* A code and a PIN typed on a Persian keyboard: the same digits. */
      asciiDigits(text(body.code, 6)),
      asciiDigits(text(body.pin, 6)),
      ip,
    );
    if (!result.ok) {
      const status =
        result.reason === "ip"
          ? 429
          : result.reason === "unavailable"
            ? 503
            : result.reason === "weak"
              ? 422
              : 401;
      return reply({ ok: false, reason: result.reason }, status);
    }
    const session = issueStaffSession(result.id, result.version);
    const response = reply({ ok: true });
    response.cookies.set(STAFF_COOKIE, session.value, {
      httpOnly: true,
      sameSite: "lax",
      secure: secureCookie(request),
      path: "/",
      maxAge: session.maxAge,
    });
    return response;
  }

  return reply({ ok: false, reason: "op" }, 422);
}
