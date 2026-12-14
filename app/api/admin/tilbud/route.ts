import { NextResponse } from "next/server";

import { adminWriter } from "@/lib/admin-auth";
import { adminForm, enquiryIdValid } from "@/lib/admin-form";
import { panelMailConfigured, sendPanelMail } from "@/lib/admin-mail";
import { company } from "@/lib/company";
import { getEnquiry } from "@/lib/db";
import { looksLikeEmail } from "@/lib/mail-safe";
import { quotePdf } from "@/lib/quote-pdf";
import { seeOther } from "@/lib/redirect";
import { cleanLines, createQuote, getQuote, markQuoteSent } from "@/lib/sales-db";
import { crossSitePost } from "@/lib/same-site";

export const runtime = "nodejs";

/**
 * A quote for an enquiry (14 December 2026): made from the lines typed in
 * the panel, then sent to the customer as a PDF attached to a short mail.
 * The prices are the ones typed; there is no price list behind them.
 */
export async function POST(request: Request) {
  if (!(await adminWriter())) return new NextResponse("forbidden", { status: 403 });
  if (crossSitePost(request)) return new NextResponse("forbidden", { status: 403 });
  const form = await adminForm(request);
  if (!form) return new NextResponse("invalid form", { status: 400 });
  const op = String(form.get("op") ?? "");
  const id = form.get("id");
  if (!enquiryIdValid(id)) return new NextResponse("invalid id", { status: 422 });
  const back = (query: string) => seeOther(`/admin/beskeder/${id}?${query}#tilbud`);

  if (op === "create") {
    const texts = form.getAll("text").map(String);
    const qtys = form.getAll("qty").map(String);
    const prices = form.getAll("price").map(String);
    const lines = cleanLines(
      texts.slice(0, 20).map((text, index) => ({
        text,
        qty: qtys[index] ?? "",
        price: prices[index] ?? "",
      })),
    );
    if (typeof lines === "string")
      return back(`tilbud=fejl&grund=${encodeURIComponent(lines.slice(0, 160))}`);
    const quote = await createQuote(id, {
      lines,
      note: String(form.get("note") ?? ""),
      validDays: Number(form.get("valid_days") ?? 14),
      lang: form.get("lang") === "en" ? "en" : "da",
    });
    return back(quote ? `tilbud=oprettet` : "tilbud=fejl");
  }

  if (op === "send") {
    const quoteId = String(form.get("quote") ?? "");
    if (!enquiryIdValid(quoteId)) return new NextResponse("invalid quote", { status: 422 });
    const [quote, enquiry] = await Promise.all([getQuote(quoteId), getEnquiry(id)]);
    if (!quote || !enquiry || quote.enquiryId !== id) return back("tilbud=fejl");
    if (!panelMailConfigured()) return back("tilbud=mail");
    if (!looksLikeEmail(enquiry.email)) return back("tilbud=adresse");
    const english = quote.lang === "en";
    const first = enquiry.name.trim().split(/\s+/)[0] || enquiry.name;
    const pdf = quotePdf(quote, enquiry);
    const sent = await sendPanelMail(
      enquiry.email,
      english ? `Quote ${quote.number} from Kestro` : `Tilbud ${quote.number} fra Kestro`,
      english
        ? [`Hi ${first},`, "", "Please find our quote attached.", "", "Kind regards", "Kestro"]
        : [`Hej ${first},`, "", "Hermed vores tilbud som PDF.", "", "Venlig hilsen", "Kestro"],
      [{ filename: `${english ? "Quote" : "Tilbud"}-${quote.number}.pdf`, content: pdf }],
      process.env.CONTACT_TO || company.email,
    );
    if (!sent) return back("tilbud=sendefejl");
    await markQuoteSent(quote.id);
    return back("tilbud=sendt");
  }
  return new NextResponse("unknown operation", { status: 400 });
}
