import { FILL_GRID, fillSpan } from "@/lib/fill-spans";
import type { Metadata } from "next";
import PracticalGuidePage, { practicalMetadata } from "@/components/practical/PracticalGuidePage";
import { practicalGuides, getPracticalGuide } from "@/lib/practical-guides";
import { notFound } from "next/navigation";
import Link from "next/link";
import { Check, ExternalLink } from "lucide-react";
import Container from "@/components/Container";
import Breadcrumbs from "@/components/Breadcrumbs";
import Faq from "@/components/Faq";
import ArticleToc from "@/components/ArticleToc";
import AuthorByline from "@/components/AuthorByline";
import Image from "next/image";
import { guidePhoto } from "@/lib/guide-photos";
import { guides, getGuide, getCluster } from "@/lib/guides";
import { teamMember } from "@/lib/company";
import { getTeam } from "@/lib/team";
import { localePath, metaFor, langs, htmlLang, type Lang } from "@/lib/i18n";
import { SITE_ORIGIN } from "@/lib/site";
import PageSchema from "@/components/PageSchema";
import { buttonClass } from "@/components/Button";

/*
 * No dynamicParams override here, and that is the point.
 *
 * This segment used to set it to true so that an unknown slug reached the page
 * and the notFound() below could answer with the site's own 404 instead of
 * Next's built-in one. The premise was right and the mechanism does not work:
 * in Next 15.5.25 and 15.5.26 a notFound() thrown while rendering emits the boundary into
 * the streaming payload and never into the HTML, so the reply was a blank
 * document with a 404 on it. See the note in app/[lang]/layout.tsx for the
 * measurement and the three-file reproduction.
 *
 * Inheriting `dynamicParams = false` from that layout instead means an unknown
 * slug is refused by the router, which serves the prerendered app/not-found.tsx
 * — the same panel, complete in the first byte. generateStaticParams below
 * enumerates every real slug, so nothing that exists is refused.
 *
 * The notFound() calls in this file stay as the guard for a slug that is
 * enumerated but whose data has gone missing.
 */

export const dynamicParams = false;

export function generateStaticParams() {
  return langs.flatMap((lang) =>
    [...guides, ...practicalGuides].map((guide) => ({ lang, slug: guide.slug })),
  );
}

const copy = {
  da: {
    breadcrumb: "Viden",
    photoBy: "Foto:",
    readingSuffix: "min. læsning",
    updated: "Opdateret",
    forWhom: "Til",
    closingTitle: "Hjælp fra Kestro",
    next: "Videre herfra",
    sources: "Kilder",
    more: "Flere fra Viden",
    faq: "Spørgsmål om det her",
    contact: "Skriv til os",
  },
  en: {
    breadcrumb: "Knowledge",
    photoBy: "Photo:",
    readingSuffix: "min read",
    updated: "Updated",
    forWhom: "For",
    closingTitle: "Help from Kestro",
    next: "Where to go next",
    sources: "Sources",
    more: "More from Knowledge",
    faq: "Questions about this",
    contact: "Write to us",
  },
} satisfies Record<Lang, Record<string, string>>;

export async function generateMetadata(props: {
  params: Promise<{ lang: Lang; slug: string }>;
}): Promise<Metadata> {
  const params = await props.params;
  const practical = getPracticalGuide(params.slug);
  if (practical) return practicalMetadata(practical, params.lang);
  const guide = getGuide(params.slug);
  if (!guide) return {};
  const lang = params.lang;
  const base = metaFor(`/vejledninger/${guide.slug}`, lang);
  const photo = guidePhoto(guide.slug);
  const images = photo
    ? [
        {
          url: `${SITE_ORIGIN}${photo.src}`,
          width: photo.width,
          height: photo.height,
          type: photo.type,
          alt: photo.alt[lang],
        },
      ]
    : base.openGraph.images;

  return {
    title: guide.metaTitle[lang],
    description: guide.metaDescription[lang],
    ...base,
    robots: { index: true, follow: true, "max-image-preview": "large" },
    openGraph: {
      ...base.openGraph,
      type: "article",
      title: guide.metaTitle[lang],
      description: guide.metaDescription[lang],
      publishedTime: guide.published ?? guide.updated,
      modifiedTime: guide.updated,
      section: getCluster(guide.cluster).name[lang],
      authors: [`${SITE_ORIGIN}${localePath("/om-os", lang)}#${guide.author}`],
      images,
    },
    twitter: {
      ...base.twitter,
      title: guide.metaTitle[lang],
      description: guide.metaDescription[lang],
      images,
    },
  };
}

export default async function GuidePage(props: { params: Promise<{ lang: Lang; slug: string }> }) {
  const params = await props.params;
  const { lang } = params;
  const c = copy[lang];
  const practical = getPracticalGuide(params.slug);
  if (practical) return <PracticalGuidePage guide={practical} lang={lang} />;
  const guide = getGuide(params.slug);
  if (!guide) notFound();

  /*
   * The next three guides, wrapping around the list.
   *
   * This used to be the first three that were not this one, which quietly
   * meant only the first four guides in the array were ever linked: adding a
   * seventh guide dropped samle-din-egen-pc from every "more guides" block and
   * took it under three inbound links, breaking step 3's rule 1. Rotating
   * gives every guide exactly three inbound links from this block however many
   * guides there are, and it stays deterministic, which a prerendered page
   * needs.
   */
  const index = guides.findIndex((g) => g.slug === guide.slug);
  const others = [1, 2, 3]
    .map((offset) => guides[(index + offset) % guides.length])
    .filter((g) => g.slug !== guide.slug);

  const cluster = getCluster(guide.cluster);
  /* Same-cluster neighbours, shown separately from the rotation above. The
     rotation is what guarantees every article three inbound links whatever the
     cluster sizes are; this block is the topical signal on top of it. Anything
     already in the rotation is dropped so the two lists never repeat. */
  const inCluster = guides.filter(
    (g) =>
      g.cluster === guide.cluster &&
      g.slug !== guide.slug &&
      !others.some((other) => other.slug === g.slug),
  );
  /* One reading list: the topic's own guides first, then the rotation. */
  const further = [...inCluster, ...others];

  /* One id per section, from the Danish heading so the two languages share an
     anchor and a link into the article survives a language switch. */
  const sectionId = (headingDa: string) =>
    headingDa
      .toLowerCase()
      .replace(/[æå]/g, "a")
      .replace(/ø/g, "o")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 48);

  const toc = guide.sections.map((section) => ({
    id: sectionId(section.heading.da),
    label: section.heading,
  }));

  const author = teamMember(guide.author, await getTeam());
  const pagePath = `/vejledninger/${guide.slug}`;
  const pageUrl = `${SITE_ORIGIN}${localePath(pagePath, lang)}`;
  const articleId = `${pageUrl}#article`;
  const photo = guidePhoto(guide.slug);

  /* Article schema so the guide can win a rich result rather than a bare link. */
  const articleJsonLd = {
    "@context": "https://schema.org",
    "@type": "Article",
    "@id": articleId,
    headline: guide.title[lang],
    description: guide.metaDescription[lang],
    inLanguage: htmlLang[lang],
    dateModified: guide.updated,
    datePublished: guide.published ?? guide.updated,
    /* The same photograph the reader sees, with its licence where it has
       one; an article without a photograph names no image. */
    ...(photo
      ? {
          image: {
            "@type": "ImageObject",
            url: `${SITE_ORIGIN}${photo.src}`,
            width: photo.width,
            height: photo.height,
            caption: photo.alt[lang],
            ...(photo.credit
              ? {
                  creditText: photo.credit.author,
                  license: photo.credit.licenceUrl,
                  acquireLicensePage: photo.credit.source,
                }
              : {}),
          },
        }
      : {}),
    url: pageUrl,
    isPartOf: { "@id": `${SITE_ORIGIN}${localePath("/vejledninger", lang)}#webpage` },
    /* A named person with a real role, from lib/company.ts. Organization said
       nothing a reader or a search engine could weigh. */
    author: {
      "@type": "Person",
      /* An @id, so the same person on eight articles is one entity rather
         than eight people who happen to share a name. The fragment is the
         team member's own anchor on /om-os, which is a page that actually
         exists and describes them — the id resolves to something. */
      "@id": `${SITE_ORIGIN}${localePath("/om-os", lang)}#${author.id}`,
      name: author.name,
      jobTitle: author.role[lang],
      url: `${SITE_ORIGIN}${localePath("/om-os", lang)}#${author.id}`,
      worksFor: { "@id": `${SITE_ORIGIN}/#organization` },
    },
    articleSection: cluster.name[lang],
    /* The same node the site-wide Organization block defines, by reference
       rather than by repeating a bare name. Without the @id these were two
       unrelated organisations that both happened to be called Kestro, and
       none of what the real one carries — sameAs, contact, area served —
       reached the article. */
    publisher: { "@id": `${SITE_ORIGIN}/#organization` },
    mainEntityOfPage: {
      "@type": "WebPage",
      "@id": `${pageUrl}#webpage`,
    },
  };

  return (
    <>
      <PageSchema
        lang={lang}
        route="/vejledninger/[slug]"
        pagePath={pagePath}
        name={guide.title[lang]}
        description={guide.metaDescription[lang]}
        primaryEntityId={articleId}
        contentDates={{ published: guide.published ?? guide.updated, modified: guide.updated }}
      />

      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(articleJsonLd).replace(/</g, "\\u003c"),
        }}
      />

      {/* The title and the answer, and beside them a photograph where the
          article has one of a real machine. Eight have none: a generic laptop
          standing in for RAM, a drive or a repair would only be decoration. */}
      <section className="relative overflow-hidden border-b border-white/10 bg-brand-950 py-10 text-paper sm:py-20">
        <Container className="relative">
          <div className={photo ? "lg:grid lg:grid-cols-12 lg:items-center lg:gap-14" : undefined}>
            {/* No glass card on a phone (round 7): it was drawn for a title over
                artwork, and articles have had no artwork behind their title
                since 28 November 2026. It was the one page whose h1 sat in a
                box, 40px narrower than every other title. */}
            <div className={`relative z-10 lg:col-span-7 ${photo ? "max-w-3xl" : ""}`}>
              <Breadcrumbs
                lang={lang}
                trail={[
                  { name: c.breadcrumb, href: "/vejledninger" },
                  { name: guide.title[lang], href: `/vejledninger/${guide.slug}` },
                ]}
              />

              {/* Without a photograph the title and the answer share the
                  row from lg, the heading left and the answer right, as on
                  the other interior pages: one 768px column left the right
                  half of the hero empty on a wide screen. */}
              <div className={photo ? undefined : "lg:grid lg:grid-cols-2 lg:gap-12"}>
                <div>
                  <p className="mt-6">
                    <Link
                      href={`${localePath("/vejledninger", lang)}#${cluster.anchor}`}
                      /* No mark at this size: the drawing is a technical diagram and
                   it turns to mud below about 40px. The large one behind the
                   heading already says which cluster this is. */
                      className="inline-flex min-h-[44px] items-center gap-2 eyebrow text-brand-300 transition hover:text-paper"
                    >
                      {cluster.name[lang]}
                    </Link>
                  </p>

                  <h1 className="mt-3 text-balance font-display t-h1 font-extrabold tracking-display text-paper">
                    {guide.title[lang]}
                  </h1>
                </div>
                <div className={photo ? undefined : "lg:pt-[4.25rem]"}>
                  {/* The answer, before the scroll. Someone who reads only this
                should still have got what they came for. */}
                  <p className="mt-6 text-base leading-[1.65] text-paper/85 sm:text-lg sm:leading-[1.65]">
                    {guide.tldr[lang]}
                  </p>

                  <AuthorByline
                    authorId={guide.author}
                    updated={guide.updated}
                    readingMinutes={guide.readingMinutes}
                    lang={lang}
                  />
                </div>
              </div>
            </div>
            {/* A photograph of a real machine, framed on white because that is
              what most of them were taken on, and after the answer on a
              phone: the words first, the picture under them. */}
            {photo && (
              <figure className="mt-10 max-w-xl lg:col-span-5 lg:mt-0 lg:max-w-none">
                <div className="guide-photo aspect-[4/3] overflow-hidden rounded-2xl bg-white p-4 sm:p-6">
                  <Image
                    src={photo.src}
                    alt={photo.alt[lang]}
                    width={photo.width}
                    height={photo.height}
                    quality={85}
                    priority
                    fetchPriority="high"
                    sizes="(min-width: 1024px) 34vw, (min-width: 640px) 576px, 100vw"
                    className="h-full w-full object-contain"
                  />
                </div>
                <figcaption className="mt-2 flex flex-wrap items-center gap-x-4 text-sm leading-6 text-paper/75">
                  <span className="py-2.5">{photo.caption[lang]}</span>
                  {photo.credit && (
                    <>
                      <a
                        href={photo.credit.source}
                        className="inline-flex min-h-[44px] items-center text-brand-300 underline underline-offset-4 hover:text-paper"
                      >
                        {c.photoBy} {photo.credit.author} ↗
                      </a>
                      <a
                        href={photo.credit.licenceUrl}
                        rel="license"
                        className="inline-flex min-h-[44px] items-center underline underline-offset-4 hover:text-paper"
                      >
                        {photo.credit.licence}
                      </a>
                    </>
                  )}
                </figcaption>
              </figure>
            )}
          </div>
        </Container>
      </section>

      <section className="py-10 sm:py-20">
        <Container>
          {/*
           * The article and its contents side by side from lg.
           *
           * The contents list sat in the hero, and the article below it was a
           * 768px column with the right half of a wide screen empty for the
           * whole length of the page. Now the list stands in that half and
           * stays in view while the article scrolls, which is what a contents
           * list is for on a page this long. It is one element: first in the
           * markup, so a phone gets it at the top of the article, and moved
           * to the right column by order on a wide screen.
           */}
          {/* On the header's own column lines (9 December 2026): with a photo
              the header is seven and five columns, without one two halves, and
              the contents list starts where the photo or the lead starts. On
              eight and four it began on a line of its own, 140px right of the
              photo's edge at 1920. */}
          <div className={`lg:grid lg:grid-cols-12 ${photo ? "lg:gap-14" : "lg:gap-12"}`}>
            <aside className={`lg:order-2 ${photo ? "lg:col-span-5" : "lg:col-span-6"}`}>
              <div className="mb-10 lg:sticky lg:top-28 lg:mb-0">
                <ArticleToc items={toc} lang={lang} className="" />
              </div>
            </aside>
            <div className={`max-w-3xl lg:order-1 ${photo ? "lg:col-span-7" : "lg:col-span-6"}`}>
              {/* 40px under the intro before the first section's hairline. The
                  margin was a first:mt-10 on the section, which is never the
                  first child (this paragraph is), so the line ran along the
                  intro's descenders (5 December 2026). */}
              <p className="mb-10 text-base leading-[1.65] sm:text-lg sm:leading-[1.65] text-paper/75">
                {guide.intro[lang]}
              </p>

              {guide.sections.map((section) => (
                <div
                  key={section.heading.da}
                  id={sectionId(section.heading.da)}
                  className="scroll-mt-24 border-t border-white/10 py-8"
                >
                  <h2 className="text-balance font-display t-h2 font-extrabold tracking-display text-paper">
                    {section.heading[lang]}
                  </h2>

                  {section.body.map((paragraph) => (
                    <p
                      key={paragraph.da}
                      className="mt-4 text-base leading-[1.75] sm:leading-[1.75] text-paper/75"
                    >
                      {paragraph[lang]}
                    </p>
                  ))}

                  {section.table && (
                    /* One table, two layouts. On a wide screen it is a table.
                       On a phone each row stacks, its header on top and every
                       cell under the name of its column: at 390px the table
                       was 544px in a box that scrolled sideways with no sign
                       that it did, and the column cut off was the answer.
                       The roles are explicit because Safari drops a table's
                       semantics once its display changes. */
                    <div className="mt-6 sm:overflow-x-auto">
                      <table
                        role="table"
                        className="w-full border-collapse text-left text-sm sm:min-w-[34rem]"
                      >
                        <caption className="sr-only">{section.table.caption[lang]}</caption>
                        <thead className="max-sm:sr-only">
                          <tr role="row" className="border-b border-white/20">
                            {section.table.head.map((cell) =>
                              /* An empty corner above the row labels is a
                                 cell, not a header: a header with no words
                                 is announced as nothing (axe
                                 empty-table-header). */
                              cell[lang] ? (
                                <th
                                  key={cell.da}
                                  role="columnheader"
                                  scope="col"
                                  className="py-3 pr-5 align-bottom font-display text-sm font-bold text-paper last:pr-0"
                                >
                                  {cell[lang]}
                                </th>
                              ) : (
                                <td key="corner" role="cell" className="py-3 pr-5" />
                              ),
                            )}
                          </tr>
                        </thead>
                        <tbody className="max-sm:block max-sm:border-t max-sm:border-white/20">
                          {section.table.rows.map((row) => (
                            <tr
                              key={row[0].da}
                              role="row"
                              /* last:border-b-0: the section's own hairline
                                 follows 32px below, and two rules stood
                                 there (23 December 2026). */
                              className="border-b border-white/10 align-top last:border-b-0 max-sm:block max-sm:py-4"
                            >
                              <th
                                role="rowheader"
                                scope="row"
                                className="py-4 pr-5 font-semibold leading-6 text-paper/85 max-sm:block max-sm:p-0 max-sm:pb-2 max-sm:text-paper"
                              >
                                {row[0][lang]}
                              </th>
                              {row.slice(1).map((cell, i) => (
                                <td
                                  key={cell.da}
                                  role="cell"
                                  data-label={section.table?.head[i + 1]?.[lang] ?? ""}
                                  className="py-4 pr-5 leading-6 text-paper/75 last:pr-0 max-sm:grid max-sm:grid-cols-[6.5rem_1fr] max-sm:gap-x-3 max-sm:py-1 max-sm:pr-0 max-sm:before:font-medium max-sm:before:text-paper/65 max-sm:before:content-[attr(data-label)]"
                                >
                                  {cell[lang]}
                                </td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}

                  {section.list && (
                    <ul className="mt-6 space-y-3.5">
                      {section.list.map((item) => (
                        <li key={item.da} className="flex gap-3 text-base leading-7 text-paper/75">
                          <Check
                            aria-hidden="true"
                            className="mt-1.5 h-4 w-4 flex-none text-brand-300"
                            strokeWidth={2}
                          />
                          {item[lang]}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              ))}

              <div className="plate mt-6 p-6 sm:p-8">
                <h2 className="font-display t-h3 font-bold tracking-tight text-paper">
                  {c.closingTitle}
                </h2>
                <p className="mt-3 text-base leading-[1.75] sm:leading-[1.75] text-paper/75">
                  {guide.closing[lang]}
                </p>
                <Link
                  href={localePath("/kontakt", lang)}
                  className={`${buttonClass("primary")} mt-6`}
                >
                  {c.contact}
                </Link>
              </div>

              {/* Where the claims can be checked. An outbound link to the body
                that actually decides a date is not leaked authority; it is the
                difference between a page that asserts and a page that cites. */}
              {guide.sources && guide.sources.length > 0 && (
                <div className="mt-10 border-t border-white/15 pt-8">
                  <p className="eyebrow text-brand-300">{c.sources}</p>
                  <ul className="mt-4 space-y-2">
                    {guide.sources.map((source) => (
                      <li key={source.href.da}>
                        <a
                          href={source.href[lang]}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex min-h-[44px] items-center gap-2 text-sm font-semibold text-brand-300 transition hover:text-paper"
                        >
                          {source.label[lang]}
                          <ExternalLink
                            className="h-3.5 w-3.5"
                            strokeWidth={2}
                            aria-hidden="true"
                          />
                        </a>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* The page that resolves what the guide raised. A guide that
                answers a question and then stops leaves the reader to find the
                commercial page on their own. */}
              {guide.related.length > 0 && (
                <div className="mt-10 border-t border-white/15 pt-8">
                  <p className="text-[13px] font-semibold leading-5 text-paper">{c.next}</p>
                  <ul className="mt-5 flex flex-wrap gap-2">
                    {guide.related.map((link) => (
                      <li key={link.href}>
                        <Link
                          href={localePath(link.href, lang)}
                          className="plate-sm inline-flex min-h-[44px] items-center gap-2 rounded-full px-5 text-sm font-semibold text-paper/85 transition hover:text-paper"
                        >
                          {link.label[lang]}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </div>
        </Container>
      </section>

      {guide.faqs && guide.faqs.length > 0 && (
        <div className="border-t border-white/10">
          <Faq lang={lang} items={guide.faqs} title={{ da: copy.da.faq, en: copy.en.faq }} />
        </div>
      )}

      {/* One shelf of further reading: this topic's other guides first, then
          three from elsewhere in Viden. They were two sections — "Mere om
          <emne>" as a list, then "Flere fra Viden" as hairline rows — each
          with its own heading, one after the other. */}
      {further.length > 0 && (
        <section className="border-t border-white/10 bg-ink-900 py-10 sm:py-20">
          <Container>
            <h2 className="font-display t-h3 font-bold tracking-tight text-paper">{c.more}</h2>
            {/* Every row full: four, five and seven guides in three columns
                left one or two alone in the last row (lib/fill-spans.ts). */}
            <ul className={`rail mt-6 ${FILL_GRID}`}>
              {further.map((other, index) => (
                <li key={other.slug} className={fillSpan(index, further.length)}>
                  <Link
                    href={localePath(`/vejledninger/${other.slug}`, lang)}
                    className="plate plate-lift group flex h-full flex-col p-5"
                  >
                    {other.cluster === guide.cluster && (
                      <span className="label text-brand-300">{cluster.name[lang]}</span>
                    )}
                    <span className="mt-1.5 font-display text-base font-bold tracking-tight text-paper transition-colors group-hover:text-brand-300">
                      {other.title[lang]}
                    </span>
                    <span className="mt-1.5 text-sm leading-6 text-paper/75">
                      {other.summary[lang]}
                    </span>
                    <span className="flex-1" />
                    <span className="mt-4 text-sm tabular-nums text-paper/65">
                      {other.readingMinutes} min.
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </Container>
        </section>
      )}

      {/* No closing band on a guide. The article already ends on its own
          offer of help ("Hjælp fra Kestro"), in context,
          and a second, generic one after the reading list said it again. */}
    </>
  );
}
