import { NextResponse } from "next/server";

import { seeOther } from "@/lib/redirect";
import { field, staffAdminForm, uuid } from "@/lib/staff-admin-form";
import { adminClearWeek, adminFillWeek, adminSetShift } from "@/lib/staff-db";
import { isIsoDate, weekStart } from "@/lib/staff-time";

export const runtime = "nodejs";

/* The shift plan's forms: one shift, a week filled, a week cleared. */
export async function POST(request: Request) {
  const form = await staffAdminForm(request);
  if (form instanceof NextResponse) return form;
  const op = field(form, "op", 20);
  const date = field(form, "date", 10);
  const week = isIsoDate(date) ? weekStart(date) : "";
  const back = (query: string) =>
    seeOther(`/admin/medarbejdere?vis=vagtplan${week ? `&uge=${week}` : ""}&${query}#vagtplan`);
  if (!week) return back("fejl=date");

  if (op === "set" || op === "remove") {
    const id = uuid(field(form, "id", 36));
    if (!id) return new NextResponse("invalid id", { status: 422 });
    const problem = await adminSetShift(
      id,
      date,
      op === "remove"
        ? null
        : {
            start: field(form, "start", 5),
            end: field(form, "end", 5),
            break: Number(field(form, "break", 3) || "0"),
          },
      field(form, "note", 120) || null,
    );
    return back(problem ? `fejl=${problem}` : op === "remove" ? "gemt=vagt_fjernet" : "gemt=vagt");
  }
  if (op === "fill") {
    const result = await adminFillWeek(week, field(form, "from", 10) === "previous" ? "previous" : "schedule");
    return back("error" in result ? `fejl=${result.error}` : "gemt=uge_fyldt");
  }
  if (op === "clear") {
    const problem = await adminClearWeek(week);
    return back(problem ? `fejl=${problem}` : "gemt=uge_ryddet");
  }
  return new NextResponse("invalid op", { status: 422 });
}
