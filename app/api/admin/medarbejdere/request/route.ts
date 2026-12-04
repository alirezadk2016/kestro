import { NextResponse } from "next/server";

import { seeOther } from "@/lib/redirect";
import { field, staffAdminForm, uuid } from "@/lib/staff-admin-form";
import { adminDecideRequest } from "@/lib/staff-db";

export const runtime = "nodejs";

/* A correction the employee asked for: approved (written) or turned down. */
export async function POST(request: Request) {
  const form = await staffAdminForm(request);
  if (form instanceof NextResponse) return form;
  const id = uuid(field(form, "request", 36));
  if (!id) return new NextResponse("invalid id", { status: 422 });
  const approve = field(form, "op", 10) === "approve";
  const result = await adminDecideRequest(id, approve, field(form, "note", 300));
  const from = field(form, "from", 10) === "staff" ? "staff" : "list";
  if ("error" in result) {
    return seeOther(`/admin/medarbejdere?vis=fravaer&fejl=${result.error}#anmodninger`);
  }
  const saved = approve ? "rettelse_godkendt" : "rettelse_afvist";
  return seeOther(
    from === "staff"
      ? `/admin/medarbejdere/${result.staffId}?gemt=${saved}#anmodninger`
      : `/admin/medarbejdere?vis=fravaer&gemt=${saved}#anmodninger`,
  );
}
