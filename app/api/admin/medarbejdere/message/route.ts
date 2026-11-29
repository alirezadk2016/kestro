import { NextResponse } from "next/server";

import { seeOther } from "@/lib/redirect";
import { field, staffAdminForm, uuid } from "@/lib/staff-admin-form";
import { adminSendMessage } from "@/lib/staff-db";

export const runtime = "nodejs";

/* The manager's answer in an employee's thread. */
export async function POST(request: Request) {
  const form = await staffAdminForm(request);
  if (form instanceof NextResponse) return form;
  const id = uuid(field(form, "id", 36));
  if (!id) return new NextResponse("invalid id", { status: 422 });
  const problem = await adminSendMessage(id, field(form, "body", 2000));
  return seeOther(
    `/admin/medarbejdere/${id}?${problem ? `fejl=${problem}` : "gemt=besked"}#beskeder`,
  );
}
