import { NextResponse } from "next/server";

import { seeOther } from "@/lib/redirect";
import { field, staffAdminForm, uuid, numberField } from "@/lib/staff-admin-form";
import { adminAddOpenShift, adminCancelOpenShift, adminDecideOpenShift } from "@/lib/staff-db";
import { isIsoDate, weekStart } from "@/lib/staff-time";

export const runtime = "nodejs";

/*
 * Open shifts (29 November 2026): the manager posts one, withdraws one, or
 * answers a colleague's request to take one. Back to the plan for the first
 * two, to the requests for the answer.
 */
export async function POST(request: Request) {
  const form = await staffAdminForm(request);
  if (form instanceof NextResponse) return form;
  const op = field(form, "op", 10);
  const date = field(form, "date", 10);
  const week = isIsoDate(date) ? weekStart(date) : "";
  const department = uuid(field(form, "afdeling", 36));
  const toPlan = (query: string) =>
    seeOther(
      `/admin/medarbejdere?vis=vagtplan${week ? `&uge=${week}` : ""}${
        department ? `&afdeling=${department}` : ""
      }&${query}#vagtplan`,
    );
  if (op === "add") {
    const problem = await adminAddOpenShift({
      date,
      plan: {
        start: field(form, "start", 5),
        end: field(form, "end", 5),
        break: Number(numberField(form, "break", 3) || "0"),
      },
      note: field(form, "note", 120) || null,
      typeId: uuid(field(form, "type", 36)),
      departmentId: uuid(field(form, "for", 36)),
      task: field(form, "task", 60) || null,
    });
    return toPlan(problem ? `fejl=${problem}` : "gemt=ledig");
  }
  const id = uuid(field(form, "id", 36));
  if (!id) return new NextResponse("invalid id", { status: 422 });
  if (op === "cancel") {
    const done = await adminCancelOpenShift(id);
    return toPlan(done ? "gemt=ledig_fjernet" : "fejl=request");
  }
  if (op === "approve" || op === "reject") {
    const problem = await adminDecideOpenShift(id, op === "approve");
    const reason: Record<string, string> = {
      shift: "bytte_aendret",
      date: "bytte_dato",
      staff: "bytte_medarbejder",
      busy: "busy",
      week: "bytte_uge",
      locked: "locked",
      request: "request",
    };
    return seeOther(
      `/admin/medarbejdere?vis=fravaer&${
        problem
          ? `fejl=${reason[problem] ?? "request"}`
          : op === "approve"
            ? "gemt=ledig_godkendt"
            : "gemt=ledig_afvist"
      }#ledige`,
    );
  }
  return new NextResponse("invalid op", { status: 422 });
}
