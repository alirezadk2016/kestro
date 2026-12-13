import { NextResponse } from "next/server";

import { seeOther } from "@/lib/redirect";
import { field, staffAdminForm, uuid } from "@/lib/staff-admin-form";
import { adminDecideRequest } from "@/lib/staff-db";

export const runtime = "nodejs";

/* A correction the employee asked for: approved (written) or turned down. */
export async function POST(request: Request) {
  const form = await staffAdminForm(request);
  if (form instanceof NextResponse) return form;
  /* Every waiting correction at once, after a tick (13 December 2026). */
  if (field(form, "op", 12) === "approve_all") {
    if (field(form, "confirm", 3) !== "on") {
      return seeOther("/admin/medarbejdere?vis=fravaer&fejl=confirm#anmodninger");
    }
    const ids = form
      .getAll("request")
      .map((value) => (typeof value === "string" ? uuid(value.trim()) : null))
      .filter((value): value is string => value !== null)
      .slice(0, 100);
    let failed = 0;
    for (const one of ids) if ("error" in (await adminDecideRequest(one, true, ""))) failed += 1;
    return seeOther(
      `/admin/medarbejdere?vis=fravaer&${failed ? "fejl=approve_some" : "gemt=rettelse_godkendt"}#anmodninger`,
    );
  }
  const id = uuid(field(form, "request", 36));
  if (!id) return new NextResponse("invalid id", { status: 422 });
  const approve = field(form, "op", 10) === "approve";
  const from = field(form, "from", 10) === "staff" ? "staff" : "list";
  /* A refusal goes back where the answer was given (13 December 2026: from
     an employee's page it landed on the list, the error a page away). */
  const staff = uuid(field(form, "staff", 36));
  const problemAt = (problem: string) =>
    seeOther(
      from === "staff" && staff
        ? `/admin/medarbejdere/${staff}?fejl=${problem}#anmodninger`
        : `/admin/medarbejdere?vis=fravaer&fejl=${problem}#anmodninger`,
    );
  /* A rejection says why: the employee reads the answer. */
  if (!approve && field(form, "note", 300).trim().length < 3) return problemAt("reject_reason");
  const result = await adminDecideRequest(id, approve, field(form, "note", 300));
  if ("error" in result) return problemAt(result.error);
  const saved = approve ? "rettelse_godkendt" : "rettelse_afvist";
  return seeOther(
    from === "staff"
      ? `/admin/medarbejdere/${result.staffId}?gemt=${saved}#anmodninger`
      : `/admin/medarbejdere?vis=fravaer&gemt=${saved}#anmodninger`,
  );
}
