import { NextResponse } from "next/server";

import { seeOther } from "@/lib/redirect";
import { TERMINAL_COOKIE, issueTerminal, secureCookie } from "@/lib/staff-auth";
import { field, staffAdminForm, uuid } from "@/lib/staff-admin-form";
import { adminCreateTerminal, adminRevokeTerminal } from "@/lib/staff-db";

export const runtime = "nodejs";

/*
 * "Use this device as the office clock": the manager presses it on the tablet
 * itself, signed in to the panel, and the tablet gets a terminal cookie. The
 * panel session is not what the tablet keeps — the terminal cookie opens
 * /medarbejder/terminal and nothing else, so signing out of the panel on the
 * tablet afterwards leaves a clock and no panel.
 */
export async function POST(request: Request) {
  const form = await staffAdminForm(request);
  if (form instanceof NextResponse) return form;
  const op = field(form, "op", 10);
  if (op === "create") {
    const id = await adminCreateTerminal(field(form, "label", 60) || "Kontoret");
    if (!id) return seeOther("/admin/medarbejdere?fejl=terminal#terminaler");
    const terminal = issueTerminal(id);
    const response = seeOther("/medarbejder/terminal");
    response.cookies.set(TERMINAL_COOKIE, terminal.value, {
      httpOnly: true,
      sameSite: "strict",
      secure: secureCookie(request),
      path: "/",
      maxAge: terminal.maxAge,
    });
    return response;
  }
  if (op === "revoke") {
    const id = uuid(field(form, "terminal", 36));
    if (!id) return new NextResponse("invalid terminal", { status: 422 });
    await adminRevokeTerminal(id);
    return seeOther("/admin/medarbejdere?gemt=terminal#terminaler");
  }
  return new NextResponse("invalid op", { status: 422 });
}
