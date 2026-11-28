import Image from "next/image";
import Container from "./Container";
import PageHeader from "./PageHeader";
import Button from "./Button";
import BuybackScene from "./BuybackScene";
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
  },
  {
    label: { da: "Vurdering", en: "Assessment" },
    title: { da: "Se vores vurdering", en: "Review our assessment" },
    body: {
      da: "Vi vurderer udstyret og giver et bud. I vælger, om I vil gå videre.",
      en: "We assess the equipment and make an offer. You decide whether to continue.",
    },
  },
  {
    label: { da: "Afhentning", en: "Collection" },
    title: { da: "Aftal afhentning", en: "Arrange collection" },
    body: {
      da: "Vi aftaler afhentning og datasletning. Krav til dokumentation afklarer vi på forhånd.",
      en: "We agree collection and data erasure. Documentation requirements are discussed in advance.",
    },
  },
  {
    label: { da: "Betaling", en: "Payment" },
    title: { da: "Betaling som aftalt", en: "Payment as agreed" },
    body: {
      da: "Betaling sker efter de vilkår, vi aftaler med jer på forhånd.",
      en: "Payment follows the terms we agree with you in advance.",
    },
  },
];

const copy = {
  da: {
    lead: "Vi køber jeres virksomheds brugte IT-udstyr i Danmark og Norge.",
    choose: "Følg salgets forløb",
    photo: "Modelfoto: Lenovo ThinkPad T480.",
    model: "Illustreret salgsforløb. Udstyr og emballage er eksempler.",
    alt: "Ægte modelfoto af en Lenovo ThinkPad T480 set skråt bagfra med låg og porte.",
    crumb: "Sælg til os",
  },
  en: {
    lead: "We buy your company’s used IT equipment in Denmark and Norway.",
    choose: "Follow the sale process",
    photo: "Model photo: Lenovo ThinkPad T480.",
    model: "Illustrated sale process. Equipment and packaging are examples.",
    alt: "Real model photo of a Lenovo ThinkPad T480 seen from the rear three-quarter angle, showing its lid and ports.",
    crumb: "Sell to us",
  },
};

/** Word-only native choices remain the single source of truth. The deferred
 * 3D studio is an enhancement; copy and the enquiry work without it. */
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
                    aria-controls={`buyback-model buyback-copy-${index}`}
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
            id="buyback-model"
            aria-label={c.choose}
            data-buyback-scene
          >
            <BuybackScene lang={lang}>
              <Image
                src="/thinkpad-t480-2-cutout.webp"
                width={1179}
                height={1120}
                priority
                sizes="(min-width: 1536px) 600px, (min-width: 1024px) 50vw, 100vw"
                className={styles.photo}
                alt={c.alt}
              />
            </BuybackScene>
            <figcaption className={styles.caption}>
              <span className={styles.photoCaption}>{c.photo}</span>
              <span className={styles.modelCaption}>{c.model}</span>
            </figcaption>
          </figure>
        </div>
      </Container>
    </section>
  );
}
