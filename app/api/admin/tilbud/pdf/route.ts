import { NextResponse } from "next/server";

import { adminAuthed } from "@/lib/admin-auth";
import { enquiryIdValid } from "@/lib/admin-form";
import { getEnquiry } from "@/lib/db";
import { quotePdf } from "@/lib/quote-pdf";
import { getQuote } from "@/lib/sales-db";

export const runtime = "nodejs";

/** A quote's PDF, to look at before it is sent or to send another way. */
export async function GET(request: Request) {
  if (!(await adminAuthed())) return new NextResponse("forbidden", { status: 403 });
  const id = new URL(request.url).searchParams.get("id");
  if (!enquiryIdValid(id)) return new NextResponse("not found", { status: 404 });
  const quote = await getQuote(id);
  const enquiry = quote ? await getEnquiry(quote.enquiryId) : null;
  if (!quote || !enquiry) return new NextResponse("not found", { status: 404 });
  const name = `${quote.lang === "en" ? "Quote" : "Tilbud"}-${quote.number}.pdf`;
  return new NextResponse(new Uint8Array(quotePdf(quote, enquiry)), {
    headers: {
      "content-type": "application/pdf",
      "content-disposition": `inline; filename="${name}"`,
      "cache-control": "no-store, private",
      "x-content-type-options": "nosniff",
    },
  });
}
