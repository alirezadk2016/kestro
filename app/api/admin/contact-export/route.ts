import { cookies } from "next/headers";
import { SESSION_COOKIE, sessionValid } from "@/lib/admin-auth";
import { enquiryIdValid } from "@/lib/admin-form";
import { company } from "@/lib/company";
import { exportContact } from "@/lib/db";

export const dynamic = "force-dynamic";

/**
 * Everything kept about one contact, as one file (11 December 2026).
 *
 * The privacy policy promises access and data portability; the panel could
 * delete a contact but not hand over what it held. This is every enquiry
 * from the contact's email address, with its reply, its internal note and
 * its history, in a format another system can read. The panel says to read
 * it through before it is sent, because the notes are the team's own words.
 */
export async function GET(request: Request) {
  if (!sessionValid((await cookies()).get(SESSION_COOKIE)?.value))
    return new Response("forbidden", { status: 403 });

  const id = new URL(request.url).searchParams.get("id");
  if (!enquiryIdValid(id)) return new Response("not found", { status: 404 });
  const result = await exportContact(id);
  if (!result.available) return new Response("Kontaktens data kunne ikke hentes.", { status: 503 });
  if (!result.items.length) return new Response("not found", { status: 404 });

  const exported = new Date().toISOString();
  const body = {
    controller: company.name,
    exported_at: exported,
    about:
      "Alle henvendelser fra denne e-mailadresse, som Kestro har gemt, med svar, interne noter og historik.",
    email: result.items[0].email,
    enquiries: result.items.map((row) => ({
      id: row.id,
      created_at: row.created_at,
      name: row.name,
      company: row.company,
      email: row.email,
      phone: row.phone,
      subject: row.subject,
      message: row.message,
      sent_from_page: row.page,
      source: row.source,
      status: row.status,
      replied_at: row.replied_at,
      reply: row.reply_body,
      internal_note: row.internal_note,
      priority: row.priority,
      follow_up_on: row.follow_up_on,
      history: row.events,
    })),
  };
  return new Response(`${JSON.stringify(body, null, 2)}\n`, {
    headers: {
      "content-type": "application/json; charset=utf-8",
      "content-disposition": `attachment; filename="kestro-kontaktdata-${exported.slice(0, 10)}.json"`,
      "cache-control": "private, no-store",
      "x-content-type-options": "nosniff",
    },
  });
}
