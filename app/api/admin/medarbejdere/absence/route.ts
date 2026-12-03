import { NextResponse } from "next/server";

import { seeOther } from "@/lib/redirect";
import { field, staffAdminForm, uuid } from "@/lib/staff-admin-form";
import { adminAddAbsence, adminCancelAbsence, adminDecideAbsence } from "@/lib/staff-db";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const form = await staffAdminForm(request);
  if (form instanceof NextResponse) return form;
  const op = field(form, "op", 10);

  if (op === "approve" || op === "reject") {
    const absenceId = uuid(field(form, "absence", 36));
    if (!absenceId) return new NextResponse("invalid absence", { status: 422 });
    const staffId = await adminDecideAbsence(absenceId, op === "approve", field(form, "note", 300));
    const back =
      field(form, "back", 10) === "staff" && staffId
        ? `/admin/medarbejdere/${staffId}`
        : "/admin/medarbejdere?vis=fravaer";
    return seeOther(
      `${back}${back.includes("?") ? "&" : "?"}${staffId ? `gemt=${op}` : "fejl=absence"}#fravaer`,
    );
  }

  const id = uuid(field(form, "id", 36));
  if (!id) return new NextResponse("invalid id", { status: 422 });
  if (op === "add") {
    const problem = await adminAddAbsence(id, {
      kind: field(form, "kind", 20),
      from: field(form, "from", 10),
      to: field(form, "to", 10) || field(form, "from", 10),
      halfDay: field(form, "half", 3) === "on",
      note: field(form, "note", 500),
    });
    return seeOther(
      `/admin/medarbejdere/${id}?${problem ? `fejl=${problem}` : "gemt=fravaer"}#fravaer`,
    );
  }
  if (op === "cancel") {
    const absenceId = uuid(field(form, "absence", 36));
    if (!absenceId) return new NextResponse("invalid absence", { status: 422 });
    const done = await adminCancelAbsence(id, absenceId);
    return seeOther(
      `/admin/medarbejdere/${id}?${done ? "gemt=annulleret" : "fejl=absence"}#fravaer`,
    );
  }
  return new NextResponse("invalid op", { status: 422 });
}
