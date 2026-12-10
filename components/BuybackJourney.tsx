import Image from "next/image";
import Container from "./Container";
import PageHeader from "./PageHeader";
import Button from "./Button";
import { buybackPhotographs } from "@/lib/buyback-photographs";
import type { Lang } from "@/lib/i18n";
import styles from "./BuybackJourney.module.css";

const steps = [
  {
    label: { da: "Udstyr", en: "Equipment" },
    title: { da: "Beskriv udstyret", en: "Describe the equipment" },
    body: {
      da: "Send modeller, antal, cirka alder og stand. Fortæl også, hvornår udstyret er klar.",
      en: "Send the models, quantity, approximate age and condition, plus when the equipment is available.",
    },
    alt: {
      da: "Lenovo ThinkPad T480 set forfra, åben, med Windows på skærmen.",
      en: "A Lenovo ThinkPad T480 seen from the front, open, with Windows on the screen.",
    },
  },
  {
    label: { da: "Vurdering", en: "Assessment" },
    title: { da: "Se vores vurdering", en: "Review our assessment" },
    body: {
      da: "Vi vurderer udstyret og giver et bud. I vælger, om I vil gå videre.",
      en: "We assess the equipment and make an offer. You decide whether to continue.",
    },
    alt: {
      da: "Lenovo ThinkPad T480 set ovenfra med tastatur og touchpad.",
      en: "A Lenovo ThinkPad T480 seen from above, with its keyboard and touchpad.",
    },
  },
  {
    label: { da: "Afhentning", en: "Collection" },
    title: { da: "Aftal afhentning", en: "Arrange collection" },
    body: {
      da: "Vi aftaler afhentning og datasletning. Krav til dokumentation afklarer vi på forhånd.",
      en: "We agree collection and data erasure. Documentation requirements are discussed in advance.",
    },
    alt: {
      da: "Lenovo ThinkPad T480 med låget næsten lukket, set fra siden.",
      en: "A Lenovo ThinkPad T480 with its lid almost closed, seen from the side.",
    },
  },
  {
    label: { da: "Betaling", en: "Payment" },
    title: { da: "Betaling som aftalt", en: "Payment as agreed" },
    body: {
      da: "Betaling sker efter de vilkår, vi aftaler med jer på forhånd.",
      en: "Payment follows the terms we agree with you in advance.",
    },
    alt: {
      da: "Lenovo ThinkPad T480 set skråt bagfra med låget og portene.",
      en: "A Lenovo ThinkPad T480 seen from behind at an angle, with its lid and ports.",
    },
  },
];

const copy = {
  da: {
    lead: "Vi køber jeres virksomheds brugte IT-udstyr i Danmark og Norge.",
    choose: "Følg salgets forløb",
    caption: "Fotos af en Lenovo ThinkPad T480 som eksempel på udstyr.",
    crumb: "Sælg til os",
  },
  en: {
    lead: "We buy your company’s used IT equipment in Denmark and Norway.",
    choose: "Follow the sale process",
    caption: "Photos of a Lenovo ThinkPad T480 as an example of equipment.",
    crumb: "Sell to us",
  },
};

/** Native choices synchronise the photograph and explanation, including
 * without JavaScript. No separate animation or selection controller. */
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
    <section className={`buyback-hero ${styles.root}`} data-buyback-journey>
      <Container>
        <div className={styles.layout}>
          <div className={styles.intro}>
            <PageHeader
              title={title}
              description={c.lead}
              lang={lang}
              href="/saelg-til-os"
              crumb={c.crumb}
            />
          </div>

          <div className={styles.process}>
            <h2
              id="buyback-process-heading"
              className="t-h3 font-display font-bold tracking-tight text-paper"
            >
              {howTitle}
            </h2>
            <fieldset className={styles.choices} aria-labelledby="buyback-process-heading">
              <legend className="sr-only">{c.choose}</legend>
              {steps.map((step, index) => (
                <label
                  key={index}
                  htmlFor={`buyback-step-${index}`}
                  className={styles.choice}
                  data-buyback-label={index}
                >
                  <input
                    type="radio"
                    name="buyback-step"
                    id={`buyback-step-${index}`}
                    value={index}
                    defaultChecked={index === 0}
                    className="sr-only"
                    data-buyback-choice={index}
                    aria-controls={`buyback-photographs buyback-picture-${index} buyback-copy-${index}`}
                    aria-label={`${step.label[lang]}, ${step.title[lang]}`}
                  />
                  <span className={styles.choiceText}>{step.label[lang]}</span>
                </label>
              ))}
            </fieldset>
          </div>

          <div className={styles.explanations}>
            {steps.map((step, index) => (
              <article
                className={styles.explanation}
                id={`buyback-copy-${index}`}
                key={index}
                data-buyback-copy={index}
              >
                <h3 className="t-h3 font-display font-bold tracking-tight text-paper">
                  {step.title[lang]}
                </h3>
                <p>{step.body[lang]}</p>
              </article>
            ))}
            <Button href="#saelg-formular" className={styles.primary}>
              {action}
            </Button>
          </div>

          <figure
            className={styles.visual}
            id="buyback-photographs"
            aria-label={c.choose}
            data-buyback-scene
          >
            <div className={styles.photoStage}>
              {steps.map((step, index) => {
                const photograph = buybackPhotographs[index];
                return (
                  <div
                    key={photograph.src}
                    className={styles.picture}
                    id={`buyback-picture-${index}`}
                    data-buyback-picture={index}
                  >
                    <Image
                      src={photograph.src}
                      width={photograph.width}
                      height={photograph.height}
                      priority={index === 0}
                      loading="eager"
                      fetchPriority={index === 0 ? "high" : "low"}
                      /* Sized for the box it fills (6 December 2026): served
                         unoptimised, every phone fetched four 1448px files,
                         480kB before the first could be counted as painted.
                         Still eager, so a tap shows the next at once. */
                      sizes="(min-width: 1024px) 48vw, calc(100vw - 2rem)"
                      quality={80}
                      placeholder="blur"
                      blurDataURL={photograph.blurDataURL}
                      className={styles.photo}
                      alt={step.alt[lang]}
                    />
                  </div>
                );
              })}
            </div>
            <figcaption className={styles.caption} data-buyback-photo-caption>
              {c.caption}
            </figcaption>
          </figure>
        </div>
      </Container>
    </section>
  );
}
