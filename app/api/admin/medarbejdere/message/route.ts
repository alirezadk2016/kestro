import { NextResponse } from "next/server";

import { seeOther } from "@/lib/redirect";
import { field, staffAdminForm, uuid } from "@/lib/staff-admin-form";
import { adminReadMessages, adminSendMessage } from "@/lib/staff-db";

export const runtime = "nodejs";

/* The manager's answer in an employee's thread. */
export async function POST(request: Request) {
  const form = await staffAdminForm(request);
  if (form instanceof NextResponse) return form;
  const id = uuid(field(form, "id", 36));
  if (!id) return new NextResponse("invalid id", { status: 422 });
  if (field(form, "op", 10) === "read") {
    const messages = form.getAll("message");
    if (
      !messages.length ||
      messages.length > 100 ||
      messages.some((value) => typeof value !== "string" || !/^[1-9]\d{0,18}$/.test(value))
    ) {
      return new NextResponse("invalid messages", { status: 422 });
    }
    await adminReadMessages(id, messages as string[]);
    return seeOther(`/admin/medarbejdere/${id}?gemt=laest#beskeder`);
  }
  const problem = await adminSendMessage(id, field(form, "body", 2000));
  /* A reply reads the messages it answered (13 December 2026), the ones the
     page showed; the list's inline reply names none. */
  const shown = form
    .getAll("message")
    .filter((value): value is string => typeof value === "string" && /^[1-9]\d{0,18}$/.test(value))
    .slice(0, 100);
  if (!problem && shown.length) await adminReadMessages(id, shown);
  if (field(form, "back", 10) === "list") {
    return seeOther(
      `/admin/medarbejdere?vis=beskeder&${problem ? `fejl=${problem}` : "gemt=besked"}#beskeder`,
    );
  }
  return seeOther(
    `/admin/medarbejdere/${id}?${problem ? `fejl=${problem}` : "gemt=besked"}#beskeder`,
  );
}
