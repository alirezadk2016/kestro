import type { Metadata } from "next";
import Link from "next/link";
import { Check, Info } from "lucide-react";
import Container from "@/components/Container";
import RelatedLinks from "@/components/RelatedLinks";
import PageHeader from "@/components/PageHeader";
import CtaSection from "@/components/CtaSection";
import { localePath, metaFor, type Lang } from "@/lib/i18n";
import PageSchema from "@/components/PageSchema";
import FactNote from "@/components/FactNote";
import { buttonClass } from "@/components/Button";
import GradeComparison from "@/components/GradeComparison";

const copy = {
  da: {
    metaTitle: "Refurbished computere: grad A, B og C og garanti | Kestro",
    metaDescription:
      "Hvad grad A, B og C dækker, hvad en funktionstest skal indeholde, og hvilke garantivilkår I bør have på skrift, før I køber brugt eller refurbished IT.",
    title: "Stand, test og garanti på refurbished computere",
    description:
      "»Brugt« siger ikke i sig selv noget om kvalitet. Her er den gradering, mange i branchen bruger, hvad en ordentlig funktionstest dækker, og hvad I altid bør få oplyst skriftligt – også af os.",
    gradingTitle: "Hvad betyder A, B og C?",
    gradingBody:
      "Graden beskriver, hvordan maskinen ser ud – ikke hvordan den virker. Alt udstyr skal bestå den samme funktionstest, uanset grad. Nogle leverandører kalder det guld, sølv og bronze, men det dækker over det samme.",
    suits: "Passer til:",
    warning:
      "Der findes ingen fælles standard for, hvad et bogstav betyder. To leverandører kan kalde den samme maskine grad A og grad B. Bed derfor altid om en beskrivelse af standen i ord – ikke bare et bogstav.",
    testTitle: "Hvad skal en funktionstest dække?",
    testBody:
      "Det er her, forskellen mellem en billig og en dyr leverandør ligger. En maskine, der »starter op«, er ikke testet. Det her er, hvad vi kræver, før udstyret sendes videre til jer:",
    testNote:
      "Batteriet er let at springe over, fordi et slidt batteri kan klare en kort test og alligevel ikke holde en arbejdsdag. Spørg til den målte kapacitet.",
    dataTitle: "Hvad med data på brugt udstyr?",
    dataBody1:
      "Både når I køber og når I sælger, er data det punkt, der kan koste dyrt. En formateret disk er ikke en slettet disk. Data skal overskrives efter en anerkendt metode, eller disken skal destrueres fysisk, og der skal følge dokumentation med pr. enhed – ikke pr. leverance.",
    dataBody2:
      "Sælger I jeres gamle maskiner, så bed om en sletterapport med serienummer for hver enkelt enhed. Det er det dokument, I skal kunne vise frem, hvis nogen spørger, hvor persondata fra de gamle computere blev af.",
    warrantyTitle: "Hvilken garanti følger med?",
    warrantyBody1:
      "Garantien på brugt erhvervsudstyr afhænger af, hvem der står bag den enkelte leverance, og hvor gammelt udstyret er. Nogle maskiner har stadig producentens egen garanti; andre dækkes af leverandøren. Derfor lover vi ikke et fast antal måneder på forhånd.",
    warrantyBody2:
      "Til gengæld står garantiperioden skriftligt i tilbuddet, sammen med hvem I skal kontakte, hvis noget går i stykker. Får I et tilbud – fra os eller fra andre – hvor det ikke fremgår, så spørg, inden I skriver under.",
    disclosureTitle: "Hvad får I oplyst, før I bestiller?",
    disclosureBody:
      "Vi skaffer til hver ordre, så vi kender udstyret, før I siger ja. Alt herunder står i tilbuddet:",
    notIncludedTitle: "Det følger typisk ikke med som standard",
    notIncludedBody:
      "Strømforsyninger, kabler, dockingstationer, tasker og mus følger sjældent med brugt udstyr, medmindre det er aftalt. Det er en klassisk grund til, at et billigt tilbud pludselig ikke er billigt. Sig til fra start, så regner vi det med.",
    cta: "Få et gennemskueligt tilbud",
  },
  en: {
    metaTitle: "Refurbished grades A, B, C and warranty explained | Kestro",
    metaDescription:
      "What grades A, B and C cover, what a function test should include, and which warranty terms to get in writing before you buy used or refurbished IT.",
    title: "Condition, testing and warranty on refurbished computers",
    description:
      "“Used” says nothing about quality on its own. Here is the grading much of the industry uses, what a proper function test covers, and what you should always get in writing — from us as well.",
    gradingTitle: "What do A, B and C mean?",
    gradingBody:
      "The grade describes how the machine looks — not how it works. All equipment has to pass the same function test, whatever the grade. Some suppliers call it gold, silver and bronze, but it means the same thing.",
    suits: "Suits:",
    warning:
      "There is no shared standard for what a letter means. Two suppliers can call the same machine grade A and grade B. So always ask for the condition described in words — not just a letter.",
    testTitle: "What does a function test have to cover?",
    testBody:
      "This is where a cheap supplier and a good one differ. A machine that “boots up” has not been tested. This is what we require before equipment is passed on to you:",
    testNote:
      "The battery is easy to skip, because a worn battery can pass a short test and still not last a working day. Ask for the measured capacity.",
    dataTitle: "What about data on used equipment?",
    dataBody1:
      "Both when you buy and when you sell, data is the thing that can get expensive. A formatted disk is not an erased disk. Data has to be overwritten by a recognised method, or the disk destroyed physically, and documentation has to follow per device — not per delivery.",
    dataBody2:
      "If you are selling your old machines, ask for an erasure report with a serial number for each individual device. That is the document you need to be able to produce if anyone asks where the personal data from the old computers went.",
    warrantyTitle: "What warranty is included?",
    warrantyBody1:
      "The warranty on used business equipment depends on who stands behind the individual delivery and how old the equipment is. Some machines still carry the manufacturer's own warranty; others are covered by the supplier. That is why we do not promise a fixed number of months up front.",
    warrantyBody2:
      "What we do is put the warranty period in writing in the quote, along with who to contact if something breaks. If you get a quote — from us or anyone else — where that is missing, ask before you sign.",
    disclosureTitle: "What are you told before you order?",
    disclosureBody:
      "We source per order, so we know the equipment before you say yes. Everything below is in the quote:",
    notIncludedTitle: "What is usually not included as standard",
    notIncludedBody:
      "Power supplies, cables, docking stations, bags and mice rarely come with used equipment unless it has been agreed. That is a classic reason a cheap quote suddenly is not cheap. Say it up front and we will include it.",
    cta: "Get a transparent quote",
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
    ...metaFor("/kvalitet", params.lang),
  };
}

const grades = [
  {
    grade: { da: "Grad A", en: "Grade A" },
    label: { da: "Som ny", en: "Like new" },
    description: {
      da: "Få eller ingen synlige brugsspor. På en armslængdes afstand ser maskinen ud som ny. Det er den dyreste grad, og forskellen til grad B er udelukkende kosmetisk.",
      en: "Few or no visible marks. At arm's length the machine looks new. It is the most expensive grade, and the difference from grade B is purely cosmetic.",
    },
    suits: {
      da: "ledelse, salg og medarbejdere, der sidder over for kunder.",
      en: "Management, sales and staff who sit across from customers.",
    },
  },
  {
    grade: { da: "Grad B", en: "Grade B" },
    label: { da: "Lette brugsspor", en: "Light marks" },
    description: {
      da: "Synlige, men små brugsspor: lette ridser på låg eller håndledsstøtte, måske en blank tast. Skærmen er uden fejl, og maskinen fungerer som en grad A.",
      en: "Visible but small marks: light scratches on the lid or palm rest, perhaps a shiny key. The screen is flawless and the machine performs like a grade A.",
    },
    suits: {
      da: "den typiske erhvervsmaskine. Her ligger ofte det bedste forhold mellem pris og stand.",
      en: "The typical business machine. This is often where price and condition balance best.",
    },
  },
  {
    grade: { da: "Grad C", en: "Grade C" },
    label: { da: "Tydelige brugsspor", en: "Clear marks" },
    description: {
      da: "Ridser, buler eller misfarvning, man lægger mærke til. Maskinen er stadig fuldt funktionsdygtig og testet på samme måde som de øvrige.",
      en: "Scratches, dents or discolouration you notice. The machine is still fully functional and tested exactly like the others.",
    },
    suits: {
      da: "lager, produktion, værksted og arbejdspladser, hvor udstyret alligevel får hårde vilkår.",
      en: "Warehouse, production, workshop and any desk where the equipment gets rough treatment anyway.",
    },
  },
];

const testPoints = [
  {
    da: "Batteriets faktiske kapacitet målt op mod ny – ikke bare »virker«",
    en: "The battery's actual capacity measured against new — not just “it works”",
  },
  {
    da: "Skærmen tjekkes for døde pixels, indbrændinger og lysforskelle",
    en: "The screen checked for dead pixels, burn-in and brightness differences",
  },
  {
    da: "Alle taster, touchpad og eventuel TrackPoint",
    en: "Every key, the trackpad and the TrackPoint where fitted",
  },
  {
    da: "Samtlige porte: USB, HDMI, netværk, lyd og kortlæser",
    en: "All ports: USB, HDMI, Ethernet, audio and card reader",
  },
  {
    da: "Wi-Fi, Bluetooth, kamera, mikrofon og højttalere",
    en: "Wi-Fi, Bluetooth, camera, microphone and speakers",
  },
  {
    da: "Blæser og temperatur under belastning",
    en: "Fan and temperature under load",
  },
  {
    da: "Diskens tilstand og resterende levetid (SMART-data)",
    en: "The disk's condition and remaining life (SMART data)",
  },
  {
    da: "BIOS nulstillet og fri for adgangskoder fra tidligere ejer",
    en: "BIOS reset and free of passwords from the previous owner",
  },
];

const disclosure = [
  {
    da: "Hvilken grad maskinerne har – og hvad det dækker over",
    en: "Which grade the machines are — and what that covers",
  },
  {
    da: "Batteriets tilstand i procent af ny kapacitet",
    en: "The battery's condition as a percentage of new capacity",
  },
  {
    da: "Den præcise konfiguration: processor, hukommelse, disk og skærm",
    en: "The exact configuration: processor, memory, disk and screen",
  },
  {
    da: "Hvilket tastaturlayout maskinerne leveres med",
    en: "Which keyboard layout the machines are delivered with",
  },
  {
    da: "Hvilken Windows-licens der følger med, og hvordan den er knyttet til maskinen",
    en: "Which Windows licence is included and how it is tied to the machine",
  },
  {
    da: "Hvad der er i kassen: strømforsyning, kabler, dock eller taske",
    en: "What is in the box: power supply, cables, dock or bag",
  },
  {
    da: "Garantiperioden og hvem der håndterer en fejl, hvis den opstår",
    en: "The warranty period and who handles a fault if one appears",
  },
];

export default async function KvalitetPage(props: { params: Promise<{ lang: Lang }> }) {
  const params = await props.params;
  const { lang } = params;
  const c = copy[lang];
  return (
    <>
      <PageSchema lang={lang} route="/kvalitet" name={c.title} description={c.description} />

      <section className="py-10 sm:py-20">
        <Container>
          <PageHeader
            title={c.title}
            description={c.description}
            lang={lang}
            href="/kvalitet"
            crumb={lang === "da" ? "Stand og kvalitet" : "Condition and quality"}

            updated="/kvalitet"
            wide
          />

          {/* Heading left, lead right from lg, as the page header above it
              (5 December 2026): the lead sat under the heading in the left
              half, with the right half empty above the full-width grades. */}
          {/* Under a hairline, with a section's air (round 40, 28 December
              2026): 48px under the header's date and with no line, the
              grades' heading read as a second title of the header. */}
          <div className="quality-grading-heading mt-12 border-t border-white/10 pt-12 sm:mt-16 sm:pt-16 lg:grid lg:grid-cols-2 lg:items-start lg:gap-12">
            <h2 className="text-balance font-display t-h2 font-extrabold tracking-display text-paper">
              {c.gradingTitle}
            </h2>
            <p className="mt-3 max-w-2xl text-base leading-[1.75] text-paper/75 lg:mt-1">{c.gradingBody}</p>
          </div>

          {/* Three grades are three parallel things: a row of plates from lg,
              not a stack in the left half of the page. */}
          <div>
            <GradeComparison
              lang={lang}
              suitsLabel={c.suits}
              grades={grades.map((grade) => ({
                grade: grade.grade[lang],
                label: grade.label[lang],
                description: grade.description[lang],
                suits: grade.suits[lang],
              }))}
            />

            {/* The row's width, as the grades panel above it (round 7): at
                max-w-3xl it hung under its left half. The line keeps 38em.
                Its icon and text on the grade panel's own lines: 22px in on a
                phone, 40 from sm, 16 after the icon (round 14: 20 and 12 left
                the two rows 6px apart on a phone and 20 on a desktop). */}
            {/* A footnote to the grades under a hairline, not a panel
                (23 December 2026): as a plate across the container its words
                took the left half and the right was 600px of empty box, and
                fitted to its words it stood under the cards like a lone one. */}
            {/* gap-5: the icon's 20px and 20 more put the words on the
                grade panel's text edge above (40px in), not 4px short. */}
            <div className="mt-8 flex gap-5 border-t border-white/10 pt-6">
              <Info className="mt-0.5 h-5 w-5 flex-shrink-0 text-paper/85" strokeWidth={2} />
              <p className="max-w-[38em] text-sm leading-[1.6] text-paper/85">{c.warning}</p>
            </div>
          </div>
        </Container>
      </section>

      <section className="border-y border-white/10 bg-ink-900 py-10 sm:py-20">
        <Container>
          <div className="split max-w-3xl">
            <h2 className="text-balance font-display t-h2 font-extrabold tracking-display text-paper">
              {c.testTitle}
            </h2>
            <p className="mt-3 text-base leading-[1.75] text-paper/75">{c.testBody}</p>

            <ul className="mt-8 grid grid-cols-1 gap-x-8 gap-y-3 sm:grid-cols-2">
              {testPoints.map((point) => (
                <li key={point.da} className="flex gap-3 text-sm leading-6 text-paper/75">
                  <Check
                    aria-hidden="true"
                    className="mt-1 h-4 w-4 flex-none text-brand-300"
                    strokeWidth={2}
                  />
                  {point[lang]}
                </li>
              ))}
            </ul>

            <p className="mt-8 max-w-2xl text-sm leading-[1.6] text-paper/75">{c.testNote}</p>
          </div>
        </Container>
      </section>

      <section className="py-10 sm:py-20">
        <Container>
          <div className="grid max-w-3xl gap-12 lg:max-w-none lg:grid-cols-2 lg:gap-16">
            <div>
              <h2 className="text-balance font-display t-h2 font-extrabold tracking-display text-paper">
                {c.dataTitle}
              </h2>
              <p className="mt-4 text-base leading-[1.75] text-paper/75">{c.dataBody1}</p>
              <p className="mt-4 text-base leading-[1.75] text-paper/75">{c.dataBody2}</p>
            </div>
            <div>
              <h2 className="text-balance font-display t-h2 font-extrabold tracking-display text-paper">
                {c.warrantyTitle}
              </h2>
              <p className="mt-4 text-base leading-[1.75] text-paper/75">{c.warrantyBody1}</p>
              <p className="mt-4 text-base leading-[1.75] text-paper/75">{c.warrantyBody2}</p>
            </div>
          </div>
        </Container>
      </section>

      <section className="border-t border-white/10 bg-ink-900 py-10 sm:py-20">
        <Container>
          <div className="split max-w-3xl">
            <h2 className="text-balance font-display t-h2 font-extrabold tracking-display text-paper">
              {c.disclosureTitle}
            </h2>
            <p className="mt-3 text-base leading-[1.75] text-paper/75">{c.disclosureBody}</p>

            <ul className="mt-8 space-y-3">
              {disclosure.map((item) => (
                <li key={item.da} className="flex gap-3 text-base leading-7 text-paper/75">
                  <Check
                    aria-hidden="true"
                    className="mt-1.5 h-4 w-4 flex-none text-brand-300"
                    strokeWidth={2}
                  />
                  {item[lang]}
                </li>
              ))}
            </ul>

            <div className="mt-10 plate p-6 sm:p-8">
              <h3 className="text-base font-semibold text-paper">{c.notIncludedTitle}</h3>
              <p className="mt-2 max-w-[42em] text-base leading-[1.75] text-paper/75">{c.notIncludedBody}</p>
              <Link
                href={localePath("/kontakt", lang)}
                className={`${buttonClass("primary")} mt-5`}
              >
                {c.cta}
              </Link>
            </div>
          </div>
        </Container>
      </section>

      <RelatedLinks
        lang={lang}
        links={[
          {
            href: "/vejledninger/tjek-brugt-baerbar-foer-koeb",
            label: { da: "Tjeklisten, I selv kan bruge", en: "The checklist you can use yourself" },
          },
          {
            href: "/vejledninger/tjek-batterikapacitet",
            label: { da: "Mål batteriets kapacitet selv", en: "Measure battery capacity yourself" },
          },
          {
            href: "/ydelser/klargoering-og-test",
            label: { da: "Sådan klargør og tester vi", en: "How we prepare and test" },
          },
          {
            href: "/maskinen",
            label: { da: "Delene i en erhvervsbærbar", en: "The parts inside a business laptop" },
          },
          {
            href: "/vejledninger/slet-data-foer-du-saelger",
            label: { da: "Sikker datasletning", en: "Secure data erasure" },
          },
          {
            href: "/vejledninger/windows-11-paa-aeldre-maskine",
            label: {
              da: "Windows 11 på ældre maskiner",
              en: "Windows 11 on older machines",
            },
          },
        ]}
      />

      <FactNote lang={lang} ids={["dkWarranty", "repairDirective"]} />

      <CtaSection
        lang={lang}
        title={{ da: "Vil I have standen på skrift?", en: "Want the condition in writing?" }}
        body={{
          da: "Skriv antal og opgave, så står grad, batteritilstand og konfiguration i tilbuddet, før I siger ja.",
          en: "Write the number and the job, and the grade, battery health and configuration are in the quote before you say yes.",
        }}
      />
    </>
  );
}
