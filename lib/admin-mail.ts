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

/*
 * The two link mails in the reader's language (19 December 2026): the first
 * owner's own invitation and a reset follow the language on the screen that
 * asked for them; an invitation to someone else stays Danish.
 */
type MailLang = "da" | "en" | "fa";

const INVITE: Record<
  MailLang,
  { subject: string; hello: (first: string) => string; body: (by: string) => string; steps: string; end: string }
> = {
  da: {
    subject: "Din konto til Kestros administrationspanel",
    hello: (first) => `Hej ${first},`,
    body: (by) => `${by} har oprettet en konto til dig i Kestros administrationspanel.`,
    steps:
      "Åbn linket, vælg din egen adgangskode, og sæt en kode op i en godkendelsesapp på din telefon (for eksempel Microsoft Authenticator eller Google Authenticator):",
    end: "Linket virker én gang og i syv dage. Har du ikke ventet denne e-mail, kan du se bort fra den.",
  },
  en: {
    subject: "Your account for Kestro's admin panel",
    hello: (first) => `Hi ${first},`,
    body: (by) => `${by} has created an account for you in Kestro's admin panel.`,
    steps:
      "Open the link, choose your own password, and set up a code in an authenticator app on your phone (Microsoft Authenticator or Google Authenticator, for example):",
    end: "The link works once and for seven days. If you were not expecting this email, you can ignore it.",
  },
  fa: {
    subject: "حساب شما در پنل مدیریت Kestro",
    hello: (first) => `سلام ${first}،`,
    body: (by) => `${by} برای شما در پنل مدیریت Kestro حسابی ساخته است.`,
    steps:
      "پیوند را باز کنید، رمز عبور خودتان را انتخاب کنید و در یک برنامه\u200cی احراز هویت روی گوشی\u200cتان (مثلاً Microsoft Authenticator یا Google Authenticator) کد را راه بیندازید:",
    end: "پیوند فقط یک بار و تا هفت روز کار می\u200cکند. اگر انتظار این ایمیل را نداشتید، می\u200cتوانید آن را نادیده بگیرید.",
  },
};

const RESET: Record<MailLang, { subject: string; hello: (first: string) => string; body: string; end: string }> = {
  da: {
    subject: "Ny adgangskode til Kestros administrationspanel",
    hello: (first) => `Hej ${first},`,
    body: "Du har bedt om en ny adgangskode. Åbn linket, og vælg den. Bagefter skal du stadig skrive koden fra din telefon.",
    end: "Linket virker én gang og i 30 minutter. Har du ikke bedt om det, kan du se bort fra denne e-mail: din adgangskode er ikke ændret.",
  },
  en: {
    subject: "A new password for Kestro's admin panel",
    hello: (first) => `Hi ${first},`,
    body: "You asked for a new password. Open the link and choose it. Afterwards you still type the code from your phone.",
    end: "The link works once and for 30 minutes. If you did not ask for it, ignore this email: your password has not changed.",
  },
  fa: {
    subject: "رمز عبور تازه برای پنل مدیریت Kestro",
    hello: (first) => `سلام ${first}،`,
    body: "رمز عبور تازه\u200cای خواسته\u200cاید. پیوند را باز کنید و آن را انتخاب کنید. پس از آن همچنان باید کد گوشی\u200cتان را بنویسید.",
    end: "پیوند فقط یک بار و تا ۳۰ دقیقه کار می\u200cکند. اگر شما آن را نخواسته\u200cاید، این ایمیل را نادیده بگیرید؛ رمز عبورتان تغییر نکرده است.",
  },
};

export function sendAccountInvite(
  to: string,
  name: string,
  link: string,
  invitedBy: string,
  lang: MailLang = "da",
): Promise<boolean> {
  const first = name.trim().split(/\s+/)[0] || name;
  const words = INVITE[lang];
  return sendPanelMail(to, words.subject, [
    words.hello(first),
    "",
    words.body(invitedBy),
    "",
    words.steps,
    "",
    link,
    "",
    words.end,
  ]);
}

export function sendResetLink(
  to: string,
  name: string,
  link: string,
  lang: MailLang = "da",
): Promise<boolean> {
  const first = name.trim().split(/\s+/)[0] || name;
  const words = RESET[lang];
  return sendPanelMail(to, words.subject, [
    words.hello(first),
    "",
    words.body,
    "",
    link,
    "",
    words.end,
  ]);
}
