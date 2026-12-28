import Image from "next/image";
import StepNode from "@/components/StepNode";
import type { Metadata } from "next";
import Link from "next/link";
import { ArrowDown } from "lucide-react";
import Button from "@/components/Button";
import Container from "@/components/Container";
import PageHeader from "@/components/PageHeader";
import ContactForm from "@/components/ContactForm";
import Faq from "@/components/Faq";
import CtaSection from "@/components/CtaSection";
import { localePath, metaFor, type Lang } from "@/lib/i18n";
import { repairs } from "@/lib/repairs";
import PageSchema from "@/components/PageSchema";
import FactNote from "@/components/FactNote";
import { tie } from "@/lib/typography";

const featureArt: Record<string, string> = {
  batteriskift: "battery",
  "ram-og-ssd-opgradering": "ssd",
  skaermskift: "screen",
};
const serviceGroups = [
  { da: "Hardware og tastatur", en: "Hardware and keyboards", slugs: ["tastaturskift-og-nordisk-layout", "reservedele-og-komponentskift", "rens-og-koeling", "ekstern-harddisk"] },
  { da: "Software og opsætning", en: "Software and setup", slugs: ["windows-installation", "software-og-licenser", "ny-opsaetning-og-dataflytning"] },
  { da: "Fejlfinding og klargøring", en: "Diagnostics and preparation", slugs: ["fejlfinding", "samling-af-pc", "klargoering-af-brugt-udstyr"] },
];

const copy = {
  da: {
    metaTitle: "Reparation af computer og bærbar – også for private | Kestro",
    metaDescription:
      "Batteri, skærm, RAM, SSD, tastatur og Windows på bærbare og stationære. Pris, før vi går i gang – og et ærligt svar, hvis det ikke kan betale sig.",
    title: "Reparation og opgradering af computere",
    description:
      "Et lille værksted til computere, der ikke skal skiftes ud endnu. Kestro sælger og skaffer IT til virksomheder – værkstedet er den ene undtagelse, hvor private også er velkomne.",
    intro:
      "Ofte er det batteriet, RAM eller harddisken, der får en ellers god computer til at føles færdig – og det kan som regel løses billigere end at købe nyt.",
    read: "Læs mere",
    whatWeDo: "Hvad vi laver",
    howTitle: "Sådan foregår det",
    step1: "Du beskriver problemet i formularen – gerne med model og hvad der sker.",
    step2: "Vi vender tilbage med, hvad vi umiddelbart tror, det er, og hvad det koster at se på.",
    step3: "Når vi har haft maskinen i hånden, får du en endelig pris, før vi går i gang.",
    step4: "Du får besked, når den er klar.",
    pricesTitle: "Priser",
    pricesBody:
      "Prisen afhænger af, hvad der skal laves, og hvilke dele der skal bruges. Vi giver en pris, før vi går i gang – du bliver ikke overrasket bagefter.",
    formTitle: "Beskriv problemet",
    formBody:
      "Skriv, hvad der er galt, og hvilken model det er, så vender vi tilbage med et estimat.",
  },
  en: {
    metaTitle: "Computer repairs and upgrades — individuals welcome | Kestro",
    metaDescription:
      "Battery, screen, RAM, SSD, keyboard and Windows on laptops and desktops, with a price before we start and an honest answer if it is not worth it.",
    title: "Computer repairs and upgrades",
    description:
      "A small workshop for computers that do not need replacing yet. Kestro sources and supplies IT to companies — the workshop is the one exception, where individuals are welcome too.",
    intro:
      "Often it is the battery, the memory or the hard disk that makes an otherwise good computer feel finished — and that can usually be fixed for less than buying new.",
    read: "Read more",
    whatWeDo: "What we do",
    howTitle: "How it works",
    step1: "You describe the problem in the form — ideally with the model and what happens.",
    step2: "We come back with what we think it is and what it costs to look at.",
    step3: "Once we have had the machine in hand, you get a final price before we start.",
    step4: "We let you know when it is ready.",
    pricesTitle: "Prices",
    pricesBody:
      "The price depends on what needs doing and which parts are needed. We give you a price before we start — no surprises afterwards.",
    formTitle: "Describe the problem",
    formBody: "Tell us what is wrong and which model it is, and we come back with an estimate.",
  },
} satisfies Record<Lang, Record<string, string>>;

const formCopy = {
  subjectPrefix: { da: "Reparation", en: "Repair" },
  messagePlaceholder: {
    da: "Hvilken model er det, og hvad sker der? Fx: MacBook Air 2020, holder kun strøm i en time.",
    en: "Which model is it, and what happens? For example: MacBook Air 2020, only holds charge for an hour.",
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
    ...metaFor("/reparation", params.lang),
  };
}

const repairFaqs = [
  {
    question: {
      da: "Hvad koster det at få set på maskinen?",
      en: "What does it cost to have the machine looked at?",
    },
    answer: {
      da: "Du får en pris, før vi går i gang. Skriv til os med model og hvad der sker, så vender vi tilbage med et estimat på, hvad det vil koste at undersøge og udbedre.",
      en: "You get a price before we start. Write to us with the model and what happens, and we come back with an estimate for investigating and fixing it.",
    },
  },
  {
    question: {
      da: "Kan det betale sig at reparere frem for at købe nyt?",
      en: "Is repairing worth it compared to buying new?",
    },
    answer: {
      da: "Ofte ja – særligt hvis det er batteri, RAM, lagring eller rens. Er skaden større end maskinens værdi, siger vi det ærligt og foreslår i stedet en renoveret erstatning.",
      en: "Often yes — especially for a battery, memory, storage or a clean. If the damage is worth more than the machine, we say so honestly and suggest a refurbished replacement instead.",
    },
  },
  {
    question: { da: "Mister jeg mine filer?", en: "Will I lose my files?" },
    answer: {
      da: "Nej, ikke som udgangspunkt. Skal maskinen sættes helt op på ny, flytter vi dine filer med over. Sig til, hvis der er noget, der er særligt vigtigt.",
      en: "No, not as a rule. If the machine has to be set up from scratch, we carry your files across. Tell us if something is particularly important.",
    },
  },
  {
    question: { da: "Tager I imod private kunder?", en: "Do you take private customers?" },
    answer: {
      da: "Ja – men kun i værkstedet. Resten af Kestro er indkøb og levering til virksomheder. Reparation og opgradering tager vi imod fra både private og mindre virksomheder, og der er ingen minimumsordre.",
      en: "Yes — but only in the workshop. The rest of Kestro is purchasing and delivery for companies. Repairs and upgrades we take from both individuals and smaller companies, and there is no minimum order.",
    },
  },
  {
    question: { da: "Hvilke mærker arbejder I med?", en: "Which brands do you work on?" },
    answer: {
      da: "Vi arbejder med de fleste gængse mærker – blandt andet Lenovo, Dell, HP, Apple, ASUS og Acer. Er du i tvivl om din model, så spørg.",
      en: "We work on most common brands — Lenovo, Dell, HP, Apple, ASUS and Acer among others. If you are unsure about your model, just ask.",
    },
  },
  {
    question: {
      da: "Kan I skifte tastaturet til dansk layout?",
      en: "Can you change the keyboard to a Nordic layout?",
    },
    answer: {
      da: "Ja. Er maskinen købt i udlandet, eller er tastaturet slidt, kan vi skifte det til dansk eller norsk layout, så æ, ø og å sidder korrekt.",
      en: "Yes. If the machine was bought abroad, or the keyboard is worn, we can change it to a Danish or Norwegian layout so æ, ø and å sit correctly.",
    },
  },
  {
    question: {
      da: "Sørger I også for Windows og licenser?",
      en: "Do you handle Windows and licences too?",
    },
    answer: {
      da: "Vi installerer Windows med drivere og opdateringer og hjælper med at få licenserne på plads, så maskinerne kører lovligt. Har du eller virksomheden egne licensaftaler, bruger vi selvfølgelig dem – ellers taler vi om, hvad der passer til opsætningen.",
      en: "We install Windows with drivers and updates and help get the licences in place so the machines run legally. If you have your own licence agreements we use those — otherwise we talk about what fits your setup.",
    },
  },
];

export default async function ReparationPage(props: { params: Promise<{ lang: Lang }> }) {
  const params = await props.params;
  const { lang } = params;
  const c = copy[lang];
  return (
    <>
      <PageSchema lang={lang} route="/reparation" name={c.title} description={c.description} />

      <section data-repair-studio className="overflow-hidden border-b border-white/10 bg-[#090f1b] py-10 sm:py-12">
        <Container className="grid items-center gap-5 md:grid-cols-[.9fr_1.1fr] lg:gap-10">
          <div>
            <PageHeader title={c.title} description={c.description} lang={lang} href="/reparation" crumb={lang === "da" ? "Reparation" : "Repairs"} />
            <Button href="#reparation-formular" className="mt-6" icon={<ArrowDown size={16} aria-hidden="true" />}>{c.formTitle}</Button>
          </div>
          <Image priority src="/repair-studio/hero.webp" alt={lang === "da" ? "Illustration af en bærbar med åbent bundkabinet" : "Illustration of the inside of a laptop"} width={1280} height={850} sizes="(min-width: 768px) 48vw, 94vw" className="mx-auto max-h-[28rem] w-full object-contain [mask-image:radial-gradient(ellipse_at_center,black_52%,transparent_77%)]" />
        </Container>
      </section>
      <section className="bg-ink-900 py-10 sm:py-16">
        <Container>
          <div className="mb-6 flex flex-wrap items-baseline justify-between gap-3">
            <h2 className="t-h2 font-display font-extrabold tracking-display text-paper">{c.whatWeDo}</h2>
            <Link href={localePath("/vejledninger", lang)+"#praktiske-guides"} className="inline-flex min-h-[44px] items-center text-sm font-semibold text-brand-300 underline underline-offset-4">{lang === "da" ? "Se praktiske guides" : "View practical guides"}</Link>
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            {repairs.filter(r => r.slug in featureArt).map(r => (
              <Link key={r.slug} href={localePath(("/reparation/"+r.slug) as `/reparation/${string}`, lang)} className="plate group overflow-hidden focus-visible:outline-2 focus-visible:outline-brand-300">
                <Image src={"/repair-studio/"+featureArt[r.slug]+".webp"} alt="" width={680} height={450} sizes="(min-width:640px) 30vw, 92vw" className="aspect-[2.4/1] w-full object-cover" />
                <div className="p-5">
                  <h3 className="flex items-center justify-between gap-2 font-display text-lg font-bold text-paper">{r.name[lang]}</h3>
                  <p className="mt-2 text-sm leading-6 text-paper/75">{tie(r.summary[lang])}</p>
                </div>
              </Link>
            ))}
          </div>
          <div className="mt-8 grid gap-6 sm:grid-cols-3">
            {serviceGroups.map(group => (
              <div key={group.da}>
                <h3 className="mb-2 font-display text-lg font-bold text-paper">{group[lang]}</h3>
                <ul className="divide-y divide-white/10 border-y border-white/10">
                  {repairs.filter(r => group.slugs.includes(r.slug)).map(r => (
                    <li key={r.slug}><Link className="flex min-h-11 items-center justify-between gap-3 py-2 text-sm text-paper/85 hover:text-brand-200" href={localePath(("/reparation/"+r.slug) as `/reparation/${string}`, lang)}>{r.name[lang]}</Link></li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </Container>
      </section>

      <section className="py-10 sm:py-20">
        <Container>
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-[1.35fr_1fr] lg:gap-16">
            <div>
              <h2 className="text-balance font-display t-h2 font-extrabold tracking-display text-paper">
                {c.howTitle}
              </h2>
              {/* A sequence, so a spine: the numbers sit on a rail that runs
                  from the first step to the last. As a plain "1. 2. 3." list
                  it read as body copy that happened to be numbered. */}
              {/* The rail is the list's own ::before: an <ol> may only hold
                  <li>, and the span it used to be was a child of it. */}
              {/* The site's step node and a plain hairline rail (round 23,
                  23 December 2026), as on the front page and /ydelser. */}
              <ol className="relative mt-6 space-y-6 before:absolute before:bottom-3 before:left-[21px] before:top-3 before:w-px before:bg-white/15 before:content-['']">
                {[c.step1, c.step2, c.step3, c.step4].map((step, i) => (
                  <li key={step} className="relative flex gap-4">
                    <StepNode n={i + 1} className="relative bg-brand-950" />
                    <span className="pt-2 text-base leading-7 text-paper/75">{step}</span>
                  </li>
                ))}
              </ol>
            </div>

            {/* The price note as a plate beside the steps (12 December 2026): a
                heading and two lines stood level with a four-step spine, and
                the right half of the row was empty under them. */}
            <div className="plate self-start p-6 sm:p-8">
              <h2 className="text-balance font-display t-h3 font-bold text-paper">
                {c.pricesTitle}
              </h2>
              <p className="mt-3 text-base leading-[1.75] text-paper/75">{c.pricesBody}</p>

            </div>
          </div>
        </Container>
      </section>

      <section className="bg-ink-900 py-10 sm:py-20">
        <Container>
          <div className="split max-w-3xl">
            <h2
              id="reparation-formular"
              className="text-balance font-display t-h2 font-extrabold tracking-display text-paper"
            >
              {c.formTitle}
            </h2>
            <p className="mt-3 text-base leading-[1.75] text-paper/75">{c.formBody}</p>

            <div className="mt-8 plate p-6 sm:p-8">
              <ContactForm
                lang={lang}
                subjectPrefix={formCopy.subjectPrefix}
                companyRequired={false}
                informal
                messagePlaceholder={formCopy.messagePlaceholder}
              />
            </div>
          </div>
        </Container>
      </section>

      <Faq lang={lang} items={repairFaqs} />

      <FactNote lang={lang} ids={["repairDirective"]} />

      <CtaSection lang={lang} intent="repair" />
    </>
  );
}
