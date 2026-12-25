import type { Metadata } from "next";
import Link from "next/link";
import Container from "@/components/Container";
import Faq from "@/components/Faq";
import PageHeader from "@/components/PageHeader";
import CtaSection from "@/components/CtaSection";
import MachineViewer from "@/components/MachineViewer";
import MachineInside from "@/components/MachineInside";
import { interiorParts } from "@/lib/machine-parts";
import { localePath, metaFor, type Lang } from "@/lib/i18n";
import PageSchema from "@/components/PageSchema";

const copy = {
  da: {
    metaTitle: "Hvad er RAM, SSD og køling? Se en bærbar indefra | Kestro",
    metaDescription:
      "Drej en bærbar rundt, og se, hvor RAM, SSD, trådløst kort, køling og batteri sidder i maskinen: hvad hver del gør, og hvad der kan opgraderes i den.",
    title: "Maskinen, del for del",
    description:
      "Drej den rundt, og tryk på en del. Udvendigt ser I den maskine, vi skaffer. Indvendigt er det en tegning af, hvor delene sidder, og hvad der kan skiftes, hvis I vil have et par år mere ud af udstyret.",
    outsideTitle: "Hvad kan I se udefra?",
    outsideBody: "Vælg en del, så drejer maskinen hen til den. Eller tag fat i den og drej selv.",
    insideTitle: "Hvad sidder der indeni?",
    insideBody:
      "Modellen ovenfor er en ydre skal – den har ingen inderside. Så det her er tegnet: hvor delene sidder i en typisk 14-tommer erhvervsbærbar, hvad de laver, og hvad der kan skiftes.",
    guidesPre: "Vil I selv i gang?",
    guidesLink: "Se vejledningerne",
    guidesPost:
      "– vi har skrevet trin for trin, hvordan I skifter RAM og tjekker en brugt maskine.",
  },
  en: {
    metaTitle: "What are RAM, SSD and cooling? See inside a laptop | Kestro",
    metaDescription:
      "Turn a laptop round, and see where its memory, SSD, wireless card, cooling and battery sit: what each part does, and which parts can be upgraded.",
    title: "The machine, part by part",
    description:
      "Turn it round, and tap a part. Outside you see the machine we source. Inside is a drawing of where the parts sit, and what can be changed if you want another couple of years out of the equipment.",
    outsideTitle: "What can you see from outside?",
    outsideBody:
      "Pick a part and the machine turns to it. Or take hold of it and turn it yourself.",
    insideTitle: "What sits inside?",
    insideBody:
      "The model above is an outer shell — it has no inside. So this part is drawn: where the components sit in a typical 14-inch business laptop, what they do, and what can be changed.",
    guidesPre: "Want to do it yourselves?",
    guidesLink: "Read the guides",
    guidesPost: "— we have written step by step how to change memory and check a used machine.",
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
    ...metaFor("/maskinen", params.lang),
  };
}

export default async function MaskinenPage(props: { params: Promise<{ lang: Lang }> }) {
  const params = await props.params;
  const { lang } = params;
  const c = copy[lang];

  return (
    <>
      <PageSchema lang={lang} route="/maskinen" name={c.title} description={c.description} />

      {/* The FAQ markup comes from the visible <Faq> near the bottom, built
          from the same interiorParts array the drawing uses. */}

      <section className="py-10 sm:py-20">
        <Container>
          <PageHeader
            title={c.title}
            description={c.description}
            lang={lang}
            href="/maskinen"
            crumb={lang === "da" ? "Maskinen indeni" : "Inside the machine"}

            updated="/maskinen"
            wide
          />
        </Container>
      </section>

      <section className="border-y border-white/10 bg-ink-900 py-10 sm:py-20">
        <Container>
          <div className="max-w-3xl">
            <h2 className="text-balance font-display t-h2 font-extrabold tracking-display text-paper">
              {c.outsideTitle}
            </h2>
            <p className="mt-5 text-base leading-[1.75] text-paper/75">{c.outsideBody}</p>
          </div>

          <div className="mt-12">
            <MachineViewer lang={lang} />
          </div>
        </Container>
      </section>

      <section className="py-10 sm:py-20">
        <Container>
          <div className="max-w-3xl">
            <h2 className="text-balance font-display t-h2 font-extrabold tracking-display text-paper">
              {c.insideTitle}
            </h2>
            <p className="mt-5 text-base leading-[1.75] text-paper/75">{c.insideBody}</p>
          </div>

          <div className="mt-12">
            <MachineInside lang={lang} />
          </div>

          <p className="mt-12 max-w-2xl text-sm leading-[1.6] text-paper/65">
            {c.guidesPre}{" "}
            <Link
              href={localePath("/vejledninger", lang)}
              className="font-semibold text-brand-300 underline decoration-brand-400 decoration-2 underline-offset-4 hover:text-paper"
            >
              {c.guidesLink}
            </Link>{" "}
            {c.guidesPost}
          </p>
        </Container>
      </section>

      {/* Each part as the question somebody types, answered with what it does
          and whether it can be swapped. These used to exist only as FAQ
          markup whose "questions" were bare part names that appeared nowhere
          on the page as questions — markup that does not match the page. */}
      <Faq
        lang={lang}
        title={{ da: "Hvad gør delene?", en: "What do the parts do?" }}
        items={interiorParts.map((part) => {
          const it = ["wifi", "battery", "cmos", "board"].includes(part.id) ? "det" : "den";
          return {
            question: {
              da: `${part.name.da} – hvad gør ${it}, og kan ${it} skiftes?`,
              en: `${part.name.en}: what does it do, and can it be replaced?`,
            },
            answer: {
              da: `${part.what.da} ${part.upgrade.da}`,
              en: `${part.what.en} ${part.upgrade.en}`,
            },
          };
        })}
      />

      <CtaSection
        lang={lang}
        title={{ da: "Vil I have en maskine, der kan opgraderes?", en: "Want a machine you can upgrade?" }}
        body={{
          da: "Skriv opgaven, så foreslår vi modeller, hvor RAM og SSD kan skiftes, og sender et tilbud.",
          en: "Write the job, and we suggest models where the memory and SSD can be changed, and send a quote.",
        }}
      />
    </>
  );
}
