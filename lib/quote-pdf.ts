import { company, hasLegalDetails } from "@/lib/company";
import { quoteTotals, type Quote } from "@/lib/sales-db";

/*
 * A quote as a one-page A4 PDF (14 December 2026), written out here rather
 * than with a package: Helvetica and Helvetica-Bold (the two fonts every PDF
 * reader carries), WinAnsi text so æ, ø and å print, and a dozen drawing
 * operators. Twenty lines at most, which is what one page holds with the
 * totals and the note under them.
 *
 * What it says is the company's name and address as lib/company.ts has
 * them (the CVR number only once there is one), the customer, the lines
 * and prices the person writing the quote typed, 25 % VAT on the sum, and
 * the date it is valid until. Nothing else is invented.
 */

type Customer = { name: string; company: string | null; email: string };

const WIN_ANSI: Record<string, number> = {
  "€": 0x80, "‚": 0x82, "„": 0x84, "…": 0x85, "‘": 0x91, "’": 0x92, "“": 0x93, "”": 0x94,
  "•": 0x95, "–": 0x96, "—": 0x97, "™": 0x99,
};

/** A string as a PDF literal in WinAnsi: Latin-1 as it is, a few typographic marks mapped, the rest as "?". */
function literal(text: string): string {
  let out = "";
  for (const char of text) {
    const code = char.codePointAt(0) ?? 63;
    const byte = WIN_ANSI[char] ?? (code < 256 ? code : 63);
    const ch = String.fromCharCode(byte);
    out += ch === "(" || ch === ")" || ch === "\\" ? `\\${ch}` : ch;
  }
  return `(${out})`;
}

/* Helvetica's widths (per 1000 em) for what a price or a date is made of;
   anything else is counted at an average, which only wraps a line early. */
const WIDTH: Record<string, number> = {
  "0": 556, "1": 556, "2": 556, "3": 556, "4": 556, "5": 556, "6": 556, "7": 556, "8": 556,
  "9": 556, ".": 278, ",": 278, " ": 278, "-": 333, k: 500, r: 333, "%": 889, "(": 333, ")": 333,
};
const widthOf = (text: string, size: number) =>
  ([...text].reduce((sum, char) => sum + (WIDTH[char] ?? 540), 0) * size) / 1000;

function wrap(text: string, size: number, max: number): string[] {
  const lines: string[] = [];
  for (const paragraph of text.split(/\n/)) {
    let line = "";
    for (const word of paragraph.split(/\s+/)) {
      const next = line ? `${line} ${word}` : word;
      if (widthOf(next, size) > max && line) {
        lines.push(line);
        line = word;
      } else line = next;
    }
    lines.push(line);
  }
  return lines;
}

const money = (ore: number, lang: "da" | "en") =>
  lang === "en"
    ? `DKK ${(ore / 100).toLocaleString("en-GB", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
    : `${(ore / 100).toLocaleString("da-DK", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} kr.`;
const day = (iso: string, lang: "da" | "en") =>
  new Date(iso).toLocaleDateString(lang === "en" ? "en-GB" : "da-DK", {
    dateStyle: "long",
    timeZone: "Europe/Copenhagen",
  });
const quantity = (qty: number, lang: "da" | "en") =>
  qty.toLocaleString(lang === "en" ? "en-GB" : "da-DK", { maximumFractionDigits: 2 });

const WORDS = {
  da: {
    title: "Tilbud",
    number: "Tilbud nr.",
    date: "Dato",
    valid: "Gælder til",
    to: "Til",
    item: "Beskrivelse",
    qty: "Antal",
    unit: "Stykpris",
    amount: "Beløb",
    net: "Subtotal",
    vat: "Moms 25 %",
    total: "I alt",
    foot: "Priser i danske kroner. Moms er lagt til subtotalen.",
  },
  en: {
    title: "Quote",
    number: "Quote no.",
    date: "Date",
    valid: "Valid until",
    to: "To",
    item: "Description",
    qty: "Qty",
    unit: "Unit price",
    amount: "Amount",
    net: "Subtotal",
    vat: "VAT 25%",
    total: "Total",
    foot: "Prices in Danish kroner. VAT is added to the subtotal.",
  },
};

export function quotePdf(quote: Quote, customer: Customer): Buffer {
  const lang = quote.lang;
  const words = WORDS[lang];
  const totals = quoteTotals(quote.lines);
  const validUntil = new Date(new Date(quote.createdAt).getTime() + quote.validDays * 86_400_000);
  const ops: string[] = [];
  const text = (x: number, y: number, value: string, size = 10, bold = false, gray = 0.1) =>
    ops.push(`BT ${gray} g /${bold ? "F2" : "F1"} ${size} Tf ${x.toFixed(1)} ${y.toFixed(1)} Td ${literal(value)} Tj ET`);
  const right = (x: number, y: number, value: string, size = 10, bold = false, gray = 0.1) =>
    text(x - widthOf(value, size), y, value, size, bold, gray);
  const rule = (y: number, from = 50, to = 545, weight = 0.6, gray = 0.8) =>
    ops.push(`${gray} G ${weight} w ${from} ${y} m ${to} ${y} l S`);

  /* The heading: the company left, the document right. */
  text(50, 780, company.name, 22, true, 0.07);
  const address = [company.street, [company.postcode, company.city].filter(Boolean).join(" ")]
    .filter(Boolean)
    .join(", ");
  let y = 762;
  for (const line of [address, company.email, hasLegalDetails ? `CVR ${company.cvr}` : ""].filter(Boolean)) {
    text(50, y, line as string, 9.5, false, 0.35);
    y -= 13;
  }
  right(545, 780, words.title, 22, true, 0.07);
  right(545, 760, `${words.number} ${quote.number}`, 10, true);
  right(545, 746, `${words.date}: ${day(quote.createdAt, lang)}`, 9.5, false, 0.35);
  right(545, 733, `${words.valid}: ${day(validUntil.toISOString(), lang)}`, 9.5, false, 0.35);

  /* The customer. */
  text(50, 690, words.to, 9, true, 0.45);
  y = 675;
  for (const line of [customer.name, customer.company ?? "", customer.email].filter(Boolean)) {
    text(50, y, line, 10.5, line === customer.name);
    y -= 14;
  }

  /* The lines. */
  y = 610;
  ops.push(`0.95 g 50 ${y - 6} 495 22 re f`);
  text(58, y + 1, words.item, 9, true, 0.3);
  right(380, y + 1, words.qty, 9, true, 0.3);
  right(462, y + 1, words.unit, 9, true, 0.3);
  right(537, y + 1, words.amount, 9, true, 0.3);
  y -= 24;
  for (const line of quote.lines) {
    const rows = wrap(line.text, 10, 270);
    text(58, y, rows[0] ?? "", 10);
    right(380, y, quantity(line.qty, lang), 10);
    right(462, y, money(line.unitOre, lang), 10);
    right(537, y, money(Math.round(line.qty * line.unitOre), lang), 10);
    for (const extra of rows.slice(1, 3)) {
      y -= 13;
      text(58, y, extra, 10, false, 0.3);
    }
    y -= 8;
    rule(y, 50, 545, 0.4, 0.88);
    y -= 14;
  }

  /* The totals. */
  y -= 4;
  right(462, y, words.net, 10, false, 0.35);
  right(537, y, money(totals.net, lang), 10);
  y -= 16;
  right(462, y, words.vat, 10, false, 0.35);
  right(537, y, money(totals.vat, lang), 10);
  y -= 10;
  rule(y, 330, 545, 0.8, 0.2);
  y -= 18;
  right(462, y, words.total, 12, true);
  right(537, y, money(totals.gross, lang), 12, true);

  /* The note, if any. */
  if (quote.note.trim()) {
    y -= 40;
    for (const line of wrap(quote.note.trim(), 10, 495).slice(0, 12)) {
      text(50, y, line, 10, false, 0.2);
      y -= 14;
    }
  }

  /* The foot. */
  rule(70, 50, 545, 0.4, 0.85);
  text(50, 55, words.foot, 8.5, false, 0.45);
  right(545, 55, `${company.name}, ${quote.number}`, 8.5, false, 0.45);

  const stream = ops.join("\n");
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 5 0 R /F2 6 0 R >> >> /Contents 4 0 R >>",
    `<< /Length ${Buffer.byteLength(stream, "latin1")} >>\nstream\n${stream}\nendstream`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>",
    `<< /Title ${literal(`${words.title} ${quote.number}`)} /Producer (Kestro) /CreationDate (D:${quote.createdAt.replace(/[-:T]/g, "").slice(0, 14)}Z) >>`,
  ];
  let pdf = "%PDF-1.4\n%âãÏÓ\n";
  const offsets: number[] = [];
  objects.forEach((body, index) => {
    offsets.push(Buffer.byteLength(pdf, "latin1"));
    pdf += `${index + 1} 0 obj\n${body}\nendobj\n`;
  });
  const xref = Buffer.byteLength(pdf, "latin1");
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (const offset of offsets) pdf += `${String(offset).padStart(10, "0")} 00000 n \n`;
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R /Info ${objects.length} 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(pdf, "latin1");
}
