import { NextResponse } from "next/server";

import { seeOther } from "@/lib/redirect";
import { field, staffAdminForm, uuid } from "@/lib/staff-admin-form";
import { adminAddEvent, adminVoidEvent } from "@/lib/staff-db";
import type { EventKind } from "@/lib/staff-time";

export const runtime = "nodejs";

/* Corrections: an added event or a voided one, each with a reason the
   employee will see on their own timesheet. Nothing is overwritten. */
export async function POST(request: Request) {
  const form = await staffAdminForm(request);
  if (form instanceof NextResponse) return form;
  const id = uuid(field(form, "id", 36));
  if (!id) return new NextResponse("invalid id", { status: 422 });
  const month = /^\d{4}-\d{2}$/.test(field(form, "month", 7)) ? field(form, "month", 7) : "";
  const back = (query: string) =>
    seeOther(
      `/admin/medarbejdere/${id}?${month ? `maaned=${month}&` : ""}${query}#tidsregistrering`,
    );

  const op = field(form, "op", 10);
  if (op === "add") {
    const date = field(form, "date", 10);
    const problem = await adminAddEvent(
      id,
      field(form, "kind", 12) as EventKind,
      date,
      field(form, "time", 5),
      field(form, "reason", 300),
    );
    /* Saved, the page shows the month the entry is in, not the one that
       was open: a day added to last month vanished from view otherwise. */
    if (!problem && /^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return seeOther(
        `/admin/medarbejdere/${id}?maaned=${date.slice(0, 7)}&gemt=registrering#tidsregistrering`,
      );
    }
    return back(problem ? `fejl=${problem}` : "gemt=registrering");
  }
  if (op === "void") {
    const eventId = Number(field(form, "event", 20));
    if (!Number.isInteger(eventId) || eventId < 1)
      return new NextResponse("invalid event", { status: 422 });
    const problem = await adminVoidEvent(id, eventId, field(form, "reason", 300));
    return back(problem ? `fejl=${problem}` : "gemt=annulleret");
  }
  return new NextResponse("invalid op", { status: 422 });
}
