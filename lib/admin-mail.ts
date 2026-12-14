import { looksLikeEmail, oneLine } from "@/lib/mail-safe";
import { SITE_ORIGIN } from "@/lib/site";

/*
 * The panel's own mails (14 December 2026): an invitation to an account,
 * a link to a new password, the morning's follow-ups and a quote. Through
 * the same provider as the contact form; without RESEND_API_KEY nothing is
 * sent and the panel says so where it matters. A link mail carries the
 * link and nothing else from the panel.
 */
const RESEND_ENDPOINT = process.env.RESEND_ENDPOINT ?? "https://api.resend.com/emails";

export const panelMailConfigured = () => Boolean(process.env.RESEND_API_KEY);

export type MailAttachment = { filename: string; content: Buffer };

export async function sendPanelMail(
  to: string,
  subject: string,
  lines: string[],
  attachments: MailAttachment[] = [],
  replyTo?: string,
): Promise<boolean> {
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
        ...(replyTo && looksLikeEmail(replyTo) ? { reply_to: replyTo } : {}),
        ...(attachments.length
          ? {
              attachments: attachments.map((file) => ({
                filename: file.filename,
                content: file.content.toString("base64"),
              })),
            }
          : {}),
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) console.error(`Panel mail: the provider returned ${response.status}`);
    return response.ok;
  } catch {
    console.error("Panel mail: the provider could not be reached");
    return false;
  }
}

export const accountLink = (kind: "invite" | "reset", token: string) =>
  `${SITE_ORIGIN}/api/admin/login/link?type=${kind}&t=${token}`;

export function sendAccountInvite(
  to: string,
  name: string,
  link: string,
  invitedBy: string,
): Promise<boolean> {
  const first = name.trim().split(/\s+/)[0] || name;
  return sendPanelMail(to, "Din konto til Kestros administrationspanel", [
    `Hej ${first},`,
    "",
    `${invitedBy} har oprettet en konto til dig i Kestros administrationspanel.`,
    "",
    "Åbn linket, vælg din egen adgangskode, og sæt en kode op i en godkendelsesapp på din telefon (for eksempel Microsoft Authenticator eller Google Authenticator):",
    "",
    link,
    "",
    "Linket virker én gang og i syv dage. Har du ikke ventet denne e-mail, kan du se bort fra den.",
  ]);
}

export function sendResetLink(to: string, name: string, link: string): Promise<boolean> {
  const first = name.trim().split(/\s+/)[0] || name;
  return sendPanelMail(to, "Ny adgangskode til Kestros administrationspanel", [
    `Hej ${first},`,
    "",
    "Du har bedt om en ny adgangskode. Åbn linket, og vælg den. Bagefter skal du stadig skrive koden fra din telefon.",
    "",
    link,
    "",
    "Linket virker én gang og i 30 minutter. Har du ikke bedt om det, kan du se bort fra denne e-mail: din adgangskode er ikke ændret.",
  ]);
}
