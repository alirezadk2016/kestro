import { NextResponse } from "next/server";

import { adminWriter } from "@/lib/admin-auth";
import { adminForm, enquiryIdValid } from "@/lib/admin-form";
import { seeOther } from "@/lib/redirect";
import { deleteTemplate, moveTemplate, saveTemplate } from "@/lib/sales-db";
import { crossSitePost } from "@/lib/same-site";

export const runtime = "nodejs";

/** Reply templates written, removed and ordered in the panel (14 December 2026). */
export async function POST(request: Request) {
  if (!(await adminWriter())) return new NextResponse("forbidden", { status: 403 });
  if (crossSitePost(request)) return new NextResponse("forbidden", { status: 403 });
  const form = await adminForm(request);
  if (!form) return new NextResponse("invalid form", { status: 400 });
  const op = String(form.get("op") ?? "");
  const raw = String(form.get("id") ?? "");
  const id = enquiryIdValid(raw) ? raw : null;
  if (op === "save") {
    const problem = await saveTemplate({
      id,
      label: String(form.get("label") ?? ""),
      bodyDa: String(form.get("body_da") ?? ""),
      bodyEn: String(form.get("body_en") ?? ""),
    });
    return seeOther(
      `/admin/beskeder/skabeloner?${problem ? `fejl=${encodeURIComponent(problem)}` : "gemt=1"}`,
    );
  }
  if (!id) return new NextResponse("invalid id", { status: 422 });
  if (op === "delete") {
    if (form.get("confirm") !== "on") return seeOther("/admin/beskeder/skabeloner?fejl=bekraeft");
    await deleteTemplate(id);
    return seeOther("/admin/beskeder/skabeloner?slettet=1");
  }
  if (op === "up" || op === "down") {
    await moveTemplate(id, op);
    return seeOther(`/admin/beskeder/skabeloner#skabelon-${id}`);
  }
  return new NextResponse("unknown operation", { status: 400 });
}
