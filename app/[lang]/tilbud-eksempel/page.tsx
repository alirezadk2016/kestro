import type { Metadata } from "next";
import Link from "next/link";

import Container from "@/components/Container";
import PageHeader from "@/components/PageHeader";
import CtaSection from "@/components/CtaSection";
import { company } from "@/lib/company";
import { localePath, metaFor, type Lang } from "@/lib/i18n";
import PageSchema from "@/components/PageSchema";
import Faq from "@/components/Faq";

/*
 * What a quote from us actually looks like.
 *
 * The site kept promising that price, condition, battery health and warranty
 * arrive in writing before you order. A buyer's fair answer to that is "show
 * me" — and every other way of proving it needs something the company does not
 * have yet: customers to name, references to quote, a year of numbers to
 * average. This needs none of it. The document is the product, so showing the
 * document is the proof.
 *
 * One field is deliberately not filled in. We have no price history to draw an
 * illustrative figure from, and a made-up number in a sample is the number a
 * buyer anchors on — worse than no number, because it is wrong in a specific
 * direction. So the price rows are here, in the right place, marked as the one
 * thing that comes from the actual sourcing. That is also the honest summary
 * of the business: everything else can be promised in advance; the price
 * cannot.
 */

const lines = [
  {
    label: { da: "Model", en: "Model" },
    value: { da: "Lenovo ThinkPad T14 (Gen 2)", en: "Lenovo ThinkPad T14 (Gen 2)" },
  },
  {
    label: { da: "Processor", en: "Processor" },
    value: { da: "Intel Core i5-1135G7", en: "Intel Core i5-1135G7" },
  },
  { label: { da: "Hukommelse", en: "Memory" }, value: { da: "16 GB", en: "16 GB" } },
  {
    label: { da: "Lagring", en: "Storage" },
    value: { da: "512 GB NVMe SSD", en: "512 GB NVMe SSD" },
  },
  { label: { da: "Skærm", en: "Display" }, value: { da: '14" Full HD', en: '14" Full HD' } },
  {
    label: { da: "Kosmetisk stand", en: "Cosmetic condition" },
    value: {
      da: "Grad B – brugsspor på kabinet, ingen skader på skærm",
      en: "Grade B — marks on the chassis, no damage to the screen",
    },
  },
  {
    label: { da: "Batteri", en: "Battery" },
    value: {
      da: "Målt kapacitet i procent oplyses for den enkelte enhed",
      en: "Measured capacity as a percentage is stated for the individual unit",
    },
  },
  {
    label: { da: "Tastatur", en: "Keyboard" },
    value: { da: "Dansk – fysisk skiftet", en: "Danish — physically replaced" },
  },
  {
    label: { da: "Styresystem", en: "Operating system" },
    value: { da: "Windows 11 Pro, licens efter aftale", en: "Windows 11 Pro, licence as agreed" },
  },
  {
    label: { da: "Serienummer", en: "Serial number" },
    value: { da: "Oplyses pr. enhed ved levering", en: "Given per unit on delivery" },
  },
];

const copy = {
  da: {
    metaTitle: "Eksempel på et tilbud på brugt IT – felt for felt | Kestro",
    metaDescription:
      "Sådan ser et tilbud fra Kestro ud: model, stand, målt batterikapacitet, tastatur, garanti og tidsramme – forklaret felt for felt, før I selv beder om et.",
    title: "Sådan ser et tilbud ud",
    /* Answer first: what a quote is made of, then why the example exists. */
    description:
      "Et tilbud fra Kestro er et dokument i fem dele – maskinen pr. enhed, hvad der er med i prisen, hvad der ikke er, vilkårene og prisen – og alle felterne er udfyldt, før I bestiller. Her er et eksempel med de samme felter. Det er ikke et tilbud.",
    docLabel: "Eksempel",
    docTitle: "Tilbud",
    metaRows: [
      { k: "Tilbudsnummer", v: "K-0000 (eksempel)" },
      { k: "Dato", v: "Udfyldes ved afsendelse" },
      { k: "Gyldigt til", v: "Dato oplyses i tilbuddet" },
      { k: "Antal", v: "40 stk." },
    ],
    specTitle: "Per enhed",
    includedTitle: "Med i prisen",
    included: [
      "Funktionstest af skærm, tastatur, batteri, porte og ydeevne.",
      "Opgradering af hukommelse og disk til den aftalte specifikation.",
      "Dansk eller norsk tastatur, fysisk monteret.",
      "Windows sat op med drivere og sprog.",
      "Sletning af lagermediet før klargøring.",
      "Enkeltvis pakning og samlet levering.",
    ],
    excludedTitle: "Ikke med, medmindre det aftales",
    excluded: [
      "Dockingstationer, skærme, kabler og strømforsyninger.",
      "Tasker, mus og eksternt tastatur.",
      "Windows-licenser, hvis I bruger jeres egne.",
      "Opsætning på stedet hos jer.",
    ],
    termsTitle: "Vilkår i tilbuddet",
    terms: [
      {
        k: "Garanti",
        v: "Perioden står her i måneder, sammen med hvem I kontakter, hvis noget går i stykker. Den afhænger af leverancen, og derfor lover vi ikke et fast tal på forhånd – men tallet står her, før I bestiller.",
      },
      {
        k: "Tidsramme",
        v: "Et interval, ikke en dato. Vi skaffer udstyret til hver ordre, så vi oplyser tidsrammen, når vi ved, hvad der kan skaffes.",
      },
      {
        k: "Dokumentation",
        v: "Serienummer pr. maskine, og stand og batteritilstand pr. enhed – ikke pr. leverance.",
      },
    ],
    priceTitle: "Pris",
    priceRows: [
      { k: "Pris pr. enhed", v: "Står i jeres tilbud" },
      { k: "Antal", v: "40 stk." },
      { k: "I alt ekskl. moms", v: "Står i jeres tilbud" },
    ],
    priceNote:
      "Det er det eneste felt, vi ikke kan vise jer på forhånd. Vi har ikke lager, så prisen er den, vi kan skaffe udstyret til – og et opdigtet eksempeltal ville bare være et tal, I regner forkert med.",
    priceLink: "Hvad der afgør prisen",
    whyTitle: "Hvorfor er alle felterne der?",
    whyBody:
      "Hvert felt i tilbuddet findes, fordi det er et sted, en handel kan gå galt. »Grad B« uden en beskrivelse siger ingenting. Et batteri, der klarer en test, kan stadig være slidt. En garanti uden et navn på er svær at bruge. Vi skriver dem ned, så I kan holde os op på dem – og så I kan bede andre leverandører om det samme.",
    relatedTitle: "Videre herfra",
    related: [
      { href: "/kvalitet", label: "Stand, test og hvad I bør spørge om" },
      { href: "/priser", label: "Hvad koster det?" },
      { href: "/tilbud", label: "Få et rigtigt tilbud" },
    ],
  },
  en: {
    metaTitle: "Example quote for used business IT, field by field | Kestro",
    metaDescription:
      "What a quote from Kestro looks like: model, condition, measured battery capacity, keyboard, warranty and time frame, all explained field by field.",
    title: "What a quote looks like",
    description:
      "A quote from Kestro is a document in five parts — the machine per unit, what the price includes, what it does not, the terms and the price — and every field is filled in before you order. Here is an example with the same fields. It is not an offer.",
    docLabel: "Example",
    docTitle: "Quote",
    metaRows: [
      { k: "Quote number", v: "K-0000 (example)" },
      { k: "Date", v: "Filled in when sent" },
      { k: "Valid until", v: "Date stated in the quote" },
      { k: "Quantity", v: "40 units" },
    ],
    specTitle: "Per unit",
    includedTitle: "Included in the price",
    included: [
      "Function test of screen, keyboard, battery, ports and performance.",
      "Memory and storage upgraded to the agreed specification.",
      "Danish or Norwegian keyboard, physically fitted.",
      "Windows set up with drivers and language.",
      "Storage medium erased before preparation.",
      "Packed individually and delivered together.",
    ],
    excludedTitle: "Not included unless agreed",
    excluded: [
      "Docking stations, monitors, cables and power supplies.",
      "Bags, mice and external keyboards.",
      "Windows licences, if you are using your own.",
      "Setup on site with you.",
    ],
    termsTitle: "Terms in the quote",
    terms: [
      {
        k: "Warranty",
        v: "The period goes here in months, together with who you contact if something breaks. It depends on the order, which is why we do not promise a fixed number in advance — but the number is here before you order.",
      },
      {
        k: "Time frame",
        v: "A range, not a date. We source per order, so we give the time frame once we know what can be found.",
      },
      {
        k: "Documentation",
        v: "Serial number per machine, and condition and battery health per unit — not per delivery.",
      },
    ],
    priceTitle: "Price",
    priceRows: [
      { k: "Price per unit", v: "In your quote" },
      { k: "Quantity", v: "40 units" },
      { k: "Total excluding VAT", v: "In your quote" },
    ],
    priceNote:
      "That is the one field we cannot show you in advance. We hold no stock, so the price is what we can source the equipment for — and an invented example figure would just be a number you budget wrongly against.",
    priceLink: "What decides the price",
    whyTitle: "Why is every field there?",
    whyBody:
      "Each field in the quote exists because it is somewhere a deal goes wrong. “Grade B” with no description says nothing. A battery that passes a test can still be worn. A warranty with no name on it is hard to use. We write them down so you can hold us to them — and so you can ask other suppliers for the same.",
    relatedTitle: "Where to go next",
    related: [
      { href: "/kvalitet", label: "Condition, testing, what to ask" },
      { href: "/priser", label: "What does it cost?" },
      {
        href: "/tilbud",
        label: "Get a real quote",
      },
    ],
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
    ...metaFor("/tilbud-eksempel", params.lang),
  };
}

export default async function SampleQuotePage(props: { params: Promise<{ lang: Lang }> }) {
  const params = await props.params;
  const { lang } = params;
  const c = copy[lang];

  return (
    <>
      <PageSchema lang={lang} route="/tilbud-eksempel" name={c.title} description={c.description} />

      {/* In the shared Container and section like every other page's header,
          and split from lg (5 December 2026). Without the section the
          breadcrumb sat flush under the site header, 0px where every other
          page has 40 on a phone and 80 on a desktop. */}
      <section className="py-10 sm:py-20">
        <Container>
          <PageHeader
            title={c.title}
            description={c.description}
            lang={lang}
            href="/tilbud-eksempel"
            crumb={lang === "da" ? "Sådan ser et tilbud ud" : "A sample quote"}
            updated="/tilbud-eksempel"
            wide
          />
        </Container>
      </section>

      <section className="lit bg-brand-950 py-10 sm:py-20">
        <Container>
          {/*
            Styled as a document rather than as a web section: a buyer is being
            shown a piece of paper they will receive, and it should look like
            one — white, regardless of the dark page around it. The label in
            the corner is not decoration — nothing on this page may be
            mistaken for a live offer.
          */}
          {/* The document on the left and why its fields are there on the
              right, from lg. One under the other, the paper filled the left
              half and the right half stood empty for its whole length. */}
          <div className="lg:grid lg:grid-cols-12 lg:items-start lg:gap-x-14">
            <article className="max-w-3xl border border-ink-900/10 bg-white shadow-lg shadow-black/20 lg:col-span-7">
              <header className="flex flex-wrap items-start justify-between gap-4 border-b border-ink-900/10 p-6 sm:p-8">
                <div>
                  <p className="label text-brand-700">{company.name}</p>
                  <h2 className="mt-1 font-display text-2xl font-extrabold tracking-display text-ink-900">
                    {c.docTitle}
                  </h2>
                </div>
                {/* A neutral stamp (round 40, 28 December 2026): the
                    square blue box was the one sharp corner on the site and
                    the action blue on a word nobody presses. */}
                <span className="rounded-[4px] border border-ink-300 px-3 py-1 label text-ink-700">
                  {c.docLabel}
                </span>
              </header>

              <dl className="grid grid-cols-1 gap-x-8 border-b border-ink-900/10 p-6 sm:grid-cols-2 sm:p-8">
                {c.metaRows.map((row) => (
                  <div key={row.k} className="flex justify-between gap-4 py-1.5 text-sm">
                    <dt className="text-ink-600">{row.k}</dt>
                    <dd className="text-right font-medium text-ink-900">{row.v}</dd>
                  </div>
                ))}
              </dl>

              <div className="border-b border-ink-900/10 p-6 sm:p-8">
                <h3 className="label text-ink-600">{c.specTitle}</h3>
                <dl className="mt-4">
                  {lines.map((line) => (
                    /* Two columns at every width (23 December 2026): with
                       flex-wrap a long value dropped under its label on a
                       phone and a short one stayed beside it, two layouts
                       in one list. On a phone the values share a left edge;
                       from sm they end on the right, as before. */
                    <div
                      key={line.label.da}
                      className="grid grid-cols-[minmax(0,7.5rem)_minmax(0,1fr)] gap-x-4 border-b border-ink-900/8 py-2.5 text-sm last:border-b-0 sm:grid-cols-[minmax(0,11rem)_minmax(0,1fr)]"
                    >
                      <dt className="text-ink-600">{line.label[lang]}</dt>
                      <dd className="font-medium text-ink-900 sm:text-right">{line.value[lang]}</dd>
                    </div>
                  ))}
                </dl>
              </div>

              <div className="grid grid-cols-1 gap-8 border-b border-ink-900/10 p-6 sm:grid-cols-2 sm:p-8">
                <div>
                  <h3 className="label text-ink-600">{c.includedTitle}</h3>
                  <ul className="mt-4 space-y-2">
                    {c.included.map((item) => (
                      <li key={item} className="flex gap-2.5 text-sm leading-6 text-ink-700">
                        <span
                          aria-hidden="true"
                          className="mt-2.5 h-px w-3 flex-shrink-0 bg-brand-500"
                        />
                        {item}
                      </li>
                    ))}
                  </ul>
                </div>
                <div>
                  <h3 className="label text-ink-600">{c.excludedTitle}</h3>
                  <ul className="mt-4 space-y-2">
                    {c.excluded.map((item) => (
                      <li key={item} className="flex gap-2.5 text-sm leading-6 text-ink-600">
                        <span
                          aria-hidden="true"
                          className="mt-2.5 h-px w-3 flex-shrink-0 bg-ink-300"
                        />
                        {item}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="border-b border-ink-900/10 p-6 sm:p-8">
                <h3 className="label text-ink-600">{c.termsTitle}</h3>
                <dl className="mt-4 space-y-4">
                  {c.terms.map((term) => (
                    <div key={term.k}>
                      <dt className="font-display text-sm font-bold tracking-tight text-ink-900">
                        {term.k}
                      </dt>
                      <dd className="mt-1 text-sm leading-6 text-ink-600">{term.v}</dd>
                    </div>
                  ))}
                </dl>
              </div>

              <div className="bg-paper-dim p-6 sm:p-8">
                <h3 className="label text-ink-600">{c.priceTitle}</h3>
                <dl className="mt-4">
                  {c.priceRows.map((row, i) => (
                    <div
                      key={row.k}
                      className={`flex justify-between gap-6 py-2 ${
                        i === c.priceRows.length - 1
                          ? "border-t border-ink-900/10 pt-3 font-display text-base font-bold text-ink-900"
                          : "text-sm text-ink-700"
                      }`}
                    >
                      <dt>{row.k}</dt>
                      <dd className="tabular-nums">{row.v}</dd>
                    </div>
                  ))}
                </dl>
                <p className="mt-4 rounded-lg bg-ink-50 p-4 text-sm leading-[1.6] text-ink-600">
                  {c.priceNote}
                </p>
                <Link
                  href={localePath("/priser", lang)}
                  className="mt-3 inline-flex min-h-[44px] items-center gap-2 text-sm font-semibold text-brand-700 transition hover:text-brand-800"
                >
                  {c.priceLink}
                </Link>
              </div>
            </article>

            <div className="mt-12 max-w-3xl border-t border-white/15 pt-8 lg:sticky lg:top-28 lg:col-span-5 lg:mt-0 lg:border-t-0 lg:pt-0">
              <h2 className="text-balance font-display t-h2 font-extrabold tracking-display text-paper">
                {c.whyTitle}
              </h2>
              <p className="mt-4 text-base leading-[1.75] sm:leading-[1.75] text-paper/75">
                {c.whyBody}
              </p>

              <p className="mt-10 text-[13px] font-semibold leading-5 text-paper">
                {c.relatedTitle}
              </p>
              <ul className="onward onward-1 mt-4">
                {c.related.map((link) => (
                  <li key={link.href}>
                    <Link
                      href={localePath(link.href, lang)}
                      className="onward-link"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </Container>
      </section>

      {/* The questions the example answers, from the example itself. */}
      <Faq
        lang={lang}
        title={{ da: "Spørgsmål om tilbuddet", en: "Questions about the quote" }}
        items={[
          {
            question: { da: "Hvor længe gælder et tilbud?", en: "How long is a quote valid?" },
            answer: {
              da: `I eksemplet ${copy.da.metaRows.find((row) => row.k === "Gyldigt til")?.v.toLowerCase()} – gyldigheden står altid i selve tilbuddet.`,
              en: `In the example, ${copy.en.metaRows.find((row) => row.k === "Valid until")?.v.toLowerCase()} — the validity is always stated in the quote itself.`,
            },
          },
          {
            question: { da: "Hvad er med i prisen?", en: "What does the price include?" },
            answer: { da: copy.da.included.join(" "), en: copy.en.included.join(" ") },
          },
          {
            question: { da: "Hvad er ikke med i prisen?", en: "What does the price not include?" },
            answer: {
              da: `Medmindre det aftales: ${copy.da.excluded.join(" ").replace(/^./, (c) => c.toLowerCase())}`,
              en: `Unless agreed: ${copy.en.excluded.join(" ")}`,
            },
          },
          {
            question: {
              da: "Hvorfor står der ingen pris i eksemplet?",
              en: "Why is there no price in the example?",
            },
            answer: { da: copy.da.priceNote, en: copy.en.priceNote },
          },
        ]}
      />

      <CtaSection
        lang={lang}
        title={{ da: "Klar til jeres eget tilbud?", en: "Ready for your own quote?" }}
        body={{
          da: "Skriv antal og opgave, så får I et tilbud med de samme felter, udfyldt for jeres maskiner.",
          en: "Write the number and the job, and you get a quote with the same fields, filled in for your machines.",
        }}
      />
    </>
  );
}
