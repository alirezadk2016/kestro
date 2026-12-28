import type { Metadata } from "next";
import Link from "next/link";
import { ChevronDown } from "lucide-react";
import Container from "@/components/Container";
import Breadcrumbs from "@/components/Breadcrumbs";
import CtaSection from "@/components/CtaSection";
import { models, modelGroups } from "@/lib/models";
import { formatDate, localePath, metaFor, type Lang } from "@/lib/i18n";
import PageSchema, { pageUpdated } from "@/components/PageSchema";
import Faq from "@/components/Faq";
import FactNote from "@/components/FactNote";
import ModelCatalogue from "@/components/ModelCatalogue";
import { linePage } from "@/lib/model-index";
import { tie } from "@/lib/typography";

/*
 * One model per line, not every generation (2026-11-25).
 *
 * This page listed all 68 models, the 59 laptops among them, card for card as
 * the laptop category does: 59% of the category's text stood here too, and
 * the category had no impressions for five weeks while laptop searches landed
 * on this page. Now it shows the line's indexed page (lib/model-index.ts) —
 * one T14, one X1 Carbon, one of each — and the category keeps the full list
 * of generations. The two pages answer different questions: which lines are
 * there, and which laptop to buy.
 */
/* A generation put back in the index beside its lead (lib/model-index.json,
   "returned") is still not a second card for its line here. */
const lines = models.filter((model) => linePage(model.slug));

const copy = {
  da: {
    metaTitle: "Brugte ThinkPad, EliteBook, Latitude og OptiPlex | Kestro",
    /* The count comes from the list. It was written as "18" and stayed 18
       after the 50 ThinkPad generations arrived. Measured with mak at 33:
       148 ch / 910 px, English 146 ch / 918 px. */
    metaDescription: `${lines.length} brugte erhvervsmodeller fra Lenovo, HP og Dell, én pr. serie: specifikationer, fordele og ulemper for pc'er, skærme og docks. Spørg til en model.`,
    title: "Brugte erhvervsmodeller: ThinkPad, EliteBook, Latitude og OptiPlex",
    /* Answer first, with the counts the page actually shows. */
    description: `Sammenlign ${lines.length} modelserier af brugte erhvervsmaskiner, én model pr. serie, i ${modelGroups.length} grupper fra bærbare til dockingstationer. Hver model har specifikationer, anvendelser og begrænsninger; få altid generation og konfiguration bekræftet.`,
    generationsLine: "Seriens øvrige generationer står på modellens side og under",
    /* The words people search with (16 December 2026): "brugte laptops"
       landed on this page; the category is where it belongs. */
    generationsLink: "brugte laptops",
    noStockLine:
      "Modelserier til sammenligning. Præcis konfiguration, stand og tilgængelighed afklares ved forespørgsel.",
    noStockLink: "Sådan bliver prisen til",
    byTypeLine: "Leder I efter en type maskine frem for en bestemt model?",
    byTypeLink: "Se computere til erhverv efter kategori",
    noShopBody1:
      "Vi holder ikke lager, og der står ingen priser her. Listen viser modeltyper, ikke varer på hylden. Når I ved, hvad I skal bruge, finder vi maskinerne i vores leverandørnetværk og vender tilbage med pris, stand, antal og leveringstid.",
    noShopBody2:
      "Send det præcise modelnummer, antal og de vigtigste krav. Vi kan undersøge mulighederne og relevante alternativer; listen er ikke en garanti for, hvad der er tilgængeligt.",
  },
  en: {
    metaTitle: "Refurbished ThinkPad, EliteBook, Latitude, OptiPlex | Kestro",
    metaDescription: `${lines.length} refurbished IT models from Lenovo, HP and Dell, one per series. Find specs, benefits and limits for PCs, monitors and docks. Ask about a model.`,
    title: "Used business models: ThinkPad, EliteBook, Latitude and OptiPlex",
    description: `Compare ${lines.length} model series of used business machines, one model per series, in ${modelGroups.length} groups, from laptops to docking stations. Each model has specifications, uses and limitations; always confirm the generation and configuration.`,
    generationsLine: "A series' other generations are on the model's page and under",
    generationsLink: "refurbished business laptops",
    noStockLine:
      "Model families for comparison. Exact configuration, condition and availability are confirmed on enquiry.",
    noStockLink: "How the price is set",
    byTypeLine: "Looking for a type of machine rather than a specific model?",
    byTypeLink: "See business computers by category",
    noShopBody1:
      "We do not hold stock, and there are no prices here. The list shows types of machine, not goods on a shelf. Once you know what you need, we find the machines in our supplier network and come back with price, condition, quantity and lead time.",
    noShopBody2:
      "Send the exact model number, quantity and main requirements. We can investigate options and relevant alternatives; the list does not guarantee availability.",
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
    ...metaFor("/modeller", params.lang),
  };
}

export default async function ModellerPage(props: { params: Promise<{ lang: Lang }> }) {
  const params = await props.params;
  const { lang } = params;
  const c = copy[lang];
  /* The first sentence, ended by a full stop before a capital: "én pr.
     serie" is an abbreviation, and splitting at its full stop showed the
     lead as "… én pr." and opened the details with "serie, …". */
  const sentenceEnd = /\.\s+(?=[A-ZÆØÅ])/.exec(c.description);
  const introductionEnd = sentenceEnd ? sentenceEnd.index + 1 : c.description.length;
  const introduction = c.description.slice(0, introductionEnd);
  const descriptionDetails = c.description.slice(introductionEnd).trim();
  return (
    <>
      <PageSchema
        lang={lang}
        type="CollectionPage"
        route="/modeller"
        name={c.title}
        description={c.description}
      />

      <section className="pb-6 pt-4 sm:pb-12 sm:pt-8">
        <Container>
          <Breadcrumbs
            lang={lang}
            trail={[{ name: lang === "da" ? "Modeller" : "Models", href: "/modeller" }]}
            className="mb-3"
          />
          {/* The heading and the lead at the size of every other hub (5 December
              2026): the h1 was set in the h2 size and the lead at 14px, so
              /modeller read as a section of a page rather than a page. */}
          <div className="grid gap-4 lg:grid-cols-12 lg:items-start lg:gap-12">
            <h1 className="t-h1 text-balance font-display font-extrabold tracking-display text-paper lg:col-span-6">
              {c.title}
            </h1>
            <div className="lg:col-span-6 lg:pt-1">
              <p className="text-base leading-[1.65] text-paper/85 sm:text-lg">{introduction}</p>
              {/* One line, where there was a panel. The panel's two paragraphs
                  were also the answers to two of the questions at the foot of
                  this page, so they were on it twice; the full reasoning lives
                  on /priser and in those answers. */}
              <p className="mt-4 text-sm leading-6 text-paper/65">
                {c.noStockLine}{" "}
                <Link
                  href={localePath("/priser", lang)}
                  className="font-semibold text-brand-300 underline decoration-brand-400/40 underline-offset-4 transition-colors hover:text-paper"
                >
                  {c.noStockLink}
                </Link>
              </p>
            </div>
          </div>
          {/* The catalogue's own top margin is the 8-12px it needs under the
              category band; under a header with its lead beside it, it needs
              the gap the products hub leaves before its grid. */}
          <div className="mt-6 sm:mt-8">
            <ModelCatalogue
              models={lines}
              lang={lang}
              heading={lang === "da" ? "Find og sammenlign modeller" : "Find and compare models"}
              unit={{ da: "modelserier", en: "model series" }}
            />
          </div>

          {/* The catalogue's three notes as one row (round 7): they were four
              loose lines at four different gaps, and read as leftovers under
              the grid. The date closes the row. The hairline over them is
              the photo credits' (round 10: two hairlines 77px apart with one
              word between them read as an empty band). */}
          <div className="mt-4 grid gap-4 lg:grid-cols-3 lg:gap-10">
            <p className="max-w-[36em] text-sm leading-[1.6] text-paper/65">
              {c.generationsLine}{" "}
              <Link
                href={localePath("/produkter/baerbare-computere", lang)}
                className="font-semibold text-brand-300 underline decoration-brand-400/40 underline-offset-4 transition-colors hover:text-paper"
              >
                {c.generationsLink}
              </Link>
              .
            </p>
            {/* Preserve the category route for a buyer arriving without a model name. */}
            <p className="max-w-[36em] text-sm leading-[1.6] text-paper/65">
              {c.byTypeLine}{" "}
              <Link
                href={localePath("/produkter", lang)}
                className="font-semibold text-brand-300 underline decoration-brand-400/40 underline-offset-4 transition-colors hover:text-paper"
              >
                {c.byTypeLink}
              </Link>
            </p>
            <p className="max-w-[36em] text-sm leading-[1.6] text-paper/65">
              {lang === "da"
                ? "Billederne er modelfotos eller illustrationer af formatet – ikke den maskine, I får. En bærbar vises kun med et rigtigt foto af netop den model, så nogle står endnu uden billede."
                : "The pictures are model photos or illustrations of the format — not the machine you get. A laptop is only shown with a real photo of that exact model, so some have no picture yet."}
            </p>
          </div>
          <p className="mt-5 text-[13px] leading-5 text-paper/65">
            {lang === "da" ? "Opdateret" : "Updated"}{" "}
            <time dateTime={pageUpdated("/modeller")} className="tabular-nums">
              {formatDate(pageUpdated("/modeller"), lang)}
            </time>
          </p>

          <details className="group mt-8 border-y border-white/10">
            <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 py-4 [&::-webkit-details-marker]:hidden">
              <h2 className="text-base font-semibold text-paper/85">
                {lang === "da" ? "Om modelgrupperne" : "About the model groups"}
              </h2>
              <ChevronDown
                aria-hidden="true"
                className="h-4 w-4 flex-none text-paper/65 transition-transform group-open:rotate-180 motion-reduce:transition-none"
                strokeWidth={2}
              />
            </summary>
            <p className="max-w-3xl pb-6 text-sm leading-6 text-paper/75">{descriptionDetails}</p>
            <div className="grid gap-6 pb-6 md:grid-cols-2 xl:grid-cols-3">
              {modelGroups.map((group) => (
                <div key={group.id}>
                  <h3 className="text-base font-semibold text-paper">{group.name[lang]}</h3>
                  <p className="mt-2 text-sm leading-6 text-paper/75">
                    {tie(group.description[lang])}
                  </p>
                </div>
              ))}
            </div>
          </details>
        </Container>
      </section>

      <Faq
        lang={lang}
        title={{ da: "Spørgsmål om modellerne", en: "Questions about the models" }}
        items={[
          {
            question: {
              da: "Kan I skaffe en model, der ikke står på listen?",
              en: "Can you source a model that is not on the list?",
            },
            answer: { da: copy.da.noShopBody2, en: copy.en.noShopBody2 },
          },
          /* Questions about this list (12 December 2026). "Har I modellerne på
             lager?" and the Windows question were /produkter's own two,
             asked and answered twice. */
          {
            question: {
              da: "Hvorfor står der kun én model pr. serie?",
              en: "Why is there only one model per series?",
            },
            answer: {
              da: "Så serierne kan sammenlignes side om side. Seriens øvrige generationer står på modellens egen side og under bærbare computere, hvor hver generation har sit eget kort.",
              en: "So the series can be compared side by side. A series' other generations are on the model's own page and under business laptops, where each generation has its own card.",
            },
          },
          {
            question: {
              da: "Kører modellerne Windows 11?",
              en: "Do the models run Windows 11?",
            },
            answer: {
              da: "Det afhænger af generationen. Windows 11 kræver blandt andet en understøttet processor, TPM 2.0 og Secure Boot, så hver models side siger, hvad der gælder for netop den.",
              en: "It depends on the generation. Windows 11 requires a supported processor, TPM 2.0 and Secure Boot among other things, so each model's page says what applies to that model.",
            },
          },
        ]}
      />

      <FactNote lang={lang} ids={["windows11Requirements"]} />

      <CtaSection
        lang={lang}
        title={{ da: "Står modellen ikke på listen?", en: "Is the model not on the list?" }}
        body={{
          da: "Skriv, hvad I leder efter, så ser vi, om den kan skaffes, og sender et tilbud.",
          en: "Write what you are looking for, and we check whether it can be sourced and send a quote.",
        }}
      />
    </>
  );
}
