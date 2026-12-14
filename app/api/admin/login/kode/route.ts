import { NextResponse } from "next/server";

import { accountForSession, checkCode, logSignIn, openSession } from "@/lib/admin-accounts";
import {
  FAILED_COOKIE,
  FAILED_MAX_AGE,
  readStep,
  SESSION_COOKIE,
  sessionCookie,
  STEP_COOKIE,
} from "@/lib/admin-auth";
import { cookieOptions, device } from "@/lib/admin-cookies";
import { adminLockedOut, noteAdminFailure } from "@/lib/db";
import { lockedInMemory, noteFailureInMemory } from "@/lib/login-guard";
import { seeOther } from "@/lib/redirect";
import { crossSitePost } from "@/lib/same-site";
import { clientIp } from "@/lib/visits";

export const runtime = "nodejs";

/**
 * The second step: the six digits from the authenticator, for a password
 * that was right a moment ago (the signed step cookie says whose), or the
 * first code that switches a newly set-up authenticator on. Only now is a
 * session opened.
 */
export async function POST(request: Request) {
  if (crossSitePost(request)) return new NextResponse("forbidden", { status: 403 });
  const ip = clientIp(request.headers);
  const step = readStep(request.headers.get("cookie")?.match(/(?:^|;\s*)kestro_admin_trin=([^;]+)/)?.[1]);
  if (!step || (step.kind !== "code" && step.kind !== "setup")) return back("expired", true);
  if (lockedInMemory(ip) || (await adminLockedOut(ip))) return back("locked", true);

  const code = String((await request.formData()).get("code") ?? "").slice(0, 20);
  const result = await checkCode(step.userId, code);
  if (result !== "ok") {
    await noteAdminFailure(ip);
    await noteFailureInMemory(ip);
    return back(result === "locked" ? "locked" : "code", result === "locked");
  }
  const account = await accountForSession(step.userId);
  const opened = account ? await openSession(step.userId, device(request)) : null;
  if (!account || !opened) return back("expired", true);

  await logSignIn(account.name, "signin:ok", device(request));
  const cookie = sessionCookie(opened.sid, opened.expires, account.role);
  const response = seeOther("/admin");
  response.cookies.set(SESSION_COOKIE, cookie.value, cookieOptions(request, cookie.maxAge, "/"));
  response.cookies.set(STEP_COOKIE, "", { path: "/", maxAge: 0 });
  response.cookies.set(FAILED_COOKIE, "", { path: "/admin", maxAge: 0 });
  return response;

  function back(reason: string, endStep: boolean) {
    const response = seeOther("/admin");
    response.cookies.set(FAILED_COOKIE, reason, cookieOptions(request, FAILED_MAX_AGE, "/admin"));
    if (endStep) response.cookies.set(STEP_COOKIE, "", { path: "/", maxAge: 0 });
    return response;
  }
}
