import Link from "next/link";
import StepNode from "@/components/StepNode";

import Container from "./Container";
import { localePath, type Lang } from "@/lib/i18n";
import { tie } from "@/lib/typography";

const services = [
  {
    title: { da: "Sourcing og indkøb", en: "Sourcing and purchasing" },
    description: {
      da: "Vi finder brugte erhvervscomputere i vores leverandørnetværk i Sydeuropa – valgt efter opgaven, ikke efter, hvad der står på et lager.",
      en: "We find used business computers through our supplier network in southern Europe — chosen for the job, not for what is in a warehouse.",
    },
  },
  {
    title: { da: "Klargøring og test", en: "Preparation and testing" },
    description: {
      da: "Enhederne funktionstestes og får styresystemet sat op fra bunden. Skal der mere RAM eller en større disk i, opgraderer vi maskinen.",
      en: "The machines are function-tested and have the operating system set up from scratch. If more memory or a larger disk is needed, we upgrade it.",
    },
  },
  {
    title: { da: "Nordisk tilpasning", en: "Nordic preparation" },
    description: {
      da: "Dansk eller norsk tastatur, fysisk skiftet, og Windows sat op på dansk eller norsk – klar til brug fra dag ét.",
      en: "A Danish or Norwegian keyboard, physically swapped, and Windows set up in Danish or Norwegian — ready to use from day one.",
    },
  },
  {
    title: { da: "Levering til virksomheder", en: "Delivery to companies" },
    description: {
      da: "Fra én maskine til hele flåden, til virksomheder i Danmark og Norge. Tidsrammen oplyser vi, før I bestiller.",
      en: "From one machine to the whole fleet, for companies in Denmark and Norway. We give you the time frame before you order.",
    },
  },
];

const copy = {
  da: {
    title: "Fra brugt til klar til brug",
    sub: "Fra maskinen står i Sydeuropa, til den er sat op på et skrivebord i Danmark eller Norge.",
    link: "Se hele processen",
  },
  en: {
    title: "From used to ready to use",
    sub: "From the machine sitting in southern Europe to it being set up on a desk in Denmark or Norway.",
    link: "See the whole process",
  },
} satisfies Record<Lang, Record<string, string>>;

export default function Services({ lang }: { lang: Lang }) {
  const c = copy[lang];

  return (
    /* The process ends 64px over the sources line that follows it on the
       same navy, and the line 64 over the light section (round 29, 24
       December 2026): 96 + 40 over the line against 40 under it left it
       hanging off the band below. */
    <section className="stage pb-10 pt-14 sm:pb-16 sm:pt-24">
      <Container>
        <div className="max-w-3xl">
          <h2 className="text-balance font-display t-h2 font-extrabold tracking-display text-paper">
            {c.title}
          </h2>
          <p className="mt-5 text-base leading-[1.75] text-paper/75">{c.sub}</p>
        </div>

        {/*
         * One route, four stations. The station is its number (StepNode,
         * round 22): an icon in a lit tile over each step was the generated
         * feature row, and "Trin 1" over a node that says 1 was the same
         * fact twice. One plain hairline runs between the nodes, across from
         * lg and down the left edge of the stack below it.
         */}
        <ol className="mt-10 grid grid-cols-1 sm:mt-12 lg:grid-cols-4 lg:gap-x-8 xl:gap-x-12">
          {services.map((service, i) => {
            const last = i === services.length - 1;
            return (
              <li
                key={service.title.da}
                className="relative flex gap-5 pb-10 last:pb-0 lg:block lg:pb-0"
              >
                <div aria-hidden="true" className="relative flex-none lg:mb-6">
                  <StepNode n={i + 1} size="lg" className="relative z-raised" />
                  {!last && (
                    <>
                      {/* Down the stack, from under this tile to the next. */}
                      <span className="absolute left-7 top-[68px] h-[calc(100%-40px)] w-px -translate-x-1/2 bg-white/15 lg:hidden" />
                      {/* Across the row, from this tile's edge to the next
                          one's, leaving 12px of air at both ends. */}
                      <span className="absolute left-[68px] top-7 hidden h-px w-[calc(100%+var(--gap)-80px)] bg-white/15 lg:block [--gap:2rem] xl:[--gap:3rem]" />
                    </>
                  )}
                </div>

                <div className="min-w-0 flex-1 pt-3.5 lg:pt-0">
                  <h3 className="font-display text-lg font-bold tracking-tight text-paper">
                    {service.title[lang]}
                  </h3>
                  <p className="mt-2 text-sm leading-[1.65] text-paper/75 lg:pr-2">
                    {tie(service.description[lang])}
                  </p>
                </div>
              </li>
            );
          })}
        </ol>

        <Link
          href={localePath("/ydelser", lang)}
          className="group mt-10 inline-flex min-h-[44px] items-center gap-2 text-sm font-semibold text-brand-300 transition hover:text-paper"
        >
          {c.link}
        </Link>
      </Container>
    </section>
  );
}
