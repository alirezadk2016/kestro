import sitemap from "@/app/sitemap";
import { SITE_ORIGIN } from "@/lib/site";

/*
 * IndexNow (9 December 2026, the owner's go-ahead after the ai-seo run):
 * one post tells Bing, Yandex, Seznam, Naver and the others that share the
 * protocol which pages exist, without an account at any of them. Bing's
 * index is the one ChatGPT and Copilot search, so it is the way into those
 * answers that the site can take by itself; Bing Webmaster Tools still waits
 * on the owner's sign-in.
 *
 * The key is public by design: it proves the site owns the address because
 * the same string is served at /<key>.txt (public/), and a search engine
 * fetches that file before it trusts the list. It is not a secret and gives
 * nobody access to anything.
 *
 * The list is the sitemap itself, so nothing reaches a search engine that
 * Google would not also be given: no noindex page, no panel, no time clock.
 */
export const INDEXNOW_KEY = "9a71b33ebd776f9ee2da46633a8ac455";
const ENDPOINT = "https://api.indexnow.org/indexnow";

export function indexNowUrls(): string[] {
  return [...new Set(sitemap().map((entry) => entry.url))].filter((url) =>
    url.startsWith(SITE_ORIGIN),
  );
}

/** The day a sitemap entry's words last changed, as YYYY-MM-DD, or "" where it gives none. */
function entryDay(lastModified: string | Date | undefined): string {
  if (!lastModified) return "";
  const parsed = new Date(lastModified);
  return Number.isNaN(parsed.getTime()) ? "" : parsed.toISOString().slice(0, 10);
}

/**
 * What the morning job sends (15 December 2026: the owner asked why the
 * site waits for somebody to press the button). The first time every
 * sitemap address; after that only the addresses whose words changed on a
 * day after the last one sent and before today, so a page edited today
 * goes out tomorrow morning, once. `through` is the day to remember once
 * IndexNow has accepted the post: yesterday.
 */
export function indexNowBatch(
  sentThrough: string | null,
  today: string,
): { urls: string[]; through: string } {
  const newest = new Map<string, string>();
  for (const entry of sitemap()) {
    if (!entry.url.startsWith(SITE_ORIGIN)) continue;
    const day = entryDay(entry.lastModified);
    if (day > (newest.get(entry.url) ?? "")) newest.set(entry.url, day);
    else if (!newest.has(entry.url)) newest.set(entry.url, day);
  }
  const yesterday = new Date(`${today}T12:00:00Z`);
  yesterday.setUTCDate(yesterday.getUTCDate() - 1);
  const urls = [...newest]
    .filter(([, day]) => sentThrough === null || (day > sentThrough && day < today))
    .map(([url]) => url);
  return { urls, through: yesterday.toISOString().slice(0, 10) };
}

export type IndexNowResult = { status: number; count: number };

/** Sends the addresses once (every sitemap address unless told otherwise). Status 0 means the post never arrived. */
export async function submitIndexNow(urlList: string[] = indexNowUrls()): Promise<IndexNowResult> {
  try {
    const response = await fetch(ENDPOINT, {
      method: "POST",
      headers: { "content-type": "application/json; charset=utf-8" },
      body: JSON.stringify({
        host: new URL(SITE_ORIGIN).host,
        key: INDEXNOW_KEY,
        keyLocation: `${SITE_ORIGIN}/${INDEXNOW_KEY}.txt`,
        urlList,
      }),
      signal: AbortSignal.timeout(15_000),
      cache: "no-store",
    });
    return { status: response.status, count: urlList.length };
  } catch {
    return { status: 0, count: urlList.length };
  }
}
