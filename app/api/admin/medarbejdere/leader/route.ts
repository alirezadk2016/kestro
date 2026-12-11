import { NextResponse } from "next/server";

import { seeOther } from "@/lib/redirect";
import { field, staffAdminForm, uuid } from "@/lib/staff-admin-form";
import { adminRemoveLeader, adminSaveLeader } from "@/lib/staff-db";
import { LEADER_RIGHTS, type LeaderRights } from "@/lib/staff-rights";

export const runtime = "nodejs";

/*
 * A leader and their rights (11 December 2026): saved with the departments
 * they lead and what they may do there, or removed. The session first, then
 * the cross-site check (staffAdminForm), as every panel form.
 */
export async function POST(request: Request) {
  const form = await staffAdminForm(request);
  if (form instanceof NextResponse) return form;
  const op = field(form, "op", 10);
  const staff = uuid(field(form, "staff", 36));
  const back = (query: string) => seeOther(`/admin/medarbejdere?vis=ledere&${query}#ledere`);
  if (!staff) return back("fejl=staff");
  if (op === "remove") {
    const problem = await adminRemoveLeader(staff);
    return back(problem ? `fejl=${problem}` : "gemt=leder_ingen");
  }
  if (op !== "save") return new NextResponse("invalid op", { status: 422 });
  const departments = form
    .getAll("department")
    .filter((value): value is string => typeof value === "string")
    .map((value) => uuid(value.trim()))
    .filter((value): value is string => value !== null)
    .slice(0, 50);
  const rights = Object.fromEntries(
    LEADER_RIGHTS.map((right) => [right, field(form, `right_${right}`, 3) === "on"]),
  ) as LeaderRights;
  const problem = await adminSaveLeader(staff, departments, rights);
  return back(problem ? `fejl=${problem}` : "gemt=leder_gemt");
}
