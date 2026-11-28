import { STAFF_COOKIE, secureCookie } from "@/lib/staff-auth";
import { crossSitePost } from "@/lib/same-site";
import { reply } from "@/lib/staff-request";

export const runtime = "nodejs";

export async function POST(request: Request) {
  if (crossSitePost(request)) return reply({ ok: false, reason: "forbidden" }, 403);
  const response = reply({ ok: true });
  response.cookies.set(STAFF_COOKIE, "", {
    httpOnly: true,
    sameSite: "strict",
    secure: secureCookie(request),
    path: "/",
    maxAge: 0,
  });
  return response;
}
