import { NextResponse } from "next/server";

import {
  STAFF_COOKIE,
  issueStaffSession,
  pinShaped,
  secureCookie,
  staffConfigured,
} from "@/lib/staff-auth";
import { loginIdentifier, staffLogin } from "@/lib/staff-db";
import { reply, staffJson } from "@/lib/staff-request";
import { clientIp } from "@/lib/visits";
import { asciiDigits } from "@/lib/digits";

export const runtime = "nodejs";

/* Employee number and PIN for a sixty-day cookie on this phone. Lax, not
   Strict: with Strict, opening the clock from a link in a mail or a chat
   showed the login form to someone already signed in. Posts from another
   site are still refused, by crossSitePost in staffJson. The lockout
   lives in staffLogin: five wrong PINs lock the employee for fifteen
   minutes, thirty wrong from one address lock the address. */
export async function POST(request: Request) {
  const body = await staffJson(request);
  if (body instanceof NextResponse) return body;
  if (!staffConfigured) return reply({ ok: false, reason: "unavailable" }, 503);
  /* The number or the username, whichever was typed. */
  const identifier = loginIdentifier(String(body.number ?? body.identifier ?? ""));
  /* Neither a number nor a username (a full name, one letter): said as such,
     since it is the employee's typing, not a guess at an account. */
  if (!identifier) return reply({ ok: false, reason: "identifier" }, 401);
  /* A PIN typed on a Persian keyboard (۴۸۲۹۱۷) is the same six digits. */
  const pin = typeof body.pin === "string" ? asciiDigits(body.pin) : body.pin;
  if (!pinShaped(pin)) return reply({ ok: false, reason: "wrong" }, 401);
  const result = await staffLogin(identifier, pin, clientIp(request.headers));
  if (!result.ok) {
    const status =
      result.reason === "ip" || result.reason === "locked"
        ? 429
        : result.reason === "unavailable"
          ? 503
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
