import Image from "next/image";
import { ArrowDown } from "lucide-react";
import Container from "./Container";
import PageHeader from "./PageHeader";
import Button from "./Button";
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
    src: "/thinkpad-t480-6-cutout.webp",
    width: 1179,
    height: 1115,
    alt: {
      da: "Modelfoto: Lenovo ThinkPad T480, set forfra med Windows 10 på skærmen",
      en: "Model photo: Lenovo ThinkPad T480, front view with Windows 10 on screen",
    },
  },
  {
    label: { da: "Vurdering", en: "Assessment" },
    title: { da: "Se vores vurdering", en: "Review our assessment" },
    body: {
      da: "Vi vurderer udstyret og giver et bud. I vælger, om I vil gå videre.",
      en: "We assess the equipment and make an offer. You decide whether to continue.",
    },
    src: "/buyback-journey/offer.webp",
    width: 1200,
    height: 900,
    alt: {
      da: "Illustration af vurderingen: papir og en sølvfarvet pen på en mørk plade",
      en: "Assessment illustration: paper and a silver pen on a dark board",
    },
  },
  {
    label: { da: "Afhentning", en: "Collection" },
    title: { da: "Aftal afhentning", en: "Arrange collection" },
    body: {
      da: "Vi aftaler afhentning og datasletning. Krav til dokumentation afklarer vi på forhånd.",
      en: "We agree collection and data erasure. Documentation requirements are discussed in advance.",
    },
    src: "/buyback-journey/collection.webp",
    width: 1200,
    height: 900,
    alt: {
      da: "Illustration af afhentningen: en åben, tom transportæske med beskyttende skum",
      en: "Collection illustration: an open, empty shipping box with protective foam",
    },
  },
  {
    label: { da: "Betaling", en: "Payment" },
    title: { da: "Betaling som aftalt", en: "Payment as agreed" },
    body: {
      da: "Betaling sker efter de vilkår, vi aftaler med jer på forhånd.",
      en: "Payment follows the terms we agree with you in advance.",
    },
    src: "/buyback-journey/agreement.webp",
    width: 1200,
    height: 900,
    alt: {
      da: "Illustration af de aftalte vilkår: en sølvfarvet dokumentmappe og to ark papir",
      en: "Agreed terms illustration: a silver document folio and two sheets of paper",
    },
  },
];

const copy = {
  da: {
    lead: "Vi køber brugt IT-udstyr fra virksomheder i Danmark og Norge. Få en vurdering, før I beslutter jer.",
    choose: "Vælg et trin og se, hvordan det foregår",
    step: "Trin",
    of: "af",
    photo: "Modelfoto",
    illustration: "Illustration af forløbet",
    crumb: "Sælg til os",
  },
  en: {
    lead: "We buy used business IT from companies in Denmark and Norway. Get an assessment before you decide.",
    choose: "Choose a step to see how it works",
    step: "Step",
    of: "of",
    photo: "Model photo",
    illustration: "Process illustration",
    crumb: "Sell to us",
  },
};

/** Native radios drive both picture and explanation. The complete interaction
 * is server-rendered and needs no carousel JavaScript or animation timer. */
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
            <Button
              href="#saelg-formular"
              className={styles.primary}
              icon={<ArrowDown className="h-4 w-4" strokeWidth={2} aria-hidden="true" />}
            >
              {action}
            </Button>
          </div>

          <div className={styles.process}>
            <h2
              className="t-h3 font-display font-bold tracking-tight text-paper"
              id="buyback-process-heading"
            >
              {howTitle}
            </h2>
            <fieldset className={styles.choices} aria-labelledby="buyback-process-heading">
              <legend className="sr-only">{c.choose}</legend>
              {steps.map((step, index) => (
                <label
                  key={step.src}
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
                    aria-controls={`buyback-picture-${index} buyback-copy-${index}`}
                    aria-label={`${c.step} ${index + 1}: ${step.label[lang]}, ${step.title[lang]}`}
                  />
                  <span className={styles.number} aria-hidden="true">
                    0{index + 1}
                  </span>
                  <span className={styles.choiceText}>{step.label[lang]}</span>
                </label>
              ))}
            </fieldset>
          </div>

          <div className={styles.visual}>
            <div className={styles.stage}>
              <div className={styles.backplate} aria-hidden="true" />
              <div className={styles.rearplate} aria-hidden="true" />
              <div className={styles.pictures}>
                {steps.map((step, index) => (
                  <figure
                    className={styles.panel}
                    key={step.src}
                    id={`buyback-picture-${index}`}
                    data-buyback-panel={index}
                    data-media-kind={index === 0 ? "photo" : "illustration"}
                  >
                    <div className={styles.position}>
                      <span>
                        {c.step} {index + 1} {c.of} 4
                      </span>
                      <span className={styles.materialLabel}>
                        {index === 0 ? c.photo : c.illustration}
                      </span>
                    </div>
                    <Image
                      src={step.src}
                      width={step.width}
                      height={step.height}
                      alt={step.alt[lang]}
                      priority={index === 0}
                      loading={index === 0 ? undefined : "eager"}
                      sizes="(min-width: 1536px) 42vw, (min-width: 1024px) 48vw, 100vw"
                      className={styles.image}
                    />
                    <figcaption className={styles.pictureCaption}>{step.title[lang]}</figcaption>
                  </figure>
                ))}
              </div>
              <div className={styles.plinth} aria-hidden="true" />
            </div>
          </div>

          <div className={styles.explanations}>
            {steps.map((step, index) => (
              <article
                className={styles.explanation}
                id={`buyback-copy-${index}`}
                key={step.src}
                data-buyback-copy={index}
              >
                <h3 className="t-h3 font-display font-bold tracking-tight text-paper">
                  {step.title[lang]}
                </h3>
                <p>{step.body[lang]}</p>
              </article>
            ))}
          </div>
        </div>
      </Container>
    </section>
  );
}
