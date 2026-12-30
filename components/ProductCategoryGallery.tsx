import Link from "next/link";
import { ChevronDown, ArrowRight } from "lucide-react";

import { directoryCategories } from "@/lib/categories";
import { categoryApplications, categoryMedia } from "@/lib/category-media";
import { localePath, type Lang } from "@/lib/i18n";
import { licenceLabel } from "@/lib/credits";
import { getModelsForCategory } from "@/lib/models";
import CategoryArtwork from "./CategoryArtwork";
import styles from "./ProductCategoryGallery.module.css";

/*
 * The products hub's directory: five equipment types in one compact row.
 *
 * It was seven equal tiles; two of them, tablets and smartphones, had no
 * model and no picture, and the owner asked for them to go (2026-11-14).
 * Their pages stay, linked once from the note under the row (12 December
 * 2026; until then from the footer of every page, which spent a sitewide
 * link on two categories with no models).
 *
 * For one evening laptops led as a large card beside a 2x2 grid. At 1920 the
 * grid ran past the screen and the owner found it too big and ugly
 * (2026-11-15). Now every type gets the same small card, laptops first, and
 * the whole directory fits in the first screen at 1440 and 1920. Each card
 * gives the same four things: name, what sets it apart, brands, model count.
 * The count is a fact from lib/models, not a stock level.
 *
 * The photo/drawing label is said once, in the note under the row. Photos
 * multiply into the same pale well as the drawings, so the row reads as one
 * set.
 */
function count(n: number, da: boolean) {
  return da ? `${n} ${n === 1 ? "model" : "modeller"}` : `${n} ${n === 1 ? "model" : "models"}`;
}

/** "Lenovo, HP og Dell", most models first. */
function brandsOf(slug: string, da: boolean) {
  const tally = new Map<string, number>();
  for (const model of getModelsForCategory(slug))
    tally.set(model.brand, (tally.get(model.brand) ?? 0) + 1);
  const names = [...tally.entries()].sort((a, b) => b[1] - a[1]).map(([brand]) => brand);
  return new Intl.ListFormat(da ? "da" : "en-GB", { type: "conjunction" }).format(names);
}

/* The span of card `index` of `count` in the six sm tracks. Thirds; when
   they do not come out even, the first row or two are halves, so the
   larger cards lead (the first category is the main one) and no card is
   left over at the end. Every picture stays 4:3, so a row of halves is
   simply taller than a row of thirds (product-browsing.mjs holds the
   ratio). */
function smSpan(index: number, count: number): string {
  if (count === 1) return "sm:col-span-6";
  const rem = count % 3;
  const halves = rem === 0 ? 0 : rem === 2 ? 2 : 4;
  return index < halves ? "sm:col-span-3" : "sm:col-span-2";
}

export default function ProductCategoryGallery({ lang }: { lang: Lang }) {
  const da = lang === "da";
  const credits = Object.values(categoryMedia).flatMap((media) =>
    media.credit ? [media.credit] : [],
  );
  const shown = directoryCategories;

  return (
    <section
      id="product-categories"
      aria-labelledby="product-categories-heading"
      className="mt-7 sm:mt-10"
    >
      <h2 id="product-categories-heading" className="t-h2 font-display font-extrabold text-paper">
        {da ? "Vælg udstyrstype" : "Choose your equipment"}
      </h2>
      {/* Six tracks from sm, so a last row of two shares the width (three
          cards of two tracks, then two of three): in three columns, five
          categories left a hole beside the last two from 640 to 1023
          (23 December 2026). */}
      <ul className="mt-5 grid grid-cols-1 gap-2 sm:grid-cols-6 sm:gap-4 lg:grid-cols-5">
        {shown.map((category, index) => {
          const models = getModelsForCategory(category.slug).length;
          /* The category is named "…og tilbehør", but its three models are
             docks; a card that promises accessories sends a buyer to a page
             without any. */
          const title =
            category.slug === "dockingstationer"
              ? da
                ? /* A soft hyphen: at 320px the one long word overran its card. */
                  "Docking\u00ADstationer"
                : "Docking stations"
              : category.name[lang];
          return (
            <li
              key={category.slug}
              /* On a phone laptops take the full width, so the 2-column grid
                 below holds the other four without a hole. */
              className={`min-w-0 ${smSpan(index, shown.length)} lg:col-span-1`}
            >
              {/* One white sheet, the surface of the model rows a buyer meets
                  on the next page, with the picture inset in it. The picture
                  sat on a pale well over a navy text panel, and the seam
                  between them made every card read as two parts. Radii are
                  concentric: 12px sheet, 6px padding, 6px well. */}
              {/* Words first in the document, the picture first on screen
                  (order-first). The link takes its name from its content, so
                  it reads "Bærbare computere, Kontor og arbejde på farten,
                  Lenovo, HP og Dell, 59 modeller" and only then the picture's
                  alt. With the picture first in the document, a screen reader
                  said "Referencefoto: åben Lenovo ThinkPad T480 …" before the
                  category on every card; naming the link by aria-labelledby
                  instead left the alt out of its name, which axe reads as a
                  label that does not contain its own content (WCAG 2.5.3). */}
              <Link
                href={localePath(`/produkter/${category.slug}`, lang)}
                className={`${styles.card} sheet group flex h-full flex-col p-1.5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand-300`}
              >
                <div className="flex min-w-0 flex-1 flex-col px-2.5 pb-3 pt-3 sm:px-3.5 sm:pb-4">
                  {/* The reserved lines align a pair of cards; the first card
                      is alone in its row on a phone, so it keeps none. */}
                  <h3
                    id={`category-${category.slug}`}
                    className={`text-balance font-display text-base font-bold leading-snug text-ink-900 ${index === 0 ? "max-sm:!min-h-0" : ""}`}
                  >
                    {title}
                  </h3>
                  <p
                    className={`mt-1 min-h-10 text-pretty text-sm leading-5 text-ink-700 ${index === 0 ? "max-sm:!min-h-0" : ""}`}
                  >
                    {categoryApplications[category.slug][lang]}
                  </p>
                  {/* A business buyer decides by brand first. */}
                  <p className="mt-1 text-xs leading-5 text-ink-600">
                    {brandsOf(category.slug, da)}
                  </p>
                  <span className="mt-auto inline-flex items-center gap-1.5 border-t border-ink-200 pt-3 text-sm font-semibold text-brand-700 transition-colors group-hover:text-brand-600">
                    <span id={`category-${category.slug}-count`} className="tabular-nums">
                      {count(models, da)}
                    </span>
                  <ArrowRight size={14} aria-hidden="true" />
                  </span>
                </div>
                <CategoryArtwork
                  slug={category.slug}
                  lang={lang}
                  priority={index < 3}
                  /* Three are preloaded; only the first is the largest paint
                     on every width, and two "high" requests share the pipe. */
                  fetchPriority={index === 0 ? "high" : undefined}
                  sizes={`(min-width: 1024px) 19vw, (min-width: 640px) ${
                    { "sm:col-span-2": "31vw", "sm:col-span-3": "48vw" }[smSpan(index, shown.length)] ?? "96vw"
                  }, 110px`}
                  className="order-first rounded-md"
                />
              </Link>
            </li>
          );
        })}
      </ul>
      {/* The credit beside the note it belongs to (round 41): at the row's far
          end it stood 900px from the sentence about the pictures at 1920. */}
      <div className="mt-3 flex flex-wrap items-start gap-x-6 text-[13px] leading-5 text-paper/65">
        {/* 14px: two sentences are running text, not a caption, and in
            English they took three lines of 13px on a phone (23 December
            2026, the round 18 rule for small print that grows). */}
        <p className="max-w-2xl pt-3 text-sm leading-6">
          {da
            ? "Bærbaren og docken er referencefotos, de øvrige tegninger. De viser udstyrstypen – ikke lager eller den enkelte enheds stand."
            : "The laptop and the dock are reference photos, the others drawings. They show the type of equipment, not stock or the condition of an individual unit."}
        </p>
        <details data-category-photo-credit className="group">
          {/* The catalogue's credit disclosure, chevron included. */}
          <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 hover:text-paper [&::-webkit-details-marker]:hidden">
            {da ? "Fotokredit" : "Photo credit"}
            <ChevronDown
              size={16}
              aria-hidden="true"
              className="shrink-0 text-brand-300 transition-transform group-open:rotate-180 motion-reduce:transition-none"
            />
          </summary>
          <div className="max-w-lg pb-3">
            {credits.map((credit) => (
              <div key={credit.source}>
                <p>
                  {credit.subject}, {credit.author}
                </p>
                <div className="flex flex-wrap gap-x-4">
                  <a
                    href={credit.source}
                    className="inline-flex min-h-11 items-center text-brand-300 underline underline-offset-4 hover:text-paper"
                  >
                    {da ? "Originalfoto" : "Original photo"}
                  </a>
                  <a
                    href={credit.licenceUrl}
                    rel="license"
                    className="inline-flex min-h-11 items-center underline underline-offset-4 hover:text-paper"
                  >
                    {licenceLabel(credit.licence, lang)}
                  </a>
                </div>
              </div>
            ))}
          </div>
        </details>
      </div>
      {/* Tablets and smartphones are sourced on request and left the menu
          and the footer: said here once, in reading size, not in the
          photo caption above. */}
      <p className="mt-4 text-sm leading-6 text-paper/80">
        {da ? "Vi skaffer også " : "We also source "}
        <Link
          href={localePath("/produkter/tablets", lang)}
          className="font-semibold text-brand-300 underline decoration-brand-400/60 underline-offset-4 hover:text-paper"
        >
          tablets
        </Link>
        {da ? " og " : " and "}
        <Link
          href={localePath("/produkter/smartphones", lang)}
          className="font-semibold text-brand-300 underline decoration-brand-400/60 underline-offset-4 hover:text-paper"
        >
          smartphones
        </Link>
        {da ? " på forespørgsel." : " on request."}
      </p>
    </section>
  );
}
