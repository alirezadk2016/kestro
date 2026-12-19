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
export function notifyManager(
  what: string,
  name: string,
  staffId: string,
  /** Where it is answered, when that is not the employee's own page. */
  path = `/admin/medarbejdere/${staffId}`,
): Promise<boolean> {
  const to = process.env.STAFF_NOTIFY_TO || process.env.CONTACT_TO || company.email;
  return send(to, `Stempelur: ${what} fra ${name}`, [
    `${what} fra ${name} venter i stempeluret.`,
    "",
    `${SITE_ORIGIN}${path}`,
  ]);
}

/** To the employee, if they gave an address: that there is an answer, in their language. */
export function notifyEmployee(
  email: string | null,
  what: string,
  lang: "da" | "en" | "fa" = "da",
): Promise<boolean> {
  if (!email) return Promise.resolve(false);
  const sentence = what.replace(/\.$/, "");
  /* Persian since 18 December 2026: the subject and the line in the
     employee's language, the address as it is. */
  const words = {
    da: { subject: `Stempelur: ${sentence}`, line: `${sentence}. Se det i stempeluret:` },
    en: { subject: `Time clock: ${sentence}`, line: `${sentence}. See it in the time clock:` },
    fa: { subject: `حضور و غیاب: ${sentence}`, line: `${sentence}. آن را در سامانه‌ی حضور و غیاب ببینید:` },
  }[lang];
  return send(email, words.subject, [words.line, "", `${SITE_ORIGIN}/medarbejder`]);
}

/** Whether email can be sent at all: the forgotten-PIN code needs it. */
export const staffEmailConfigured = (): boolean => Boolean(process.env.RESEND_API_KEY);

/*
 * The invitation to a new employee (11 December 2026): where the clock is,
 * the number to sign in with, and a code that lets them choose their own
 * PIN, so the manager no longer has to hand one over in person. Like the
 * forgotten-PIN code, it carries something to type and nothing else: the
 * code alone sets no PIN without the number, and it is good for a week and
 * five tries. Danish first, the same in English under it.
 */
export function sendInvitation(
  email: string,
  input: { name: string; number: number; username: string | null; code: string; days: number },
): Promise<boolean> {
  const first = input.name.trim().split(/\s+/)[0] || input.name;
  const url = `${SITE_ORIGIN}/medarbejder`;
  const login = input.username
    ? `dit nummer ${input.number} (eller brugernavnet ${input.username})`
    : `dit nummer ${input.number}`;
  const loginEn = input.username
    ? `your number ${input.number} (or the username ${input.username})`
    : `your number ${input.number}`;
  return send(email, "Velkommen til Kestros stempelur", [
    `Hej ${first},`,
    "",
    "Du er oprettet i Kestros stempelur. Her stempler du ind og ud, ser dine vagter og beder om fri.",
    "",
    `1. Åbn ${url} på din telefon.`,
    '2. Tryk på "Har du fået en invitation?".',
    `3. Skriv ${login} og koden ${input.code}, og vælg din egen PIN-kode på seks cifre.`,
    "",
    `Koden gælder i ${input.days} dage. Læg derefter stempeluret på hjemmeskærmen: i Safari med Del og "Føj til hjemmeskærm", i Chrome med "Installer app".`,
    "",
    "---",
    "",
    `Hi ${first},`,
    "",
    "You have been added to Kestro's time clock. Here you clock in and out, see your shifts and ask for time off.",
    "",
    `1. Open ${url} on your phone.`,
    '2. Tap "Did you get an invitation?".',
    `3. Type ${loginEn} and the code ${input.code}, and choose your own six-digit PIN.`,
    "",
    `The code is valid for ${input.days} days. Then add the time clock to your home screen: in Safari with Share and "Add to Home Screen", in Chrome with "Install app".`,
  ]);
}

/*
 * The one email that carries something to type (30 November 2026): the
 * code for a new PIN, which the employee asked for on the login screen. It
 * says what the code is for and that nothing changed if they did not ask.
 * Danish first, the same in English under it, since the screen they asked
 * on may be either.
 */
export function sendPinCode(
  email: string,
  code: string,
  minutes: number,
  lang: "da" | "en" | "fa" = "da",
): Promise<boolean> {
  /* An employee whose clock is in Persian reads it in Persian first
     (19 December 2026: the code came in Danish and English only). */
  const persian =
    lang === "fa"
      ? [
          `کد شما ${code} است.`,
          `این کد ${minutes} دقیقه اعتبار دارد. آن را همراه با پین تازه\u200cتان در سامانه\u200cی حضور و غیاب بنویسید.`,
          "اگر شما پین تازه نخواسته\u200cاید، این ایمیل را نادیده بگیرید. پین شما تغییر نکرده است.",
          "",
        ]
      : [];
  return send(email, lang === "fa" ? "حضور و غیاب: کد شما برای پین تازه" : "Stempelur: din kode til en ny PIN-kode", [
    ...persian,
    `Din kode er ${code}.`,
    `Den gælder i ${minutes} minutter. Skriv den i stempeluret sammen med din nye PIN-kode.`,
    "Har du ikke bedt om en ny PIN-kode, kan du se bort fra denne e-mail. Din PIN-kode er ikke ændret.",
    "",
    `Your code is ${code}. It is valid for ${minutes} minutes: type it into the time clock with your new PIN.`,
    "If you did not ask for a new PIN, ignore this email. Your PIN has not changed.",
  ]);
}
