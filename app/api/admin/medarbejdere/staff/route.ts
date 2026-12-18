import { NextResponse } from "next/server";

import { seeOther } from "@/lib/redirect";
import { secureCookie } from "@/lib/staff-auth";
import { PIN_COOKIE, field, scheduleFrom, staffAdminForm, staffInputFrom, uuid, numberField } from "@/lib/staff-admin-form";
import {
  adminCreateStaff,
  adminInviteStaff,
  adminResetPin,
  adminSetHolidayAdjustment,
  adminSetSchedule,
  adminSetUsername,
  adminSignOutEverywhere,
  adminUnlock,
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
    if (problem) return seeOther(`/admin/medarbejdere/ny?fejl=${problem}`);
    const created = await adminCreateStaff(input);
    /* The invitation, when the form asked for it: the PIN is still made and
       shown once, for a manager who would rather hand it over. */
    const invited = field(form, "invite", 3) === "on" ? await adminInviteStaff(created.id) : null;
    const notice =
      invited === "sent"
        ? "&gemt=invitation"
        : invited === "email"
          ? "&fejl=invitation_email"
          : invited
            ? "&fejl=invitation_mail"
            : "";
    return withPin(
      request,
      `/admin/medarbejdere/${created.id}?ny=1${notice}`,
      created.id,
      created.pin,
    );
  }

  const id = uuid(field(form, "id", 36));
  if (!id) return new NextResponse("invalid id", { status: 422 });

  if (op === "update") {
    const input = staffInputFrom(form);
    const problem = staffInputProblem(input);
    if (problem) return seeOther(`/admin/medarbejdere/${id}?fejl=${problem}#profil`);
    /* A leaving asks for its own tick (components/staff/LeaveConfirm.tsx). */
    if (
      field(form, "active", 3) !== "on" &&
      field(form, "was_active", 1) === "1" &&
      field(form, "leave_confirm", 3) !== "on"
    ) {
      return seeOther(`/admin/medarbejdere/${id}?fejl=confirm_leave#profil`);
    }
    const saved = await adminUpdateStaff(id, {
      ...input,
      active: field(form, "active", 3) === "on",
    });
    return seeOther(`/admin/medarbejdere/${id}?${saved ? "gemt=profil" : "fejl=staff"}#profil`);
  }
  /* Both sign the employee out of every phone: they ask for a tick
     (components/admin/Confirm.tsx, 13 December 2026). */
  if ((op === "pin" || op === "signout") && field(form, "confirm", 3) !== "on") {
    return seeOther(`/admin/medarbejdere/${id}?fejl=confirm#adgang`);
  }
  if (op === "pin") {
    const pin = await adminResetPin(id);
    if (!pin) return seeOther(`/admin/medarbejdere/${id}?fejl=staff`);
    return withPin(request, `/admin/medarbejdere/${id}?gemt=pin#pin`, id, pin);
  }
  if (op === "username") {
    const problem = await adminSetUsername(id, field(form, "username", 40));
    return seeOther(
      `/admin/medarbejdere/${id}?${problem ? `fejl=${problem}` : "gemt=brugernavn"}#adgang`,
    );
  }
  if (op === "unlock") {
    const done = await adminUnlock(id);
    return seeOther(`/admin/medarbejdere/${id}?${done ? "gemt=laast_op" : "fejl=staff"}#adgang`);
  }
  if (op === "invite") {
    const invited = await adminInviteStaff(id);
    return seeOther(
      `/admin/medarbejdere/${id}?${
        invited === "sent"
          ? "gemt=invitation"
          : invited === "email"
            ? "fejl=invitation_email"
            : "fejl=invitation_mail"
      }#adgang`,
    );
  }
  if (op === "signout") {
    const done = await adminSignOutEverywhere(id);
    return seeOther(`/admin/medarbejdere/${id}?${done ? "gemt=logget_ud" : "fejl=staff"}#adgang`);
  }
  if (op === "schedule") {
    const schedule = scheduleFrom(form);
    if (schedule === "invalid")
      return seeOther(`/admin/medarbejdere/${id}?fejl=schedule#arbejdstid`);
    const done = await adminSetSchedule(id, schedule);
    return seeOther(
      `/admin/medarbejdere/${id}?${done ? "gemt=arbejdstid" : "fejl=staff"}#arbejdstid`,
    );
  }
  if (op === "holiday") {
    const days = Number(numberField(form, "days", 8).replace(",", ".").replace("−", "-"));
    const done = await adminSetHolidayAdjustment(id, days);
    return seeOther(`/admin/medarbejdere/${id}?${done ? "gemt=ferie" : "fejl=holiday"}#ferie`);
  }
  return new NextResponse("invalid op", { status: 422 });
}
