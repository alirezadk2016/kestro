import { NextResponse } from "next/server";

import { seeOther } from "@/lib/redirect";
import { field, latinDigits, numberField, staffAdminForm, uuid } from "@/lib/staff-admin-form";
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
  /* Every department's staffing in one save (14 December 2026): each had
     its own button, and a change to two was two saves and two reloads. */
  if (op === "staffing_a") {
    const needs = new Map<string, Record<string, number>>();
    for (const [name, value] of form.entries()) {
      const match = name.match(/^need_([0-9a-f-]{36})_([1-7])$/);
      if (!match || typeof value !== "string") continue;
      const department = uuid(match[1]);
      if (!department) continue;
      const row = needs.get(department) ?? {};
      /* The panel fills these with the language's digits (t.input): in
         Persian a save sent ۲, which Number() reads as nothing. */
      row[match[2]] = Number(latinDigits(value.trim()).slice(0, 2) || 0);
      needs.set(department, row);
    }
    if (!needs.size || needs.size > 50) return new NextResponse("invalid staffing", { status: 422 });
    for (const [department, row] of needs) {
      const problem = await adminSetStaffing(
        department,
        Object.fromEntries(WEEKDAY_KEYS.map((day) => [day, row[day] ?? 0])),
      );
      if (problem) return back(`fejl=${problem}`);
    }
    return back("gemt=bemanding");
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
      WEEKDAY_KEYS.map((day) => [day, Number(numberField(form, `need_${day}`, 2) || 0)]),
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
