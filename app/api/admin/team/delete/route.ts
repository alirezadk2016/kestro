import { revalidateTag } from "next/cache";
import { NextResponse } from "next/server";

import { adminAuthed } from "@/lib/admin-auth";
import { adminForm } from "@/lib/admin-form";
import { seeOther } from "@/lib/redirect";
import { crossSitePost } from "@/lib/same-site";
import { TEAM_TAG } from "@/lib/team";
import { deleteTeamMember } from "@/lib/team-db";
import { TEAM_ID } from "@/lib/team-input";

export const runtime = "nodejs";

/* A person off the site for good, after a tick that says so (7 December 2026). */
export async function POST(request: Request) {
  if (!(await adminAuthed())) return new NextResponse("forbidden", { status: 403 });
  if (crossSitePost(request)) return new NextResponse("forbidden", { status: 403 });
  const form = await adminForm(request);
  if (!form) return new NextResponse("invalid form", { status: 400 });
  const id = form.get("id");
  if (typeof id !== "string" || !TEAM_ID.test(id))
    return new NextResponse("invalid id", { status: 422 });
  if (form.get("confirm") !== "on") return seeOther(`/admin/team/${id}?fejl=confirm#slet`);
  const deleted = await deleteTeamMember(id);
  if (!deleted.ok) return seeOther(`/admin/team/${id}?fejl=${deleted.error}`);
  revalidateTag(TEAM_TAG);
  return seeOther("/admin/team?slettet=1");
}
