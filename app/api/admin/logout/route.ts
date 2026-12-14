import { NextResponse } from "next/server";

import { closeSession, logAction } from "@/lib/admin-accounts";
import { currentAdmin, SESSION_COOKIE } from "@/lib/admin-auth";
import { crossSitePost } from "@/lib/same-site";
import { seeOther } from "@/lib/redirect";

export const runtime = "nodejs";

export async function POST(request: Request) {
  /* Not a breach if it succeeds — somebody else's page signing us out is a
     nuisance, not a disclosure — but it is the same one line as the rest. */
  if (crossSitePost(request)) {
    return new NextResponse("forbidden", { status: 403 });
  }

  /* The session row goes too (14 December 2026), so a copy of the cookie
     taken before the sign-out opens nothing afterwards. */
  const actor = await currentAdmin();
  const sid = request.headers
    .get("cookie")
    ?.match(new RegExp(`(?:^|;\\s*)${SESSION_COOKIE}=([^;]+)`))?.[1]
    ?.split(".")[0]
    ?.split("~")[1];
  if (actor) await logAction(actor, "signout");
  if (actor && sid) await closeSession(sid);

  const response = seeOther("/admin");
  /* Expire rather than delete, so a browser that ignores one honours the other. */
  /* Secure as well: a browser ignores a Set-Cookie for a __Host- name that
     lacks it, and a logout that fails to clear the cookie looks exactly like
     one that worked. */
  response.cookies.set(SESSION_COOKIE, "", {
    path: "/",
    maxAge: 0,
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
  });
  return response;
}
