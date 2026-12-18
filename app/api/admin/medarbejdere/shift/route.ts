import { NextResponse } from "next/server";

import { seeOther } from "@/lib/redirect";
import { field, staffAdminForm, uuid, numberField } from "@/lib/staff-admin-form";
import {
  adminClearWeek,
  adminDeleteShiftType,
  adminDiscardPlan,
  adminFillWeek,
  adminPublishPlan,
  adminRepeatWeek,
  adminSaveShiftType,
  adminSetShift,
  adminSetWeekdays,
} from "@/lib/staff-db";
import { isIsoDate, weekStart } from "@/lib/staff-time";

export const runtime = "nodejs";

/*
 * The shift plan's forms: one shift, a week filled, repeated or cleared, the
 * shift types, and sending the changes to the employees (or dropping them).
 */
export async function POST(request: Request) {
  const form = await staffAdminForm(request);
  if (form instanceof NextResponse) return form;
  const op = field(form, "op", 20);
  const date = field(form, "date", 10);
  const week = isIsoDate(date) ? weekStart(date) : "";
  const department = uuid(field(form, "afdeling", 36));
  const back = (query: string) =>
    seeOther(
      `/admin/medarbejdere?vis=vagtplan${week ? `&uge=${week}` : ""}${
        department ? `&afdeling=${department}` : ""
      }&${query}#vagtplan`,
    );
  if (op === "publish") {
    const result = await adminPublishPlan();
    return back(`gemt=sendt&antal=${result.people}`);
  }
  if (op === "discard") {
    await adminDiscardPlan();
    return back("gemt=fortrudt");
  }
  /* Shift types live beside the plan; the week to go back to rides along. */
  if (op === "type-save") {
    const problem = await adminSaveShiftType({
      name: field(form, "name", 30),
      start: field(form, "start", 5),
      end: field(form, "end", 5),
      break: Number(numberField(form, "break", 3) || "0"),
      color: field(form, "color", 10),
    });
    return back(problem ? `fejl=${problem}` : "gemt=vagttype");
  }
  if (op === "type-delete") {
    const id = uuid(field(form, "type", 36));
    if (!id) return new NextResponse("invalid id", { status: 422 });
    const done = await adminDeleteShiftType(id);
    return back(done ? "gemt=vagttype_slettet" : "fejl=type");
  }
  if (!week) return back("fejl=date");
  if (op === "weekdays") {
    const id = uuid(field(form, "id", 36));
    const type = uuid(field(form, "type", 36));
    if (!id || !type) return new NextResponse("invalid id", { status: 422 });
    const problem = await adminSetWeekdays(id, week, type, field(form, "task", 60) || null);
    return back(problem ? `fejl=${problem}` : "gemt=vagt");
  }
  if (op === "repeat") {
    const result = await adminRepeatWeek(week, Number(numberField(form, "weeks", 2)), department);
    return back("error" in result ? `fejl=${result.error}` : "gemt=gentaget");
  }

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
            break: Number(numberField(form, "break", 3) || "0"),
          },
      field(form, "note", 120) || null,
      uuid(field(form, "type", 36)),
      field(form, "task", 60) || null,
    );
    return back(problem ? `fejl=${problem}` : op === "remove" ? "gemt=vagt_fjernet" : "gemt=vagt");
  }
  if (op === "fill") {
    const result = await adminFillWeek(
      week,
      field(form, "from", 10) === "previous" ? "previous" : "schedule",
      department,
    );
    return back("error" in result ? `fejl=${result.error}` : "gemt=uge_fyldt");
  }
  if (op === "clear") {
    const problem = await adminClearWeek(week, department);
    return back(problem ? `fejl=${problem}` : "gemt=uge_ryddet");
  }
  return new NextResponse("invalid op", { status: 422 });
}
