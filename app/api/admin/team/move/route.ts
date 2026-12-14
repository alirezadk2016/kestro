import { revalidateTag } from "next/cache";
import { NextResponse } from "next/server";

import { adminWriter } from "@/lib/admin-auth";
import { adminForm } from "@/lib/admin-form";
import { seeOther } from "@/lib/redirect";
import { crossSitePost } from "@/lib/same-site";
import { TEAM_TAG } from "@/lib/team";
import { moveTeamMember } from "@/lib/team-db";
import { TEAM_ID } from "@/lib/team-input";

export const runtime = "nodejs";

/* One place up or down in the order the pages show (7 December 2026). */
export async function POST(request: Request) {
  if (!(await adminWriter())) return new NextResponse("forbidden", { status: 403 });
  if (crossSitePost(request)) return new NextResponse("forbidden", { status: 403 });
  const form = await adminForm(request);
  if (!form) return new NextResponse("invalid form", { status: 400 });
  const id = form.get("id");
  const direction = form.get("dir");
  if (typeof id !== "string" || !TEAM_ID.test(id) || (direction !== "up" && direction !== "down"))
    return new NextResponse("invalid move", { status: 422 });
  const moved = await moveTeamMember(id, direction);
  if (moved.ok) revalidateTag(TEAM_TAG);
  const next = moved.ok ? `/admin/team?flyttet=${id}` : `/admin/team?fejl=${moved.error}`;
  /* The arrows post in the background and ask where to go (14 December
     2026); a plain form still gets the redirect. */
  if ((request.headers.get("accept") ?? "").includes("application/json"))
    return NextResponse.json({ ok: moved.ok, next });
  return seeOther(moved.ok ? `${next}#person-${id}` : next);
}
