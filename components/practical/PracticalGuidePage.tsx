import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Info } from "lucide-react";
import Container from "@/components/Container";
import Breadcrumbs from "@/components/Breadcrumbs";
import PageSchema from "@/components/PageSchema";
import SourceList from "@/components/SourceList";
import { buttonClass } from "@/components/Button";
import { htmlLang, localePath, metaFor, type Lang } from "@/lib/i18n";
import { SITE_ORIGIN } from "@/lib/site";
import { citationSchema } from "@/lib/sources";
import { practicalDates, type PracticalGuide } from "@/lib/practical-guides";
import { BatteryCapacityTool, RamUsageTool } from "./CapacityTools";
import BrowserCheck from "./BrowserCheck";
import styles from "./practical.module.css";

/* A key combination ("Windows + R") or a command ("perfmon /rel") stays on
   one line. The words are unchanged, so search and the page's markup read
   the same text. */
const KEYS = /(\S+(?: \+ \S+)+|perfmon \/rel)/;
function keepKeys(text: string) {
  return text.split(KEYS).map((part, index) =>
    index % 2 ? (
      <span className={styles.keys} key={index}>
        {part}
      </span>
    ) : (
      part
    ),
  );
}

export function practicalMetadata(guide: PracticalGuide, lang: Lang): Metadata {
  const base = metaFor(`/vejledninger/${guide.slug}`, lang);
  const dates = practicalDates(guide);
  /* No guide has a picture of its own (the AI-generated ones went on 27
     November 2026), so the preview is the site's own share image. */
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
      publishedTime: dates.published,
      modifiedTime: dates.modified,
    },
    twitter: {
      ...base.twitter,
      title: guide.metaTitle[lang],
      description: guide.metaDescription[lang],
    },
  };
}

export default function PracticalGuidePage({ guide, lang }: { guide: PracticalGuide; lang: Lang }) {
  const pageUrl = `${SITE_ORIGIN}${localePath(`/vejledninger/${guide.slug}`, lang)}`;
  const articleId = `${pageUrl}#article`;
  const dates = practicalDates(guide);
  const article = {
    "@context": "https://schema.org",
    "@type": "Article",
    "@id": articleId,
    url: pageUrl,
    headline: guide.title[lang],
    description: guide.metaDescription[lang],
    inLanguage: htmlLang[lang],
    datePublished: dates.published,
    dateModified: dates.modified,
    /* The site's one Organization node (app/[lang]/layout.tsx), by reference
       as every other page's schema names it: a second, bare Kestro here was a
       separate entity with no logo, address or sameAs (6 December 2026). */
    author: { "@id": `${SITE_ORIGIN}/#organization` },
    publisher: { "@id": `${SITE_ORIGIN}/#organization` },
    /* An article claims only a picture the reader can see, and a guide
       shows none: no image in its markup. The share image is a preview,
       not part of the article. */
    ...(guide.sourceIds.length ? { citation: citationSchema(guide.sourceIds, lang) } : {}),
    mainEntityOfPage: { "@id": pageUrl },
  };
  const hasTool = !!guide.tool || guide.slug === "langsom-computer";
  const c =
    lang === "da"
      ? {
          home: "Viden",
          label: "Praktisk guide til Windows",
          steps: "Sådan gør du",
          tool: "Brug værktøjet",
          browser: "Prøv et browsertjek",
          result: "Hvad betyder det?",
          related: "Dit næste skridt",
          source: "Kilder og dokumentation",
          stepLink: "Se trinnene",
          inGuide: "I guiden",
          battery: "Beregn batteriets kapacitet",
          ram: "Beregn dit RAM-forbrug",
        }
      : {
          home: "Knowledge",
          label: "A practical Windows guide",
          steps: "Step by step",
          tool: "Use the tool",
          browser: "Try a browser check",
          result: "What does it mean?",
          related: "Your next step",
          source: "Sources and documentation",
          stepLink: "View the steps",
          inGuide: "In this guide",
          battery: "Calculate battery capacity",
          ram: "Calculate memory usage",
        };

  return (
    <>
      <PageSchema
        lang={lang}
        route="/vejledninger/[slug]"
        pagePath={`/vejledninger/${guide.slug}`}
        name={guide.title[lang]}
        description={guide.metaDescription[lang]}
        sources={guide.sourceIds}
        primaryEntityId={articleId}
        contentDates={dates}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(article).replace(/</g, "\\u003c") }}
      />
      <section className={styles.pageHero}>
        <Container>
          <Breadcrumbs
            lang={lang}
            trail={[
              { name: c.home, href: "/vejledninger" },
              { name: guide.title[lang], href: `/vejledninger/${guide.slug}` },
            ]}
          />
          <div className={styles.pageHeroGrid}>
            <div className={styles.pageHeroCopy}>
              <p className="eyebrow text-brand-300">{c.label}</p>
              <h1 className="mt-4 font-display t-h1 font-extrabold tracking-display text-paper">
                {guide.title[lang]}
              </h1>
              <p className={styles.pageIntro}>{keepKeys(guide.intro[lang])}</p>
              <div className={styles.pageActions}>
                <a className={buttonClass("primary")} href={guide.tool ? "#vaerktoej" : "#trin"}>
                  {guide.tool ? c.tool : c.stepLink}
                  <ArrowRight aria-hidden="true" className="h-4 w-4 transition-transform group-hover:translate-x-1" strokeWidth={2} />
                </a>
                {hasTool && (
                  <a
                    href={guide.tool ? "#trin" : "#vaerktoej"}
                    className="text-sm text-brand-200 underline decoration-brand-300/50 underline-offset-4"
                  >
                    {guide.tool ? c.stepLink : c.browser}
                  </a>
                )}
              </div>
            </div>
            {/* The right half carries the guide's outline. Plain text, not
                links: a step title that wraps at 390px would be two-line
                clickable text, and the button beside it already goes to the
                steps. */}
            <div className={`plate ${styles.heroSteps}`}>
              <p id="guide-outline" className={styles.heroStepsLabel}>
                {c.inGuide}
              </p>
              <ol aria-labelledby="guide-outline">
                {guide.steps.map((step, index) => (
                  <li key={step.title.da}>
                    <span aria-hidden="true">{index + 1}</span>
                    {step.title[lang]}
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </Container>
      </section>
      <section className={styles.stepsSection} id="trin" aria-labelledby="steps-title">
        <Container>
          <h2 id="steps-title" className="font-display t-h2 font-bold tracking-display text-paper">
            {c.steps}
          </h2>
          <ol className={`${styles.steps} ${guide.steps.length === 5 ? styles.stepsFive : ""}`}>
            {guide.steps.map((step, index) => (
              <li className={styles.step} key={step.title.da}>
                <span className={styles.stepNumber} aria-hidden="true">
                  {index + 1}
                </span>
                <h3 className="font-display text-lg font-bold leading-snug text-paper">
                  {step.title[lang]}
                </h3>
                <p>{keepKeys(step.body[lang])}</p>
                {step.command && <code>{step.command}</code>}
              </li>
            ))}
          </ol>
        </Container>
      </section>
      {hasTool && (
        <section id="vaerktoej" className={styles.toolSection} aria-labelledby="tool-title">
          <Container>
            <h2
              id="tool-title"
              className={`${styles.toolHeading} font-display t-h2 font-bold tracking-display text-paper`}
            >
              {guide.tool === "battery" ? c.battery : guide.tool === "ram" ? c.ram : c.browser}
            </h2>
            {guide.tool === "battery" && <BatteryCapacityTool lang={lang} />}
            {guide.tool === "ram" && <RamUsageTool lang={lang} />}
            {guide.slug === "langsom-computer" && <BrowserCheck lang={lang} />}
          </Container>
        </section>
      )}
      <section className={styles.resultSection} aria-labelledby="meaning-title">
        <Container>
          <h2
            id="meaning-title"
            className="font-display t-h2 font-bold tracking-display text-paper"
          >
            {c.result}
          </h2>
          <div className={styles.results}>
            {guide.result.map((item) => (
              <div className={`plate ${styles.result}`} key={item.title.da}>
                <h3 className="font-display text-lg font-bold leading-snug text-paper">
                  {item.title[lang]}
                </h3>
                <p>{keepKeys(item.body[lang])}</p>
              </div>
            ))}
          </div>
          {/* What the guide cannot tell, as a footnote under a hairline (the
              same as /kvalitet's): it carries the one safety line on the page
              (a swollen battery). As a panel across the row its words took
              the left half of an empty box (23 December 2026). */}
          <div className={styles.limits}>
            <Info className="mt-0.5 h-5 w-5 flex-none text-paper/85" strokeWidth={2} aria-hidden="true" />
            <p>{keepKeys(guide.limits[lang])}</p>
          </div>
        </Container>
      </section>
      <section className={styles.further}>
        {/* Without sources the next steps have the row to themselves and lie
            across it; they stood in the left quarter of a wide screen with
            the rest of the band empty (5 December 2026). */}
        <Container
          className={`${styles.furtherGrid} ${guide.sourceIds.length > 0 ? "" : styles.furtherSolo}`}
        >
          <div>
            <h2 className="font-display t-h3 font-bold text-paper">{c.related}</h2>
            <ul className={styles.relatedList}>
              {guide.related.map((link) => (
                <li key={link.href}>
                  <Link href={localePath(link.href, lang)}>{link.label[lang]}</Link>
                </li>
              ))}
              <li>
                <Link href={`${localePath("/vejledninger", lang)}#praktiske-guides`}>
                  {lang === "da" ? "Alle praktiske guides" : "All practical guides"}
                </Link>
              </li>
            </ul>
          </div>
          {guide.sourceIds.length > 0 && (
            <div>
              <h2 className="font-display t-h3 font-bold text-paper">{c.source}</h2>
              <SourceList lang={lang} ids={guide.sourceIds} className="mt-5" compact quietHeading />
            </div>
          )}
        </Container>
      </section>
    </>
  );
}
