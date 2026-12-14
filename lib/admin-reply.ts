/*
 * The words around a reply from the panel (11 December 2026).
 *
 * A customer who wrote from the English pages got the reply's frame in
 * Danish: "Sv:" in the subject and "Du skrev til os …" over their own
 * quoted message, and the two ready texts were Danish too. The reply now
 * follows the language of the page the customer wrote from. This module has
 * no imports, so the verification can load it as it is.
 */

/** The page an enquiry was sent from: the first guess at the answer's language. */
export const writtenInEnglish = (page: string | null | undefined) =>
  /^\/en(?:\/|$)/.test(page ?? "");

const DANISH = /\b(og|jeg|vi|ikke|har|til|med|det|er|på|af|hej|tak|vil|kan|gerne|mvh|hvad|hvor|skal|vores|jer|nogle|venlig|hilsen)\b/gi;
const ENGLISH = /\b(the|and|we|you|not|have|with|is|are|hello|hi|thanks|thank|please|would|could|our|need|looking|regards|what|how|can)\b/gi;

/**
 * The language to answer in (14 December 2026): the words of the message
 * itself, where they say so clearly, before the page it was sent from. A
 * Dane writing from the English pages got an English frame round a Danish
 * conversation, and the other way round. The reply form can still switch.
 */
export function replyInEnglish(enquiry: { page: string | null; message: string }): boolean {
  const text = enquiry.message.slice(0, 4000);
  const danish = (text.match(DANISH) ?? []).length + (/[æøå]/i.test(text) ? 2 : 0);
  const english = (text.match(ENGLISH) ?? []).length;
  if (english >= 3 && english > danish * 1.5) return true;
  if (danish >= 3 && danish > english * 1.5) return false;
  return writtenInEnglish(enquiry.page);
}

export function replyMail(
  enquiry: { subject: string | null; message: string; created_at: string; page: string | null },
  body: string,
  english: boolean = replyInEnglish(enquiry),
) {
  const date = new Date(enquiry.created_at).toLocaleDateString(english ? "en-GB" : "da-DK", {
    dateStyle: "long",
    timeZone: "Europe/Copenhagen",
  });
  /* The original underneath the reply, quoted. Without it the customer is
     reading an answer to a message they sent days ago and no longer has in
     front of them. */
  const quoted = enquiry.message
    .split("\n")
    .map((line) => `> ${line}`)
    .join("\n");
  return {
    english,
    subject: english
      ? `Re: ${enquiry.subject || "Your enquiry to Kestro"}`
      : `Sv: ${enquiry.subject || "Din henvendelse til Kestro"}`,
    text: `${body}\n\n---\n${english ? `You wrote to us on ${date}:` : `Du skrev til os ${date}:`}\n\n${quoted}`,
  };
}

/** The two ready texts under the reply box, in the customer's language. */
export function replyTemplates(firstName: string, english: boolean) {
  return english
    ? {
        greeting: `Hi ${firstName},\n\n`,
        items: [
          {
            label: "Bekræft modtagelse",
            text: `Hi ${firstName},\n\nThank you for contacting Kestro.\n\nKind regards\nKestro`,
          },
          {
            label: "Bed om flere oplysninger",
            text: `Hi ${firstName},\n\nThank you for your enquiry. Could you send us the model name and a short description of what you need, so we can look at it more closely?\n\nKind regards\nKestro`,
          },
        ],
      }
    : {
        greeting: `Hej ${firstName},\n\n`,
        items: [
          {
            label: "Bekræft modtagelse",
            text: `Hej ${firstName},\n\nTak for din henvendelse til Kestro.\n\nVenlig hilsen\nKestro`,
          },
          {
            label: "Bed om flere oplysninger",
            text: `Hej ${firstName},\n\nTak for din henvendelse. Vil du sende modelnavn og en kort beskrivelse af dit behov, så vi kan vurdere det nærmere?\n\nVenlig hilsen\nKestro`,
          },
        ],
      };
}
