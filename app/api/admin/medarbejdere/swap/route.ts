import { NextResponse } from "next/server";

import { seeOther } from "@/lib/redirect";
import { field, staffAdminForm, uuid } from "@/lib/staff-admin-form";
import { adminDecideSwap } from "@/lib/staff-db";

export const runtime = "nodejs";

/* The manager's yes or no to a swap both employees agreed to. */
export async function POST(request: Request) {
  const form = await staffAdminForm(request);
  if (form instanceof NextResponse) return form;
  const id = uuid(field(form, "id", 36));
  const op = field(form, "op", 10);
  if (!id || (op !== "approve" && op !== "reject")) {
    return new NextResponse("invalid request", { status: 422 });
  }
  const problem = await adminDecideSwap(id, op === "approve");
  /* The swap's own reasons, not the shift form's ("check the times"). */
  const reason: Record<string, string> = {
    shift: "bytte_aendret",
    date: "bytte_dato",
    staff: "bytte_medarbejder",
    busy: "busy",
    week: "bytte_uge",
    locked: "locked",
    request: "request",
  };
  return seeOther(
    `/admin/medarbejdere?vis=fravaer&${
      problem
        ? `fejl=${reason[problem] ?? "request"}`
        : op === "approve"
          ? "gemt=bytte_godkendt"
          : "gemt=bytte_afvist"
    }#bytte`,
  );
}
