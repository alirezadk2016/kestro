import { NextResponse } from "next/server";

import { requestReset } from "@/lib/admin-accounts";
import { FAILED_COOKIE, FAILED_MAX_AGE } from "@/lib/admin-auth";
import { cookieOptions } from "@/lib/admin-cookies";
import { accountLink, sendResetLink } from "@/lib/admin-mail";
import { adminLockedOut, noteAdminFailure } from "@/lib/db";
import { lockedInMemory, noteFailureInMemory } from "@/lib/login-guard";
import { seeOther } from "@/lib/redirect";
import { crossSitePost } from "@/lib/same-site";
import { clientIp } from "@/lib/visits";

export const runtime = "nodejs";

/**
 * A forgotten password: a link by email to the account's own address. The
 * answer is the same whether the address has an account or not, and each
 * request counts against the address's sign-in limit, so the form cannot
 * be used to find out who has an account or to fill an inbox.
 */
export async function POST(request: Request) {
  if (crossSitePost(request)) return new NextResponse("forbidden", { status: 403 });
  const ip = clientIp(request.headers);
  const response = seeOther("/admin");
  if (lockedInMemory(ip) || (await adminLockedOut(ip))) {
    response.cookies.set(FAILED_COOKIE, "locked", cookieOptions(request, FAILED_MAX_AGE, "/admin"));
    return response;
  }
  await noteAdminFailure(ip);
  await noteFailureInMemory(ip);
  const email = String((await request.formData()).get("email") ?? "").slice(0, 200);
  const reset = await requestReset(email);
  if (reset) await sendResetLink(reset.email, reset.name, accountLink("reset", reset.link));
  response.cookies.set(FAILED_COOKIE, "reset-sent", cookieOptions(request, FAILED_MAX_AGE, "/admin"));
  return response;
}
