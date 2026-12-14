import { NextResponse } from "next/server";

import { adminWriter } from "@/lib/admin-auth";
import { adminForm, enquiryIdValid } from "@/lib/admin-form";
import { saveDraft } from "@/lib/sales-db";
import { crossSitePost } from "@/lib/same-site";

export const runtime = "nodejs";

/**
 * A reply being written, saved on the server as it is typed (14 December
 * 2026), so a reload, a lost connection or another device does not lose
 * it. It is cleared when the reply is sent.
 */
export async function POST(request: Request) {
  if (!(await adminWriter())) return new NextResponse("forbidden", { status: 403 });
  if (crossSitePost(request)) return new NextResponse("forbidden", { status: 403 });
  const form = await adminForm(request);
  if (!form) return new NextResponse("invalid form", { status: 400 });
  const id = form.get("id");
  const body = form.get("body");
  if (!enquiryIdValid(id) || typeof body !== "string" || body.length > 10_000)
    return new NextResponse("invalid draft", { status: 422 });
  const savedAt = await saveDraft(id, body);
  return NextResponse.json(
    { saved: Boolean(savedAt), at: savedAt },
    { headers: { "cache-control": "no-store" } },
  );
}
