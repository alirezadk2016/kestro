import { NextResponse } from "next/server";

import { setPasswordWithToken, tokenAccount } from "@/lib/admin-accounts";
import {
  FAILED_COOKIE,
  FAILED_MAX_AGE,
  readStep,
  SESSION_COOKIE,
  STEP_COOKIE,
  stepCookie,
} from "@/lib/admin-auth";
import { cookieOptions } from "@/lib/admin-cookies";
import { seeOther } from "@/lib/redirect";
import { crossSitePost } from "@/lib/same-site";

export const runtime = "nodejs";

const stepFrom = (request: Request) =>
  readStep(request.headers.get("cookie")?.match(/(?:^|;\s*)kestro_admin_trin=([^;]+)/)?.[1]);

/**
 * A link from an invitation or a reset mail. The token is checked, kept in
 * a signed step cookie and taken out of the address bar, and the login
 * screen asks for the new password. Nothing is used up by opening it: a
 * mail scanner that follows links does not spend the invitation.
 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const kind = url.searchParams.get("type") === "reset" ? "reset" : "invite";
  const token = url.searchParams.get("t") ?? "";
  const response = seeOther("/admin");
  if (!(await tokenAccount(token, kind))) {
    response.cookies.set(FAILED_COOKIE, "link", cookieOptions(request, FAILED_MAX_AGE, "/admin"));
    return response;
  }
  const step = stepCookie({ kind, token });
  response.cookies.set(STEP_COOKIE, step.value, cookieOptions(request, step.maxAge, "/"));
  /* A link is a sign-in of its own: whoever was signed in in this browser
     (the shared password creating the first owner, say) is signed out, so
     the next screen is the link's and not the panel. */
  response.cookies.set(SESSION_COOKIE, "", { ...cookieOptions(request, 0, "/"), maxAge: 0 });
  response.headers.set("referrer-policy", "no-referrer");
  return response;
}

/** The new password for the link in the step cookie; then the code, or its set-up. */
export async function POST(request: Request) {
  if (crossSitePost(request)) return new NextResponse("forbidden", { status: 403 });
  const step = stepFrom(request);
  if (!step || (step.kind !== "invite" && step.kind !== "reset")) {
    const response = seeOther("/admin");
    response.cookies.set(FAILED_COOKIE, "link", cookieOptions(request, FAILED_MAX_AGE, "/admin"));
    return response;
  }
  const form = await request.formData();
  const password = String(form.get("password") ?? "").slice(0, 400);
  const again = String(form.get("password2") ?? "").slice(0, 400);
  const response = seeOther("/admin");
  if (password !== again) {
    response.cookies.set(FAILED_COOKIE, "mismatch", cookieOptions(request, FAILED_MAX_AGE, "/admin"));
    return response;
  }
  const result = await setPasswordWithToken(step.token, step.kind, password);
  if (typeof result === "string") {
    response.cookies.set(
      FAILED_COOKIE,
      `msg:${encodeURIComponent(result)}`,
      cookieOptions(request, FAILED_MAX_AGE, "/admin"),
    );
    return response;
  }
  const next = stepCookie({ kind: result.totpOn ? "code" : "setup", userId: result.userId });
  response.cookies.set(STEP_COOKIE, next.value, cookieOptions(request, next.maxAge, "/"));
  response.cookies.set(FAILED_COOKIE, "password-set", cookieOptions(request, FAILED_MAX_AGE, "/admin"));
  return response;
}
