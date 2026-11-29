import { company } from "@/lib/company";
import { looksLikeEmail, oneLine } from "@/lib/mail-safe";
import { SITE_ORIGIN } from "@/lib/site";

/*
 * Notices from the time clock (29 November 2026), by email through the same
 * provider as the contact form.
 *
 * A notice says that something is waiting and links to where it is; it never
 * carries what is waiting. A message's words, a reason, a sick day stay
 * behind the panel's password and the employee's PIN, not in an inbox that
 * may be read on any device. Without RESEND_API_KEY nothing is sent and
 * nothing fails: the clock works the same, the notice is simply not there.
 *
 * The manager's address is STAFF_NOTIFY_TO, else CONTACT_TO, else the
 * company's own.
 */
const RESEND_ENDPOINT = process.env.RESEND_ENDPOINT ?? "https://api.resend.com/emails";

async function send(to: string, subject: string, lines: string[]): Promise<boolean> {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey || !looksLikeEmail(to)) return false;
  try {
    const response = await fetch(RESEND_ENDPOINT, {
      method: "POST",
      headers: { authorization: `Bearer ${apiKey}`, "content-type": "application/json" },
      body: JSON.stringify({
        from: process.env.CONTACT_FROM || "Kestro <onboarding@resend.dev>",
        to: [to],
        subject: oneLine(subject),
        text: lines.join("\n"),
      }),
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) console.error(`Time clock notice: the provider returned ${response.status}`);
    return response.ok;
  } catch {
    console.error("Time clock notice: the provider could not be reached");
    return false;
  }
}

/** To the manager: what kind of thing is waiting, from whom, and the link. */
export function notifyManager(what: string, name: string, staffId: string): Promise<boolean> {
  const to = process.env.STAFF_NOTIFY_TO || process.env.CONTACT_TO || company.email;
  return send(to, `Stempelur: ${what} fra ${name}`, [
    `${what} fra ${name} venter i stempeluret.`,
    "",
    `${SITE_ORIGIN}/admin/medarbejdere/${staffId}`,
  ]);
}

/** To the employee, if they gave an address: that there is an answer. */
export function notifyEmployee(email: string | null, what: string): Promise<boolean> {
  if (!email) return Promise.resolve(false);
  return send(email, `Stempelur: ${what}`, [
    `${what}. Se det i stempeluret:`,
    "",
    `${SITE_ORIGIN}/medarbejder`,
  ]);
}
