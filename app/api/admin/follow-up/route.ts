import { NextResponse } from "next/server";
import { adminWriter } from "@/lib/admin-auth";
import { adminForm, enquiryIdValid } from "@/lib/admin-form";
import { followUpDateValid } from "@/lib/admin-follow-up";
import { updateEnquiryFollowUp } from "@/lib/db";
import { STAGES, updateDeal, type Stage } from "@/lib/sales-db";
import { seeOther } from "@/lib/redirect";
import { crossSitePost } from "@/lib/same-site";

export const runtime = "nodejs";

export async function POST(request: Request) {
  if (!(await adminWriter())) return new NextResponse("forbidden", { status: 403 });
  if (crossSitePost(request)) return new NextResponse("forbidden", { status: 403 });
  const form = await adminForm(request);
  if (!form) return new NextResponse("invalid form", { status: 400 });
  const id = form.get("id");
  const priority = form.get("priority");
  const date = form.get("follow_up_on");
  if (
    !enquiryIdValid(id) ||
    (priority !== "normal" && priority !== "high") ||
    typeof date !== "string" ||
    (date !== "" && !followUpDateValid(date))
  )
    return new NextResponse("invalid follow-up", { status: 422 });
  /* The sales stage and value travel in the same form since 14 December
     2026 (one save for the case, not three). Absent fields change nothing. */
  const stage = form.get("stage");
  const value = String(form.get("deal") ?? "").replace(/\s/g, "").replace(/\.(?=\d{3}(\D|$))/g, "").replace(",", ".");
  const dealOre = value === "" ? null : Math.round(Number(value) * 100);
  if (stage !== null && (!STAGES.includes(stage as Stage) || (dealOre !== null && !(dealOre >= 0 && dealOre <= 100_000_000_00))))
    return new NextResponse("invalid deal", { status: 422 });
  const [saved, dealSaved] = await Promise.all([
    updateEnquiryFollowUp(id, { priority, followUpOn: date || null }),
    stage === null ? Promise.resolve(true) : updateDeal(id, { stage: stage as Stage, dealOre }),
  ]);
  return seeOther(`/admin/beskeder/${id}?followup=${saved && dealSaved ? "saved" : "error"}`);
}
