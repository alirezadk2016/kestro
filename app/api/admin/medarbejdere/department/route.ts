import { NextResponse } from "next/server";

import { seeOther } from "@/lib/redirect";
import { field, staffAdminForm, uuid } from "@/lib/staff-admin-form";
import {
  adminDeleteDepartment,
  adminSaveDepartment,
  adminSetLeader,
  adminSetStaffing,
} from "@/lib/staff-db";
import { WEEKDAY_KEYS } from "@/lib/staff-time";

export const runtime = "nodejs";

/* Departments: create, rename, delete when empty, and who leads them. */
export async function POST(request: Request) {
  const form = await staffAdminForm(request);
  if (form instanceof NextResponse) return form;
  const op = field(form, "op", 10);
  const back = (query: string) => seeOther(`/admin/medarbejdere?vis=afdelinger&${query}`);
  if (op === "create") {
    const problem = await adminSaveDepartment(null, field(form, "name", 60));
    return back(problem ? `fejl=${problem}` : "gemt=afdeling");
  }
  const id = uuid(field(form, "department", 36));
  if (!id) return new NextResponse("invalid department", { status: 422 });
  if (op === "rename") {
    const problem = await adminSaveDepartment(id, field(form, "name", 60));
    return back(problem ? `fejl=${problem}` : "gemt=afdeling");
  }
  if (op === "delete") {
    const problem = await adminDeleteDepartment(id);
    return back(problem ? `fejl=${problem}` : "gemt=afdeling_slettet");
  }
  if (op === "staffing") {
    const needs = Object.fromEntries(
      WEEKDAY_KEYS.map((day) => [day, Number(field(form, `need_${day}`, 2) || 0)]),
    );
    const problem = await adminSetStaffing(id, needs);
    return back(problem ? `fejl=${problem}` : "gemt=bemanding");
  }
  if (op === "lead" || op === "unlead") {
    const staff = uuid(field(form, "staff", 36));
    if (!staff) return back("fejl=staff");
    const problem = await adminSetLeader(id, staff, op === "lead");
    return back(problem ? `fejl=${problem}` : op === "lead" ? "gemt=leder" : "gemt=leder_fjernet");
  }
  return new NextResponse("invalid op", { status: 422 });
}
