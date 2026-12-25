"use client";

import { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { Search, X } from "lucide-react";
import { localePath, type Lang } from "@/lib/i18n";

/*
 * A search over the knowledge hub's cards (24 December 2026, the owner
 * asked for the page as a customer, a designer and a developer would want
 * it; a reader with one question had 22 cards over five screens to scan).
 *
 * It filters what the server already rendered: every card carries
 * `data-search` (its title, summary, audience and topic, lower-cased), every
 * group of cards `data-search-group`, and a section that only makes sense
 * whole, such as the topic index, `data-search-hide`. Nothing is fetched and
 * nothing is hidden until the reader types, so without JavaScript the page
 * is the full page it always was.
 */
const copy = {
  da: {
    label: "Søg i artikler og guides",
    placeholder: "Fx batteri, RAM, Windows 10",
    clear: "Ryd søgningen",
    shown: (n: number, total: number) => `${n} af ${total} vises`,
    none: "Ingen artikler eller guides matcher din søgning.",
    ask: "Skriv dit spørgsmål til os",
  },
  en: {
    label: "Search the articles and guides",
    placeholder: "E.g. battery, RAM, Windows 10",
    clear: "Clear the search",
    shown: (n: number, total: number) => `${n} of ${total} shown`,
    none: "No article or guide matches your search.",
    ask: "Send us your question",
  },
} satisfies Record<Lang, Record<string, unknown>>;

/* "å" and "a" match, "Ø" and "ø" match; æ and ø stay themselves. */
const fold = (text: string) =>
  text.toLocaleLowerCase("da").normalize("NFD").replace(/\p{M}/gu, "");

export default function HubSearch({ lang, total }: { lang: Lang; total: number }) {
  const c = copy[lang];
  const id = useId();
  const [query, setQuery] = useState("");
  const [shown, setShown] = useState(total);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const words = fold(query).split(/\s+/).filter(Boolean);
    const cards = document.querySelectorAll<HTMLElement>("[data-search]");
    let count = 0;
    cards.forEach((card) => {
      const text = fold(card.dataset.search ?? "");
      const match = words.every((word) => text.includes(word));
      card.hidden = !match;
      if (match) count += 1;
    });
    document.querySelectorAll<HTMLElement>("[data-search-group]").forEach((group) => {
      group.hidden = words.length > 0 && !group.querySelector("[data-search]:not([hidden])");
    });
    document.querySelectorAll<HTMLElement>("[data-search-hide]").forEach((section) => {
      section.hidden = words.length > 0;
    });
    setShown(count);
  }, [query]);

  /* Leaving the page with a filter on must not leave the cards hidden for
     the router's cached copy of it. */
  useEffect(
    () => () => {
      document
        .querySelectorAll<HTMLElement>("[data-search], [data-search-group], [data-search-hide]")
        .forEach((node) => {
          node.hidden = false;
        });
    },
    [],
  );

  const searching = query.trim().length > 0;

  return (
    <div role="search" className="plate p-5 sm:p-6">
      <label htmlFor={id} className="block text-sm font-semibold text-paper">
        {c.label}
      </label>
      <div className="relative mt-3">
        <Search
          aria-hidden="true"
          className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-paper/65"
          strokeWidth={1.75}
        />
        <input
          ref={input}
          id={id}
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Escape") setQuery("");
          }}
          placeholder={c.placeholder}
          autoComplete="off"
          enterKeyHint="search"
          className={`h-14 w-full rounded-xl border border-white/15 bg-brand-950/70 pl-12 ${query ? "pr-12" : "pr-4"} text-base text-paper placeholder:text-paper/65 focus:border-brand-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-300/40 [&::-webkit-search-cancel-button]:hidden`}
        />
        {searching && (
          <button
            type="button"
            onClick={() => {
              setQuery("");
              input.current?.focus();
            }}
            className="absolute right-1.5 top-1/2 inline-flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-lg text-paper/75 hover:text-paper"
          >
            <X aria-hidden="true" className="h-5 w-5" strokeWidth={1.75} />
            <span className="sr-only">{c.clear}</span>
          </button>
        )}
      </div>
      <p aria-live="polite" className="mt-3 text-[13px] leading-5 tabular-nums text-paper/75 empty:mt-0">
        {searching &&
          (shown > 0 ? (
            c.shown(shown, total)
          ) : (
            <>
              {c.none}{" "}
              <Link
                href={localePath("/kontakt", lang)}
                className="font-semibold text-paper underline decoration-paper/40 underline-offset-4 hover:decoration-paper"
              >
                {c.ask}
              </Link>
            </>
          ))}
      </p>
    </div>
  );
}
