import Image from "next/image";
import { ArrowDown } from "lucide-react";
import Container from "./Container";
import PageHeader from "./PageHeader";
import Button from "./Button";
import FleetRollout, { type RolloutPhase } from "./FleetRollout";
import type { Lang } from "@/lib/i18n";

/*
 * The top of /saelg-til-os, built from the site's own parts (11 December
 * 2026). The owner called the machine on its lit turntable "no good" and
 * asked for the section to match the site: no other interior page stands a
 * product on a stage. So it is the repair page's header (the heading and its
 * one action on the left, the lead on the right from lg) and the fleet page's
 * spine for the four steps, each a mark, a word for the stage, a title and a
 * sentence. The four T480 pictures it held went with the stage.
 */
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
      <section className="buyback-hero py-10 sm:py-20" data-buyback-journey>
        <Container className="grid items-center gap-8 md:grid-cols-2 lg:gap-16">
          <div>
          <PageHeader
            title={title}
            description={c.lead}
            lang={lang}
            href="/saelg-til-os"
            crumb={c.crumb}
            wide
          />
          <Button
            href="#saelg-formular"
            className="mt-6 w-full sm:w-auto"
            icon={<ArrowDown className="h-4 w-4" strokeWidth={2} aria-hidden="true" />}
          >
            {action}
          </Button>
          </div>
          <figure className="mx-auto w-full max-w-lg">
            <Image src="/thinkpad-t480-2-cutout.webp" width={640} height={360} alt="" sizes="(min-width: 768px) 40vw, 90vw" className="h-40 w-full object-contain sm:h-56 lg:h-64" />
            <figcaption className="mt-2 text-center text-xs text-paper/65">Lenovo ThinkPad T480</figcaption>
          </figure>
        </Container>
      </section>
      <FleetRollout
        lang={lang}
        title={howTitle}
        phases={steps}
        id="buyback-process"
        journey="sell"
      />
    </>
  );
}
