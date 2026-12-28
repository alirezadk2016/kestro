import type { Metadata } from "next";
import StepNode from "@/components/StepNode";
import Link from "next/link";

import Container from "@/components/Container";
import ServiceTile from "@/components/ServiceTile";
import PageHeader from "@/components/PageHeader";
import CtaSection from "@/components/CtaSection";
import Faq from "@/components/Faq";
import { localePath, metaFor, type Lang } from "@/lib/i18n";
import PageSchema from "@/components/PageSchema";
import FactNote from "@/components/FactNote";
import { services as serviceList } from "@/lib/services";
import { repairs } from "@/lib/repairs";
import { tie } from "@/lib/typography";

const copy = {
  da: {
    metaTitle: "Ydelser: indkøb, klargøring, levering, opkøb af IT | Kestro",
    metaDescription:
      "Alle Kestros ydelser: indkøb af renoveret IT, flådeleverancer, klargøring med dansk tastatur, reparation, opkøb af brugt udstyr og nye arbejdspladser.",
    stepLink: "Læs mere",
    title: "Ydelser inden for brugt erhvervs-IT",
    /* Answer first, with the two counts the page actually lists. */
    description: `Kestro er leverandør af brugt erhvervs-IT: ${serviceList.length} ydelser fra indkøb til opstart af nye arbejdspladser og et værksted med ${repairs.length} slags reparationer. Vi køber ind, sælger videre, opgraderer og tager gammelt udstyr retur – og I skal kun forholde jer til ét sted.`,
    processTitle: "Sådan foregår en leverance",
    processSub:
      "Fra brugt udstyr i Sydeuropa til testede maskiner, klar til nordisk brug, hos jer.",
    qualityTitle: "Kvalitetssikring",
    qualityBody:
      "Stand, batteritilstand, konfiguration og garantivilkår står skriftligt, før I bestiller. Vi lover ikke et fast antal måneders garanti på forhånd, fordi det afhænger af udstyret og leverandøren.",
    qualityLink: "Sådan vurderer vi stand",
  },
  en: {
    metaTitle: "Services: sourcing, setup, delivery, buy-back of IT | Kestro",
    metaDescription:
      "All Kestro services: sourcing refurbished IT, fleet deliveries, Nordic keyboards, repairs and upgrades, buying used equipment and new workstations.",
    stepLink: "Read more",
    title: "Services for used business IT",
    description: `Kestro is a supplier of used business IT: ${serviceList.length} services from purchasing to setting up new workstations, and a workshop with ${repairs.length} kinds of repair. We buy in, sell on, upgrade and take old equipment back — and you only have one place to deal with.`,
    processTitle: "How a delivery works",
    processSub:
      "From used equipment in southern Europe to tested, Nordic-ready machines at your desks.",
    qualityTitle: "Quality assurance",
    qualityBody:
      "Condition, battery health, configuration and warranty terms are in writing before you order. We do not promise a fixed number of months of warranty up front, because that depends on the equipment and the supplier.",
    qualityLink: "How we assess condition",
  },
} satisfies Record<Lang, Record<string, string>>;

export async function generateMetadata(props: {
  params: Promise<{ lang: Lang }>;
}): Promise<Metadata> {
  const params = await props.params;
  const c = copy[params.lang];
  return {
    title: c.metaTitle,
    description: c.metaDescription,
    ...metaFor("/ydelser", params.lang),
  };
}

const services = [
  {
    title: { da: "Indkøb og sourcing", en: "Sourcing and purchasing" },
    description: {
      da: "I fortæller, hvad I skal bruge. Vi finder maskinerne i vores leverandørnetværk, klargør dem og leverer dem – fra enkelte enheder til hele afdelinger.",
      en: "You tell us what you need. We find the machines in our supplier network, prepare them and deliver — from single units to whole departments.",
    },
    href: "/produkter",
    linkLabel: { da: "Se produkterne", en: "See the products" },
  },
  {
    title: { da: "Flådeleverancer", en: "Fleet deliveries" },
    description: {
      da: "Samme konfiguration til alle medarbejdere, faste specifikationer og mulighed for at bytte det gamle udstyr ind som en del af aftalen.",
      en: "The same configuration for every employee, fixed specifications, and the option to trade the old equipment in as part of the deal.",
    },
    href: "/flaadeloesninger",
    linkLabel: { da: "Se flådeløsninger", en: "See fleet solutions" },
  },
  {
    title: { da: "Opgradering og reparation", en: "Upgrades and repairs" },
    description: {
      da: "Mere hukommelse, ny disk, nyt batteri, nordisk tastatur, Windows og licenser. Ofte billigere end at udskifte maskinen – og vi siger til, hvis det ikke kan betale sig.",
      en: "More memory, a new disk, a new battery, a Danish or Norwegian keyboard, Windows and licences. Often cheaper than replacing the machine — and we say so when it is not worth it.",
    },
    href: "/reparation",
    linkLabel: { da: "Se opgraderinger", en: "See upgrades" },
  },
  {
    title: { da: "Opkøb af brugt udstyr", en: "Buying used equipment" },
    description: {
      da: "Vi køber og henter gamle maskiner og sletter lagermedierne. I får en vurdering, før I beslutter jer.",
      en: "We buy and collect old machines and erase the storage. You get a valuation before you decide.",
    },
    href: "/saelg-til-os",
    linkLabel: { da: "Få en vurdering", en: "Get a valuation" },
  },
  {
    title: { da: "Overskudslager og returvarer", en: "Overstock and returns" },
    description: {
      da: "Ligger der udstyr, der aldrig kom ud til kunderne – returvarer, demoenheder eller varer fra en aflyst ordre? Vi finder køberne i stedet for, at det står og taber værdi.",
      en: "Sitting on equipment that never reached a customer — returns, demo units or goods from a cancelled order? We find the buyers instead of letting it lose value on a shelf.",
    },
    href: "/ydelser/overskudslager-og-returvarer",
    linkLabel: { da: "Om overskudslager", en: "About overstock" },
  },
  {
    title: { da: "Opstart af nye arbejdspladser", en: "Setting up new workstations" },
    description: {
      da: "Skal alt stå klar til første arbejdsdag, hjælper vi med at vælge udstyret, klargøre det og få det leveret samlet – skærme, docks og kabler indregnet.",
      en: "If everything has to be ready for the first day of work, we help choose the equipment, prepare it and deliver it in one go — monitors, docks and cables included.",
    },
    href: "/ydelser/opstart-af-arbejdspladser",
    linkLabel: { da: "Om nye arbejdspladser", en: "About new workstations" },
  },
];

const steps = [
  {
    slug: "sourcing-og-indkoeb",
    title: { da: "Sourcing og indkøb", en: "Sourcing and purchasing" },
    description: {
      da: "Vi finder brugte erhvervsbærbare og -stationære hos leverandører i Sydeuropa til den enkelte ordre – ikke ud fra, hvad der står på en hylde.",
      en: "We find used business laptops and desktops through suppliers in southern Europe for the individual order — not from whatever is on a shelf.",
    },
  },
  {
    slug: "klargoering-og-test",
    title: { da: "Klargøring, test og opgradering", en: "Preparation, testing and upgrades" },
    description: {
      da: "Funktionstest af skærm, tastatur, batteri og ydeevne. Slidte dele skiftes, RAM og SSD opgraderes efter behov, og data slettes.",
      en: "A function test of screen, keyboard, battery and performance. Worn parts are replaced, memory and disk upgraded where needed, and data erased.",
    },
  },
  {
    slug: "nordisk-tilpasning",
    title: { da: "Nordisk tilpasning og software", en: "Nordic preparation and software" },
    description: {
      da: "Dansk eller norsk tastatur, Windows med drivere og sprogopsætning, og licenserne på plads fra dag ét.",
      en: "A Danish or Norwegian keyboard, Windows with drivers and language settings, and the licences in order from day one.",
    },
  },
  {
    slug: "levering",
    title: { da: "Levering til virksomheden", en: "Delivery to the company" },
    description: {
      da: "Til virksomheder i Danmark og Norge. Leveringstiden afhænger af ordren, og tidsrammen får I, før I bestiller.",
      en: "To companies in Denmark and Norway. Lead time depends on the order, and you get the time frame before you order.",
    },
  },
];

export default async function YdelserPage(props: { params: Promise<{ lang: Lang }> }) {
  const params = await props.params;
  const { lang } = params;
  const c = copy[lang];
  return (
    <>
      <PageSchema
        lang={lang}
        type="CollectionPage"
        route="/ydelser"
        name={c.title}
        description={c.description}
      />

      <section className="py-10 sm:py-20">
        <Container>
          <PageHeader
            title={c.title}
            description={c.description}
            lang={lang}
            href="/ydelser"
            crumb={lang === "da" ? "Ydelser" : "Services"}

            updated="/ydelser"
            wide
          />

          {/* Was a hand-rolled Link card with a .plate and an 11px chip. It is
              the same object as the repair tiles — a card that goes somewhere —
              so it is the same component, and the site stops running two card
              languages on two pages. */}
          <div className="mt-12 grid grid-cols-1 gap-4 sm:mt-16 sm:grid-cols-2 sm:gap-5 lg:grid-cols-3">
            {services.map((service) => (
              <ServiceTile
                key={service.title.da}
                href={localePath(service.href, lang)}
                title={service.title[lang]}
                summary={service.description[lang]}
                prompt={service.linkLabel[lang]}
                headingLevel={2}
              />
            ))}
          </div>
        </Container>
      </section>

      <section className="border-y border-white/10 bg-ink-900 py-10 sm:py-20">
        <Container>
          <div className="split">
            <div>
              <h2 className="text-balance font-display t-h2 font-extrabold tracking-display text-paper">
                {c.processTitle}
              </h2>
              <p className="mt-3 text-base leading-[1.75] text-paper/75">{c.processSub}</p>
            </div>

            <ol className="mt-8 space-y-2">
              {steps.map((step, index) => (
                <li key={step.title.da} className="relative">
                  {index < steps.length - 1 && (
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute -bottom-3 left-[22px] top-[68px] w-px bg-white/15"
                    />
                  )}
                  <Link
                    href={localePath(`/ydelser/${step.slug}`, lang)}
                    className="group -mx-4 flex gap-5 rounded-xl px-4 py-4 transition-colors hover:bg-white/5 sm:gap-6"
                  >
                    <StepNode n={index + 1} className="relative" />
                    <div className="min-w-0">
                      <h3 className="text-lg font-semibold text-paper transition-colors group-hover:text-brand-300">
                        {step.title[lang]}
                      </h3>
                      <p className="mt-2 text-base leading-[1.75] text-paper/75">
                        {tie(step.description[lang])}
                      </p>
                      {/* The whole row is the link and its title turns blue
                          under the pointer, so the cue is for touch only, as
                          on the cards (ServiceTile): four "Læs mere" in a
                          column were the one repeated phrase on the page. */}
                      <span className="mt-3 inline-flex items-center gap-2 text-sm font-semibold text-brand-300 [@media(hover:hover)]:hidden">
                        {c.stepLink}
                      </span>
                    </div>
                  </Link>
                </li>
              ))}
            </ol>

            <div className="mt-12 plate p-6 sm:p-8">
              <h3 className="text-lg font-semibold text-paper">{c.qualityTitle}</h3>
              <p className="mt-3 max-w-[42em] text-base leading-[1.75] text-paper/75">
                {c.qualityBody}
              </p>
              <Link
                href={localePath("/kvalitet", lang)}
                className="mt-5 inline-flex min-h-[44px] items-center gap-2 text-base font-semibold text-brand-300 transition hover:text-paper"
              >
                {c.qualityLink}
              </Link>
            </div>
          </div>
        </Container>
      </section>

      <Faq lang={lang} />

      {/* The quality section says the machines are reset before they go on;
          this is what the levels of "reset" actually are. */}
      <FactNote lang={lang} ids={["nistSanitization"]} />

      <CtaSection
        lang={lang}
        title={{ da: "Hvilken del skal vi tage os af?", en: "Which part shall we take on?" }}
        body={{
          da: "Beskriv opgaven, fra indkøb til klargøring eller opkøb af det gamle, så sender vi et forslag.",
          en: "Describe the job, from sourcing to preparation or buying back the old equipment, and we send a proposal.",
        }}
      />
    </>
  );
}
