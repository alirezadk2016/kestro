import Container from "./Container";
import Ticker from "./Ticker";
import MarkTile from "@/components/MarkTile";
import { type CraftMarkName } from "./CraftMark";
import type { Lang } from "@/lib/i18n";

/*
 * The five-second version of the argument, right under the hero: a row of
 * facts a buyer can scan before deciding whether to keep reading. Every
 * claim here is already written out in full somewhere else on the site
 * (Statement, WhyUs, the /ydelser pages) — this is not a fourth version of
 * the pitch, it is a index into the ones that already exist.
 *
 * The marks are drawn for this site rather than picked from an icon set —
 * see components/CraftMark.tsx for why, and for the rules they share. This is
 * the first row below the hero, so it is where a visitor decides whether the
 * site was made or assembled.
 */
const features = [
  {
    mark: "tested",
    title: { da: "Funktionstestet", en: "Function-tested" },
    sub: { da: "Før maskinen sendes videre", en: "Before the machine ships" },
  },
  {
    mark: "nordic",
    title: { da: "Nordisk tilpasning", en: "Nordic preparation" },
    sub: {
      da: "Dansk eller norsk tastatur og sprog",
      en: "Danish or Norwegian keyboard and language",
    },
  },
  {
    mark: "business",
    title: { da: "Erhvervsklasse", en: "Business grade" },
    sub: { da: "Ikke forbrugermodeller", en: "Not consumer models" },
  },
  {
    mark: "sustainable",
    /* Said as what it is (12 December 2026): "Bæredygtigt valg – færre nye
       maskiner skal produceres" was an environmental claim with no source,
       and Danish marketing law asks a green claim for its documentation. */
    title: { da: "Brugt frem for nyt", en: "Used before new" },
    sub: { da: "En maskine, der allerede findes", en: "A machine that already exists" },
  },
  {
    mark: "delivery",
    /* "Levering i Norden" promised Sweden, Finland and Iceland too. */
    title: { da: "Levering i to lande", en: "Delivery to two countries" },
    sub: { da: "Danmark og Norge", en: "Denmark and Norway" },
  },
] satisfies {
  mark: CraftMarkName;
  title: Record<Lang, string>;
  sub: Record<Lang, string>;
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
  const items = features.map((feature) => (
    <li
      key={feature.title.da}
      className="flex items-center gap-3.5 md:items-start max-md:plate max-md:mr-3 max-md:shrink-0 max-md:rounded-2xl max-md:py-2.5 max-md:pl-2.5 max-md:pr-5"
    >
      {/* In the site's one mark tile. Bare on the bar, the five marks
          were line drawings floating on a strip of navy — the row a
          buyer sees first, reading as a system icon font. The tile is
          lit from the top left and has no hard border, so five of
          them read as a set of facts rather than as five buttons. */}
      <MarkTile name={feature.mark} size="md" />
      <div className="min-w-0 max-md:whitespace-nowrap">
        <p className="text-[13px] font-semibold leading-5 text-paper">{feature.title[lang]}</p>
        <p className="mt-0.5 text-[13px] leading-[1.35] text-paper/75">{feature.sub[lang]}</p>
      </div>
    </li>
  ));

  return (
    /* One ground for all five. At 70% the photograph read through the right
       half of the strip, so the last two facts stood on lit stone and the
       first three on flat navy. From xl the columns take their own width and
       the row is spread edge to edge (below that the labels wrap, and equal
       tracks wrap them evenly): five equal tracks left the last fact
       ending 110px short of the container, under a header whose button sits
       flush right. */
    <div className="relative z-10 shrink-0 border-y border-white/10 bg-ink-950/90">
      <Container className="max-md:px-0">
        <Ticker>
          <ul className="flex py-4 md:grid md:grid-cols-3 md:gap-x-6 md:gap-y-6 md:py-8 lg:grid-cols-5 lg:gap-x-6 xl:grid-cols-[repeat(5,auto)] xl:justify-between">
            {items}
          </ul>
          <ul aria-hidden="true" inert className="flex py-4 md:hidden">
            {items}
          </ul>
        </Ticker>
      </Container>
    </div>
  );
}
