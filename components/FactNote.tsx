import { ChevronDown } from "lucide-react";
import Container from "./Container";
import SourceList from "./SourceList";
import { sourceList, type SourceId } from "@/lib/sources";
import type { Lang } from "@/lib/i18n";
import { tie } from "@/lib/typography";

/*
 * The outside facts a page leans on, stated and attributed.
 *
 * A page that says "Windows 10 is end of life" or "there are rules about
 * spare parts" is asking a buyer to act on something it has not shown. This
 * puts the underlying fact on the page in the words its source uses, names the
 * publisher, and links to the primary document — so a reader can check it and
 * a language model summarising the page has something checkable to quote
 * rather than an assertion to repeat.
 *
 * One line until it is opened. It was a full section with a display heading,
 * a plate per fact and a second list of the same sources — 400 to 1,550px at
 * the foot of fifteen pages, and the same Windows dates on seven of them. A
 * reader who wants the evidence taps "Kilder" and gets all of it; a reader who
 * does not, passes a single line with the publishers' names on it. The facts,
 * the links and the dates stay in the document either way, which is what a
 * crawler and an answer engine read. Pages cite only sources their own text
 * relies on (CLAUDE.md), so the line is short.
 */
const copy = {
  da: { label: "Kilder", title: "Hvad kilderne siger" },
  en: { label: "Sources", title: "What the sources say" },
} satisfies Record<Lang, Record<string, string>>;

export default function FactNote({
  lang,
  ids,
  spacing = "py-8 sm:py-10",
}: {
  lang: Lang;
  ids: readonly SourceId[];
  /** The band's padding. The front page closes its process on the same
      navy and sets the line between equal air instead (round 29). */
  spacing?: string;
}) {
  if (!ids.length) return null;
  const c = copy[lang];
  const items = sourceList(ids);
  const publishers = [...new Set(items.map((s) => s.publisher.replace(/\s*\(.*\)$/, "")))];

  /*
   * A closed panel of its own, with air round it (9 December 2026). It was a
   * 56px sliver with a hairline on top, squeezed between the light FAQ and the
   * closing band, and on every page it read as a seam between two sections
   * rather than as something to open. Now it is a plate the size of a FAQ row,
   * the label at reading size, and the opened facts are rows inside it, not
   * plates inside a plate.
   */
  return (
    <section className={`bg-brand-950 ${spacing}`}>
      <Container>
        {/* Closed, the width of what it says (round 40, 28 December 2026):
            a full-width plate with a short label at one end and a chevron
            1,100px away at the other read as an empty bar left between two
            sections. Open, it takes the width its facts need. */}
        <details className="plate group w-full sm:w-fit sm:min-w-[24rem] sm:max-w-full open:sm:w-full">
          <summary className="flex min-h-[60px] cursor-pointer list-none items-center gap-3 rounded-xl px-5 py-3 sm:px-6 [&::-webkit-details-marker]:hidden">
            <h2 className="flex-none text-sm font-semibold text-paper">
              <span className="sr-only">{c.title}: </span>
              {c.label}
            </h2>
            <span aria-hidden="true" className="h-4 w-px flex-none bg-white/15" />
            <span className="min-w-0 truncate text-sm text-paper/65">
              {new Intl.ListFormat(lang === "da" ? "da" : "en-GB", { type: "conjunction" }).format(
                publishers,
              )}
            </span>
            <ChevronDown
              aria-hidden="true"
              className="ml-auto h-4 w-4 flex-none text-paper/65 transition-transform duration-200 group-open:rotate-180 sm:ml-6 sm:group-open:ml-auto"
              strokeWidth={2}
            />
          </summary>
          <div className="grid grid-cols-1 gap-8 border-t border-white/10 px-5 pb-8 pt-6 sm:px-6 lg:grid-cols-12 lg:gap-12">
            <ul className="divide-y divide-white/10 lg:col-span-7">
              {items.map((source) => (
                <li key={source.id} className="py-4 first:pt-0 last:pb-0">
                  <p className="text-sm leading-[1.6] text-paper/75">{tie(source.claim[lang])}</p>
                  <p className="mt-1 text-[13px] leading-[1.45] text-paper/65">
                    {source.publisher}
                    {source.published ? `, ${source.published}` : ""}
                  </p>
                </li>
              ))}
            </ul>
            <div className="lg:col-span-5">
              <SourceList lang={lang} ids={ids} compact quietHeading />
            </div>
          </div>
        </details>
      </Container>
    </section>
  );
}
