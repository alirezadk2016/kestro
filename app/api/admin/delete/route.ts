import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { SESSION_COOKIE, sessionValid } from "@/lib/admin-auth";
import { deleteEnquiries } from "@/lib/db";
import { seeOther } from "@/lib/redirect";
import { crossSitePost } from "@/lib/same-site";
import { adminForm, enquiryIdValid } from "@/lib/admin-form";

export const runtime = "nodejs";

/*
 * An enquiry deleted for good, or every enquiry from its address (11
 * December 2026). The cross-site check and the session first, as every
 * panel form; then a ticked "I understand it cannot be undone", or nothing
 * happens.
 */
export async function POST(request: Request) {
  if (crossSitePost(request)) {
    return new NextResponse("forbidden", { status: 403 });
  }
  if (!sessionValid((await cookies()).get(SESSION_COOKIE)?.value)) {
    return new NextResponse("forbidden", { status: 403 });
  }

  const form = await adminForm(request);
  if (!form) return new NextResponse("invalid form", { status: 400 });
  const id = form.get("id");
  if (!enquiryIdValid(id)) return new NextResponse("invalid id", { status: 422 });
  if (form.get("confirm") !== "on") return seeOther(`/admin/beskeder/${id}?handling=bekraeft#slet`);
  const deleted = await deleteEnquiries(id, form.get("scope") === "contact");
  if (deleted === null) return seeOther(`/admin/beskeder/${id}?handling=slet_fejl#slet`);
  return seeOther(`/admin/beskeder?result=deleted&antal=${deleted}`);
}
