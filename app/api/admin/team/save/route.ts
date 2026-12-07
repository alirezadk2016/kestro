import { revalidateTag } from "next/cache";
import { NextResponse } from "next/server";

import { adminAuthed } from "@/lib/admin-auth";
import { adminForm } from "@/lib/admin-form";
import { seeOther } from "@/lib/redirect";
import { crossSitePost } from "@/lib/same-site";
import { TEAM_TAG } from "@/lib/team";
import { createTeamMember, updateTeamMember } from "@/lib/team-db";
import { TEAM_ID, teamInputFrom } from "@/lib/team-input";

export const runtime = "nodejs";

/* A person's words and settings, new or changed (7 December 2026). */
export async function POST(request: Request) {
  if (!(await adminAuthed())) return new NextResponse("forbidden", { status: 403 });
  if (crossSitePost(request)) return new NextResponse("forbidden", { status: 403 });
  const form = await adminForm(request);
  if (!form) return new NextResponse("invalid form", { status: 400 });

  const text = (name: string) => {
    const value = form.get(name);
    return typeof value === "string" ? value.slice(0, 2000) : "";
  };
  const id = text("id");
  if (id && !TEAM_ID.test(id)) return new NextResponse("invalid id", { status: 422 });
  const back = id ? `/admin/team/${id}` : "/admin/team/ny";

  const checked = teamInputFrom(text);
  if (!checked.ok) return seeOther(`${back}?fejl=${checked.error}`);

  const saved = id
    ? await updateTeamMember(id, checked.input)
    : await createTeamMember(checked.input);
  /* Deleted in another tab: its page is gone, so the list says so. */
  if (!saved.ok)
    return seeOther(`${saved.error === "missing" ? "/admin/team" : back}?fejl=${saved.error}`);

  revalidateTag(TEAM_TAG);
  return seeOther(`/admin/team/${saved.value}?gemt=${id ? "1" : "ny"}`);
}
