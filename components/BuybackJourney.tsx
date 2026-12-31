import Image from "next/image";
import { ArrowDown } from "lucide-react";
import Container from "./Container";
import PageHeader from "./PageHeader";
import Button from "./Button";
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
    title: { da: "Tag stilling til buddet", en: "Review our assessment" },
    body: {
      da: "Vi vurderer udstyret og giver et bud. I vælger, om I vil gå videre.",
      en: "We assess the equipment and make an offer. You decide whether to continue.",
    },
  },
  {
    step: { da: "Afhentning", en: "Collection" },
    title: { da: "Aftal afhentning", en: "Arrange collection" },
    body: {
      da: "Vi aftaler hentetid og krav til dokumentation. Lagermedierne slettes før videresalg.",
      en: "We agree a collection time and any documentation you need. Storage is erased before resale.",
    },
  },
  {
    step: { da: "Betaling", en: "Payment" },
    title: { da: "Modtag betaling", en: "Payment as agreed" },
    body: {
      da: "Betaling sker efter de vilkår, vi aftaler med jer på forhånd.",
      en: "Payment follows the terms we agree with you in advance.",
    },
  },
];

const copy = {
  da: {
    lead: "Har I computere, der står ubrugt? Send os en oversigt. Vi vurderer udstyret og aftaler afhentning med virksomheder i Danmark og Norge.",
    crumb: "Sælg til os",
  },
  en: {
    lead: "Have computers you no longer use? Send us a list. We value the equipment and arrange collection with businesses in Denmark and Norway.",
    crumb: "Sell to us",
  },
};

export default function BuybackJourney({
  lang,
  title,
  howTitle,
}: {
  lang: Lang;
  title: string;
  howTitle: string;
}) {
  const c = copy[lang];
  return (
    <>
      <section
        className="buyback-hero border-b border-white/10 py-8 sm:py-12 lg:py-14"
        data-buyback-journey
      >
        <Container className="grid items-center gap-7 md:grid-cols-2 lg:gap-12">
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
              {lang === "da" ? "Få udstyret vurderet" : "Request a valuation"}
            </Button>
          </div>
          <figure
            data-buyback-reference
            className="grid min-w-0 items-center gap-3 rounded-xl bg-white/[0.035] p-5 ring-1 ring-white/10 min-[460px]:grid-cols-[1fr_1.2fr] sm:p-7"
          >
            <figcaption className="min-w-0">
              <h2 className="font-display text-xl font-bold tracking-tight text-paper">
                {lang === "da" ? "Hvad skal I sende?" : "What should you send?"}
              </h2>
              <p className="mt-2 text-sm leading-6 text-paper/80">
                {lang === "da"
                  ? "Model, antal og stand. En kort liste er nok til at begynde."
                  : "Model, quantity and condition. A short list is enough to get started."}
              </p>
              <p className="mt-4 border-t border-white/15 pt-3 text-sm text-paper/70">
                {lang === "da" ? "Eksempel på model" : "Example model"}
                <strong className="block font-semibold text-paper">Lenovo ThinkPad T480</strong>
              </p>
            </figcaption>
            <Image
              priority
              src="/thinkpad-t480-2-cutout.webp"
              width={1179}
              height={1120}
              alt={
                lang === "da"
                  ? "En Lenovo ThinkPad T480 set bagfra med låget og portene i siden."
                  : "A Lenovo ThinkPad T480 from behind, with its lid and the ports on its side."
              }
              sizes="(min-width:768px) 25vw, 45vw"
              className="mx-auto h-32 w-full object-contain min-[460px]:h-auto min-[460px]:max-h-72"
            />
          </figure>
        </Container>
      </section>
      {/* The four steps as stations on one line (24 December 2026): each
          number in the site's node, the line between them from lg, two by
          two from sm, a spine down the left on a phone. They were a small
          blue digit beside each title, which read as a typed list. */}
      <section className="py-9 sm:py-12" aria-labelledby="buyback-process-title" data-sell-journey>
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
                <StepNode n={index + 1} className="relative z-raised" />
                <div className="min-w-0">
                  <h3 className="font-display text-lg font-bold tracking-tight text-paper">
                    {step.title[lang]}
                  </h3>
                  <p className="mt-2 max-w-[38ch] text-base leading-6 text-paper/80">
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
