import { NextResponse } from "next/server";

import { seeOther } from "@/lib/redirect";
import { secureCookie } from "@/lib/staff-auth";
import { PIN_COOKIE, field, staffAdminForm, staffInputFrom, uuid } from "@/lib/staff-admin-form";
import {
  adminCreateStaff,
  adminResetPin,
  adminUpdateStaff,
  staffInputProblem,
} from "@/lib/staff-db";

export const runtime = "nodejs";

/*
 * A new PIN is never put in a URL, where it would stay in the history and the
 * logs. It rides to the employee's page in a cookie scoped to the panel's
 * time-clock pages, readable by no script, gone after two minutes.
 */
function withPin(request: Request, location: string, id: string, pin: string): NextResponse {
  const response = seeOther(location);
  response.cookies.set(PIN_COOKIE, `${id}:${pin}`, {
    httpOnly: true,
    sameSite: "strict",
    secure: secureCookie(request),
    path: "/admin/medarbejdere",
    maxAge: 120,
  });
  return response;
}

export async function POST(request: Request) {
  const form = await staffAdminForm(request);
  if (form instanceof NextResponse) return form;
  const op = field(form, "op", 20);

  if (op === "create") {
    const input = staffInputFrom(form);
    const problem = staffInputProblem(input);
    if (problem) return seeOther(`/admin/medarbejdere?fejl=${problem}#ny`);
    const created = await adminCreateStaff(input);
    return withPin(request, `/admin/medarbejdere/${created.id}?ny=1`, created.id, created.pin);
  }

  const id = uuid(field(form, "id", 36));
  if (!id) return new NextResponse("invalid id", { status: 422 });

  if (op === "update") {
    const input = staffInputFrom(form);
    const problem = staffInputProblem(input);
    if (problem) return seeOther(`/admin/medarbejdere/${id}?fejl=${problem}#profil`);
    const saved = await adminUpdateStaff(id, {
      ...input,
      active: field(form, "active", 3) === "on",
    });
    return seeOther(`/admin/medarbejdere/${id}?${saved ? "gemt=profil" : "fejl=staff"}#profil`);
  }
  if (op === "pin") {
    const pin = await adminResetPin(id);
    if (!pin) return seeOther(`/admin/medarbejdere/${id}?fejl=staff`);
    return withPin(request, `/admin/medarbejdere/${id}?gemt=pin#pin`, id, pin);
  }
  return new NextResponse("invalid op", { status: 422 });
}
