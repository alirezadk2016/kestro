import { NextResponse } from "next/server";

import { seeOther } from "@/lib/redirect";
import { field, staffAdminForm, uuid } from "@/lib/staff-admin-form";
import { adminDeleteNews, adminEditNews, adminPostNews } from "@/lib/staff-db";

export const runtime = "nodejs";

/* Company news (29 November 2026): the manager posts to everyone or to one department. */
export async function POST(request: Request) {
  const form = await staffAdminForm(request);
  if (form instanceof NextResponse) return form;
  const op = field(form, "op", 10);
  const back = (query: string) => seeOther(`/admin/medarbejdere?vis=beskeder&${query}#nyt`);
  if (op === "post") {
    const problem = await adminPostNews(
      field(form, "title", 120),
      field(form, "body", 2000),
      uuid(field(form, "for", 36)),
    );
    return back(problem ? `fejl=${problem}` : "gemt=nyt");
  }
  if (op === "edit") {
    const id = uuid(field(form, "id", 36));
    if (!id) return new NextResponse("invalid id", { status: 422 });
    const problem = await adminEditNews(id, field(form, "title", 120), field(form, "body", 2000));
    return back(problem ? `fejl=${problem}` : "gemt=nyt_rettet");
  }
  if (op === "delete") {
    const id = uuid(field(form, "id", 36));
    if (!id) return new NextResponse("invalid id", { status: 422 });
    return back((await adminDeleteNews(id)) ? "gemt=nyt_slettet" : "fejl=request");
  }
  return new NextResponse("invalid op", { status: 422 });
}
