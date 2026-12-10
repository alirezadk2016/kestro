"use client";

import type { CatalogueEntry } from "@/lib/catalogue-types";
import type { Lang } from "@/lib/i18n";
import { FILL_GRID, fillSpan } from "@/lib/fill-spans";
import CatalogueListingItem from "./CatalogueListingItem";

/*
 * A model page's related models, as the catalogue's own cards (10 December
 * 2026: they were its list rows, from when the list was the catalogue's
 * first view; the catalogue opens on the cards now, so a model looks here
 * as it did a click ago). Spans from lib/fill-spans, so no card stands alone
 * in a last row.
 *
 * The page ended on three of the old dark cards (with the dark "K" frame for
 * a model without a photo) while the catalogue a buyer arrived from now shows
 * the same models as light rows with the brand in the empty frame. One model
 * looked two ways a click apart. These are the catalogue's cards, without
 * the compare boxes: comparing belongs to the catalogue, where the tray is.
 */
const noop = () => {};

export default function RelatedModelRows({
  entries,
  lang,
}: {
  entries: CatalogueEntry[];
  lang: Lang;
}) {
  return (
    /* On a phone a shelf that scrolls sideways, the next card showing at the
       edge (as the articles' shelf does): four cards stacked were 1,400px of
       page. From md the filled grid. Relative, so the cards' screen-reader
       text (absolute) is held inside the shelf: without it each sat at the
       right of its card's place and widened the page by 800px. */
    <ul
      className={`relative -mx-4 mt-6 flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 pb-2 [scrollbar-width:thin] md:mx-0 md:overflow-visible md:px-0 md:pb-0 ${FILL_GRID}`}
      data-related-models
    >
      {entries.map((entry, index) => (
        <CatalogueListingItem
          key={entry.id}
          entry={entry}
          lang={lang}
          mode="models"
          view="grid"
          className={`w-[84%] shrink-0 snap-start md:w-auto ${fillSpan(index, entries.length)}`}
          ready
          selected={false}
          selectionFull={false}
          canCompare={false}
          priority={false}
          onCompare={noop}
        />
      ))}
    </ul>
  );
}
