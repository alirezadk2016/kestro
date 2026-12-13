import { NextResponse } from "next/server";

import { seeOther } from "@/lib/redirect";
import { field, staffAdminForm, uuid } from "@/lib/staff-admin-form";
import { adminAddAbsence, adminCancelAbsence, adminDecideAbsence } from "@/lib/staff-db";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const form = await staffAdminForm(request);
  if (form instanceof NextResponse) return form;
  const op = field(form, "op", 10);

  /* Every waiting leave request at once, after a tick (13 December 2026). */
  if (op === "approve_all") {
    if (field(form, "confirm", 3) !== "on") {
      return seeOther("/admin/medarbejdere?vis=fravaer&fejl=confirm#fravaer");
    }
    const ids = form
      .getAll("absence")
      .map((value) => (typeof value === "string" ? uuid(value.trim()) : null))
      .filter((value): value is string => value !== null)
      .slice(0, 100);
    /* One that could not be approved (a locked month, a plan changed) is
       said, not hidden behind a "saved" (13 December 2026). */
    let failed = 0;
    for (const one of ids) if (!(await adminDecideAbsence(one, true, ""))) failed += 1;
    return seeOther(
      `/admin/medarbejdere?vis=fravaer&${failed ? "fejl=approve_some" : "gemt=approve"}#fravaer`,
    );
  }
  if (op === "approve" || op === "reject") {
    const absenceId = uuid(field(form, "absence", 36));
    if (!absenceId) return new NextResponse("invalid absence", { status: 422 });
    /* A rejection says why: the employee reads the answer. */
    if (op === "reject" && field(form, "note", 300).trim().length < 3) {
      /* Back where the answer was given: the employee's page or the list. */
      const staff = uuid(field(form, "staff", 36));
      return seeOther(
        field(form, "back", 10) === "staff" && staff
          ? `/admin/medarbejdere/${staff}?fejl=reject_reason#fravaer`
          : "/admin/medarbejdere?vis=fravaer&fejl=reject_reason#fravaer",
      );
    }
    const staffId = await adminDecideAbsence(absenceId, op === "approve", field(form, "note", 300));
    const from = staffId ?? uuid(field(form, "staff", 36));
    const back =
      field(form, "back", 10) === "staff" && from
        ? `/admin/medarbejdere/${from}`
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
