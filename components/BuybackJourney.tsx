import Image from "next/image";
import { ArrowDown } from "lucide-react";
import Container from "./Container";
import PageHeader from "./PageHeader";
import Button from "./Button";
import type { RolloutPhase } from "./FleetRollout";
import type { Lang } from "@/lib/i18n";

const steps: RolloutPhase[] = [
  {
    step: { da: "Udstyr", en: "Equipment" },
    title: { da: "Beskriv udstyret", en: "Describe the equipment" },
    mark: "batch",
    body: {
      da: "Send modeller, antal, cirka alder og stand. Fortæl også, hvornår udstyret er klar.",
      en: "Send the models, quantity, approximate age and condition, plus when the equipment is available.",
    },
  },
  {
    step: { da: "Vurdering", en: "Assessment" },
    title: { da: "Se vores vurdering", en: "Review our assessment" },
    mark: "written",
    body: {
      da: "Vi vurderer udstyret og giver et bud. I vælger, om I vil gå videre.",
      en: "We assess the equipment and make an offer. You decide whether to continue.",
    },
  },
  {
    step: { da: "Afhentning", en: "Collection" },
    title: { da: "Aftal afhentning", en: "Arrange collection" },
    mark: "delivery",
    body: {
      da: "Vi aftaler afhentning og datasletning. Krav til dokumentation afklarer vi på forhånd.",
      en: "We agree collection and data erasure. Documentation requirements are discussed in advance.",
    },
  },
  {
    step: { da: "Betaling", en: "Payment" },
    title: { da: "Betaling som aftalt", en: "Payment as agreed" },
    mark: "payment",
    body: {
      da: "Betaling sker efter de vilkår, vi aftaler med jer på forhånd.",
      en: "Payment follows the terms we agree with you in advance.",
    },
  },
];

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
      <section className="buyback-hero border-b border-white/10 py-10 sm:py-12" data-buyback-journey>
        <Container className="grid items-center gap-6 md:grid-cols-[.9fr_1.1fr] lg:gap-14">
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
              className="mt-6 w-full sm:w-auto"
              icon={<ArrowDown className="h-4 w-4" strokeWidth={2} aria-hidden="true" />}
            >
              {action}
            </Button>
          </div>
          <Image
            priority
            src="/buyback-fleet.webp"
            width={1440}
            height={810}
            alt={
              lang === "da"
                ? "Brugte erhvervsbærbare og en strømforsyning samlet til vurdering."
                : "Used business laptops and a power adapter grouped for valuation."
            }
            sizes="(min-width:768px) 48vw, 94vw"
            className="aspect-[1.9] w-full rounded-lg object-cover object-center md:aspect-[1.65] lg:max-h-[25rem]"
          />
        </Container>
      </section>
      <section className="py-9 sm:py-12" aria-labelledby="buyback-process-title" data-sell-journey>
        <Container>
          <h2
            id="buyback-process-title"
            className="font-display t-h2 font-extrabold tracking-display text-paper"
          >
            {howTitle}
          </h2>
          <ol className="mt-6 grid gap-x-7 sm:grid-cols-2 lg:grid-cols-4">
            {steps.map((step, index) => (
              <li
                key={step.step.da}
                id={`buyback-process-step-${index + 1}`}
                data-journey-step
                className="border-t border-white/15 py-4"
              >
                <div className="flex items-baseline gap-3">
                  <span
                    aria-hidden="true"
                    className="text-sm font-semibold tabular-nums text-brand-300"
                  >
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <h3 className="font-display text-lg font-bold text-paper">{step.title[lang]}</h3>
                </div>
                <p className="mt-2 text-sm leading-6 text-paper/75">{step.body[lang]}</p>
              </li>
            ))}
          </ol>
        </Container>
      </section>
    </>
  );
}
