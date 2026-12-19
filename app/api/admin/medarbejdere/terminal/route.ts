import { NextResponse } from "next/server";

import { SESSION_COOKIE } from "@/lib/admin-auth";
import { seeOther } from "@/lib/redirect";
import { TERMINAL_COOKIE, issueTerminal, secureCookie } from "@/lib/staff-auth";
import { field, staffAdminForm, uuid } from "@/lib/staff-admin-form";
import { adminCreateTerminal, adminRevokeTerminal } from "@/lib/staff-db";

export const runtime = "nodejs";

/*
 * "Use this device as the office clock": the manager presses it on the tablet
 * itself, signed in to the panel, and the tablet gets a terminal cookie. The
 * panel session is not what the tablet keeps: the same response that gives
 * it the terminal cookie signs the panel out on it. A tablet on the office
 * wall still signed in to the panel was every enquiry and every employee's
 * record one tap away from anyone walking past (found in review, 28 November
 * 2026; the first check cleared the panel cookie itself and so never saw it).
 */
export async function POST(request: Request) {
  const form = await staffAdminForm(request);
  if (form instanceof NextResponse) return form;
  const op = field(form, "op", 10);
  if (op === "create") {
    /* The name the form suggests is "Kontoret" in the panel's language
       ("Office", «دفتر»); kept as the one Danish word, each language shows
       it in its own (t.deviceName), as the seeded shift types are. */
    const typed = field(form, "label", 60);
    const id = await adminCreateTerminal(
      !typed || typed === "Office" || typed === "دفتر" ? "Kontoret" : typed,
    );
    if (!id) return seeOther("/admin/medarbejdere?fejl=terminal#terminaler");
    const terminal = issueTerminal(id);
    const response = seeOther("/medarbejder/terminal");
    response.cookies.set(SESSION_COOKIE, "", {
      httpOnly: true,
      sameSite: "lax",
      secure: secureCookie(request),
      path: "/",
      maxAge: 0,
    });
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
