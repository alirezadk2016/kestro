import { guides } from "@/lib/guides";
import { practicalDates, practicalGuides } from "@/lib/practical-guides";
import { teamMember } from "@/lib/company";
import { getTeam } from "@/lib/team";
import { company } from "@/lib/company";
import { localePath } from "@/lib/i18n";
import { SITE_ORIGIN } from "@/lib/site";

/*
 * The Danish guide section as an Atom feed.
 *
 * Eight articles that are updated and added to, and until now the only way to
 * learn that one had changed was to visit the page. A feed is the one form of
 * distribution that costs nothing to run and that nobody has to be asked for
 * permission to use — a reader subscribes, an aggregator polls, and neither
 * needs an email address from us.
 *
 * Atom rather than RSS 2.0: dates are RFC 3339 rather than RFC 822, which is
 * the same format lib/guides.ts already stores, and every element is namespaced
 * so there is no ambiguity about what a reader is looking at.
 *
 * Danish only, deliberately. A feed carrying both languages would deliver every
 * article twice to every subscriber, and there is no way for a reader to say
 * which of the two they want. If the English section ever earns its own
 * audience it gets its own feed at its own address.
 *
 * Only the articles: these are the pages with a real publication date and a
 * real author. The commercial pages have neither and would be noise in a
 * reader.
 */

/** Escape the five characters that cannot appear literally in XML text. */
const xml = (value: string) =>
  value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");

/** A date-only string as the instant Atom requires. */
const stamp = (day: string) => `${day}T00:00:00Z`;

export async function GET() {
  const team = await getTeam();
  const self = `${SITE_ORIGIN}/vejledninger/feed.xml`;
  const index = `${SITE_ORIGIN}${localePath("/vejledninger", "da")}`;

  /* Every page under /vejledninger, the articles and the practical guides
     (6 December 2026): the feed is titled "Artikler og guides" and carried
     the fifteen articles only, so the eight guides never reached a reader or
     an aggregator. A guide's author is Kestro, as its schema says. */
  const items = [
    ...guides.map((guide) => ({
      slug: guide.slug,
      title: guide.title.da,
      updated: guide.updated,
      published: guide.published ?? guide.updated,
      author: teamMember(guide.author, team).name,
      summary: guide.metaDescription.da,
    })),
    ...practicalGuides.map((guide) => ({
      slug: guide.slug,
      title: guide.title.da,
      updated: practicalDates(guide).modified,
      published: practicalDates(guide).published,
      author: company.name,
      summary: guide.metaDescription.da,
    })),
  ];

  /* The feed's own timestamp is the newest entry's, not the build's. A feed
     that changes its updated stamp on every deploy tells every aggregator that
     everything is new, every time. */
  const newest = items.reduce(
    (latest, item) => (item.updated > latest ? item.updated : latest),
    items[0].updated,
  );

  const entries = items
    .slice()
    .sort((a, b) => (a.updated < b.updated ? 1 : -1))
    .map((item) => {
      const url = `${SITE_ORIGIN}${localePath(`/vejledninger/${item.slug}`, "da")}`;
      return `  <entry>
    <title>${xml(item.title)}</title>
    <link rel="alternate" type="text/html" href="${xml(url)}"/>
    <id>${xml(url)}</id>
    <updated>${stamp(item.updated)}</updated>
    <published>${stamp(item.published)}</published>
    <author><name>${xml(item.author)}</name></author>
    <summary type="text">${xml(item.summary)}</summary>
  </entry>`;
    })
    .join("\n");

  const body = `<?xml version="1.0" encoding="utf-8"?>
<feed xmlns="http://www.w3.org/2005/Atom" xml:lang="da">
  <title>Artikler og guides – ${xml(company.name)}</title>
  <subtitle>Viden om køb, priser, RAM, SSD, Windows og opgradering af computere.</subtitle>
  <link rel="self" type="application/atom+xml" href="${xml(self)}"/>
  <link rel="alternate" type="text/html" href="${xml(index)}"/>
  <id>${xml(index)}</id>
  <updated>${stamp(newest)}</updated>
  <rights>© ${new Date(stamp(newest)).getUTCFullYear()} ${xml(company.name)}</rights>
${entries}
</feed>
`;

  return new Response(body, {
    headers: {
      "content-type": "application/atom+xml; charset=utf-8",
      "cache-control": "public, max-age=3600",
    },
  });
}
