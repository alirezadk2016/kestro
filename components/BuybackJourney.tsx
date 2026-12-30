import Image from "next/image";
import { ArrowDown } from "lucide-react";
import Container from "./Container";
import PageHeader from "./PageHeader";
import Button from "./Button";
import MarkTile from "./MarkTile";
import StepNode from "./StepNode";
import type { RolloutPhase } from "./FleetRollout";
import type { Lang } from "@/lib/i18n";
import { tie } from "@/lib/typography";

const steps: RolloutPhase[] = [
  {
    step: { da: "Udstyr", en: "Equipment" },
    title: { da: "Beskriv udstyret", en: "Describe the equipment" },
    body: {
      da: "Send modeller, antal, cirka alder og stand. Fortæl også, hvornår udstyret er klar.",
      en: "Send the models, quantity, approximate age and condition, plus when the equipment is available.",
    },
  },
  {
    step: { da: "Vurdering", en: "Assessment" },
    title: { da: "Se vores vurdering", en: "Review our assessment" },
    body: {
      da: "Vi vurderer udstyret og giver et bud. I vælger, om I vil gå videre.",
      en: "We assess the equipment and make an offer. You decide whether to continue.",
    },
  },
  {
    step: { da: "Afhentning", en: "Collection" },
    title: { da: "Aftal afhentning", en: "Arrange collection" },
    body: {
      da: "Vi aftaler afhentning og datasletning. Krav til dokumentation afklarer vi på forhånd.",
      en: "We agree collection and data erasure. Documentation requirements are discussed in advance.",
    },
  },
  {
    step: { da: "Betaling", en: "Payment" },
    title: { da: "Betaling som aftalt", en: "Payment as agreed" },
    body: {
      da: "Betaling sker efter de vilkår, vi aftaler med jer på forhånd.",
      en: "Payment follows the terms we agree with you in advance.",
    },
  },
];

/* The three things a seller wants settled before writing, each said further
   down in full: the offer comes first (step two), the collection is agreed
   (step three), the storage is erased (the data section). Under the action
   on the first screen (24 December 2026, the owner: the page looked
   amateur): the column was a heading, one sentence and a button beside a
   400px picture, and read as unfinished. */
const promises = [
  {
    mark: { name: "written" },
    title: { da: "Vurdering først", en: "A valuation first" },
    body: {
      da: "I beslutter jer, når I har set vores bud.",
      en: "You decide once you have seen our offer.",
    },
  },
  {
    mark: { name: "delivery" },
    title: { da: "Vi henter udstyret", en: "We collect the equipment" },
    body: { da: "Afhentningen aftaler vi med jer.", en: "Collection is agreed with you." },
  },
  {
    mark: { spec: "ssd" },
    title: { da: "Lagermedierne slettes", en: "The storage is erased" },
    body: {
      da: "Før udstyret klargøres til videresalg.",
      en: "Before the equipment is prepared for resale.",
    },
  },
] as const;

const copy = {
  da: {
    lead: "Vi køber jeres virksomheds brugte IT-udstyr i Danmark og Norge.",
    crumb: "Sælg til os",
  },
  en: {
    lead: "We buy your company’s used IT equipment in Denmark and Norway.",
    crumb: "Sell to us",
  },
};

export default function BuybackJourney({
  lang,
  title,
  howTitle,
  action,
}: {
  lang: Lang;
  title: string;
  howTitle: string;
  action: string;
}) {
  const c = copy[lang];
  return (
    <>
      <section
        className="buyback-hero border-b border-white/10 py-10 sm:py-16 lg:py-20"
        data-buyback-journey
      >
        <Container className="grid items-center gap-8 md:grid-cols-[.9fr_1.1fr] lg:gap-16">
          <div>
            <PageHeader
              title={title}
              description={c.lead}
              lang={lang}
              href="/saelg-til-os"
              crumb={c.crumb}
            />
            <Button
              href="#saelg-formular"
              className="mt-7 w-full sm:w-auto"
              icon={<ArrowDown className="h-4 w-4" strokeWidth={2} aria-hidden="true" />}
            >
              {action}
            </Button>
            <ul className="mt-8 grid gap-4 border-t border-white/10 pt-6 sm:mt-10 sm:pt-7">
              {promises.map((promise) => (
                <li key={promise.title.da} className="flex items-center gap-3.5">
                  {"spec" in promise.mark ? (
                    <MarkTile spec={promise.mark.spec} size="sm" className="shrink-0" />
                  ) : (
                    <MarkTile name={promise.mark.name} size="sm" className="shrink-0" />
                  )}
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold leading-5 text-paper">
                      {promise.title[lang]}
                    </span>
                    <span className="mt-0.5 block text-sm leading-5 text-paper/75">
                      {tie(promise.body[lang])}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
          <div
            className="grid min-w-0 grid-cols-[1.7fr_1fr] items-end gap-2 sm:gap-3"
            data-buyback-photo-story
          >
            <figure className="min-w-0">
              <Image
                priority
                src="/buyback-assessment.webp"
                width={1440}
                height={960}
                sizes="(min-width:768px) 32vw, 58vw"
                alt={
                  lang === "da"
                    ? "Illustration af et hængsel, der bliver undersøgt på en brugt bærbar."
                    : "Illustration of a hinge being inspected on a used laptop."
                }
                className="aspect-[4/5] w-full rounded-lg object-cover object-[44%_center] ring-1 ring-white/10"
              />
              <figcaption className="mt-2 text-sm text-paper/75">
                {lang === "da" ? "Vurdering af stand" : "Condition assessment"}
              </figcaption>
            </figure>
            <figure className="min-w-0">
              <Image
                src="/buyback-collection.webp"
                width={720}
                height={480}
                sizes="(min-width:768px) 19vw, 34vw"
                alt={
                  lang === "da"
                    ? "Illustration af tre computere pakket med skum mellem enhederne."
                    : "Illustration of three laptops packed with foam dividers."
                }
                className="aspect-[3/4] w-full rounded-lg object-cover object-center ring-1 ring-white/10"
              />
              <figcaption className="mt-2 text-sm text-paper/75">
                {lang === "da" ? "Klar til afhentning" : "Ready for collection"}
              </figcaption>
            </figure>
          </div>
        </Container>
      </section>
      {/* The four steps as stations on one line (24 December 2026): each
          number in the site's node, the line between them from lg, two by
          two from sm, a spine down the left on a phone. They were a small
          blue digit beside each title, which read as a typed list. */}
      <section className="py-12 sm:py-20" aria-labelledby="buyback-process-title" data-sell-journey>
        <Container>
          <h2
            id="buyback-process-title"
            className="font-display t-h2 font-extrabold tracking-display text-paper"
          >
            {howTitle}
          </h2>
          <ol className="sell-steps mt-8 sm:mt-12">
            {steps.map((step, index) => (
              <li
                key={step.step.da}
                id={`buyback-process-step-${index + 1}`}
                data-journey-step
                className="sell-step"
              >
                <StepNode n={index + 1} className="relative z-10" />
                <div className="min-w-0">
                  <h3 className="font-display text-lg font-bold tracking-tight text-paper">
                    {step.title[lang]}
                  </h3>
                  <p className="mt-2 text-sm leading-[1.65] text-paper/75">
                    {tie(step.body[lang])}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </Container>
      </section>
    </>
  );
}
