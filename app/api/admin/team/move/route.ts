import { revalidateTag } from "next/cache";
import { NextResponse } from "next/server";

import { adminAuthed } from "@/lib/admin-auth";
import { adminForm } from "@/lib/admin-form";
import { seeOther } from "@/lib/redirect";
import { crossSitePost } from "@/lib/same-site";
import { TEAM_TAG } from "@/lib/team";
import { moveTeamMember } from "@/lib/team-db";
import { TEAM_ID } from "@/lib/team-input";

export const runtime = "nodejs";

/* One place up or down in the order the pages show (7 December 2026). */
export async function POST(request: Request) {
  if (!(await adminAuthed())) return new NextResponse("forbidden", { status: 403 });
  if (crossSitePost(request)) return new NextResponse("forbidden", { status: 403 });
  const form = await adminForm(request);
  if (!form) return new NextResponse("invalid form", { status: 400 });
  const id = form.get("id");
  const direction = form.get("dir");
  if (typeof id !== "string" || !TEAM_ID.test(id) || (direction !== "up" && direction !== "down"))
    return new NextResponse("invalid move", { status: 422 });
  const moved = await moveTeamMember(id, direction);
  if (!moved.ok) return seeOther(`/admin/team?fejl=${moved.error}`);
  revalidateTag(TEAM_TAG);
  return seeOther(`/admin/team?flyttet=${id}#person-${id}`);
}
