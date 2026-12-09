import { NextResponse } from "next/server";
import { adminAuthed } from "@/lib/admin-auth";
import { submitIndexNow } from "@/lib/indexnow";
import { seeOther } from "@/lib/redirect";
import { crossSitePost } from "@/lib/same-site";

export const runtime = "nodejs";

/* The panel's "Send alle sider til IndexNow": a plain form post, answered
   with the SEO page and the search engines' status in its address. The
   status is IndexNow's own: 200 and 202 accepted, 403 the key file not
   found yet, 422 an address outside the host, 429 too often. */
export async function POST(request: Request) {
  if (!(await adminAuthed())) return new NextResponse("forbidden", { status: 403 });
  if (crossSitePost(request)) return new NextResponse("forbidden", { status: 403 });
  const result = await submitIndexNow();
  return seeOther(`/admin/seo?indexnow=${result.status}&indexnow_count=${result.count}#indexnow`);
}
