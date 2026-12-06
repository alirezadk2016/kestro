/**
 * Two languages: Danish is the primary market and keeps the bare URLs
 * (kestro.dk/produkter), English lives under /en. Middleware rewrites the
 * unprefixed paths to /da internally, so nothing that is already indexed
 * changes address.
 */

import { ogAlt } from "@/lib/og-copy";
import { toDanishPath, toEnglishPath } from "./routes";
import { absoluteUrl, SITE_ORIGIN } from "./site";

export const langs = ["da", "en"] as const;

export type Lang = (typeof langs)[number];

export const defaultLang: Lang = "da";

/** A string that exists in both languages. The type keeps them in step. */
export type Localized = Record<Lang, string>;

export function isLang(value: string): value is Lang {
  return (langs as readonly string[]).includes(value);
}

/**
 * Render a site-internal path in the given language.
 *
 * Callers always pass the Danish path — that is the page's identity, the name
 * of the route folder, and the key the sitemap uses. Danish returns it
 * unchanged; English returns the translated address from lib/routes.ts.
 *
 * This is the one funnel. Canonical, hreflang, og:url, the sitemap and every
 * link on the site resolve through here, so giving the English tree English
 * addresses is a change to this function and nothing else — all 106 call
 * sites keep passing exactly the Danish paths they always did.
 */
export function localePath(path: string, lang: Lang): string {
  const clean = path === "/" ? "" : path;
  if (lang === defaultLang) return clean || "/";
  return `/en${toEnglishPath(clean)}`;
}

/**
 * Strip the language prefix from a pathname, e.g. /en/produkter -> /produkter.
 *
 * Both prefixes have to be handled: on a Danish page the URL has no prefix,
 * but usePathname() reports the path the middleware rewrote to (/da/...), so
 * stripping only /en would build /en/da/... from the language switcher.
 */
export function stripLocale(pathname: string): string {
  for (const lang of langs) {
    if (pathname === `/${lang}`) return "/";
    if (pathname.startsWith(`/${lang}/`)) {
      const rest = pathname.slice(lang.length + 1);
      /* An English URL carries the English address, so turn it back into the
         Danish path before anything downstream looks it up or hands it to
         localePath — otherwise the language switcher on /en/products would
         build /en/products again instead of /produkter. */
      return lang === "en" ? toDanishPath(rest) : rest;
    }
  }
  return pathname;
}

export const htmlLang: Record<Lang, string> = {
  da: "da-DK",
  en: "en",
};

export const langLabel: Record<Lang, string> = {
  da: "Dansk",
  en: "English",
};

/**
 * Canonical plus hreflang alternates for one page. Next replaces the layout's
 * `alternates` wholesale when a page sets its own, so every page has to carry
 * the full language map — otherwise Google sees the two versions as duplicates.
 */
export function alternatesFor(path: string, lang: Lang) {
  const da = localePath(path, "da");
  const en = localePath(path, "en");

  /* "da", not "da-DK": the region subtag would target Danish speakers in
     Denmark only, and the same pages serve Norway. Has to stay in step with
     the hreflang written into app/sitemap.ts — Google cross-checks the two. */
  return {
    canonical: localePath(path, lang),
    languages: { da, en, "x-default": da },
  };
}

/**
 * The Open Graph block for one page.
 *
 * og:url was missing everywhere. A share that carries no URL leaves the
 * scraper to guess which address the card belongs to — and where a page can be
 * reached at more than one address, the guess is what gets attributed. It is
 * built from the same localePath() as the canonical, so the two cannot drift.
 *
 * No title, description or image here: Next fills og:title and og:description
 * from the page's own title and description, and the image comes from the
 * opengraph-image file convention. Repeating them would be two places to
 * change every time one of them is edited.
 */
/**
 * The Open Graph block for one page.
 *
 * og:url was missing everywhere. A share that carries no URL leaves the
 * scraper to guess which address the card belongs to — and where a page can be
 * reached at more than one address, the guess is what gets attributed. It is
 * built from the same localePath() as the canonical, so the two cannot drift.
 *
 * The image has to be named here even though app/opengraph-image.tsx already
 * generates it: a page that declares `openGraph` replaces the one Next
 * assembled from the file convention, so leaving it out silently drops
 * og:image and downgrades the Twitter card to the small one. It is absolute
 * here, so isolated roots such as /admin and /_not-found cannot fall back to
 * localhost while Next resolves social metadata.
 *
 * No title or description: Next fills those from the page's own metadata, and
 * repeating them would be two places to edit for one change.
 */
const ogImage = (lang: Lang) => ({
  /* One card per language (6 December 2026): the English pages shared the
     Danish one. alt, because a share card with no text alternative is read
     as nothing by a screen reader and flagged by every social-tag checker. */
  url: absoluteUrl(lang === "en" ? "/opengraph-image/en" : "/opengraph-image"),
  width: 1200,
  height: 630,
  type: "image/png",
  alt: ogAlt(lang),
});

export function openGraphFor(path: string, lang: Lang) {
  return {
    type: "website" as const,
    siteName: "Kestro",
    url: absoluteUrl(localePath(path, lang)),
    locale: lang === "da" ? "da_DK" : "en_GB",
    alternateLocale: lang === "da" ? "en_GB" : "da_DK",
    images: [ogImage(lang)],
  };
}

/** Canonical, hreflang, Open Graph and the Twitter card for a page. */
export function metaFor(path: string, lang: Lang) {
  return {
    metadataBase: new URL(SITE_ORIGIN),
    alternates: alternatesFor(path, lang),
    openGraph: openGraphFor(path, lang),
    twitter: {
      card: "summary_large_image" as const,
      images: [ogImage(lang)],
    },
  };
}

/**
 * A date a person reads, not the ISO string it is stored as.
 *
 * There were two of these. The guides index formatted "31. aug. 2026" and
 * every page using PageHeader printed the raw "2026-09-02" straight out of
 * the data, on the same site, in the same language, four scroll positions
 * apart. A machine timestamp on a page a customer reads is a tell.
 */
export function formatDate(iso: string, lang: Lang) {
  if (!iso) return "";
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString(lang === "da" ? "da-DK" : "en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

const numberWords: Record<Lang, string[]> = {
  da: ["nul", "én", "to", "tre", "fire", "fem", "seks", "syv", "otte", "ni", "ti"],
  en: ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"],
};

/**
 * A small count as a word, the way it is written in running text: "ni i
 * detaljer", not "9 i detaljer" — and never a digit at the start of a
 * sentence. Above ten the digits stay, as both languages write them.
 */
export function countWord(n: number, lang: Lang, capital = false) {
  const word = numberWords[lang][n] ?? String(n);
  return capital ? word[0].toUpperCase() + word.slice(1) : word;
}

/* Words that keep their capital in the middle of a sentence. */
const properFirst = /^(Nordic|Windows|Danish|Norwegian|Microsoft|Apple|Lenovo|Dell|HP)\b/;

/**
 * A name dropped into the middle of a sentence: "Mini-pc'er" → "mini-pc'er",
 * "Mini PCs" → "mini PCs", but "Nordic preparation" keeps its capital.
 * Lowercasing the whole string turned "PCs" into "pcs" in every heading
 * that used it.
 */
export function lowerFirst(text: string) {
  if (properFirst.test(text) || !/^[A-ZÆØÅ][a-zæøå]/.test(text)) return text;
  return text[0].toLowerCase() + text.slice(1);
}
