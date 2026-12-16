import type { FaqItem } from "@/components/Faq";
import type { Category } from "./categories";
import { countWord, type Lang, type Localized } from "./i18n";
import { models } from "./models";
import { budgetExamples } from "./pricing";
import type { SourceId } from "./sources";

/*
 * What a category page answers, built from lib/categories.ts and lib/models.ts.
 *
 * Same reasoning as lib/model-copy.ts: generated from the data the page
 * already renders, so the questions and the brand list cannot disagree with
 * the table further down. The one figure in the lead is the count of the list
 * on the page.
 */

/** Categories whose machines run Windows, and so the only ones that cite it. */
const COMPUTERS = new Set(["baerbare-computere", "stationaere-computere", "mini-pc"]);

const lc = (text: string) =>
  /^[A-ZÆØÅ][a-zæøå]/.test(text) ? text[0].toLowerCase() + text.slice(1) : text;

const list = (items: string[], and: string) =>
  items.length < 2
    ? items.join("")
    : `${items.slice(0, -1).join(", ")} ${and} ${items[items.length - 1]}`;

/** The makers of the models a category describes, most models first. */
function modelMakers(slug: string): string[] {
  const counts = new Map<string, number>();
  for (const model of models.filter((m) => m.category === slug)) {
    const maker = model.name.split(" ")[0];
    counts.set(maker, (counts.get(maker) ?? 0) + 1);
  }
  return [...counts].sort((a, b) => b[1] - a[1]).map(([maker]) => maker);
}

export function categoryLead(category: Category, lang: Lang): string {
  /* Answer first, with the counts the page shows (16 December 2026): the
     laptop lead told the reader what to clarify and never said what the page
     holds, and the monitor lead never said "brugte skærme". */
  if (category.slug === "baerbare-computere") {
    const n = models.filter((m) => m.category === category.slug).length;
    const makers = list(modelMakers(category.slug), lang === "da" ? "og" : "and");
    return lang === "da"
      ? `Kestro beskriver ${n} brugte bærbare computere og laptops til erhverv fra ${makers}, hver med typisk konfiguration, styrker og svagheder. Vælg efter opgaver, budget og dansk eller norsk tastatur, og få råd, før I vælger.`
      : `Kestro describes ${n} used and refurbished business laptops from ${makers}, each with its typical configuration, strengths and weak points. Choose by tasks, budget and a Danish or Norwegian keyboard, and ask for advice before you choose.`;
  }
  if (category.slug === "skaerme") {
    const n = models.filter((m) => m.category === category.slug).length;
    const some = list(category.brands.slice(0, 3), lang === "da" ? "og" : "and");
    return lang === "da"
      ? `Kestro skaffer brugte computerskærme til kontoret i 22 til 27 tommer fra blandt andre ${some}, ordre for ordre og matchet til stikkene på jeres maskiner og docks. ${countWord(n, "da", true)} modeller er beskrevet i detaljer herunder.`
      : `Kestro sources used and refurbished office monitors of 22 to 27 inch from ${some} and others, order by order, matched to the ports on your machines and docks. ${countWord(n, "en", true)} models are described in detail below.`;
  }
  const n = category.brands.length;
  const some = list(category.brands.slice(0, 3), lang === "da" ? "og" : "and");
  /* A definition, then the count: "X from Kestro are <tagline>." */
  return lang === "da"
    ? `${category.name.da} fra Kestro er ${lc(category.tagline.da)}. Vi skaffer fra ${n} mærker og serier, blandt andet ${some}.`
    : `${category.name.en} from Kestro are ${lc(category.tagline.en)}. We source from ${n} brands and ranges, including ${some}.`;
}

const PREPARED: Record<string, { da: string; en: string }> = {
  "baerbare-computere": {
    da: "Bed om resultatet af funktionstesten, dokumentation for sletning, dansk eller norsk tastatur og en beskrivelse af stand og batteri. Aftal, hvad der skal klargøres, og hvad der følger med.",
    en: "Ask for the function-test results, erasure documentation, a Danish or Norwegian keyboard, and a description of condition and battery health. Agree what preparation is needed and what is included.",
  },
  "stationaere-computere": {
    da: "Bed om resultatet af funktionstesten, dokumentation for sletning og oplysninger om Windows-licens. Aftal også tastatur, mus og skærmkabler, hvis de skal med.",
    en: "Ask for the function-test results, erasure documentation and Windows licence details. Also agree on a keyboard, mouse and monitor cables if needed.",
  },
  "mini-pc": {
    da: "Bed om resultatet af funktionstesten, dokumentation for sletning og oplysninger om Windows-licens. Kontrollér, at den rigtige strømforsyning og eventuelt VESA-beslag er med.",
    en: "Ask for the function-test results, erasure documentation and Windows licence details. Check that the correct power supply and any required VESA mount are included.",
  },
  skaerme: {
    da: "Bed om resultatet af funktionstesten, oplysninger om pixel- og panelskader, fodens justering og de medfølgende kabler. En skærm uden fod eller det rigtige kabel kræver ekstra tilbehør.",
    en: "Ask for the function-test results and about pixel and panel defects, stand adjustment and included cables. A monitor without a stand or the right cable needs extra accessories.",
  },
  dockingstationer: {
    da: "Få oplyst det præcise dock-modelnummer, resultatet af funktionstesten, strømforsyning, værtskabel og eventuelt behov for firmware eller drivere. Samme stikform betyder ikke nødvendigvis samme funktion.",
    en: "Confirm the exact dock model number, the function-test result, power supply, host cable and any firmware or driver requirements. The same connector shape does not necessarily mean the same functionality.",
  },
  tablets: {
    da: "Bed om batteritilstand, funktionstest af touchskærmen, dokumentation for sletning af tidligere data og bekræftelse på, at enheden er frigivet fra tidligere ejer og administration. Nulstilling alene dokumenterer ikke, at en tablet kan tilmeldes jeres MDM.",
    en: "Ask for battery health, touchscreen test results, documentation that previous data was erased and confirmation that the device has been released from its previous owner and management. A reset alone does not establish that a tablet can enrol in your MDM.",
  },
  smartphones: {
    da: "Bed om batteritilstand, funktionstest af skærm, kamera og opladning samt bekræftelse på, at telefonen er frigivet fra tidligere ejer og administration. Aftal tilbehør og eventuel håndtering af de gamle telefoner særskilt.",
    en: "Ask for battery health, screen, camera and charging test results, and confirmation that the phone has been released from its previous owner and management. Agree accessories and any handling of old phones separately.",
  },
};

const BUYING_QUESTIONS: Record<string, FaqItem> = {
  "baerbare-computere": {
    question: {
      da: "Hvilken bærbar passer til mit behov?",
      en: "Which laptop fits my needs?",
    },
    answer: {
      da: "Start med de programmer, medarbejderne bruger, og om maskinen skal med på farten. Sammenlign derefter præcis processor, RAM, skærm, vægt og batteritilstand. Kontrollér, om RAM kan udvides, og om jeres eksisterende dock kan oplade maskinen og drive de ønskede skærme.",
      en: "Start with the applications staff use and whether the laptop will travel. Then compare the exact processor, RAM, display, weight and battery health. Check whether RAM is upgradable and whether your existing dock can charge the laptop and drive the required monitors.",
    },
  },
  "stationaere-computere": {
    question: {
      da: "Skal vi vælge et tårn, et lille kabinet eller en mini-pc?",
      en: "Should we choose a tower, SFF or mini PC?",
    },
    answer: {
      da: "Et tårn giver typisk mest plads til udvidelser, mens et lille kabinet (SFF) fylder mindre. En mini-pc passer til en kompakt arbejdsplads, men har færre muligheder for ekstra kort og drev. Kontrollér kabinet, strømforsyning, kortplads, porte og skærmudgange på modellen, især til CAD eller flere skærme.",
      en: "A tower generally leaves the most room for expansion, while SFF takes less space. A mini PC suits a compact desk but offers fewer options for extra cards and drives. Check the chassis, power supply, card clearance, ports and display outputs, especially for CAD or multiple monitors.",
    },
  },
  "mini-pc": {
    question: {
      da: "Hvad skal vi kontrollere på en mini-pc til kontoret?",
      en: "What should we check on an office mini PC?",
    },
    answer: {
      da: "Se på antal skærmudgange (DisplayPort eller HDMI), USB-porte, netværk, støjkrav og plads til RAM og lager. Et modelnavn kan dække flere kabinetter og valgfrie porte, så bed om billeder af de faktiske tilslutninger. Aftal strømforsyning og beslag, hvis pc'en skal monteres bag en skærm.",
      en: "Check display outputs (DisplayPort or HDMI), USB ports, networking, noise requirements and room for RAM and storage. A model name can cover different chassis and optional ports, so request photos of the connectors on the unit itself. Agree on the power supply and mount if the PC will sit behind a monitor.",
    },
  },
  skaerme: {
    question: {
      da: "Hvordan passer en brugt skærm til vores arbejdsplads?",
      en: "How do we match a used monitor to our workstation?",
    },
    answer: {
      da: "Vælg størrelse og opløsning efter arbejdsopgaven og pladsen på bordet, og om skærmen skal sidde på en arm (VESA-beslag). Kontrollér derefter pc'ens eller dockens udgang, skærmens indgang og det nødvendige kabel. USB-C er ikke i sig selv en garanti for opladning eller billedsignal; få modellens funktioner bekræftet.",
      en: "Choose size and resolution around the work and desk space, and whether the monitor goes on an arm (VESA mount). Then check the PC or dock output, monitor input and required cable. USB-C alone does not guarantee charging or a video signal; confirm the model's capabilities.",
    },
  },
  dockingstationer: {
    question: {
      da: "Hvordan ved vi, om en dock passer til vores bærbare?",
      en: "How do we know whether a dock fits our laptops?",
    },
    answer: {
      da: "Send modelnavnet på den bærbare og på docken samt skærmenes opløsning og tilslutninger. USB-C, Thunderbolt og USB-docks med DisplayLink stiller forskellige krav. Kontrollér skærmudgangene (DisplayPort eller HDMI), nødvendig opladningseffekt og eventuelle drivere; et USB-C-stik alene er ikke nok til at afgøre kompatibilitet.",
      en: "Send the laptop model, dock model, and monitor resolutions and connections. USB-C, Thunderbolt and USB docks using DisplayLink have different requirements. Check the display outputs (DisplayPort or HDMI), required charging power and any drivers; a USB-C connector alone cannot establish compatibility.",
    },
  },
  tablets: {
    question: {
      da: "Hvad bør vi tjekke på tablets til medarbejdere?",
      en: "What should we check on tablets for staff?",
    },
    answer: {
      da: "Få det præcise modelnummer, lagerplads, Wi-Fi- eller mobilnetvariant og status for sikkerhedsopdateringer. Kontrollér også jeres apps og MDM, samt om tastatur eller pen passer til generationen. Tilbehør fra én generation passer ikke nødvendigvis til den næste.",
      en: "Confirm the exact model number, storage, Wi-Fi or cellular variant, and security update status. Also check your apps and MDM, and whether the keyboard or pen fits that generation. Accessories for one generation do not necessarily fit the next.",
    },
  },
  smartphones: {
    question: {
      da: "Hvad er vigtigt ved brugte firmatelefoner?",
      en: "What matters when choosing used business phones?",
    },
    answer: {
      da: "Sammenlign præcis model, resterende sikkerhedsopdateringer, batteritilstand og lagerplads. Kontrollér jeres apps, MDM og behov for 5G og fysisk SIM eller eSIM på den variant, I får. Bed om enheder uden tidligere ejers konto- eller administrationslås; en kosmetisk grad siger ikke noget om disse forhold.",
      en: "Compare the exact model, remaining security updates, battery health and storage. Check your apps, MDM, and 5G and physical SIM or eSIM requirements against the variant you will get. Request devices without a previous owner's account or management lock; a cosmetic grade does not establish any of these details.",
    },
  },
};

/* A question may end in one link to the page that answers it in full. */
type CategoryFaq = FaqItem & { primary?: boolean; link?: { href: string; label: Localized } };

export function categoryFaqs(category: Category): CategoryFaq[] {
  const name = { da: lc(category.name.da), en: lc(category.name.en) };
  const known = models.filter((m) => m.category === category.slug).map((m) => m.name);
  const items: CategoryFaq[] = [
    {
      question: {
        da: `Hvilke mærker af ${name.da} skaffer I?`,
        en: `Which brands of ${name.en} do you source?`,
      },
      answer: {
        da: `Blandt andre disse ${category.brands.length}: ${list(category.brands, "og")}. Står jeres mærke ikke på listen, så spørg.`,
        en: `These ${category.brands.length} among others: ${list(category.brands, "and")}. If yours is not on the list, ask.`,
      },
    },
  ];

  /* Fifty-odd laptop names in one sentence is a list nobody reads, and most of
     them differ only by "Gen 4" or "Gen 5". Past a dozen, name the series once
     each and give the count; every generation still has its own page. */
  const series = [...new Set(known.map((name) => name.replace(/ Gen \d+$/, "")))];
  if (known.length > 12) {
    items.push({
      question: {
        da: `Hvilke modeller af ${name.da} har I beskrevet?`,
        en: `Which models of ${name.en} have you described?`,
      },
      answer: {
        da: `Vi har beskrevet ${known.length} i detaljer, fordelt på disse ${series.length} serier: ${list(series, "og")}. Hver generation har sin egen side med typisk konfiguration, hvad den er god til, og hvad man skal være opmærksom på.`,
        en: `We describe ${known.length} in detail, across these ${series.length} ranges: ${list(series, "and")}. Each generation has its own page with the typical configuration, what it suits and what to watch for.`,
      },
    });
  } else if (known.length) {
    items.push({
      question: {
        da: `Hvilke modeller af ${name.da} har I beskrevet?`,
        en: `Which models of ${name.en} have you described?`,
      },
      answer: {
        /* A sentence does not start with a digit, so the count is a word. */
        da: `${countWord(known.length, "da", true)} i detaljer: ${list(known, "og")}. ${known.length === 1 ? "Den" : "Hver"} har sin egen side med typisk konfiguration, hvad den er god til, og hvad man skal være opmærksom på.`,
        en: `${countWord(known.length, "en", true)} in detail: ${list(known, "and")}. ${known.length === 1 ? "It has" : "Each has"} its own page with the typical configuration, what it suits and what to watch for.`,
      },
    });
  }

  items.push({
    primary: true,
    question: {
      da: `Hvad skal vi oplyse for at få et tilbud på ${name.da}?`,
      en: `What should we tell you to get a quote on ${name.en}?`,
    },
    answer: {
      da: `Antal, hvad udstyret skal bruges til, og hvornår I skal bruge det. ${category.specNote.da}`,
      en: `Quantity, what the equipment is for, and when you need it. ${category.specNote.en}`,
    },
  });

  /* What it costs is the question a buyer asks first, and the page did not
     answer it (2026-11-20). Kestro has no selling prices yet, so the answer
     says what the price depends on and where it is settled, and points to
     /priser: its dated budget references where this category has one, its
     price drivers where it has none. No figure is written here. */
  const referenced = budgetExamples.some(
    (example) => models.find((m) => m.slug === example.model)?.category === category.slug,
  );
  items.push({
    primary: true,
    question: {
      da: `Hvad koster brugte ${name.da}?`,
      en: `What do refurbished ${name.en} cost?`,
    },
    answer: {
      da: `Prisen afhænger af model, generation, konfiguration, stand og antal, og den bekræftes skriftligt for de konkrete enheder. ${
        referenced
          ? "Som pejlemærke viser siden Priser daterede budgetreferencer fra eksterne forhandlere for udvalgte modeller."
          : "Siden Priser forklarer, hvad der trækker prisen op og ned."
      }`,
      en: `The price depends on the model, generation, configuration, condition and quantity, and it is confirmed in writing for the actual units. ${
        referenced
          ? "As a guide, the Prices page shows dated budget references from external retailers for selected models."
          : "The Prices page explains what moves the price up and down."
      }`,
    },
    link: {
      href: "/priser",
      label: referenced
        ? {
            da: "Budgetreferencer for udvalgte modeller",
            en: "Budget references for selected models",
          }
        : { da: "Hvad prisen afhænger af", en: "What the price depends on" },
    },
  });

  const buyingQuestion = BUYING_QUESTIONS[category.slug];
  if (buyingQuestion) items.push({ ...buyingQuestion, primary: true });
  if (category.slug === "skaerme") {
    items.push({
      primary: true,
      question: {
        da: "Hvilken skærmstørrelse passer til kontoret?",
        en: "Which monitor size suits the office?",
      },
      answer: {
        da: "Vi skaffer typisk kontorskærme fra 22 til 27 tommer. Vælg efter bordets dybde, afstanden til skærmen og opgaven: en mindre skærm passer til en trang plads eller to skærme side om side, en større giver plads til to vinduer på samme skærm. Opløsningen skal passe til størrelsen, så teksten hverken bliver for lille eller for grov; få den konkrete models opløsning bekræftet.",
        en: "We usually source office monitors from 22 to 27 inch. Choose by the depth of the desk, the distance to the screen and the work: a smaller monitor suits a tight desk or two monitors side by side, a larger one leaves room for two windows on the same screen. The resolution has to suit the size, so text is neither too small nor too coarse; get the exact model's resolution confirmed.",
      },
    });
  }
  if (category.slug === "baerbare-computere") {
    items.push(
      {
        primary: true,
        question: {
          da: "Hvordan vælger jeg en billig bærbar til arbejde?",
          en: "How do I choose a low-cost laptop for work?",
        },
        answer: {
          da: "Sæt et samlet budget, og vælg efter de programmer, du faktisk bruger. Sammenlign batteritilstand, skærm, tastatur, medfølgende oplader og muligheder for opgradering. En lav købspris er ikke nødvendigvis en lav samlet pris, hvis der mangler tilbehør eller skal skiftes batteri. Bed om en pris på løsningen.",
          en: "Set a total budget and choose around the applications you actually use. Compare battery health, display, keyboard, included charger and upgrade options. A low purchase price is not necessarily a low total cost if accessories or a battery replacement are needed. Ask for a price for the setup.",
        },
      },
      {
        question: {
          da: "Hvilken bærbar passer til en startup eller nystartet virksomhed?",
          en: "Which laptop suits a startup or new business?",
        },
        answer: {
          da: "Skriv de første arbejdsopgaver ned: mail, regnskab, videomøder, udvikling eller design. Afklar derefter mobilitet, RAM, skærme, licenser og budget pr. medarbejder. Til en startup er det nyttigt at kunne genbruge skærme og docks og udvide løsningen, når næste medarbejder starter; dyrere hardware er ikke automatisk det rigtige valg.",
          en: "List the initial tasks: email, accounting, video calls, development or design. Then clarify mobility, RAM, monitors, licences and budget per employee. A startup benefits from reusing monitors and docks and expanding the setup as staff join; more expensive hardware is not automatically the right choice.",
        },
      },
      {
        question: {
          da: "Kan jeg få en bærbar med dansk eller norsk tastatur?",
          en: "Can I request a laptop with a Danish or Norwegian keyboard?",
        },
        answer: {
          da: "Angiv dansk eller norsk fysisk tastaturlayout i forespørgslen, og bed om et billede af tasterne. Et nordisk kombinationslayout, et udskiftet tastatur og klistermærker er forskellige løsninger. Muligheden for et fysisk skift og eventuelt baggrundslys skal afklares for den enkelte maskine; Windows-sprog ændrer ikke tegnene på tasterne.",
          en: "Specify a Danish or Norwegian physical keyboard layout in the enquiry and request a photo of the keys. A combined Nordic layout, replacement keyboard and stickers are different solutions. A physical swap and any backlight must be checked for the individual machine; changing Windows language does not change the printed keys.",
        },
      },
    );
  }

  const prepared = PREPARED[category.slug];
  if (prepared) {
    items.push({
      question: {
        da: `Hvad skal være aftalt om klargøring af ${name.da}?`,
        en: `What should be agreed about preparing ${name.en}?`,
      },
      answer: {
        da: `${prepared.da} Få også leveringsadresse i Danmark eller Norge, fragt, tidsramme og garantivilkår bekræftet skriftligt.`,
        en: `${prepared.en} Also get the delivery address in Denmark or Norway, shipping cost, lead time and warranty terms confirmed in writing.`,
      },
    });
  }

  if (COMPUTERS.has(category.slug)) {
    items.push({
      question: {
        da: "Hvilken Windows-version kommer maskinerne med?",
        en: "Which version of Windows do the machines come with?",
      },
      answer: {
        da: "Aftal version, udgave og licens for den enkelte maskine. Windows 11 kræver blandt andet en understøttet processor, TPM 2.0 og Secure Boot; et modelnavn alene er ikke nok. Microsofts almindelige support for Windows 10 sluttede den 14. oktober 2025.",
        en: "Agree the version, edition and licence for the individual machine. Windows 11 requires a supported processor, TPM 2.0 and Secure Boot among other things; a model name alone is not enough. Microsoft's general Windows 10 support ended on 14 October 2025.",
      },
    });
  }

  items.push(whyUsed);

  items.push({
    question: { da: `Har I ${name.da} på lager?`, en: `Do you have ${name.en} in stock?` },
    answer:
      category.slug === "baerbare-computere"
        ? {
            da: "Nej. De anbefalede konfigurationer købes hos de navngivne eksterne forhandlere, som bekræfter pris, lager, levering og vilkår. Kestro planlægger sit eget udvalg; model, pris og levering vil skulle bekræftes særskilt før et eventuelt køb hos os.",
            en: "No. Buy the recommended configurations from the named external retailers, who confirm price, stock, delivery and terms. Kestro plans its own selection; the model, price and delivery would need to be confirmed separately before any purchase from us.",
          }
        : {
            da: "Nej. Vi skaffer udstyret til den enkelte ordre i stedet for at holde lager, så specifikationerne følger opgaven. Der er ingen minimumsordre.",
            en: "No. We source per order rather than holding stock, so the specification follows the job. There is no minimum order.",
          },
  });

  return items;
}

export const categorySources = (category: Category): SourceId[] =>
  COMPUTERS.has(category.slug)
    ? ["windows11Requirements", "windows10Eol", "ewasteMonitor"]
    : ["ewasteMonitor"];

/** Why used rather than new, without claiming anything about the equipment itself. */
export const whyUsed: FaqItem = {
  question: { da: "Hvorfor brugt frem for nyt?", en: "Why used rather than new?" },
  answer: {
    da: "Fordi genbrug af udstyr, der stadig kan det, opgaven kræver, gør mere gavn end at kassere det. Ifølge ITU og UNITAR producerede verden 62 mio. ton elektronikaffald i 2022, og 22,3 % af det blev dokumenteret indsamlet og genanvendt.",
    en: "Because reusing equipment that can still do what the job needs does more good than scrapping it. According to ITU and UNITAR, the world generated 62 million tonnes of e-waste in 2022, and 22.3% of it was documented as collected and recycled.",
  },
};
