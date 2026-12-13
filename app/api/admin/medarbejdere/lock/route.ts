import { NextResponse } from "next/server";

import { seeOther } from "@/lib/redirect";
import { field, staffAdminForm } from "@/lib/staff-admin-form";
import { adminLockMonth, adminUnlockMonth } from "@/lib/staff-db";

export const runtime = "nodejs";

/* A month approved for payroll and locked, or opened again with a reason. */
export async function POST(request: Request) {
  const form = await staffAdminForm(request);
  if (form instanceof NextResponse) return form;
  const month = field(form, "month", 7);
  const op = field(form, "op", 10);
  /* Locking asks for a tick (13 December 2026): one press closed a month
     for every employee. */
  const problem =
    op === "unlock"
      ? await adminUnlockMonth(month, field(form, "reason", 300))
      : field(form, "confirm", 3) !== "on"
        ? "confirm"
        : await adminLockMonth(month);
  const saved = op === "unlock" ? "aabnet" : "laast";
  return seeOther(
    `/admin/medarbejdere?vis=eksport&maaned=${encodeURIComponent(month)}&${problem ? `fejl=${problem}` : `gemt=${saved}`}#laas`,
  );
}
