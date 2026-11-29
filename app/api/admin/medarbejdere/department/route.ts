import { NextResponse } from "next/server";

import { seeOther } from "@/lib/redirect";
import { field, staffAdminForm, uuid } from "@/lib/staff-admin-form";
import { adminDeleteDepartment, adminSaveDepartment } from "@/lib/staff-db";

export const runtime = "nodejs";

/* Departments: create, rename, delete when empty. */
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
  return new NextResponse("invalid op", { status: 422 });
}
