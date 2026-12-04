import { NextResponse } from "next/server";

import { seeOther } from "@/lib/redirect";
import { field, staffAdminForm, uuid } from "@/lib/staff-admin-form";
import { adminUpdateReport } from "@/lib/staff-db";

export const runtime = "nodejs";

/* A report of something short or broken, taken or closed from the panel. */
export async function POST(request: Request) {
  const form = await staffAdminForm(request);
  if (form instanceof NextResponse) return form;
  const id = uuid(field(form, "report", 36));
  if (!id) return new NextResponse("invalid report", { status: 422 });
  const problem = await adminUpdateReport(id, field(form, "status", 10), field(form, "reply", 300));
  return seeOther(
    `/admin/medarbejdere?vis=fravaer&${problem ? `fejl=${problem}` : "gemt=indmelding"}#mangler`,
  );
}
