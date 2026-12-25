import Link from "next/link";
import Container from "./Container";
import Button from "./Button";
import { localePath, type Lang, type Localized } from "@/lib/i18n";
import { ui } from "@/lib/nav";

const copy = {
  da: {
    title: "Fortæl os, hvad I skal bruge",
    body: "Skriv antal og opgave, også uden et modelnavn, så vender vi tilbage med et skriftligt forslag – uforpligtende og uden salgstale.",
    write: "Skriv til os",
  },
  en: {
    title: "Tell us what you need",
    body: "Write the number and the job, even without a model name, and we will come back with a written proposal — no obligation and no sales pitch.",
    write: "Write to us",
  },
} satisfies Record<Lang, Record<string, string>>;

type Intent = "purchase" | "repair" | "buyback";
const taskCopy: Record<
  Exclude<Intent, "purchase">,
  { title: Localized; body: Localized; action: Localized; href: string }
> = {
  repair: {
    title: { da: "Skal vi se på computeren?", en: "Need help with your computer?" },
    body: {
      da: "Skriv model og hvad der er galt i reparationsformularen, så afklarer vi næste skridt.",
      en: "Tell us the model and what is wrong in the repair form, and we discuss the next step.",
    },
    action: { da: "Beskriv problemet", en: "Describe the problem" },
    href: "/reparation#reparation-formular",
  },
  buyback: {
    title: { da: "Hvilket udstyr skal I af med?", en: "What equipment are you getting rid of?" },
    body: {
      da: "Send modeller, antal og stand, så kan vi vurdere mulighederne.",
      en: "Send the models, quantity and condition so we can assess the options.",
    },
    action: { da: "Beskriv jeres udstyr", en: "Describe your equipment" },
    href: "/saelg-til-os#saelg-formular",
  },
};

/*
 * The close of a page: one heading, one sentence, one action.
 *
 * It used to be a display-size heading, two full buttons and the two people
 * behind the inbox with their photographs and titles — 786px on a phone, at
 * the foot of sixteen pages, directly above a footer that offered "Talk to an
 * adviser" and the address again. Read page after page it was the loudest
 * repetition on the site. The people are on /om-os, /kontakt and /tilbud,
 * where somebody deciding whether to write is looking for them; here the band
 * says the one thing and gets out of the way.
 *
 * Since round 22 (23 December 2026) it stands on the navy under one hairline
 * (.glass-band, a name the verification still looks for): the frosted pane
 * over a blue key light, at the foot of every page, was the most generated
 * thing on the site.
 */
/*
 * A page may say its own closing line (round 39). The same "Lad os finde den
 * rigtige løsning til jer" stood at the foot of eleven templates, and a
 * sentence repeated word for word on every page is the template showing.
 */
export default function CtaSection({
  lang,
  intent = "purchase",
  title,
  body,
}: {
  lang: Lang;
  intent?: Intent;
  title?: Localized;
  body?: Localized;
}) {
  const c = copy[lang];
  const task = intent === "purchase" ? null : taskCopy[intent];

  return (
    <section className="stage py-10 sm:py-16">
      <Container>
        <div className="glass-band flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between lg:gap-12">
          <div className="max-w-2xl">
            <h2 className="text-balance font-display t-h2 font-extrabold tracking-display text-paper">
              {title?.[lang] ?? task?.title[lang] ?? c.title}
            </h2>
            <p className="mt-3 text-base leading-[1.65] text-paper/75">
              {body?.[lang] ?? task?.body[lang] ?? c.body}
            </p>
          </div>
          <div className="flex flex-none flex-col gap-1 sm:flex-row sm:items-center sm:gap-5">
            <Button
              href={localePath(task?.href ?? "/tilbud", lang)}
              size="lg"
              className="w-full sm:w-auto"
            >
              {task?.action[lang] ?? ui.bookCall[lang]}
            </Button>
            <Link
              href={localePath("/kontakt", lang)}
              className="group inline-flex min-h-[44px] items-center justify-center gap-2 text-sm font-semibold text-paper/85 transition-colors hover:text-paper"
            >
              {c.write}
            </Link>
          </div>
        </div>
      </Container>
    </section>
  );
}
