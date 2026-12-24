import type { Metadata } from "next";
import Link from "next/link";
import { buttonClass } from "@/components/Button";
import { Check } from "lucide-react";
import Container from "@/components/Container";
import RelatedLinks from "@/components/RelatedLinks";
import BuybackJourney from "@/components/BuybackJourney";
import ContactForm from "@/components/ContactForm";
import CtaSection from "@/components/CtaSection";
import { localePath, metaFor, type Lang } from "@/lib/i18n";
import PageSchema from "@/components/PageSchema";
import FactNote from "@/components/FactNote";

const copy = {
  da: {
    metaTitle: "Sælg brugt IT-udstyr – vi henter og sletter data | Kestro",
    metaDescription:
      "Vi køber brugte computere, telefoner og tablets fra virksomheder i Danmark og Norge, henter dem og sletter lagermedierne. I får en vurdering først.",
    title: "Sælg jeres brugte IT-udstyr",
    /* Answer first: yes, what, and what happens to the data. */
    description:
      "Vi køber brugte erhvervscomputere, telefoner og tablets fra virksomheder i Danmark og Norge. Vi henter dem, sletter lagermedierne og giver dem et nyt liv – og I får en vurdering, før I beslutter jer.",
    howTitle: "Hvordan foregår et salg?",
    buyTitle: "Hvad køber I?",
    buyNote: "Er I i tvivl, om jeres udstyr er relevant? Spørg os – vi kigger gerne på det.",
    dataTitle: "Hvad sker der med vores data?",
    dataBody:
      "Enhederne får slettet lagermedierne, før de klargøres til videresalg. Har I særlige krav til dokumentation for datasletning – fx i forbindelse med jeres GDPR-procedurer – så sig til, når I kontakter os, så aftaler vi, hvordan det håndteres.",
    fleetTitle: "Skal hele flåden skiftes ud på én gang?",
    fleetBody:
      "Så kan vi håndtere begge ender: vi køber det gamle udstyr og leverer de nye enheder. Værdien af det brugte kan modregnes i det nye indkøb, så I får én aftale i stedet for to forløb.",
    fleetLink: "Se flådeløsninger",
    overstockTitle: "Også overskudslager og returvarer",
    overstockBody1:
      "Vi køber også udstyr, som aldrig nåede ud til en kunde: returvarer, demoenheder, varer fra en aflyst ordre eller modeller, der ikke blev solgt. Det står og taber værdi, hver måned der går.",
    overstockBody2:
      "Vi finder køberen først, så varerne aldrig skal stå på et lager hos os. Derfor kan vi også tage partier, en almindelig opkøber ville sige nej til. Skriv modeller, antal og stand ind i beskeden herunder – gerne som en liste – så siger vi ærligt, om vi kan afsætte det – og hvad det realistisk er værd.",
    formTitle: "Fortæl os, hvad I har",
    formBody: "Udfyld formularen, så vender vi tilbage med en vurdering.",
  },
  en: {
    metaTitle: "Sell used IT equipment — collection, data erasure | Kestro",
    metaDescription:
      "We buy used computers, phones and tablets from firms in Denmark and Norway, collect them and erase all of their storage. You get a valuation first.",
    title: "Sell your company's used IT equipment to us",
    description:
      "We buy used business computers, phones and tablets from companies in Denmark and Norway. We collect them, erase the storage and give them a second life — and you get a valuation before you decide.",
    howTitle: "How does a sale work?",
    buyTitle: "What do you buy?",
    buyNote: "Not sure whether your equipment is relevant? Ask us — we are happy to look at it.",
    dataTitle: "What happens to our data?",
    dataBody:
      "Machines have their storage media erased before they are prepared for resale. If you have specific requirements for erasure documentation — for your GDPR procedures, for instance — say so when you contact us and we agree how it is handled.",
    fleetTitle: "Replacing the whole fleet at once?",
    fleetBody:
      "Then we can handle both ends: we buy the old equipment and deliver the new machines. The value of the used kit can be offset against the new purchase, so you get one agreement instead of two processes.",
    fleetLink: "See fleet solutions",
    overstockTitle: "Overstock and returns as well",
    overstockBody1:
      "We also buy equipment that never reached a customer: returns, demo units, goods from a cancelled order or models that never sold. It loses value every month it stands still.",
    overstockBody2:
      "We find the buyer first, so the goods never sit in a warehouse of ours. That is why we can also take batches an ordinary buyer would turn down. Write the models, quantity and condition in the message below – a list is fine – and we will tell you honestly whether we can place it — and what it is realistically worth.",
    formTitle: "Tell us what you have",
    formBody: "Fill in the form and we will come back with a valuation.",
  },
} satisfies Record<Lang, Record<string, string>>;

const formCopy = {
  subjectPrefix: { da: "Salg af brugt udstyr", en: "Selling used equipment" },
  messagePlaceholder: {
    da: "Antal enheder, modeller, cirka alder og stand – samt hvornår udstyret er klar til afhentning.",
    en: "Quantity, models, rough age and condition — and when the equipment is ready for collection.",
  },
};

export async function generateMetadata(props: {
  params: Promise<{ lang: Lang }>;
}): Promise<Metadata> {
  const params = await props.params;
  const c = copy[params.lang];
  return {
    title: c.metaTitle,
    description: c.metaDescription,
    ...metaFor("/saelg-til-os", params.lang),
  };
}

const accepted = [
  { da: "Bærbare computere", en: "Laptops" },
  { da: "Stationære computere", en: "Desktop computers" },
  { da: "Mini-pc'er", en: "Mini PCs" },
  { da: "Skærme", en: "Monitors" },
  { da: "Tablets", en: "Tablets" },
  { da: "Smartphones", en: "Smartphones" },
  { da: "Smartwatches", en: "Smartwatches" },
  { da: "Dockingstationer", en: "Docking stations" },
  { da: "Serverudstyr (efter aftale)", en: "Server equipment (by arrangement)" },
];

export default async function SaelgTilOsPage(props: { params: Promise<{ lang: Lang }> }) {
  const params = await props.params;
  const { lang } = params;
  const c = copy[lang];
  return (
    <>
      <PageSchema lang={lang} route="/saelg-til-os" name={c.title} description={c.description} />

      <BuybackJourney lang={lang} title={c.title} howTitle={c.howTitle} action={c.formTitle} />

      <section className="bg-ink-900 py-10 sm:py-20">
        <Container>
          {/* Five and seven of twelve, the same columns as the form section
              under it, so the right-hand headings of the two bands start on
              one line (5 December 2026: half and half here, five and seven
              there, 54px apart). */}
          <div className="grid grid-cols-1 gap-12 lg:grid-cols-12 lg:gap-16">
            <div className="lg:col-span-5">
              <h2 className="text-balance font-display t-h2 font-extrabold tracking-display text-paper">
                {c.buyTitle}
              </h2>
              {/* A checklist, not pills: rounded plate-sm pills are the
                  site's onward links, and these went nowhere when tapped. */}
              {/* One column from lg to xl: in five of twelve columns at 1024
                  the two-column list broke "Bærbare computere" and every
                  other item onto two lines (23 December 2026). */}
              <ul className="mt-6 grid grid-cols-1 gap-x-6 gap-y-2.5 min-[400px]:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
                {accepted.map((item) => (
                  <li key={item.da} className="flex gap-2.5 text-base leading-6 text-paper/85">
                    <Check
                      aria-hidden="true"
                      className="mt-1 h-4 w-4 flex-none text-brand-300"
                      strokeWidth={2}
                    />
                    {item[lang]}
                  </li>
                ))}
              </ul>
              <p className="mt-5 text-sm leading-[1.6] text-paper/65">{c.buyNote}</p>
            </div>

            {/* The data answer and the fleet offer as two panels on the
                right (24 December 2026): the answer stood as loose text
                beside the list and ended halfway down it, and the fleet
                panel ran the whole width with its button 700px from its
                words at 1920. Stacked here, each panel ends where its text
                does and the button stays beside it. */}
            <div className="grid gap-5 lg:col-span-7 lg:self-start">
              <div className="plate p-6 sm:p-8">
                <h2 className="text-balance font-display t-h3 font-bold tracking-tight text-paper">
                  {c.dataTitle}
                </h2>
                <p className="mt-3 max-w-[42em] text-base leading-[1.75] text-paper/75">{c.dataBody}</p>
              </div>
              <div className="plate p-6 sm:p-8">
                <h2 className="text-balance font-display t-h3 font-bold tracking-tight text-paper">
                  {c.fleetTitle}
                </h2>
                <p className="mt-3 max-w-[42em] text-base leading-[1.75] text-paper/75">{c.fleetBody}</p>
                <Link
                  href={localePath("/flaadeloesninger", lang)}
                  className={`${buttonClass("secondary")} mt-5`}
                >
                  {c.fleetLink}
                </Link>
              </div>
            </div>
          </div>
        </Container>
      </section>

      <section className="py-10 sm:py-20">
        <Container>
          {/* Text and form side by side from lg: the form was a 600px column
              under the text with the right half of the screen empty beside
              both. On a phone the order is the same as before. From lg the
              text stays in view beside the form while it is filled in: it is
              a third of the form's height and left that much empty under it
              (10 December 2026). */}
          <div className="grid max-w-3xl gap-14 lg:max-w-none lg:grid-cols-12 lg:gap-16">
            <div className="lg:sticky lg:top-28 lg:col-span-5 lg:self-start">
              <h2 className="text-balance font-display t-h2 font-extrabold tracking-display text-paper">
                {c.overstockTitle}
              </h2>
              <p className="mt-4 text-base leading-[1.75] text-paper/75">{c.overstockBody1}</p>
              <p className="mt-4 text-base leading-[1.75] text-paper/75">{c.overstockBody2}</p>
            </div>

            <div className="lg:col-span-7">
              <h2
                id="saelg-formular"
                className="text-balance font-display t-h2 font-extrabold tracking-display text-paper"
              >
                {c.formTitle}
              </h2>
              <p className="mt-3 text-base leading-[1.75] text-paper/75">{c.formBody}</p>

              <div className="mt-8 plate p-6 sm:p-8">
                <ContactForm
                  lang={lang}
                  subjectPrefix={formCopy.subjectPrefix}
                  messagePlaceholder={formCopy.messagePlaceholder}
                />
              </div>
            </div>
          </div>
        </Container>
      </section>

      <RelatedLinks
        lang={lang}
        links={[
          {
            href: "/vejledninger/slet-data-foer-du-saelger",
            label: { da: "Sådan sletter I data først", en: "How to erase the data first" },
          },
          {
            href: "/ydelser/overskudslager-og-returvarer",
            label: { da: "Overskudslager og returvarer", en: "Surplus stock and returns" },
          },
          {
            href: "/ydelser",
            label: { da: "Det, vi ellers hjælper med", en: "What else we help with" },
          },
        ]}
      />

      <FactNote lang={lang} ids={["nistSanitization"]} />

      <CtaSection lang={lang} intent="buyback" />
    </>
  );
}
