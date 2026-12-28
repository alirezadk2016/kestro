import type { Metadata } from "next";
import MarkTile from "@/components/MarkTile";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Phone } from "lucide-react";
import Container from "@/components/Container";
import { type CraftMarkName } from "@/components/CraftMark";
import ForgedPanel from "@/components/ForgedPanel";
import Breadcrumbs from "@/components/Breadcrumbs";
import RelatedLinks from "@/components/RelatedLinks";
import TeamAvatar from "@/components/TeamAvatar";
import Faq from "@/components/Faq";
import { company, primaryContact } from "@/lib/company";
import { getTeam } from "@/lib/team";
import { localePath, metaFor, type Lang, type Localized } from "@/lib/i18n";
import PageSchema from "@/components/PageSchema";
import { buttonClass } from "@/components/Button";
import FleetRollout, { type RolloutPhase } from "@/components/FleetRollout";
import { tie } from "@/lib/typography";

/* A generated picture, the owner's choice for this page (2 December 2026). */
const HERO_ART = "/cards/fleet-scene.webp";

const copy = {
  da: {
    metaTitle: "Computere til medarbejdere – én model, én levering | Kestro",
    metaDescription:
      "Fra ti maskiner til hele virksomheden: samme konfiguration hele vejen rundt, samlet levering og de gamle maskiner hentet retur. Ét samlet tilbud.",
    title: "Computere til medarbejdere i hele virksomheden",
    intro:
      "Skal alle medarbejdere have en computer – eller skal hele flåden skiftes ud? Vi leverer renoverede erhvervsmaskiner i større antal, med den opsætning I vælger, og tager gerne jeres gamle udstyr i bytte.",
    sendEnquiry: "Få et tilbud",
    seeRollout: "Se forløbet uge for uge",
    heroAlt:
      "En lang række ens, åbne bærbare computere på et arbejdsbord i et værksted med store vinduer i aftenlys.",
    talkTo: "Tal med",
    capabilitiesTitle: "Det, større indkøb kræver",
    scaleTitle: "Ti, halvtreds og to hundrede maskiner er tre forskellige opgaver",
    scaleLead:
      "Antallet ændrer både prisen og måden, indkøbet gribes an på, fordi vi skaffer maskinerne til hver ordre i stedet for at sælge fra lager.",
    scaleClose:
      "Prisen pr. enhed afhænger af model, stand og specifikation, og af, hvad der kan skaffes – ikke af antallet alene.",
    scaleCloseLink: "Hvad der afgør prisen",
    rolloutTitle: "Sådan forløber en flådeleverance, uge for uge",
    rolloutLead:
      "Rækkefølgen er den samme hver gang. Ugerne er vejledende, fordi de afhænger af antal og specifikation, og af, hvad leverandørnetværket har.",
    tradeTitle: "Ud med det gamle, ind med det nye – i én aftale",
    tradeBody:
      "Vi kan købe jeres gamle udstyr og modregne værdien i det nye indkøb – én aftale i stedet for to forløb.",
    tradeLink: "Læs mere om, hvad vi køber",
    faqTitle: "Spørgsmål om større ordrer",
    ctaTitle: "Skal vi regne på jeres flåde?",
    ctaBody:
      "Send en forespørgsel med antal og ønsket specifikation, så vender vi tilbage med, hvad vi kan skaffe.",
    ctaButton: "Send forespørgsel",
  },
  en: {
    metaTitle: "Business computers in bulk — fleet solutions | Kestro",
    metaDescription:
      "From 10 machines to the whole company: one configuration across the fleet, a single delivery and the old machines collected. All of it in one quote.",
    title: "Computers for every employee in the company",
    intro:
      "Does every employee need a computer — or does the whole fleet need replacing? We deliver refurbished business machines in volume, with the configuration you choose, and we are happy to take your old equipment in part exchange.",
    sendEnquiry: "Get a quote",
    seeRollout: "See the rollout week by week",
    heroAlt:
      "A long row of identical open laptops on a workbench in a workshop with tall windows in evening light.",
    talkTo: "Talk to",
    capabilitiesTitle: "What a larger purchase actually needs",
    scaleTitle: "Ten, fifty and two hundred machines are three different jobs",
    scaleLead:
      "Quantity changes both the price and how the purchase is run, because we source the machines for each order rather than selling from stock.",
    scaleClose:
      "Price per unit depends on model, condition, specification and what can be sourced — not on quantity alone.",
    scaleCloseLink: "What decides the price",
    rolloutTitle: "How a fleet delivery runs, week by week",
    rolloutLead:
      "The order is the same every time. The weeks are indicative, because they depend on quantity, specification and what the supplier network has.",
    tradeTitle: "Old out and new in under one agreement",
    tradeBody:
      "We can buy your old equipment and offset its value against the new purchase — one agreement instead of two processes.",
    tradeLink: "Read more about what we buy",
    faqTitle: "Questions about larger orders",
    ctaTitle: "Shall we price up your fleet?",
    ctaBody:
      "Send an enquiry with quantity and the specification you want, and we will come back with what we can source.",
    ctaButton: "Send enquiry",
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
    ...metaFor("/flaadeloesninger", params.lang),
  };
}

const capabilities = [
  {
    title: {
      da: "Ensartet opsætning på tværs af flåden",
      en: "One configuration across the fleet",
    },
    description: {
      da: "Samme model og specifikation i hele leverancen, så IT-afdelingen supporterer én maskine – ikke ti.",
      en: "The same model and specification throughout, so IT supports one machine, not ten.",
    },
  },
  {
    title: {
      da: "Specifikationer tilpasset opgaven",
      en: "Specifications matched to the work",
    },
    description: {
      da: "Mere RAM til de tunge brugere, større SSD, bedre skærm – og gerne modeller, der kan opgraderes senere.",
      en: "More memory for the heavy users, a larger SSD, a better screen — and models that can be upgraded later.",
    },
  },
  {
    title: { da: "Windows, software og licenser", en: "Windows, software and licences" },
    description: {
      da: "Windows, drivere og dansk sprogopsætning på plads. Vi bruger jeres licensaftaler eller hjælper med nye.",
      en: "Windows, drivers and language settings in place. We use your licence agreements or help with new ones.",
    },
  },
  {
    title: {
      da: "Nordisk tastatur i hele leverancen",
      en: "Danish or Norwegian keyboards across the delivery",
    },
    description: {
      da: "Tastaturet skiftes til dansk eller norsk layout på hver maskine, der kommer fra udlandet.",
      en: "The keyboard is changed to a Danish or Norwegian layout on every machine that comes from abroad.",
    },
  },
];

/*
 * What actually changes with quantity.
 *
 * The page promised "from a single team to the whole company" in two
 * sentences. For a buyer who has to defend the purchase internally, the
 * useful answer is not that we scale — it is what gets harder, and where the
 * decision moves. Sourcing per order rather than from stock is exactly where
 * ten units and two hundred stop being the same job.
 */
/*
 * The one conversion target, with the volume band preselected.
 *
 * Step 3, rule 5: every CTA goes to /tilbud, and this page's goes there with
 * ?antal=50%2B. ContactForm already reads the parameter and prefills the
 * select — the link was simply never pointed at it. The buyer can still
 * change the band; this only saves the click for the reader this page is
 * written for.
 */
const QUOTE_HREF = "/tilbud?antal=50%2B";

/* What leaves and what arrives in a trade-in, from the rollout's last step
   and the trade-in sentence: nothing here that the page does not say. */
const tradeSides: { mark: CraftMarkName; title: Localized; body: Localized }[] = [
  {
    mark: "sustainable",
    title: { da: "Ud: det gamle udstyr", en: "Out: the old equipment" },
    body: {
      da: "Vi kan hente det, slette lagermedierne og købe det.",
      en: "We can collect it, erase the storage and buy it.",
    },
  },
  {
    mark: "delivery",
    title: { da: "Ind: den nye leverance", en: "In: the new delivery" },
    body: {
      da: "Med værdien af det gamle modregnet i samme aftale.",
      en: "With the value of the old offset in the same agreement.",
    },
  },
];

const scaleTiers = [
  {
    figure: "≤ 10",
    /* A no-break space keeps each figure with its unit: at 768 "enheder"
       stood alone on a second line (23 December 2026). */
    range: { da: "Op til omkring 10\u00a0enheder", en: "Up to around 10\u00a0units" },
    body: {
      da: "Én model i ét parti er som regel til at finde, og alt kan leveres på én gang. Det handler mest om at ramme den rigtige specifikation.",
      en: "One model in one batch is usually findable, and everything can arrive at once. It is mostly about getting the specification right.",
    },
  },
  {
    figure: "10–50",
    range: { da: "Omkring 10–50\u00a0enheder", en: "Around 10–50\u00a0units" },
    body: {
      da: "Halvtreds ens maskiner fra samme byggeår findes ikke altid. Så står valget mellem at vente, betale mere eller tage to nært beslægtede modeller – og I får at vide, hvad der reelt kan skaffes, før I binder jer.",
      en: "Fifty identical machines from the same build year are not always out there. Then the choice is to wait, pay more or take two closely related models — and you hear what can actually be sourced before you commit.",
    },
  },
  {
    figure: "50–200+",
    range: { da: "50–200+\u00a0enheder", en: "50–200+\u00a0units" },
    body: {
      da: "Indkøbet løber over flere leverandører, og leverancen deles i hold, så konfigurationen låses tidligt. Til gengæld er support på to hundrede ens maskiner en helt anden opgave end på to hundrede forskellige.",
      en: "Sourcing runs across several suppliers and the delivery is split into batches, so the configuration is locked early. In return, supporting two hundred identical machines is a different job from two hundred different ones.",
    },
  },
];

/*
 * The order of a fleet delivery.
 *
 * The weeks are labels for sequence, not a delivery promise — sourcing per
 * order means the duration genuinely depends on what the network has that
 * week. Saying so on the page is better than a number we would have to walk
 * back on the first order that took longer.
 */
const rolloutPhases: RolloutPhase[] = [
  {
    step: { da: "Uge 1", en: "Week 1" },
    title: { da: "Afklaring", en: "Scoping" },
    body: {
      da: "Antal, brugstyper og deadline – og om gammelt udstyr skal væk samtidig. Ud af det kommer én specifikation, vi begge kan læse.",
      en: "Quantity, user types and deadline — and whether old equipment has to go at the same time. Out of it comes one specification we can both read.",
    },
  },
  {
    step: { da: "Uge 1–2", en: "Weeks 1–2" },
    title: { da: "Sourcing og tilbud", en: "Sourcing and quote" },
    body: {
      da: "Vi vender tilbage med det, der faktisk kan skaffes: model, stand, antal, pris pr. enhed og leveringstid – eller det nærmeste alternativ.",
      en: "We come back with what can actually be sourced: model, condition, quantity, price per unit and delivery time — or the closest alternative.",
    },
    link: {
      href: "/ydelser/sourcing-og-indkoeb",
      label: { da: "Sådan arbejder vi med sourcing", en: "How we work with sourcing" },
    },
  },
  {
    step: { da: "Efter accept", en: "After acceptance" },
    title: { da: "Klargøring", en: "Preparation" },
    body: {
      da: "Test, RAM og lagring efter aftale, Windows og drivere, dansk eller norsk tastatur. Skal I bruge en serienummerliste til aktivregistret, aftales den her.",
      en: "Testing, memory and storage as agreed, Windows and drivers, a Danish or Norwegian keyboard. If you need a serial-number list for the asset register, it is agreed here.",
    },
    link: {
      href: "/ydelser/klargoering-og-test",
      label: { da: "Hvad klargøringen omfatter", en: "What preparation covers" },
    },
  },
  {
    step: { da: "Levering", en: "Delivery" },
    title: { da: "Samlet eller i hold", en: "In one go or in batches" },
    body: {
      da: "Ved større ordrer kan I rulle ud på den første portion, mens resten er på vej.",
      en: "On larger orders you can roll out the first portion while the rest is on its way.",
    },
    link: {
      href: "/ydelser/levering",
      label: { da: "Levering til virksomheden", en: "Delivery to the company" },
    },
  },
  {
    step: { da: "Efter levering", en: "After delivery" },
    title: { da: "Det gamle og det næste", en: "The old and the next" },
    body: {
      da: "Vi kan hente det gamle udstyr, slette lagermedierne og modregne værdien. Den aftalte konfiguration kan holdes ved lige til nye medarbejdere.",
      en: "We can collect the old equipment, erase the storage and offset its value. The agreed configuration can be kept on file for new employees.",
    },
    link: {
      href: "/ydelser/opstart-af-arbejdspladser",
      label: { da: "Opstart af nye arbejdspladser", en: "Setting up new workstations" },
    },
  },
];

const enterpriseFaqs = [
  {
    question: { da: "Kan vi købe bærbare i større antal?", en: "Can we buy laptops in bulk?" },
    answer: {
      da: "Ja – bærbare, stationære og skærme. Vi skaffer maskinerne til den enkelte ordre frem for at sælge fra et fast lager, så antallet afhænger af, hvad der kan skaffes til den ønskede specifikation og tidsramme. Fortæl os omfanget, så melder vi tilbage med, hvad vi kan levere og hvornår.",
      en: "Yes — laptops, desktops and monitors. We source per order rather than selling from fixed stock, so the number depends on what can be found at the specification and timing you want. Tell us the scope and we come back concretely on what we can deliver and when.",
    },
  },
  {
    question: {
      da: "Kan vi få samme model til alle medarbejdere?",
      en: "Can we get the same model for everyone?",
    },
    answer: {
      da: "Ja, det er typisk det, større kunder ønsker. Vi går efter én konfiguration i hele leverancen, så support og udrulning bliver enklere. Er en enkelt model ikke tilgængelig i det antal, foreslår vi det nærmeste alternativ, før vi går videre.",
      en: "Yes, and it is usually what larger customers want. We aim for one configuration across the delivery, which makes support and rollout simpler. If a single model is not available in that quantity, we propose the closest alternative before going ahead.",
    },
  },
  {
    question: {
      da: "Kan vi selv bestemme RAM og lagring?",
      en: "Can we choose the memory and storage?",
    },
    answer: {
      da: "Ja. Vi opgraderer RAM og kan tilpasse lagring efter jeres behov. Skal maskinerne kunne opgraderes yderligere senere, prioriterer vi modeller, hvor det er muligt – sig til, hvis det er et krav.",
      en: "Yes. We upgrade memory and can match storage to what you need. If the machines have to be upgradable further down the line, we favour models where that is possible — say so if it is a requirement.",
    },
  },
  {
    question: {
      da: "Kan vi bytte vores gamle udstyr ind?",
      en: "Can we trade our old equipment in?",
    },
    answer: {
      da: "Ja. Vi køber brugt erhvervsudstyr, og værdien kan modregnes i et nyt indkøb, så I både slipper for det gamle og får det nye i én aftale.",
      en: "Yes. We buy used business equipment, and the value can be offset against a new purchase, so the old goes and the new arrives under one agreement.",
    },
  },
  {
    question: {
      da: "Laver I løbende aftaler frem for enkeltordrer?",
      en: "Do you do ongoing agreements rather than one-off orders?",
    },
    answer: {
      da: "Ja, det kan vi aftale. Har I løbende behov – fx maskiner til nye medarbejdere – kan vi holde en fast konfiguration ved lige, så I ikke skal specificere det forfra hver gang.",
      en: "Yes, that can be arranged. If you have a continuing need — machines for new employees, for instance — we can keep a fixed configuration on file so you do not have to specify it again each time.",
    },
  },
  {
    question: {
      da: "Leveres maskinerne med Windows og licenser?",
      en: "Do the machines come with Windows and licences?",
    },
    answer: {
      da: "Ja. Maskinerne kan leveres med Windows installeret, drivere og dansk sprogopsætning. Har I egne licensaftaler eller et image, I ruller ud, bruger vi dem – ellers hjælper vi med at få licenserne på plads, så flåden kører lovligt.",
      en: "Yes. Machines can arrive with Windows installed, drivers and the right language settings. If you have your own licence agreements or an image you roll out, we use those — otherwise we help get the licences in place so the fleet runs legally.",
    },
  },
  {
    question: {
      da: "Kan I skifte tastaturet til dansk layout på hele leverancen?",
      en: "Can you change the keyboard to a Nordic layout across the delivery?",
    },
    answer: {
      da: "Ja. Det er en fast del af klargøringen, når maskinerne kommer fra udlandet – så medarbejderne ikke skal lede efter æ, ø og å.",
      en: "Yes. It is a standard part of the preparation when machines come from abroad — so nobody has to hunt for æ, ø and å.",
    },
  },
  {
    question: {
      da: "Hvad sker der, hvis behovet ændrer sig undervejs?",
      en: "What happens if the requirement changes along the way?",
    },
    answer: {
      da: "Sig til så tidligt som muligt. Er indkøbet ikke afsluttet, kan vi som regel justere antal eller specifikation undervejs. Er en del af leverancen allerede skaffet, gælder ændringen den resterende del – og vi siger klart, hvad der kan nås, og hvad der ikke kan.",
      en: "Tell us as early as you can. If the sourcing is not finished, we can usually adjust quantity or specification along the way. If part of the delivery has already been sourced, the change applies to what is left — and we say clearly what can still be done and what cannot.",
    },
  },
  {
    question: {
      da: "Kan leverancen deles op i flere hold?",
      en: "Can the delivery be split into batches?",
    },
    answer: {
      da: "Ja, og ved større ordrer er det ofte det bedste. I kan rulle ud på den første portion, mens resten skaffes, i stedet for at vente på, at hele flåden er samlet.",
      en: "Yes, and on larger orders it is often the better way. You can roll out the first portion while the rest is sourced, rather than waiting for the whole fleet to be assembled.",
    },
  },
  {
    question: { da: "Hvad med garanti og fakturering?", en: "What about warranty and invoicing?" },
    answer: {
      da: "Garantivilkår og betalingsbetingelser aftaler vi ud fra ordrens omfang. Vi gennemgår det med jer, før I binder jer til noget.",
      en: "Warranty terms and payment terms are agreed from the size of the order. We go through it with you before you commit to anything.",
    },
  },
];

export default async function FlaadeloesningerPage(props: { params: Promise<{ lang: Lang }> }) {
  const params = await props.params;
  const { lang } = params;
  const c = copy[lang];
  const salesContact = primaryContact(lang, await getTeam());

  /* Marked up from the same array <Faq> renders, so the answers Google reads
     and the answers on the page are the same text by construction. Same
     inline approach as /priser and /maskinen. */
  return (
    <>
      <PageSchema lang={lang} route="/flaadeloesninger" />

      {/* The header (2 December 2026). The owner called the grey T470
          snapshot amateur, then the line of three cut-out T480s ugly, and
          chose a generated picture for this page over a real photograph: the
          fleet room that stood here before 28 November (public/cards/
          fleet-scene.webp), a long bench of the same laptop in the blue hour.
          From lg it fills the right of the band and fades into the navy under
          the text, so no word sits on the picture; on a phone it is the top
          of the page and fades into the title. */}
      <section className="relative isolate overflow-hidden border-b border-white/10 bg-brand-950 text-white">
        <div className="relative aspect-[3/2] w-full lg:absolute lg:inset-y-0 lg:right-0 lg:aspect-auto lg:w-[62%]">
          <Image
            src={HERO_ART}
            alt={c.heroAlt}
            fill
            quality={88}
            priority
            fetchPriority="high"
            sizes="(min-width: 1024px) 62vw, 100vw"
            className="object-cover object-[60%_50%]"
          />
          {/* The fades that carry the picture into the page: down into the
              title on a phone, left into the text column from lg, and a
              little at the top and foot so the band has no hard edge. */}
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-b from-transparent via-transparent to-brand-950 lg:hidden"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 hidden bg-gradient-to-r from-brand-950 via-brand-950/55 to-transparent lg:block lg:w-3/5"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 hidden bg-[linear-gradient(180deg,rgb(11_20_38/0.55)_0%,transparent_22%,transparent_78%,rgb(11_20_38/0.8)_100%)] lg:block"
          />
        </div>

        <Container>
          <div className="relative pb-12 max-lg:-mt-10 sm:pb-16 lg:flex lg:min-h-[640px] lg:items-center lg:py-20 xl:min-h-[700px]">
            <div className="lg:max-w-[34rem] xl:max-w-[38rem]">
              <Breadcrumbs
                lang={lang}
                trail={[
                  {
                    name: lang === "da" ? "Flådeløsninger" : "Fleet solutions",
                    href: "/flaadeloesninger",
                  },
                ]}
                className="mb-8 sm:mb-10"
              />
              {/* No label over the title (round 24, 23 December 2026): a
                  blue word after a short rule was the template's eyebrow,
                  and the lead says who the page is for. */}
              <h1 className="text-balance font-display t-h1 font-extrabold tracking-display text-paper">
                {c.title}
              </h1>
              <p className="mt-6 text-pretty text-base leading-[1.7] text-paper/85 sm:text-lg sm:leading-[1.7]">
                {c.intro}
              </p>

              {/* One bar on a phone, as on the front page (round 27, 23
                  December 2026): the second action is a quiet link under the
                  first, not a second full-width box of the same height. */}
              <div className="mt-9 flex flex-col gap-1 sm:flex-row sm:flex-wrap sm:gap-4">
                <Link href={localePath(QUOTE_HREF, lang)} className={buttonClass("primary")}>
                  {c.sendEnquiry}
                  <ArrowRight aria-hidden="true" className="h-4 w-4 transition-transform group-hover:translate-x-1" strokeWidth={2} />
                </Link>
                <a
                  href="#fleet-rollout-title"
                  className={`${buttonClass("secondary")} max-sm:min-h-[44px] max-sm:border-transparent max-sm:bg-transparent max-sm:text-paper/85`}
                >
                  {c.seeRollout}
                </a>
                {salesContact.phoneHref && (
                  <a href={`tel:${salesContact.phoneHref}`} className={buttonClass("secondary")}>
                    <Phone className="h-4 w-4" strokeWidth={2} />
                    {salesContact.phoneDisplay}
                  </a>
                )}
              </div>

              <div className="mt-10 flex items-center gap-3 border-t border-white/10 pt-6 text-sm text-paper/75">
                <TeamAvatar
                  member={salesContact}
                  lang={lang}
                  size={40}
                  tone="plate"
                  className="h-10 w-10"
                />
                <span>
                  {c.talkTo} <span className="font-semibold text-white">{salesContact.name}</span>,{" "}
                  {salesContact.role[lang].toLowerCase()}
                </span>
              </div>
            </div>
          </div>
        </Container>
      </section>

      <section className="py-10 sm:py-20">
        <Container>
          {/* Split like every section under it: the heading held on the left
              from lg, the four panels on the right. It was the one section
              left as a heading alone over a full-width grid, and at 1920 its
              panels were one thin line of text each. */}
          <div className="split">
            <h2 className="text-balance font-display t-h2 font-extrabold tracking-display text-paper">
              {c.capabilitiesTitle}
            </h2>

            {/* Panels, not cards: these describe what the service covers and
              there is nowhere for them to go. ForgedPanel without an href is
              static: a card that answers the pointer is saying it is
              clickable. */}
            <div className="mt-8 grid grid-cols-1 gap-4 sm:mt-12 sm:gap-6 md:grid-cols-2 lg:mt-0 lg:grid-cols-1 xl:grid-cols-2">
              {capabilities.map((item) => (
                /* No mark (round 22, 23 December 2026): an icon tile on each
                 panel was the icon-tile grid in its plainest form, and the
                 heading already names the need. */
                <ForgedPanel key={item.title.da} faceClassName="p-5 sm:p-7">
                  <div className="flex items-start">
                    <div className="min-w-0">
                      <h3 className="font-display t-h3 font-bold tracking-tight text-paper">
                        {item.title[lang]}
                      </h3>
                      <p className="mt-2 text-sm leading-[1.65] text-paper/75">
                        {tie(item.description[lang])}
                      </p>
                    </div>
                  </div>
                </ForgedPanel>
              ))}
            </div>
          </div>
        </Container>
      </section>

      <section className="border-y border-white/10 bg-ink-900 py-14 sm:py-20">
        <Container>
          <div className="split">
            <h2 className="text-balance font-display t-h2 font-extrabold tracking-display text-paper">
              {c.scaleTitle}
            </h2>
            <p className="mt-4 max-w-2xl text-base leading-[1.75] text-paper/75 lg:mt-0">
              {c.scaleLead}
            </p>
          </div>

          {/* The quantity as the figure a buyer looks for first, large, and
              the range in words under it as the heading. Three plates that
              opened on a small bold line read as three paragraphs. */}
          {/* Three across from lg only (round 36): at 768 three columns ran
              twenty characters a line and broke "Omkring 10–50 enheder" at
              its dash. Between md and lg each tier is a row, the figure
              beside its words. */}
          <div className="mt-10 grid grid-cols-1 gap-4 sm:mt-14 sm:gap-6 lg:grid-cols-3">
            {scaleTiers.map((tier) => (
              <div
                key={tier.range.da}
                className="plate flex flex-col p-6 sm:p-8 md:max-lg:flex-row md:max-lg:items-start md:max-lg:gap-10"
              >
                <p
                  aria-hidden="true"
                  className="font-display t-h1 font-extrabold tabular-nums tracking-display text-paper md:max-lg:w-48 md:max-lg:flex-none"
                >
                  {tier.figure}
                </p>
                <div className="min-w-0">
                  <h3 className="mt-3 border-t border-white/10 pt-4 text-base font-semibold text-paper md:max-lg:mt-1.5 md:max-lg:border-t-0 md:max-lg:pt-0">
                    {tier.range[lang]}
                  </h3>
                  <p className="mt-2 text-sm leading-[1.65] text-paper/75">{tie(tier.body[lang])}</p>
                </div>
              </div>
            ))}
          </div>

          <div className="mt-10 flex flex-col gap-4 border-t border-white/10 pt-6 sm:flex-row sm:items-center sm:justify-between sm:gap-8">
            <p className="max-w-2xl text-base leading-[1.75] text-paper/75">{c.scaleClose}</p>
            {/* flex-none and nowrap: beside the sentence at 768 the button
                broke its label onto two lines (23 December 2026). */}
            <Link
              href={localePath("/priser", lang)}
              className={`${buttonClass("secondary")} flex-none whitespace-nowrap`}
            >
              {c.scaleCloseLink}
            </Link>
          </div>
        </Container>
      </section>

      <FleetRollout
        lang={lang}
        title={c.rolloutTitle}
        lead={c.rolloutLead}
        phases={rolloutPhases}
      />

      {/* Trade-in as one band across the page: the agreement on the left,
          what goes out and what comes in on the right. It was a tinted box
          in the left half of an empty row. The process itself lives on
          /saelg-til-os. */}
      <section className="border-t border-white/10 py-10 sm:py-20">
        <Container>
          <div className="plate grid grid-cols-1 gap-8 p-6 sm:p-10 lg:grid-cols-12 lg:items-center lg:gap-14">
            <div className="lg:col-span-7">
              <h2 className="text-balance font-display t-h2 font-extrabold tracking-display text-paper">
                {c.tradeTitle}
              </h2>
              <p className="mt-4 max-w-xl text-base leading-[1.75] text-paper/75">{c.tradeBody}</p>
              <Link
                href={localePath("/saelg-til-os", lang)}
                className={`${buttonClass("secondary")} mt-7 max-[359px]:!px-4`}
              >
                {c.tradeLink}
              </Link>
            </div>
            <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:col-span-5 lg:grid-cols-1">
              {tradeSides.map((side) => (
                <div key={side.title.da} className="plate-sm rounded-lg p-5">
                  <dt className="flex items-center gap-3 font-display text-base font-bold text-paper">
                    <MarkTile name={side.mark} size="sm" className="flex-none" />
                    {side.title[lang]}
                  </dt>
                  <dd className="mt-2 text-sm leading-[1.65] text-paper/75">{tie(side.body[lang])}</dd>
                </div>
              ))}
            </dl>
          </div>
        </Container>
      </section>

      <div className="border-t border-white/10">
        <Faq
          lang={lang}
          items={enterpriseFaqs}
          title={{ da: copy.da.faqTitle, en: copy.en.faqTitle }}
        />
      </div>

      {/* Onward links and sources before the closing band, as on every other
          page: the last thing above the footer is the request, not a list of
          citations after it. */}
      <RelatedLinks
        lang={lang}
        links={[
          /* Not the two the steps above already link with the same words:
             one anchor twice to one page is a wasted link (mak rule 9). */
          {
            href: "/tilbud-eksempel",
            label: { da: "Sådan ser et tilbud ud", en: "What a quote looks like" },
          },
          {
            href: "/ydelser/nordisk-tilpasning",
            label: { da: "Dansk og norsk tastatur", en: "Danish and Norwegian keyboards" },
          },
          {
            href: "/kvalitet",
            label: { da: "Stand, test og garanti", en: "Condition, testing and warranty" },
          },
          {
            href: "/vejledninger/standardiser-firmacomputere",
            label: {
              da: "Standardiser firmaets computere",
              en: "Standardising company computers",
            },
          },
          {
            href: "/ydelser",
            label: {
              da: "Alle ydelser fra indkøb til opstart",
              en: "Every service, from sourcing to setup",
            },
          },
        ]}
      />

      {/* The closing band: the request on the left, the person who answers
          it on the right, so the page ends with a name rather than a form. */}
      <section className="lit overflow-hidden bg-brand-950 py-10 sm:py-20">
        <Container className="relative">
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-center lg:gap-14">
            <div className="lg:col-span-7">
              <h2 className="text-balance font-display t-h1 font-extrabold tracking-display text-paper">
                {c.ctaTitle}
              </h2>
              <p className="mt-5 max-w-xl text-base leading-[1.75] text-paper/75">{c.ctaBody}</p>
              <div className="mt-8 flex w-full flex-col gap-3 sm:w-auto sm:flex-row sm:gap-4">
                <Link href={localePath(QUOTE_HREF, lang)} className={buttonClass("primary")}>
                  {c.ctaButton}
                  <ArrowRight aria-hidden="true" className="h-4 w-4 transition-transform group-hover:translate-x-1" strokeWidth={2} />
                </Link>
                {/* Only when there is a number: without the guard this was a
                    blue pill with a phone icon, no label and href="tel:". */}
                {salesContact.phoneHref && (
                  <a href={`tel:${salesContact.phoneHref}`} className={buttonClass("secondary")}>
                    <Phone className="h-4 w-4" strokeWidth={2} />
                    {salesContact.phoneDisplay}
                  </a>
                )}
              </div>
            </div>
            <div className="plate flex items-center gap-5 p-6 sm:p-8 lg:col-span-5">
              <TeamAvatar
                member={salesContact}
                lang={lang}
                size={64}
                tone="plate"
                className="h-16 w-16 flex-none"
              />
              <div className="min-w-0">
                <p className="text-sm text-paper/75">{c.talkTo}</p>
                <p className="font-display text-lg font-bold text-paper">{salesContact.name}</p>
                <p className="text-sm leading-6 text-paper/75">{salesContact.role[lang]}</p>
                <a
                  href={`mailto:${company.email}`}
                  className="mt-1 inline-flex min-h-[44px] items-center text-sm font-semibold text-brand-300 underline decoration-brand-300/40 underline-offset-4 hover:text-paper"
                >
                  {company.email}
                </a>
              </div>
            </div>
          </div>
        </Container>
      </section>
    </>
  );
}
