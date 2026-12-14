import { NextResponse } from "next/server";

import { logSignIn, checkPassword, openSession, sharedPasswordOpen } from "@/lib/admin-accounts";
import {
  FAILED_COOKIE,
  FAILED_MAX_AGE,
  issueSession,
  passwordMatches,
  SESSION_COOKIE,
  sessionCookie,
  STEP_COOKIE,
  stepCookie,
} from "@/lib/admin-auth";
import { adminLockedOut, clearAdminFailures, dbConfigured, noteAdminFailure } from "@/lib/db";
import { clearInMemory, lockedInMemory, noteFailureInMemory } from "@/lib/login-guard";
import { cookieOptions, device } from "@/lib/admin-cookies";
import { seeOther } from "@/lib/redirect";
import { crossSitePost } from "@/lib/same-site";
import { clientIp } from "@/lib/visits";

export const runtime = "nodejs";

/**
 * The first step of a sign-in: an email and a password (14 December 2026),
 * or the shared password while it still opens the panel.
 *
 * A plain form post rather than fetch, so the login screen works before any
 * JavaScript has run. An account's right password does not open the panel
 * by itself: it sets a ten-minute step cookie and the screen asks for the
 * code from the phone (or sets the phone up, the first time).
 */
export async function POST(request: Request) {
  if (crossSitePost(request)) {
    return new NextResponse("forbidden", { status: 403 });
  }

  /* Five wrong answers from one address lock it for fifteen minutes,
     checked before anything is compared so a locked address learns
     nothing from the timing. */
  const ip = clientIp(request.headers);
  if (lockedInMemory(ip) || (await adminLockedOut(ip))) return tooMany();

  const form = await request.formData();
  const email = String(form.get("email") ?? "").trim().slice(0, 200);
  const password = String(form.get("password") ?? "").slice(0, 400);

  if (email) {
    const step = await checkPassword(email, password);
    if (step.kind === "wrong" || step.kind === "locked") {
      await noteAdminFailure(ip);
      await noteFailureInMemory(ip);
      if (step.kind === "locked") await logSignIn(email.slice(0, 80), "signin:locked");
      return failed(step.kind === "locked" ? "locked" : `wrong:${step.remaining}`);
    }
    await clearAdminFailures(ip);
    clearInMemory(ip);
    const response = seeOther("/admin");
    const next = stepCookie(step);
    response.cookies.set(STEP_COOKIE, next.value, cookieOptions(request, next.maxAge, "/"));
    response.cookies.set(FAILED_COOKIE, "", { path: "/admin", maxAge: 0 });
    return response;
  }

  /* The shared password, while no owner account has closed it. */
  if (!(await sharedPasswordOpen()) || !passwordMatches(password)) {
    await noteAdminFailure(ip);
    await noteFailureInMemory(ip);
    return failed("wrong");
  }
  await clearAdminFailures(ip);
  clearInMemory(ip);

  const response = seeOther("/admin");
  if (dbConfigured) {
    const opened = await openSession(null, device(request));
    if (!opened) return failed("wrong");
    const cookie = sessionCookie(opened.sid, opened.expires, "owner");
    response.cookies.set(SESSION_COOKIE, cookie.value, cookieOptions(request, cookie.maxAge, "/"));
    await logSignIn("Fælles adgangskode", "signin:shared");
  } else {
    const session = issueSession();
    response.cookies.set(SESSION_COOKIE, session.value, cookieOptions(request, session.maxAge, "/"));
  }
  response.cookies.set(FAILED_COOKIE, "", { path: "/admin", maxAge: 0 });
  return response;

  /* A locked address gets 429 and a page a person can read, not the form:
     there is nothing to type for fifteen minutes. */
  function tooMany() {
    return new NextResponse(
      `<!doctype html><html lang="da"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>For mange forsøg – Kestro admin</title><body style="font:16px/1.5 system-ui,sans-serif;background:#0b1426;color:#fff;margin:0;padding:48px 20px"><main style="max-width:32rem;margin:0 auto"><h1 style="font-size:1.5rem">For mange forsøg</h1><p>Der er tastet forkert fem gange fra denne forbindelse. Prøv igen om 15 minutter.</p><p><a href="/admin" style="color:#9cc3ff">Tilbage til log ind</a></p></main></body></html>`,
      {
        status: 429,
        headers: {
          "content-type": "text/html; charset=utf-8",
          "retry-after": "900",
          "cache-control": "no-store",
        },
      },
    );
  }

  function failed(reason: string) {
    const response = seeOther("/admin");
    response.cookies.set(FAILED_COOKIE, reason, cookieOptions(request, FAILED_MAX_AGE, "/admin"));
    return response;
  }
}

