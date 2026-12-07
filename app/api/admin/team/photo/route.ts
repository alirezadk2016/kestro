import { revalidateTag } from "next/cache";
import { NextResponse } from "next/server";

import { adminAuthed } from "@/lib/admin-auth";
import { adminForm } from "@/lib/admin-form";
import { seeOther } from "@/lib/redirect";
import { crossSitePost } from "@/lib/same-site";
import { TEAM_TAG } from "@/lib/team";
import { removeTeamPhoto, setTeamPhoto } from "@/lib/team-db";
import { TEAM_ID, TEAM_PHOTO } from "@/lib/team-input";
import { portraitFrom } from "@/lib/team-photo";

export const runtime = "nodejs";

/*
 * A person's photograph (7 December 2026): a new one, or none.
 *
 * The panel's cropper posts the square it drew and asks for JSON; the plain
 * form, without JavaScript, posts the file as chosen and is sent back to the
 * page. Either way the bytes go through lib/team-photo.ts, which keeps
 * nothing of them but the picture.
 */
type Outcome =
  "gemt" | "fjernet" | "type" | "small" | "unreadable" | "big" | "none" | "db" | "missing";

const STATUS: Record<Outcome, number> = {
  gemt: 200,
  fjernet: 200,
  type: 415,
  small: 422,
  unreadable: 422,
  big: 413,
  none: 400,
  db: 503,
  missing: 404,
};

export async function POST(request: Request) {
  if (!(await adminAuthed())) return new NextResponse("forbidden", { status: 403 });
  if (crossSitePost(request)) return new NextResponse("forbidden", { status: 403 });

  const json = (request.headers.get("accept") ?? "").includes("application/json");
  const reply = (id: string, outcome: Outcome, photo?: string | null) =>
    json
      ? NextResponse.json(
          { ok: STATUS[outcome] === 200, outcome, photo: photo ?? null },
          { status: STATUS[outcome], headers: { "cache-control": "no-store" } },
        )
      : seeOther(`/admin/team/${id}?foto=${outcome}`);

  /* Refused before the body is read when the size is declared. */
  const declared = Number(request.headers.get("content-length") ?? "0");
  if (declared > TEAM_PHOTO.maxBytes + 64 * 1024) {
    return json
      ? NextResponse.json({ ok: false, outcome: "big", photo: null }, { status: 413 })
      : new NextResponse("too large", { status: 413 });
  }

  const form = await adminForm(request);
  if (!form) return new NextResponse("invalid form", { status: 400 });
  const id = form.get("id");
  if (typeof id !== "string" || !TEAM_ID.test(id))
    return new NextResponse("invalid id", { status: 422 });

  if (form.get("remove") === "1") {
    const removed = await removeTeamPhoto(id);
    if (!removed.ok) return reply(id, removed.error === "missing" ? "missing" : "db");
    revalidateTag(TEAM_TAG);
    return reply(id, "fjernet");
  }

  const file = form.get("photo");
  if (!file || typeof file === "string" || file.size === 0) return reply(id, "none");
  if (file.size > TEAM_PHOTO.maxBytes) return reply(id, "big");

  const portrait = await portraitFrom(Buffer.from(await file.arrayBuffer()));
  if (!portrait.ok) return reply(id, portrait.error);

  const stored = await setTeamPhoto(id, portrait.data);
  if (!stored.ok) return reply(id, stored.error === "missing" ? "missing" : "db");
  revalidateTag(TEAM_TAG);
  return reply(id, "gemt", stored.value);
}
