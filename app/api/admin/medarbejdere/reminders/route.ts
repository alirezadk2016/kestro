import { NextResponse } from "next/server";

import { seeOther } from "@/lib/redirect";
import { field, staffAdminForm } from "@/lib/staff-admin-form";
import { adminSaveReminderSettings } from "@/lib/staff-db";

export const runtime = "nodejs";

/* The reminder settings (11 December 2026): the session and the origin are
   checked by staffAdminForm, the values by adminSaveReminderSettings. */
export async function POST(request: Request) {
  const form = await staffAdminForm(request);
  if (form instanceof NextResponse) return form;
  const saved = await adminSaveReminderSettings({
    leadMinutes: Number(field(form, "lead", 4)),
    notIn: field(form, "not_in", 3) === "on",
    notOut: field(form, "not_out", 3) === "on",
    manager: field(form, "manager", 3) === "on",
    noticeDays: Number(field(form, "notice", 3)),
  });
  return seeOther(
    `/admin/medarbejdere?vis=stempelure&${saved ? "gemt=paamindelser" : "fejl=paamindelser"}#paamindelser`,
  );
}
