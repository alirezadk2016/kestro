/*
 * The share card, in the page's language (6 December 2026). There was one,
 * in Danish, and the English pages shared it: a link to /en posted on
 * LinkedIn showed a Danish headline. The words are the card's whole content,
 * so they are also its alt text (ogImage in lib/i18n.ts).
 */
export const OG_COPY: Record<"da" | "en", { title: string; line: string }> = {
  da: {
    title: "Refurbished erhvervscomputere til virksomheder",
    line: "Testet og klargjort til det nordiske marked",
  },
  en: {
    title: "Refurbished business computers for companies",
    line: "Tested and prepared for the Nordic market",
  },
};

/** The card's alt text: its words, which are all it shows besides the mark. */
export const ogAlt = (lang: "da" | "en") => `Kestro: ${OG_COPY[lang].title}. ${OG_COPY[lang].line}.`;
