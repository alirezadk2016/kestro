/*
 * What makes an enquiry look sent by a program rather than a person
 * (12 December 2026, after two days of automated visits from Singapore and
 * China went mostly to the quote form).
 *
 * A message that matches is never thrown away: the route keeps it in the
 * archive with these reasons as its internal note, mails nobody and answers
 * the sender as it would anyone. A person caught by a rule loses nothing,
 * since the panel's archive still has the message, and a program learns
 * nothing from the answer. Only the hidden trap field drops a message
 * outright, because no person can fill it in.
 *
 * No imports, so scripts/verify/contact-data.mjs loads it as it is.
 */

/** Faster than this from the form appearing to the press of send is not a person typing. */
/* 1.5 seconds since 12 December 2026 (it was 3): a person whose browser
   fills the name and email and who pastes a prepared message can submit in
   two or three seconds, and such a message went to the archive unseen.
   Scripts post in well under a second. */
export const FASTEST_HUMAN_MS = 1500;

/** More links than this in one message is the shape of link spam, not of a question about machines. */
export const MAX_LINKS = 2;

const LINK = /\b(?:https?:\/\/|www\.)[^\s<>"]+/gi;

export function spamSignals(input: {
  name: string;
  company: string;
  message: string;
  /** Milliseconds the form had been on screen when it was sent, as the page measured it. */
  elapsed: unknown;
}): string[] {
  const reasons: string[] = [];
  const { elapsed } = input;
  if (
    typeof elapsed === "number" &&
    Number.isFinite(elapsed) &&
    elapsed >= 0 &&
    elapsed < FASTEST_HUMAN_MS
  ) {
    reasons.push(
      `sendt ${(elapsed / 1000).toFixed(1).replace(".", ",")} sekunder efter, at formularen blev vist`,
    );
  }
  const links = input.message.match(LINK)?.length ?? 0;
  if (links > MAX_LINKS) reasons.push(`${links} links i beskeden`);
  if (new RegExp(LINK.source, "i").test(`${input.name} ${input.company}`)) {
    reasons.push("et link i navnet eller virksomheden");
  }
  return reasons;
}
