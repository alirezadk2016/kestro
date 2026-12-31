import Link from "next/link";
import Container from "./Container";
import Ticker from "./Ticker";
import MarkTile from "./MarkTile";
import type { CraftMarkName } from "./CraftMark";
import { localePath, type Lang } from "@/lib/i18n";

/*
 * The five-second version of the argument, right under the hero: a row of
 * facts a buyer can scan before deciding whether to keep reading. Every
 * claim here is already written out in full somewhere else on the site
 * (Statement, WhyUs, the /ydelser pages) — this is not a fourth version of
 * the pitch, it is a index into the ones that already exist.
 *
 * This is the first row below the hero, so it is where a visitor decides
 * whether the site was made or assembled. It carried five icons in five lit
 * tiles until round 22 (23 December 2026): the row of feature icons under a
 * hero is the most generated strip there is. Each fact stands under a
 * hairline, like the entries of a specification, and since 24 December 2026
 * (round 32, the owner's choice) carries the site's own drawn mark in a flat
 * MarkTile beside its title: the same marks, without the light.
 */
const features = [
  {
    title: { da: "Funktionstestet", en: "Function-tested" },
    sub: { da: "Før maskinen sendes videre", en: "Before the machine ships" },
    href: "/ydelser/klargoering-og-test",
    mark: "tested",
  },
  {
    title: { da: "Nordisk tilpasning", en: "Nordic preparation" },
    sub: {
      da: "Dansk eller norsk tastatur og sprog",
      en: "Danish or Norwegian keyboard and language",
    },
    href: "/ydelser/nordisk-tilpasning",
    mark: "nordic",
  },
  {
    title: { da: "Erhvervsklasse", en: "Business grade" },
    sub: { da: "Ikke forbrugermodeller", en: "Not consumer models" },
    href: "/modeller",
    mark: "business",
  },
  {
    /* Said as what it is (12 December 2026): "Bæredygtigt valg – færre nye
       maskiner skal produceres" was an environmental claim with no source,
       and Danish marketing law asks a green claim for its documentation. */
    title: { da: "Brugt frem for nyt", en: "Used before new" },
    sub: { da: "En maskine, der allerede findes", en: "A machine that already exists" },
    href: "/vejledninger/refurbished-eller-ny-baerbar",
    mark: "sustainable",
  },
  {
    /* "Levering i Norden" promised Sweden, Finland and Iceland too. */
    title: { da: "Levering i to lande", en: "Delivery to two countries" },
    sub: { da: "Danmark og Norge", en: "Denmark and Norway" },
    href: "/ydelser/levering",
    mark: "delivery",
  },
] satisfies {
  title: Record<Lang, string>;
  sub: Record<Lang, string>;
  href: string;
  mark: CraftMarkName;
}[];

export default function FeatureStrip({ lang }: { lang: Lang }) {
  /*
   * On a phone, all five facts in one line that runs by itself and stops
   * under a finger (components/Ticker.tsx). They were two tiles stacked on
   * top of each other with the other three hidden, which read as a leftover
   * list rather than as the strip it is on a wide screen. Each fact sits on
   * the site's own plate there, so the row reads as five things passing
   * rather than as text sliding over a band.
   *
   * The second list is the same five again for the loop: hidden from
   * assistive technology, unreachable by keyboard, and not drawn at all from
   * md, where the first list is the grid it always was.
   */
  /* Each fact opens the page that says it in full (24 December 2026, the
     owner chose it from a demo). Only the first list links: the second is
     the loop's copy, hidden from assistive technology and inert, and a link
     in it would be a focusable thing inside aria-hidden. */
  /* Each fact carries the site's own mark for it, in its small tile
     (24 December 2026, the owner: the strip had nothing to look at, and
     chose this from two demos). They are the marks round 22 took out with
     their lit tiles; flat in MarkTile, beside the words rather than over
     them, they keep the strip one line high. The marks are aria-hidden:
     the title says it. */
  const factText = (feature: (typeof features)[number], linked: boolean) => (
    <span className="flex items-center gap-3">
      <MarkTile name={feature.mark} size="sm" className="shrink-0" />
      <span className="block min-w-0">
        <span
          className={`block text-[13px] font-semibold leading-5 text-paper ${
            linked
              ? "underline decoration-transparent underline-offset-4 transition-colors group-hover/fact:decoration-brand-300/70"
              : ""
          }`}
        >
          {feature.title[lang]}
        </span>
        <span className="mt-0.5 block text-[13px] leading-[1.35] text-paper/75">
          {feature.sub[lang]}
        </span>
      </span>
    </span>
  );
  const list = (linked: boolean) =>
    features.map((feature) => (
      <li
        key={feature.title.da}
        className="min-w-0 md:border-t md:border-white/15 md:pt-3 max-md:plate max-md:mr-3 max-md:shrink-0 max-md:rounded-xl max-md:px-4 max-md:py-2.5"
      >
        {linked ? (
          <Link
            href={localePath(feature.href, lang)}
            className="group/fact block min-h-[44px] min-w-0 max-md:whitespace-nowrap"
          >
            {factText(feature, true)}
          </Link>
        ) : (
          <div className="min-w-0 max-md:whitespace-nowrap">{factText(feature, false)}</div>
        )}
      </li>
    ));

  return (
    /* One ground for all five. At 70% the photograph read through the right
       half of the strip, so the last two facts stood on lit stone and the
       first three on flat navy. Five equal tracks at every width from lg
       (round 24, 23 December 2026): since each fact stands under a hairline
       that runs its track's full width, the row reaches the container's
       right edge, and tracks sized to their text drew five rules of five
       lengths. */
    <div className="relative z-raised shrink-0 border-y border-white/10 bg-ink-950/90">
      <Container className="max-md:px-0">
        <Ticker
          pauseLabel={lang === "da" ? "Sæt rækken på pause" : "Pause the row"}
          playLabel={lang === "da" ? "Start rækken igen" : "Play the row"}
        >
          <ul className="flex py-4 md:grid md:grid-cols-3 md:gap-x-6 md:gap-y-6 md:py-8 lg:grid-cols-5 lg:gap-x-8">
            {list(true)}
          </ul>
          <ul aria-hidden="true" inert className="flex py-4 md:hidden">
            {list(false)}
          </ul>
        </Ticker>
      </Container>
    </div>
  );
}
