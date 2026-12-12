import type { Lang, Localized } from "./i18n";
import { CARD_CHIPS_LENOVO_BUSINESS, lenovoBusinessModels } from "./models-lenovo-business";

/**
 * Reference models for comparing business hardware.
 *
 * This is a reference catalogue, not stock and not a shop: no prices, no
 * availability, no basket. We buy per order, so a model here means "this is
 * the kind of machine we can get hold of and know well" — nothing more.
 *
 * Every description is written by us. Specifications are given as the ranges
 * these machines are actually built in, because used hardware turns up in
 * many configurations; the exact one is agreed per order.
 */

export type ModelGroup = "baerbare" | "workstations" | "stationaere" | "skaerme" | "docking";

export type Model = {
  slug: string;
  /** Product name — the same in both languages. */
  name: string;
  brand: string;
  /** Form factor shown on cards, e.g. '14" bærbar'. */
  format: Localized;
  group: ModelGroup;
  /** Category slug in lib/categories that this model belongs to. */
  category: string;
  tagline: Localized;
  metaTitle: Localized;
  metaDescription: Localized;
  intro: Localized;
  goodFor: Localized[];
  specs: { label: Localized; value: Localized }[];
  /** Honest caveats — what a buyer should know before picking this one. */
  notes: Localized[];
  /** Longer argument for the model. Only where we have something to add. */
  why?: { title: Localized; description: Localized }[];
  /**
   * What sets this generation apart from the rest of its line, from the
   * specifications on the site (2026-12-02). A generation held out of the
   * index (lib/model-index.json) comes back once it has something its
   * siblings do not; a difference written up is one such thing. Each point
   * is a title and one sentence, and every figure in it is in this model's
   * or a sibling's specs.
   */
  generation?: {
    title: Localized;
    points: { title: Localized; description: Localized }[];
  };
  images?: {
    src: string;
    alt: Localized;
    photographic?: boolean;
    credit?: {
      author: string;
      source: string;
      licence: string;
      licenceUrl: string;
      /** Original work title, retained when the source supplies one. */
      title?: string;
      /** The title's language where it is not English, e.g. "vi". */
      titleLang?: string;
    };
  }[];
};

export const modelGroups: { id: ModelGroup; name: Localized; description: Localized }[] = [
  {
    id: "baerbare",
    name: { da: "Bærbare computere", en: "Laptops" },
    description: {
      da: "Erhvervsserier bygget til daglig transport – ikke forbrugermodeller.",
      en: "Business ranges built to be carried every day — not consumer models.",
    },
  },
  {
    id: "workstations",
    name: { da: "Workstations", en: "Workstations" },
    description: {
      da: "Til CAD, 3D, video og andet arbejde, der kræver dedikeret grafik.",
      en: "For CAD, 3D, video and other work that needs a dedicated graphics card.",
    },
  },
  {
    id: "stationaere",
    name: { da: "Stationære og mini-pc'er", en: "Desktops and mini PCs" },
    description: {
      da: "Faste arbejdspladser, hvor skærm og tastatur alligevel bliver stående.",
      en: "Fixed desks, where the monitor and keyboard stay put anyway.",
    },
  },
  {
    id: "skaerme",
    name: { da: "Skærme", en: "Monitors" },
    description: {
      da: "Erhvervsskærme med matte paneler, højdejustering og rigtige tilslutninger.",
      en: "Business monitors with matte panels, height adjustment and proper connectors.",
    },
  },
  {
    id: "docking",
    name: { da: "Dockingstationer", en: "Docking stations" },
    description: {
      da: "Ét kabel til skærme, netværk og strøm – vælg den, der passer til jeres maskiner.",
      en: "One cable for monitors, network and power — pick the one that fits your machines.",
    },
  },
];

export const models: Model[] = [
  {
    slug: "lenovo-thinkpad-t480",
    name: "Lenovo ThinkPad T480",
    brand: "Lenovo",
    format: { da: '14" bærbar', en: '14" laptop' },
    group: "baerbare",
    category: "baerbare-computere",
    tagline: {
      da: "Arbejdshesten i T-serien, nem at reparere og med plads til 32 GB RAM.",
      en: "The workhorse of the T series, easy to repair and with room for 32 GB of memory.",
    },
    metaTitle: {
      da: "Brugt Lenovo ThinkPad T480: specs, fordele, ulemper | Kestro",
      en: "Refurbished ThinkPad T480: specs, pros and cons | Kestro",
    },
    metaDescription: {
      da: 'Brugt ThinkPad T480: 14", Intel i5/i7 (8. gen.), op til 32 GB RAM og udskiftelig SSD. Robust og nem at reparere. Tilbud med stand og målt batteri.',
      en: 'Refurbished ThinkPad T480: 14", Intel i5/i7 (8th gen), up to 32 GB RAM and a swappable SSD. Sturdy, easy to repair. Quote with the battery listed.',
    },
    intro: {
      da: "T480 er bygget til at blive slæbt rundt hver dag, der findes reservedele til den, og den kan udvides i stedet for at blive skiftet ud. For almindeligt kontorarbejde er den stadig rigeligt hurtig mange år efter, den kom på markedet.",
      en: "The T480 is built to be carried every day, spare parts exist for it, and it can be expanded instead of replaced. For ordinary office work it is still plenty fast, years after it was released.",
    },
    goodFor: [
      { da: "Kontor, administration og sagsbehandling", en: "Office, administration and casework" },
      {
        da: "Medarbejdere, der pendler med maskinen hver dag",
        en: "Staff who commute with the machine every day",
      },
      {
        da: "Flåder, hvor alle skal have præcis den samme maskine",
        en: "Fleets where everyone needs exactly the same machine",
      },
    ],
    specs: [
      {
        label: { da: "Model", en: "Model" },
        value: {
          da: 'Lenovo ThinkPad T480 – 14" erhvervsbærbar',
          en: 'Lenovo ThinkPad T480 — 14" business laptop',
        },
      },
      {
        label: { da: "Processor", en: "Processor" },
        value: {
          da: "Intel Core i5-8350U eller i7-8650U (8. generation) – 4 kerner / 8 tråde, 1,7–3,6 GHz, 6 MB cache",
          en: "Intel Core i5-8350U or i7-8650U (8th generation) — 4 cores / 8 threads, 1.7–3.6 GHz, 6 MB cache",
        },
      },
      {
        label: { da: "Hukommelse", en: "Memory" },
        value: { da: "8 GB DDR4 – kan udvides til 32 GB", en: "8 GB DDR4 — expandable to 32 GB" },
      },
      {
        label: { da: "Lagring", en: "Storage" },
        value: {
          da: "256 GB M.2 SSD – kan udskiftes eller gøres større",
          en: "256 GB M.2 SSD — replaceable or upgradable",
        },
      },
      {
        label: { da: "Grafik", en: "Graphics" },
        value: {
          da: "Intel UHD Graphics 620 (integreret)",
          en: "Intel UHD Graphics 620 (integrated)",
        },
      },
      {
        label: { da: "Skærm", en: "Display" },
        value: {
          da: '14" LED med antirefleks – HD (1366×768) eller Full HD (1920×1080)',
          en: '14" anti-glare LED — HD (1366×768) or Full HD (1920×1080)',
        },
      },
      {
        label: { da: "Porte", en: "Ports" },
        value: {
          da: "2× USB 3.0, USB-C og Thunderbolt 3 (begge med opladning og skærmudgang), HDMI, dockstik, Gigabit-netværk, kortlæser og kombineret lydstik",
          en: "2× USB 3.0, USB-C and Thunderbolt 3 (both with charging and display output), HDMI, dock connector, Gigabit Ethernet, card reader and headset jack",
        },
      },
      {
        label: { da: "Trådløst", en: "Wireless" },
        value: { da: "Wi-Fi og Bluetooth", en: "Wi-Fi and Bluetooth" },
      },
      {
        label: { da: "Kamera og lyd", en: "Camera and audio" },
        value: {
          da: "Webcam, højttalere og mikrofon",
          en: "Webcam, speakers and microphone",
        },
      },
      {
        label: { da: "Tastatur", en: "Keyboard" },
        value: {
          da: "Fuldt tastatur med TrackPoint og fingeraftrykslæser – baggrundslys som tilvalg, layout kan skiftes til dansk eller norsk",
          en: "Full keyboard with TrackPoint and fingerprint reader — backlight optional, layout can be changed to Danish or Norwegian",
        },
      },
      {
        label: { da: "Optisk drev", en: "Optical drive" },
        value: { da: "Nej", en: "No" },
      },
      {
        label: { da: "Styresystem", en: "Operating system" },
        value: {
          da: "Windows-version, licens og drivere efter aftale",
          en: "Windows version, licence and drivers as agreed",
        },
      },
    ],
    notes: [
      {
        da: "Skærmen findes både som HD og Full HD. Skal maskinen bruges hele dagen, så bed om Full HD – forskellen mærkes.",
        en: "The screen comes as both HD and Full HD. If the machine is used all day, ask for Full HD — the difference is noticeable.",
      },
      {
        da: "8. generation er rigelig til kontorarbejde, men ikke til tung billed- eller videoredigering. Til det peger vi på en workstation.",
        en: "An 8th-generation processor is plenty for office work, but not for heavy photo or video editing. For that we point at a workstation.",
      },
    ],
    why: [
      {
        title: { da: "Bygget til at blive slæbt rundt", en: "Built to be carried around" },
        description: {
          da: "Kabinet, hængsler og tastatur er lavet til daglig transport. Det er den samme maskintype, mange virksomheder og offentlige arbejdspladser selv har kørt på i årevis.",
          en: "Chassis, hinges and keyboard are made for daily transport. It is the same class of machine many companies and public workplaces ran on themselves for years.",
        },
      },
      {
        title: { da: "Reservedele er til at skaffe", en: "Spare parts are easy to find" },
        description: {
          da: "Lenovo udgiver servicemanualer til T-serien, og der findes stadig reservedele. En defekt skærm, et batteri eller et tastatur bliver en reparation i stedet for en ny maskine.",
          en: "Lenovo publishes service manuals for the T series, and spare parts are still available. A broken screen, a battery or a keyboard becomes a repair instead of a new machine.",
        },
      },
      {
        title: {
          da: "Kan opgraderes i stedet for udskiftes",
          en: "Upgradable instead of replaceable",
        },
        description: {
          da: "Maskinen kan udvides med mere hukommelse, og SSD'en kan skiftes eller gøres større. Skal den holde et par år mere, er det en billig opgradering frem for et nyt indkøb.",
          en: "The machine takes more memory, and the SSD can be swapped or made larger. If it has to last another couple of years, that is a cheap upgrade rather than a new purchase.",
        },
      },
      {
        title: {
          da: "Tastaturet kan skiftes til dansk eller norsk layout",
          en: "The keyboard can be changed to a Danish or Norwegian layout",
        },
        description: {
          da: "Derfor kan vi levere sydeuropæiske maskiner med dansk eller norsk tastatur, uden at det ser eftermonteret ud.",
          en: "That is how we can deliver southern European machines with a Danish or Norwegian keyboard without it looking retrofitted.",
        },
      },
      {
        title: { da: "Én type dock til hele flåden", en: "One dock for the whole fleet" },
        description: {
          da: "Med Thunderbolt 3 og ThinkPads eget dockstik kan I køre den samme dockingstation på tværs af arbejdspladserne i stedet for en løsning pr. maskine.",
          en: "With Thunderbolt 3 and ThinkPad's own dock connector you can run the same docking station across every desk instead of one solution per machine.",
        },
      },
      {
        title: {
          da: "Batteriet kan skiftes på stedet",
          en: "The battery can be swapped on the spot",
        },
        description: {
          da: "T480 har både et internt og et eksternt batteri. Det eksterne kan skiftes uden værktøj, og batteriet er en billig del at skifte.",
          en: "The T480 has both an internal and an external battery. The external one can be changed without tools, and the battery is a cheap part to replace.",
        },
      },
    ],
    images: [
      /* One owner-supplied front reference across category, budget and model.
         Its screen is not evidence of the software agreed for an enquiry. */
      {
        src: "/thinkpad-t480-6.jpg",
        alt: {
          da: "Lenovo ThinkPad T480 set forfra med skærmen åben; modelfoto, ikke en lagervare",
          en: "Lenovo ThinkPad T480 viewed from the front with the screen open; model reference, not a stocked unit",
        },
      },
      {
        src: "/thinkpad-t480-4.jpg",
        alt: {
          da: 'ThinkPad T480 åbnet i vinkel med 14"-skærmen tændt',
          en: 'ThinkPad T480 open at an angle with the 14" screen switched on',
        },
      },
      {
        src: "/thinkpad-t480-7.jpg",
        alt: {
          da: "Tastaturet på ThinkPad T480 set oppefra med TrackPoint og fingeraftrykslæser",
          en: "The ThinkPad T480 keyboard from above, with TrackPoint and fingerprint reader",
        },
      },
      {
        src: "/thinkpad-t480-8.jpg",
        alt: {
          da: "Portene i siden af ThinkPad T480: hovedtelefonstik, USB-A, HDMI, netværk og kortlæser",
          en: "The ports along the side of the ThinkPad T480: headphone jack, USB-A, HDMI, Ethernet and card reader",
        },
      },
      {
        src: "/thinkpad-t480-2.jpg",
        alt: {
          da: "Bagsiden af ThinkPad T480 med ThinkPad-logo og porte i siden",
          en: "The back of the ThinkPad T480 with the ThinkPad logo and the side ports",
        },
      },
      {
        src: "/thinkpad-t480-3.jpg",
        alt: {
          da: "ThinkPad T480 set skråt oppefra med tastatur og TrackPoint",
          en: "ThinkPad T480 from above at an angle, showing keyboard and TrackPoint",
        },
      },
      {
        src: "/thinkpad-t480-1.jpg",
        alt: {
          da: "ThinkPad T480 set fra siden, næsten lukket, med portene synlige",
          en: "ThinkPad T480 from the side, almost closed, with the ports visible",
        },
      },
    ],
  },
  {
    slug: "lenovo-thinkpad-t14",
    name: "Lenovo ThinkPad T14",
    brand: "Lenovo",
    images: [
      {
        src: "/models/t14/gen2-intel-reference.webp",
        alt: {
          da: "Lenovo ThinkPad T14 Gen 2 Intel set forfra med åben skærm og tastatur; referencefoto, ikke en lagerført enhed",
          en: "Lenovo ThinkPad T14 Gen 2 Intel viewed from the front with its screen open and keyboard visible; reference photo, not a stocked unit",
        },
        photographic: true,
        credit: {
          author: "Edvard10",
          source: "https://commons.wikimedia.org/wiki/File:ThinkPad_T14.jpg",
          licence: "CC0",
          licenceUrl: "https://creativecommons.org/publicdomain/zero/1.0/",
        },
      },
    ],
    format: { da: '14" bærbar', en: '14" laptop' },
    group: "baerbare",
    category: "baerbare-computere",
    tagline: {
      da: "Efterfølgeren til T480 – Intel 10. eller 11. generation eller AMD Ryzen PRO.",
      en: "The successor to the T480, with 10th or 11th-generation Intel or AMD Ryzen PRO.",
    },
    metaTitle: {
      da: "Brugt ThinkPad T14: specs, fordele og ulemper | Kestro",
      en: "Refurbished ThinkPad T14: specs, pros and cons | Kestro",
    },
    metaDescription: {
      da: 'Brugt ThinkPad T14 Gen 1 og 2: 14" Full HD, Intel i5/i7 eller AMD Ryzen PRO og en udskiftelig SSD. Forskellen på Intel og AMD. Skriftligt tilbud.',
      en: 'Refurbished ThinkPad T14 Gen 1 and 2: 14" Full HD, Intel i5/i7 or AMD Ryzen PRO and a swappable SSD. The Intel and AMD versions compared.',
    },
    intro: {
      da: "T14 er det, T480 blev til. Samme grundidé – erhvervskabinet, godt tastatur, dele, der kan skaffes – men med nyere processorer og en tyndere maskine. Den findes både med Intel og med AMD Ryzen PRO, og de to varianter er ikke helt ens.",
      en: "The T14 is what the T480 turned into. Same idea — business chassis, good keyboard, parts you can get — but with newer processors in a thinner machine. It comes with either Intel or AMD Ryzen PRO, and the two are not quite the same.",
    },
    goodFor: [
      {
        da: "Virksomheder, der vil have en maskine et par generationer nyere end T480",
        en: "Companies that want a couple of generations newer than the T480",
      },
      {
        da: "Blandet brug: kontor, møder og lettere billedarbejde",
        en: "Mixed use: office, meetings and lighter image work",
      },
      {
        da: "Arbejdspladser med Windows 11 som krav",
        en: "Workplaces where Windows 11 is a requirement",
      },
    ],
    specs: [
      {
        label: { da: "Model", en: "Model" },
        value: {
          da: 'Lenovo ThinkPad T14 (Gen 1 og Gen 2) – 14" erhvervsbærbar',
          en: 'Lenovo ThinkPad T14 (Gen 1 and Gen 2) — 14" business laptop',
        },
      },
      {
        label: { da: "Processor", en: "Processor" },
        value: {
          da: "Intel Core i5/i7 (10. eller 11. generation) eller AMD Ryzen 5/7 PRO – 4 til 8 kerner",
          en: "Intel Core i5/i7 (10th or 11th generation) or AMD Ryzen 5/7 PRO — 4 to 8 cores",
        },
      },
      {
        label: { da: "Hukommelse", en: "Memory" },
        value: {
          da: "8–16 GB DDR4 fra start, kan typisk udvides",
          en: "8–16 GB DDR4 to begin with, usually expandable",
        },
      },
      {
        label: { da: "Lagring", en: "Storage" },
        value: {
          da: "256–512 GB NVMe SSD – kan udskiftes",
          en: "256–512 GB NVMe SSD — replaceable",
        },
      },
      {
        label: { da: "Grafik", en: "Graphics" },
        value: {
          da: "Integreret (Intel Iris Xe / UHD eller AMD Radeon)",
          en: "Integrated (Intel Iris Xe / UHD or AMD Radeon)",
        },
      },
      {
        label: { da: "Skærm", en: "Display" },
        value: {
          da: '14" Full HD med antirefleks, enkelte med berøringsskærm',
          en: '14" anti-glare Full HD, some with a touchscreen',
        },
      },
      {
        label: { da: "Porte", en: "Ports" },
        value: {
          da: "USB-C, 2× USB-A, HDMI, Gigabit-netværk, kortlæser og kombineret lydstik",
          en: "USB-C, 2× USB-A, HDMI, Gigabit Ethernet, card reader and headset jack",
        },
      },
      {
        label: { da: "Vægt", en: "Weight" },
        value: { da: "Omkring 1,5 kg", en: "Around 1.5 kg" },
      },
      {
        label: { da: "Tastatur", en: "Keyboard" },
        value: {
          da: "Fuldt tastatur med TrackPoint og fingeraftrykslæser – layout kan skiftes til dansk eller norsk",
          en: "Full keyboard with TrackPoint and fingerprint reader — layout can be changed to Danish or Norwegian",
        },
      },
      {
        label: { da: "Styresystem", en: "Operating system" },
        value: {
          da: "Windows-version, licens og drivere efter aftale",
          en: "Windows version, licence and drivers as agreed",
        },
      },
    ],
    notes: [
      {
        da: "AMD-modellerne giver flere kerner for pengene. Intel-modellerne har Thunderbolt og dermed flere dockingmuligheder – vælg efter, hvilke docks I allerede har.",
        en: "The AMD models give you more cores for the money. The Intel models have Thunderbolt and therefore more docking options — choose based on the docks you already own.",
      },
      {
        da: "Gen 1 og Gen 2 ligner hinanden udvendigt. På Gen 2 Intel kræver Iris Xe dual-channel-RAM; med single-channel fungerer grafikken som UHD. Få processor og RAM-konfiguration bekræftet til jeres programmer.",
        en: "Gen 1 and Gen 2 look alike from the outside. On Gen 2 Intel, Iris Xe requires dual-channel RAM; with single-channel it functions as UHD. Confirm the processor and RAM configuration for your applications.",
      },
    ],
  },
  {
    slug: "lenovo-thinkpad-x1-carbon",
    name: "Lenovo ThinkPad X1 Carbon",
    brand: "Lenovo",
    format: { da: '14" ultralet', en: '14" ultralight' },
    group: "baerbare",
    category: "baerbare-computere",
    tagline: {
      da: "Godt et kilo – til dem, der rejser med maskinen.",
      en: "Just over a kilo, for people who travel with the machine.",
    },
    metaTitle: {
      da: "Brugt ThinkPad X1 Carbon: specs, fordele og ulemper | Kestro",
      en: "Refurbished ThinkPad X1 Carbon: pros and cons | Kestro",
    },
    metaDescription: {
      da: "Brugt ThinkPad X1 Carbon Gen 6–8: 14\" på godt 1 kilo, men RAM'en er loddet fast, så vælg nok hukommelse fra start. Tilbud med stand og batteri.",
      en: 'Refurbished ThinkPad X1 Carbon Gen 6–8: 14" at just over 1 kg, but its RAM is soldered, so pick the memory right from the start. A written quote.',
    },
    intro: {
      da: "X1 Carbon er ThinkPad-serien skåret ned til godt et kilo uden at give køb på tastatur eller skærm. Den er til sælgere, konsulenter og ledelse – dem, der har maskinen i tasken hver uge. Til gengæld er den mindre fleksibel end T-serien, og det skal med i beslutningen.",
      en: "The X1 Carbon is the ThinkPad line cut down to just over a kilo without giving up the keyboard or the screen. It is for sales people, consultants and management — those who have the machine in a bag every week. In return, it is less flexible than the T series, and that belongs in the decision.",
    },
    goodFor: [
      {
        da: "Medarbejdere, der rejser eller pendler meget",
        en: "Staff who travel or commute a lot",
      },
      { da: "Salg, rådgivning og ledelse", en: "Sales, advisory work and management" },
      {
        da: "Arbejdspladser, hvor maskinen mest kører i en dock",
        en: "Desks where the machine mostly sits in a dock",
      },
    ],
    specs: [
      {
        label: { da: "Model", en: "Model" },
        value: {
          da: 'Lenovo ThinkPad X1 Carbon (Gen 6–8) – 14" ultralet erhvervsbærbar',
          en: 'Lenovo ThinkPad X1 Carbon (Gen 6–8) — 14" ultralight business laptop',
        },
      },
      {
        label: { da: "Processor", en: "Processor" },
        value: {
          da: "Intel Core i5/i7 (8.–10. generation), strømbesparende U-serie",
          en: "Intel Core i5/i7 (8th–10th generation), low-power U series",
        },
      },
      {
        label: { da: "Hukommelse", en: "Memory" },
        value: {
          da: "8 eller 16 GB – loddet fast fra fabrikken",
          en: "8 or 16 GB — soldered at the factory",
        },
      },
      {
        label: { da: "Lagring", en: "Storage" },
        value: {
          da: "256 GB–1 TB NVMe SSD – kan udskiftes",
          en: "256 GB–1 TB NVMe SSD — replaceable",
        },
      },
      {
        label: { da: "Skærm", en: "Display" },
        value: {
          da: '14" Full HD eller WQHD med antirefleks',
          en: '14" anti-glare Full HD or WQHD',
        },
      },
      {
        label: { da: "Porte", en: "Ports" },
        value: {
          da: "2× Thunderbolt 3, 2× USB-A, HDMI og kombineret lydstik",
          en: "2× Thunderbolt 3, 2× USB-A, HDMI and headset jack",
        },
      },
      {
        label: { da: "Vægt", en: "Weight" },
        value: { da: "Omkring 1,1–1,2 kg", en: "Around 1.1–1.2 kg" },
      },
      {
        label: { da: "Styresystem", en: "Operating system" },
        value: {
          da: "Windows-version, licens og drivere efter aftale",
          en: "Windows version, licence and drivers as agreed",
        },
      },
    ],
    notes: [
      {
        da: "Hukommelsen er loddet fast og kan ikke udvides senere. Vælg 16 GB fra start, hvis maskinen skal holde nogle år.",
        en: "The memory is soldered and cannot be expanded later. Choose 16 GB from the start if the machine has to last a few years.",
      },
      {
        da: "Der er ikke netværksstik i maskinen. Skal den på kabel, kræver det den medfølgende adapter eller en dock – husk at bestille dem med.",
        en: "There is no Ethernet port on the machine. Wired networking needs the supplied adapter or a dock — remember to order them too.",
      },
    ],
  },
  {
    slug: "lenovo-thinkpad-l14",
    name: "Lenovo ThinkPad L14",
    brand: "Lenovo",
    format: { da: '14" bærbar', en: '14" laptop' },
    group: "baerbare",
    category: "baerbare-computere",
    tagline: {
      da: "T-seriens tastatur og porte i et enklere plastkabinet.",
      en: "The T series keyboard and ports in a simpler plastic shell.",
    },
    metaTitle: {
      da: "Brugt ThinkPad L14: specs, fordele og ulemper | Kestro",
      en: "Refurbished ThinkPad L14: specs, pros and cons | Kestro",
    },
    metaDescription: {
      da: 'Brugt ThinkPad L14: samme tastatur og porte som T-serien til et strammere budget. Intel eller AMD og 14" Full HD. Tilbud med stand og målt batteri.',
      en: 'Refurbished ThinkPad L14: the T series keyboard and ports on a tighter budget, Intel or AMD and 14" Full HD. A quote with its condition and battery.',
    },
    intro: {
      da: "L-serien er ThinkPad uden det dyre kabinet. Tastatur, porte og opgraderingsmuligheder følger stort set T-serien, men chassiset er enklere, og prisen ligger under. Skal I have mange maskiner ud på én gang, er det ofte her, regnestykket går op.",
      en: "The L series is a ThinkPad without the expensive chassis. Keyboard, ports and upgrade options largely follow the T series, but the shell is simpler and the price is lower. When many machines have to go out at once, this is often where the maths works.",
    },
    goodFor: [
      {
        da: "Store leverancer, hvor prisen pr. arbejdsplads afgør",
        en: "Large deliveries where the price per desk decides",
      },
      {
        da: "Faste arbejdspladser og skiftende brugere",
        en: "Fixed desks and rotating users",
      },
      { da: "Uddannelse, produktion og lager", en: "Education, production and warehousing" },
    ],
    specs: [
      {
        label: { da: "Model", en: "Model" },
        value: {
          da: 'Lenovo ThinkPad L14 – 14" erhvervsbærbar',
          en: 'Lenovo ThinkPad L14 — 14" business laptop',
        },
      },
      {
        label: { da: "Processor", en: "Processor" },
        value: {
          da: "Intel Core i5/i7 (10. eller 11. generation) eller AMD Ryzen PRO",
          en: "Intel Core i5/i7 (10th or 11th generation) or AMD Ryzen PRO",
        },
      },
      {
        label: { da: "Hukommelse", en: "Memory" },
        value: { da: "8–16 GB DDR4, kan udvides", en: "8–16 GB DDR4, expandable" },
      },
      {
        label: { da: "Lagring", en: "Storage" },
        value: {
          da: "256–512 GB NVMe SSD – kan udskiftes",
          en: "256–512 GB NVMe SSD — replaceable",
        },
      },
      {
        label: { da: "Skærm", en: "Display" },
        value: { da: '14" Full HD med antirefleks', en: '14" anti-glare Full HD' },
      },
      {
        label: { da: "Porte", en: "Ports" },
        value: {
          da: "USB-C, 2× USB-A, HDMI, Gigabit-netværk og kombineret lydstik",
          en: "USB-C, 2× USB-A, HDMI, Gigabit Ethernet and headset jack",
        },
      },
      {
        label: { da: "Tastatur", en: "Keyboard" },
        value: {
          da: "Fuldt ThinkPad-tastatur med TrackPoint – layout kan skiftes til dansk eller norsk",
          en: "Full ThinkPad keyboard with TrackPoint — layout can be changed to Danish or Norwegian",
        },
      },
      {
        label: { da: "Styresystem", en: "Operating system" },
        value: {
          da: "Windows-version, licens og drivere efter aftale",
          en: "Windows version, licence and drivers as agreed",
        },
      },
    ],
    notes: [
      {
        da: "Kabinettet er plast frem for magnesium som i T-serien. Den tåler almindelig kontorbrug fint, men er ikke bygget til det samme slid.",
        en: "The shell is plastic rather than the magnesium used in the T series. It handles normal office use fine, but it is not built for the same wear.",
      },
      {
        da: "Lidt tungere end en T14 – mærkes, hvis maskinen skal med i tasken hver dag.",
        en: "A little heavier than a T14 — noticeable if the machine goes in a bag every day.",
      },
    ],
  },
  {
    slug: "hp-elitebook-840",
    name: "HP EliteBook 840",
    brand: "HP",
    format: { da: '14" bærbar', en: '14" laptop' },
    group: "baerbare",
    category: "baerbare-computere",
    tagline: {
      da: "HP's modstykke til T-serien – op til 32 GB RAM i to sokler.",
      en: "HP's counterpart to the T series, with up to 32 GB of memory in two slots.",
    },
    metaTitle: {
      da: "Brugt HP EliteBook 840: specs, fordele og ulemper | Kestro",
      en: "Refurbished HP EliteBook 840: specs, pros and cons | Kestro",
    },
    metaDescription: {
      da: 'Brugt HP EliteBook 840 G5 og G6: 14" Full HD, Intel i5/i7 og op til 32 GB RAM i to sokler – fås med Sure View. Skriftligt tilbud med stand og batteri.',
      en: 'Refurbished HP EliteBook 840 G5 and G6: 14" Full HD, Intel i5/i7, up to 32 GB RAM in two slots, available with Sure View. A quote with condition.',
    },
    intro: {
      da: "EliteBook 840 er HP's 14-tommers erhvervsbærbar og det nærmeste modstykke til Lenovos T-serie. Den har to hukommelsessokler, hvilket gør den nem at opgradere, og et fladt kabinet, der fylder lidt mindre i tasken end T-serien.",
      en: "The EliteBook 840 is HP's 14-inch business laptop and the closest counterpart to Lenovo's T series. It has two memory slots, which makes it easy to upgrade, and a flat chassis that takes slightly less room in a bag than the T series.",
    },
    goodFor: [
      {
        da: "Kontor og administration i alle størrelser",
        en: "Office and administration at any size",
      },
      {
        da: "Leverancer med mange ens maskiner",
        en: "Deliveries of many identical machines",
      },
      { da: "Arbejdspladser med HP-docks i forvejen", en: "Workplaces that already have HP docks" },
    ],
    specs: [
      {
        label: { da: "Model", en: "Model" },
        value: {
          da: 'HP EliteBook 840 (G5 og G6) – 14" erhvervsbærbar',
          en: 'HP EliteBook 840 (G5 and G6) — 14" business laptop',
        },
      },
      {
        label: { da: "Processor", en: "Processor" },
        value: {
          da: "Intel Core i5 eller i7 (8. generation), 4 kerner / 8 tråde",
          en: "Intel Core i5 or i7 (8th generation), 4 cores / 8 threads",
        },
      },
      {
        label: { da: "Hukommelse", en: "Memory" },
        value: {
          da: "8–32 GB DDR4 i to sokler – nem at udvide",
          en: "8–32 GB DDR4 across two slots — easy to expand",
        },
      },
      {
        label: { da: "Lagring", en: "Storage" },
        value: {
          da: "256–512 GB NVMe SSD – kan udskiftes",
          en: "256–512 GB NVMe SSD — replaceable",
        },
      },
      {
        label: { da: "Skærm", en: "Display" },
        value: {
          da: '14" Full HD med antirefleks – findes også med berøringsskærm eller Sure View',
          en: '14" anti-glare Full HD — also available with a touchscreen or Sure View',
        },
      },
      {
        label: { da: "Porte", en: "Ports" },
        value: {
          da: "2× USB-A, USB-C, HDMI, Gigabit-netværk og kombineret lydstik",
          en: "2× USB-A, USB-C, HDMI, Gigabit Ethernet and headset jack",
        },
      },
      {
        label: { da: "Vægt", en: "Weight" },
        value: { da: "Omkring 1,5 kg", en: "Around 1.5 kg" },
      },
      {
        label: { da: "Styresystem", en: "Operating system" },
        value: {
          da: "Windows-version, licens og drivere efter aftale",
          en: "Windows version, licence and drivers as agreed",
        },
      },
    ],
    notes: [
      {
        da: "Nogle modeller har Sure View, et indbygget privatlivsfilter. Det er godt i toget, men gør skærmen mørkere på kontoret – vælg bevidst.",
        en: "Some models have Sure View, a built-in privacy filter. Good on a train, but it makes the screen darker in the office — choose deliberately.",
      },
      {
        da: "Tastaturet har ikke TrackPoint. Kommer medarbejderne fra ThinkPad, er det den største omstilling.",
        en: "The keyboard has no TrackPoint. If your staff are coming from ThinkPads, that is the biggest adjustment.",
      },
    ],
  },
  {
    slug: "hp-probook-450",
    name: "HP ProBook 450",
    brand: "HP",
    format: { da: '15,6" bærbar', en: '15.6" laptop' },
    group: "baerbare",
    category: "baerbare-computere",
    tagline: {
      da: "Stor skærm og numerisk tastatur til skrivebordet.",
      en: "A big screen and a number pad, for the desk.",
    },
    metaTitle: {
      da: "Brugt HP ProBook 450: specs, fordele og ulemper | Kestro",
      en: "Refurbished HP ProBook 450: specs, pros and cons | Kestro",
    },
    metaDescription: {
      da: 'Brugt HP ProBook 450 G7 og G8: 15,6" Full HD og numerisk tastatur til skrivebordet, RAM i to sokler. Skriftligt tilbud med stand og målt batteri.',
      en: 'Refurbished HP ProBook 450 G7 and G8: 15.6" Full HD and a number pad for the desk, with RAM in two slots. Quote with condition and battery.',
    },
    intro: {
      da: 'ProBook 450 er den store bærbare til dem, der arbejder i regneark og systemer hele dagen. 15,6" skærm og numerisk tastatur gør en mærkbar forskel i bogholderi, ordrestyring og support – og prisen ligger under en tilsvarende EliteBook.',
      en: 'The ProBook 450 is the big laptop for people who live in spreadsheets and back-office systems all day. A 15.6" screen and a number pad make a real difference in bookkeeping, order handling and support — and the price sits below a comparable EliteBook.',
    },
    goodFor: [
      { da: "Bogholderi, løn og ordrestyring", en: "Bookkeeping, payroll and order handling" },
      {
        da: "Support og back office med faste arbejdspladser",
        en: "Support and back office at fixed desks",
      },
      {
        da: "Brugere, der har brug for numerisk tastatur",
        en: "People who need a number pad",
      },
    ],
    specs: [
      {
        label: { da: "Model", en: "Model" },
        value: {
          da: 'HP ProBook 450 (G7 og G8) – 15,6" erhvervsbærbar',
          en: 'HP ProBook 450 (G7 and G8) — 15.6" business laptop',
        },
      },
      {
        label: { da: "Processor", en: "Processor" },
        value: {
          da: "Intel Core i5 eller i7 (10. eller 11. generation)",
          en: "Intel Core i5 or i7 (10th or 11th generation)",
        },
      },
      {
        label: { da: "Hukommelse", en: "Memory" },
        value: { da: "8–32 GB DDR4 i to sokler", en: "8–32 GB DDR4 across two slots" },
      },
      {
        label: { da: "Lagring", en: "Storage" },
        value: {
          da: "256–512 GB NVMe SSD – kan udskiftes",
          en: "256–512 GB NVMe SSD — replaceable",
        },
      },
      {
        label: { da: "Skærm", en: "Display" },
        value: { da: '15,6" Full HD med antirefleks', en: '15.6" anti-glare Full HD' },
      },
      {
        label: { da: "Porte", en: "Ports" },
        value: {
          da: "USB-C, 2× USB-A, HDMI, Gigabit-netværk og kombineret lydstik",
          en: "USB-C, 2× USB-A, HDMI, Gigabit Ethernet and headset jack",
        },
      },
      {
        label: { da: "Tastatur", en: "Keyboard" },
        value: {
          da: "Fuldt tastatur med numerisk del – layout kan skiftes til dansk eller norsk",
          en: "Full keyboard with number pad — layout can be changed to Danish or Norwegian",
        },
      },
      {
        label: { da: "Styresystem", en: "Operating system" },
        value: {
          da: "Windows-version, licens og drivere efter aftale",
          en: "Windows version, licence and drivers as agreed",
        },
      },
    ],
    notes: [
      {
        da: 'Tungere end en 14" og bygget lidt enklere end EliteBook. Bedst til en fast arbejdsplads frem for daglig pendling.',
        en: 'Heavier than a 14" and built a little more simply than an EliteBook. Best at a fixed desk rather than commuting daily.',
      },
      {
        da: "Batteritiden er kortere end på de små modeller – regn med en strømforsyning ved skrivebordet.",
        en: "Battery life is shorter than on the smaller models — count on a power supply staying at the desk.",
      },
    ],
  },
  {
    slug: "dell-latitude-5410",
    name: "Dell Latitude 5410",
    brand: "Dell",
    format: { da: '14" bærbar', en: '14" laptop' },
    group: "baerbare",
    category: "baerbare-computere",
    tagline: {
      da: "Dells arbejdsmaskine – to hukommelsessokler og alle porte i behold.",
      en: "Dell's workhorse, with two memory slots and every port still there.",
    },
    metaTitle: {
      da: "Brugt Dell Latitude 5410: specs, fordele og ulemper | Kestro",
      en: "Refurbished Dell Latitude 5410: specs, pros, cons | Kestro",
    },
    metaDescription: {
      da: 'Brugt Dell Latitude 5410: 14" Full HD, Intel Core i5/i7, to RAM-sokler og op til 32 GB ifølge Dell. Se specs, og kontakt os om muligheder og behov.',
      en: 'Refurbished Dell Latitude 5410: 14" Full HD, Intel i5/i7 and two RAM slots, up to 32 GB as stated by Dell. Read the specs and discuss your needs.',
    },
    intro: {
      da: 'Latitude 5000-serien er Dells svar på T-serien og EliteBook: en 14" erhvervsmaskine, der er lavet til at blive serviceret. To hukommelsessokler, netværksstik, HDMI og USB-C – den kan sættes ind i næsten enhver opsætning uden adaptere.',
      en: "The Latitude 5000 series is Dell's answer to the T series and the EliteBook: a 14\" business machine made to be serviced. Two memory slots, Ethernet, HDMI and USB-C — it drops into almost any setup without adapters.",
    },
    goodFor: [
      { da: "Kontor og administration", en: "Office and administration" },
      {
        da: "Virksomheder med Dell-udstyr i forvejen",
        en: "Companies that already run Dell hardware",
      },
      {
        da: "Arbejdspladser, hvor maskinen skal kunne opgraderes undervejs",
        en: "Workplaces where the machine has to be upgradable along the way",
      },
    ],
    specs: [
      {
        label: { da: "Model", en: "Model" },
        value: {
          da: 'Dell Latitude 5410 – 14" erhvervsbærbar',
          en: 'Dell Latitude 5410 — 14" business laptop',
        },
      },
      {
        label: { da: "Processor", en: "Processor" },
        value: {
          da: "Intel Core i5 eller i7 (10. generation); i5-8365U (8. generation) findes også",
          en: "Intel Core i5 or i7 (10th generation); i5-8365U (8th generation) also available",
        },
      },
      {
        label: { da: "Hukommelse", en: "Memory" },
        value: {
          da: "8–32 GB DDR4 i to sokler (Dells angivne maksimum: 32 GB)",
          en: "8–32 GB DDR4 across two slots (Dell's specified maximum: 32 GB)",
        },
      },
      {
        label: { da: "Lagring", en: "Storage" },
        value: {
          da: "256–512 GB NVMe SSD – kan udskiftes",
          en: "256–512 GB NVMe SSD — replaceable",
        },
      },
      {
        label: { da: "Skærm", en: "Display" },
        value: { da: '14" Full HD med antirefleks', en: '14" anti-glare Full HD' },
      },
      {
        label: { da: "Porte", en: "Ports" },
        value: {
          da: "USB-C, 3× USB-A, HDMI, Gigabit-netværk, kombineret lydstik – smartkortlæser på nogle modeller",
          en: "USB-C, 3× USB-A, HDMI, Gigabit Ethernet, headset jack — smart card reader on some models",
        },
      },
      {
        label: { da: "Vægt", en: "Weight" },
        value: { da: "Omkring 1,5 kg", en: "Around 1.5 kg" },
      },
      {
        label: { da: "Styresystem", en: "Operating system" },
        value: {
          da: "Windows-version, licens og drivere efter aftale",
          en: "Windows version, licence and drivers as agreed",
        },
      },
    ],
    notes: [
      {
        da: "Skal maskinerne bruge smartkort eller kortlæser til medarbejderkort, skal det bestilles bevidst – ikke alle modeller har det.",
        en: "If the machines need a smart card reader for staff cards, it has to be ordered deliberately — not every model has one.",
      },
      {
        da: "Dells docks bruger USB-C. Har I ældre E-Port-docks fra Dell, passer de ikke til denne generation.",
        en: "Dell's docks use USB-C. Older Dell E-Port docks do not fit this generation.",
      },
    ],
  },
  {
    slug: "dell-latitude-7490",
    name: "Dell Latitude 7490",
    brand: "Dell",
    images: [
      {
        src: "/models/latitude-7490/front-open-reference.webp",
        alt: {
          da: "Dell Latitude 7490 set forfra på et træbord med åben skærm og sort tastatur; skærmen viser et Linux-skrivebord; referencefoto, ikke en lagerført enhed",
          en: "Dell Latitude 7490 viewed from the front on a wooden table, screen open above the black keyboard and showing a Linux desktop; reference photo, not a stocked unit",
        },
        photographic: true,
        credit: {
          author: "Ahunt",
          source:
            "https://commons.wikimedia.org/wiki/File:Dell_Latitude_7490_running_Ubuntu_Cinnamon_23.10.jpg",
          licence: "CC0",
          licenceUrl: "https://creativecommons.org/publicdomain/zero/1.0/",
        },
      },
    ],
    format: { da: '14" bærbar', en: '14" laptop' },
    group: "baerbare",
    category: "baerbare-computere",
    tagline: {
      da: "Den lette Latitude – omkring 1,4 kg med Thunderbolt, HDMI og netværksstik.",
      en: "The light Latitude at around 1.4 kg, with Thunderbolt, HDMI and Ethernet.",
    },
    metaTitle: {
      da: "Brugt Dell Latitude 7490: specs, fordele og ulemper | Kestro",
      en: "Refurbished Dell Latitude 7490: specs, pros, cons | Kestro",
    },
    metaDescription: {
      da: 'Brugt Dell Latitude 7490: let 14" på cirka 1,4 kg med Thunderbolt, HDMI og netværksstik i behold. Skriftligt tilbud med stand og målt batteri i procent.',
      en: 'Refurbished Dell Latitude 7490: a light 14" at around 1.4 kg with Thunderbolt, HDMI and Ethernet kept. Quote with condition and measured battery.',
    },
    intro: {
      da: "7000-serien er Latitude i den pæne udgave: lettere kabinet, bedre skærm og længere batteritid end 5000-serien, men stadig med netværksstik og HDMI direkte i maskinen. Et godt kompromis mellem en X1 Carbon og en almindelig arbejdsbærbar.",
      en: "The 7000 series is the smarter Latitude: lighter chassis, better screen and longer battery life than the 5000 series, but still with Ethernet and HDMI on the machine itself. A good middle ground between an X1 Carbon and an ordinary work laptop.",
    },
    goodFor: [
      {
        da: "Medarbejdere, der både sidder ved skrivebordet og er ude",
        en: "Staff who are both at a desk and out of the office",
      },
      {
        da: "Salg og rådgivning uden behov for det letteste kabinet",
        en: "Sales and advisory work that does not need the very lightest chassis",
      },
      { da: "Flåder, hvor batteritid vejer tungt", en: "Fleets where battery life matters a lot" },
    ],
    specs: [
      {
        label: { da: "Model", en: "Model" },
        value: {
          da: 'Dell Latitude 7490 – 14" erhvervsbærbar',
          en: 'Dell Latitude 7490 — 14" business laptop',
        },
      },
      {
        label: { da: "Processor", en: "Processor" },
        value: {
          da: "Intel Core i5 eller i7 (8. generation), 4 kerner / 8 tråde",
          en: "Intel Core i5 or i7 (8th generation), 4 cores / 8 threads",
        },
      },
      {
        label: { da: "Hukommelse", en: "Memory" },
        value: { da: "8–32 GB DDR4 i to sokler", en: "8–32 GB DDR4 across two slots" },
      },
      {
        label: { da: "Lagring", en: "Storage" },
        value: {
          da: "256–512 GB NVMe SSD – kan udskiftes",
          en: "256–512 GB NVMe SSD — replaceable",
        },
      },
      {
        label: { da: "Skærm", en: "Display" },
        value: { da: '14" Full HD med antirefleks', en: '14" anti-glare Full HD' },
      },
      {
        label: { da: "Porte", en: "Ports" },
        value: {
          da: "USB-C/Thunderbolt, 2× USB-A, HDMI, Gigabit-netværk og kombineret lydstik",
          en: "USB-C/Thunderbolt, 2× USB-A, HDMI, Gigabit Ethernet and headset jack",
        },
      },
      {
        label: { da: "Vægt", en: "Weight" },
        value: { da: "Omkring 1,4 kg", en: "Around 1.4 kg" },
      },
      {
        label: { da: "Styresystem", en: "Operating system" },
        value: {
          da: "Windows-version, licens og drivere efter aftale",
          en: "Windows version, licence and drivers as agreed",
        },
      },
    ],
    notes: [
      {
        da: "8. generation er stadig fin til kontorarbejde, men skal maskinerne holde længe, er en 5420 eller T14 et par år nyere.",
        en: "An 8th-generation processor is still fine for office work, but if the machines have to last, a 5420 or a T14 is a couple of years newer.",
      },
      {
        da: "Findes med både berøringsskærm og almindelig skærm – berøringsskærmen spejler mere i lyse lokaler.",
        en: "Available with both a touchscreen and a normal screen — the touchscreen reflects more in bright rooms.",
      },
    ],
  },
  {
    slug: "hp-zbook-15",
    name: "HP ZBook 15",
    brand: "HP",
    format: { da: '15,6" mobil workstation', en: '15.6" mobile workstation' },
    group: "workstations",
    category: "baerbare-computere",
    tagline: {
      da: "Til CAD, 3D og videoredigering ude hos kunden.",
      en: "For CAD, 3D and video editing out at the client.",
    },
    metaTitle: {
      da: "Brugt HP ZBook 15: specs, fordele og ulemper | Kestro",
      en: "Refurbished HP ZBook 15: specs, pros and cons | Kestro",
    },
    metaDescription: {
      da: "Brugt HP ZBook 15 G5 og G6: en mobil workstation med NVIDIA Quadro, 6-kernet i7 eller Xeon og op til 64 GB RAM, til CAD og 3D. Skriftligt tilbud.",
      en: "Refurbished HP ZBook 15 G5 and G6: a mobile workstation with NVIDIA Quadro, a 6-core i7 or Xeon and up to 64 GB RAM — for CAD and 3D.",
    },
    intro: {
      da: "ZBook er ikke en kontormaskine, og det skal den heller ikke være. Den har dedikeret grafik, processorer med flere kerner og plads til flere diske – til tegnestuer, ingeniører og produktionsvirksomheder, hvor programmerne stiller reelle krav.",
      en: "The ZBook is not an office machine, and it is not meant to be. It has dedicated graphics, processors with more cores and room for several drives — for design studios, engineers and manufacturers whose software makes real demands.",
    },
    goodFor: [
      { da: "CAD, BIM og 3D-modellering", en: "CAD, BIM and 3D modelling" },
      { da: "Video- og billedredigering", en: "Video and image editing" },
      {
        da: "Ingeniør- og analysearbejde med tunge datasæt",
        en: "Engineering and analysis work with heavy datasets",
      },
    ],
    specs: [
      {
        label: { da: "Model", en: "Model" },
        value: {
          da: 'HP ZBook 15 (G5 og G6) – 15,6" mobil workstation',
          en: 'HP ZBook 15 (G5 and G6) — 15.6" mobile workstation',
        },
      },
      {
        label: { da: "Processor", en: "Processor" },
        value: {
          da: "Intel Core i7 (6 kerner) eller Xeon – H-serie med højere ydelse end kontormodeller",
          en: "Intel Core i7 (6 cores) or Xeon — H series, faster than office models",
        },
      },
      {
        label: { da: "Hukommelse", en: "Memory" },
        value: { da: "16–64 GB DDR4 i flere sokler", en: "16–64 GB DDR4 across several slots" },
      },
      {
        label: { da: "Lagring", en: "Storage" },
        value: {
          da: "512 GB–2 TB NVMe SSD – plads til flere diske",
          en: "512 GB–2 TB NVMe SSD — room for several drives",
        },
      },
      {
        label: { da: "Grafik", en: "Graphics" },
        value: {
          da: "NVIDIA Quadro P1000 eller P2000 (dedikeret)",
          en: "NVIDIA Quadro P1000 or P2000 (dedicated)",
        },
      },
      {
        label: { da: "Skærm", en: "Display" },
        value: { da: '15,6" Full HD eller 4K', en: '15.6" Full HD or 4K' },
      },
      {
        label: { da: "Porte", en: "Ports" },
        value: {
          da: "Thunderbolt 3, USB-A, HDMI, Gigabit-netværk og kortlæser",
          en: "Thunderbolt 3, USB-A, HDMI, Gigabit Ethernet and card reader",
        },
      },
      {
        label: { da: "Styresystem", en: "Operating system" },
        value: {
          da: "Windows-version, licens og drivere efter aftale",
          en: "Windows version, licence and drivers as agreed",
        },
      },
    ],
    notes: [
      {
        da: "Vejer over 2,5 kg og har en stor strømforsyning. Det er en maskine til et skrivebord og en bil – ikke til toget.",
        en: "It weighs over 2.5 kg and comes with a large power supply. This is a machine for a desk and a car — not for the train.",
      },
      {
        da: "Kør en test med jeres eget program, før I bestiller mange. Licenskrav og grafikcertificering varierer mellem CAD-programmer.",
        en: "Test one with your own software before ordering many. Licence requirements and graphics certification vary between CAD packages.",
      },
    ],
  },
  {
    slug: "hp-elitedesk-800",
    name: "HP EliteDesk 800",
    brand: "HP",
    format: { da: "Stationær (SFF)", en: "Desktop (SFF)" },
    group: "stationaere",
    category: "stationaere-computere",
    tagline: {
      da: "6-kernet desktop-processor og op til 64 GB RAM i fire sokler.",
      en: "A 6-core desktop processor and up to 64 GB of memory in four slots.",
    },
    metaTitle: {
      da: "Brugt HP EliteDesk 800: specs, fordele og ulemper | Kestro",
      en: "Refurbished HP EliteDesk 800: specs, pros and cons | Kestro",
    },
    metaDescription: {
      da: "Brugt HP EliteDesk 800 G4 og G5 SFF: 6-kernet desktop-i5/i7, fire RAM-sokler og plads til grafikkort og ekstra disk. Skriftligt tilbud med stand.",
      en: "Refurbished HP EliteDesk 800 G4 and G5 SFF: 6-core i5/i7, four RAM slots and room for a graphics card and a second drive. Written quote.",
    },
    intro: {
      da: "EliteDesk 800 er den faste arbejdsplads, hvor der ikke skal spares på ydelsen. Den bruger rigtige desktop-processorer frem for bærbar-varianter, har fire hukommelsessokler og plads til både SSD og harddisk. Skal maskinen holde længe, er det den nemmeste at udvide.",
      en: "The EliteDesk 800 is for the fixed desk where performance should not be the compromise. It uses real desktop processors rather than laptop parts, has four memory slots and room for both an SSD and a hard drive. If the machine has to last, this is the easiest one to expand.",
    },
    goodFor: [
      { da: "Faste kontorarbejdspladser", en: "Fixed office desks" },
      {
        da: "Receptioner, kasser og produktionslokaler",
        en: "Reception desks, tills and production areas",
      },
      { da: "Arbejdspladser med to eller tre skærme", en: "Desks running two or three monitors" },
    ],
    specs: [
      {
        label: { da: "Model", en: "Model" },
        value: {
          da: "HP EliteDesk 800 (G4 og G5) – stationær i lille kabinet (SFF)",
          en: "HP EliteDesk 800 (G4 and G5) — desktop in a small form factor (SFF) case",
        },
      },
      {
        label: { da: "Processor", en: "Processor" },
        value: {
          da: "Intel Core i5-8500 eller i7-8700 (8. generation) – 6 kerner, desktop-udgave",
          en: "Intel Core i5-8500 or i7-8700 (8th generation) — 6 cores, desktop version",
        },
      },
      {
        label: { da: "Hukommelse", en: "Memory" },
        value: { da: "8–64 GB DDR4 i fire sokler", en: "8–64 GB DDR4 across four slots" },
      },
      {
        label: { da: "Lagring", en: "Storage" },
        value: {
          da: "256–512 GB SSD – plads til ekstra disk",
          en: "256–512 GB SSD — room for an extra drive",
        },
      },
      {
        label: { da: "Grafik", en: "Graphics" },
        value: {
          da: "Integreret – kan udvides med grafikkort i SFF-kabinettet",
          en: "Integrated — a graphics card can be added in the SFF case",
        },
      },
      {
        label: { da: "Skærmudgange", en: "Display outputs" },
        value: {
          da: "DisplayPort og HDMI – understøtter flere skærme",
          en: "DisplayPort and HDMI — supports multiple monitors",
        },
      },
      {
        label: { da: "Porte", en: "Ports" },
        value: {
          da: "Flere USB-A og USB-C, Gigabit-netværk og lydudgange",
          en: "Several USB-A and USB-C, Gigabit Ethernet and audio outputs",
        },
      },
      {
        label: { da: "Styresystem", en: "Operating system" },
        value: {
          da: "Windows-version, licens og drivere efter aftale",
          en: "Windows version, licence and drivers as agreed",
        },
      },
    ],
    notes: [
      {
        da: "SFF-kabinettet er mindre end et almindeligt tårn. Grafikkort skal være i lavprofil-udgave – tjek det, hvis der skal sættes et i.",
        en: "The SFF case is smaller than an ordinary tower. A graphics card has to be a low-profile version — check that if one is going in.",
      },
      {
        da: "Skærme, tastatur og mus følger ikke med som standard. Skal arbejdspladsen være komplet, skal det med i tilbuddet.",
        en: "Monitors, keyboard and mouse are not included as standard. If the desk has to be complete, it has to be in the quote.",
      },
    ],
  },
  {
    slug: "lenovo-thinkcentre-m720q",
    name: "Lenovo ThinkCentre M720q Tiny",
    brand: "Lenovo",
    format: { da: "Mini-pc (1 liter)", en: "Mini PC (1 litre)" },
    group: "stationaere",
    category: "mini-pc",
    tagline: {
      da: "På størrelse med en bog – kan sidde bag skærmen.",
      en: "The size of a book, small enough to sit behind the monitor.",
    },
    metaTitle: {
      da: "Brugt ThinkCentre M720q: specs, fordele og ulemper | Kestro",
      en: "Refurbished ThinkCentre M720q: specs, pros and cons | Kestro",
    },
    metaDescription: {
      da: "Brugt ThinkCentre M720q og M920q Tiny: 1-liters mini-pc, der kan sidde bag skærmen, med to skærmudgange og lille strømforbrug. Skriftligt tilbud.",
      en: "Refurbished ThinkCentre M720q and M920q Tiny: a 1-litre mini PC that can mount behind the monitor, with two display outputs and low power draw.",
    },
    intro: {
      da: "M720q fylder omkring en liter og kan monteres bag skærmen med et VESA-beslag. Den giver en ryddelig arbejdsplads, bruger lidt strøm og støjer næsten ikke – og til almindeligt kontorarbejde mærker man ikke, at den er lille.",
      en: "The M720q takes up about a litre and can be mounted behind the monitor with a VESA bracket. It gives you a tidy desk, uses little power and is almost silent — and for ordinary office work you never notice how small it is.",
    },
    goodFor: [
      {
        da: "Åbne kontorlandskaber og rene skriveborde",
        en: "Open-plan offices and clear desks",
      },
      {
        da: "Receptioner, mødelokaler og infoskærme",
        en: "Reception desks, meeting rooms and information screens",
      },
      {
        da: "Arbejdspladser, hvor støj og strømforbrug tæller",
        en: "Desks where noise and power consumption count",
      },
    ],
    specs: [
      {
        label: { da: "Model", en: "Model" },
        value: {
          da: "Lenovo ThinkCentre M720q og M920q Tiny – mini-pc",
          en: "Lenovo ThinkCentre M720q and M920q Tiny — mini PC",
        },
      },
      {
        label: { da: "Processor", en: "Processor" },
        value: {
          da: "Intel Core i3, i5 eller i7 (8. eller 9. generation)",
          en: "Intel Core i3, i5 or i7 (8th or 9th generation)",
        },
      },
      {
        label: { da: "Hukommelse", en: "Memory" },
        value: { da: "8–32 GB DDR4 i to sokler", en: "8–32 GB DDR4 across two slots" },
      },
      {
        label: { da: "Lagring", en: "Storage" },
        value: { da: "256–512 GB NVMe SSD", en: "256–512 GB NVMe SSD" },
      },
      {
        label: { da: "Skærmudgange", en: "Display outputs" },
        value: {
          da: "DisplayPort og HDMI – to skærme som standard",
          en: "DisplayPort and HDMI — two monitors as standard",
        },
      },
      {
        label: { da: "Porte", en: "Ports" },
        value: {
          da: "Flere USB-A, USB-C på nogle modeller, Gigabit-netværk",
          en: "Several USB-A, USB-C on some models, Gigabit Ethernet",
        },
      },
      {
        label: { da: "Montering", en: "Mounting" },
        value: {
          da: "VESA-beslag, så den kan sidde bag skærmen",
          en: "VESA bracket, so it can sit behind the monitor",
        },
      },
      {
        label: { da: "Styresystem", en: "Operating system" },
        value: {
          da: "Windows-version, licens og drivere efter aftale",
          en: "Windows version, licence and drivers as agreed",
        },
      },
    ],
    notes: [
      {
        da: "Den bruger processorer fra bærbare. Det gør den stille og sparsom, men den er ikke til tunge beregninger eller 3D.",
        en: "It uses laptop processors. That makes it quiet and frugal, but it is not for heavy computation or 3D.",
      },
      {
        da: "VESA-beslag og strømforsyning mangler tit på brugte enheder – husk at få det med i aftalen.",
        en: "The VESA bracket and power supply are often missing from used units — make sure they are in the agreement.",
      },
    ],
  },
  {
    slug: "dell-optiplex-5060",
    name: "Dell OptiPlex 5060",
    brand: "Dell",
    format: { da: "Stationær (SFF og Micro)", en: "Desktop (SFF and Micro)" },
    group: "stationaere",
    category: "stationaere-computere",
    tagline: {
      da: "Som SFF med plads til udvidelser eller som Micro, der fylder mindre.",
      en: "As an SFF with room to expand, or as a Micro that takes less space.",
    },
    metaTitle: {
      da: "Brugt Dell OptiPlex 5060: specs, fordele og ulemper | Kestro",
      en: "Refurbished Dell OptiPlex 5060: specs, pros, cons | Kestro",
    },
    metaDescription: {
      da: "Brugt Dell OptiPlex 5060 som SFF eller Micro med Intel i5/i7 fra 8. generation. Se forskelle i porte og udvidelser, og kontakt os om jeres behov.",
      en: "Refurbished Dell OptiPlex 5060 as SFF or Micro with 8th-gen Intel i5/i7. See port and expansion differences, and contact us to discuss your needs.",
    },
    intro: {
      da: "OptiPlex 5060 findes som SFF og Micro, men indmaden er ikke identisk. SFF giver flere muligheder for udvidelseskort og diske; Micro fylder mindre og bruger strømbesparende processorvarianter. Kontrollér kabinet, processor og porte for den enkelte maskine, ikke kun serienavnet.",
      en: "OptiPlex 5060 comes as SFF and Micro, but the internals are not identical. SFF offers more options for expansion cards and drives; Micro takes less space and uses lower-power processor variants. Check the case, processor and ports for the individual machine, not just the range name.",
    },
    goodFor: [
      {
        da: "Blandede arbejdspladser i samme virksomhed",
        en: "Mixed desk setups within the same company",
      },
      {
        da: "Udskiftning af ældre stationære uden at ændre opsætning",
        en: "Replacing older desktops without changing the setup",
      },
      {
        da: "Kontorer, der vil holde sig til én producent",
        en: "Offices that want to stay with one manufacturer",
      },
    ],
    specs: [
      {
        label: { da: "Model", en: "Model" },
        value: {
          da: "Dell OptiPlex 5060 – stationær i lille kabinet (SFF) eller Micro",
          en: "Dell OptiPlex 5060 — desktop in a small form factor (SFF) or Micro case",
        },
      },
      {
        label: { da: "Processor", en: "Processor" },
        value: {
          da: "Intel Core i5 eller i7 (8. generation); Micro bruger strømbesparende T-varianter",
          en: "Intel Core i5 or i7 (8th generation); Micro uses lower-power T variants",
        },
      },
      {
        label: { da: "Hukommelse", en: "Memory" },
        value: {
          da: "8–32 GB DDR4 – flere sokler i SFF-udgaven",
          en: "8–32 GB DDR4 — more slots in the SFF version",
        },
      },
      {
        label: { da: "Lagring", en: "Storage" },
        value: {
          da: "256–512 GB SSD – plads til ekstra disk i SFF",
          en: "256–512 GB SSD — room for an extra drive in the SFF",
        },
      },
      {
        label: { da: "Skærmudgange", en: "Display outputs" },
        value: {
          da: "2× DisplayPort som standard; HDMI er ekstraudstyr – kontrollér konfigurationen",
          en: "2× DisplayPort as standard; HDMI is optional — check the configuration",
        },
      },
      {
        label: { da: "Porte", en: "Ports" },
        value: {
          da: "Flere USB-A, USB-C på nogle modeller, Gigabit-netværk",
          en: "Several USB-A, USB-C on some models, Gigabit Ethernet",
        },
      },
      {
        label: { da: "Styresystem", en: "Operating system" },
        value: {
          da: "Windows-version, licens og drivere efter aftale",
          en: "Windows version, licence and drivers as agreed",
        },
      },
    ],
    notes: [
      {
        da: "Micro-udgaven har færre udvidelsesmuligheder end SFF. Skal der senere i grafikkort eller ekstra diske, så vælg SFF fra start.",
        en: "The Micro has fewer expansion options than the SFF. If a graphics card or extra drives might be needed later, choose SFF from the start.",
      },
      {
        da: "Kabinetterne ligner hinanden på papiret – sig, hvilken variant I vil have, så der ikke kommer en Micro, hvor der skulle stå en SFF.",
        en: "The cases look alike on paper — say which variant you want, so a Micro does not turn up where an SFF was meant to be.",
      },
    ],
  },
  {
    slug: "dell-ultrasharp-u2419h",
    name: "Dell UltraSharp U2419H",
    brand: "Dell",
    format: { da: '24" skærm', en: '24" monitor' },
    group: "skaerme",
    category: "skaerme",
    tagline: {
      da: "Dells 23,8-tommers kontorskærm med tynd ramme og USB-hub.",
      en: "Dell's 23.8-inch office monitor with a thin bezel and a USB hub.",
    },
    metaTitle: {
      da: "Brugt Dell U2419H-skærm: specs, fordele og ulemper | Kestro",
      en: "Refurbished Dell U2419H monitor: specs, pros, cons | Kestro",
    },
    metaDescription: {
      da: 'Brugt Dell UltraSharp U2419H: 23,8" IPS i Full HD med tynd ramme, USB-hub og fod med højde og pivot. Spørg efter flere ens, og få tilbud på skrift.',
      en: 'Refurbished Dell UltraSharp U2419H: 23.8" IPS Full HD, thin bezel, USB hub and a stand with height and pivot. Ask us to quote for a matching set.',
    },
    intro: {
      da: "UltraSharp er Dells erhvervsserie, og U2419H er en 23,8-tommers kontorskærm fra den med IPS-panel, USB-hub og en fod, der kan stilles i højden og på højkant. Skal hele kontoret have den samme skærm, så skriv antallet; vi undersøger, hvor mange ens der kan skaffes, og hvad de koster brugt.",
      en: "UltraSharp is Dell's business range, and the U2419H is a 23.8-inch office monitor from it, with an IPS panel, a USB hub and a stand that adjusts for height and turns portrait. If the whole office needs the same monitor, tell us how many; we check how many matching units can be sourced and what they cost used.",
    },
    goodFor: [
      { da: "To skærme pr. arbejdsplads", en: "Two monitors per desk" },
      {
        da: "Kontor, administration og sagsbehandling",
        en: "Office, administration and casework",
      },
      {
        da: "Udskiftning af ældre skærme uden at røre computerne",
        en: "Replacing older monitors without touching the computers",
      },
    ],
    specs: [
      {
        label: { da: "Model", en: "Model" },
        value: {
          da: 'Dell UltraSharp U2419H – 23,8" erhvervsskærm',
          en: 'Dell UltraSharp U2419H — 23.8" business monitor',
        },
      },
      {
        label: { da: "Panel", en: "Panel" },
        value: {
          da: "IPS med mat overflade – brede synsvinkler",
          en: "IPS with a matte finish — wide viewing angles",
        },
      },
      {
        label: { da: "Opløsning", en: "Resolution" },
        value: { da: "Full HD (1920×1080)", en: "Full HD (1920×1080)" },
      },
      {
        label: { da: "Tilslutninger", en: "Connections" },
        value: {
          da: "DisplayPort, HDMI og indbygget USB-hub",
          en: "DisplayPort, HDMI and a built-in USB hub",
        },
      },
      {
        label: { da: "Fod", en: "Stand" },
        value: {
          da: "Højdejustering, tilt, drej og pivot (kan stilles på højkant)",
          en: "Height, tilt, swivel and pivot (can be turned portrait)",
        },
      },
      {
        label: { da: "Ophæng", en: "Mounting" },
        value: {
          da: "VESA 100×100 – kan sidde på arm eller bag en Tiny-pc",
          en: "VESA 100×100 — fits an arm, or behind a Tiny PC",
        },
      },
    ],
    notes: [
      {
        da: 'Full HD er standard på 24". Skal der arbejdes i store regneark eller tegninger, giver en 27" i QHD mere plads – spørg efter U2719D i stedet.',
        en: 'Full HD is standard at 24". For large spreadsheets or drawings, a 27" at QHD gives more room — ask for the U2719D instead.',
      },
      {
        da: "Kabler mangler ofte på brugte skærme. Aftal på forhånd, om DisplayPort- eller HDMI-kabel skal følge med.",
        en: "Cables are often missing from used monitors. Agree up front whether a DisplayPort or HDMI cable is included.",
      },
    ],
  },
  {
    slug: "hp-elitedisplay-e243",
    name: "HP EliteDisplay E243",
    brand: "HP",
    format: { da: '24" skærm', en: '24" monitor' },
    group: "skaerme",
    category: "skaerme",
    tagline: {
      da: "HP's 23,8-tommers kontorskærm med VGA ud over DisplayPort og HDMI.",
      en: "HP's 23.8-inch office monitor, with VGA as well as DisplayPort and HDMI.",
    },
    metaTitle: {
      da: "Brugt HP EliteDisplay E243: specs, fordele, ulemper | Kestro",
      en: "Refurbished HP EliteDisplay E243: specs, pros, cons | Kestro",
    },
    metaDescription: {
      da: 'Brugt HP EliteDisplay E243: 23,8" IPS i Full HD med DisplayPort, HDMI, VGA, USB-hub og fuldt justerbar fod. Skriftligt tilbud med stand pr. skærm.',
      en: 'Refurbished HP EliteDisplay E243: 23.8" IPS Full HD with DisplayPort, HDMI, VGA, a USB hub and a fully adjustable stand. Quote with its condition.',
    },
    intro: {
      da: "EliteDisplay E-serien er HP's svar på UltraSharp med de samme grundfunktioner: mat IPS-panel, højdejustering og USB-hub. Ud over DisplayPort og HDMI har den VGA til ældre maskiner.",
      en: "The EliteDisplay E series is HP's answer to UltraSharp, with the same basics: a matte IPS panel, height adjustment and a USB hub. Besides DisplayPort and HDMI it has VGA for older machines.",
    },
    goodFor: [
      { da: "Kontorarbejdspladser i alle størrelser", en: "Office desks at any scale" },
      {
        da: "Virksomheder med HP-udstyr i forvejen",
        en: "Companies that already run HP hardware",
      },
      {
        da: "Leverancer med mange ens skærme",
        en: "Deliveries of many identical monitors",
      },
    ],
    specs: [
      {
        label: { da: "Model", en: "Model" },
        value: {
          da: 'HP EliteDisplay E243 – 23,8" erhvervsskærm',
          en: 'HP EliteDisplay E243 — 23.8" business monitor',
        },
      },
      {
        label: { da: "Panel", en: "Panel" },
        value: { da: "IPS med mat overflade", en: "IPS with a matte finish" },
      },
      {
        label: { da: "Opløsning", en: "Resolution" },
        value: { da: "Full HD (1920×1080)", en: "Full HD (1920×1080)" },
      },
      {
        label: { da: "Tilslutninger", en: "Connections" },
        value: {
          da: "DisplayPort, HDMI, VGA og USB-hub",
          en: "DisplayPort, HDMI, VGA and a USB hub",
        },
      },
      {
        label: { da: "Fod", en: "Stand" },
        value: {
          da: "Højdejustering, tilt, drej og pivot",
          en: "Height, tilt, swivel and pivot",
        },
      },
      {
        label: { da: "Ophæng", en: "Mounting" },
        value: { da: "VESA 100×100", en: "VESA 100×100" },
      },
    ],
    notes: [
      {
        da: "Enkelte varianter i serien har VGA som eneste ekstra indgang. Tjek, at jeres maskiner har DisplayPort eller HDMI, før I bestiller mange.",
        en: "A few variants in the series have VGA as their only extra input. Check that your machines have DisplayPort or HDMI before ordering many.",
      },
      {
        da: 'Serien findes også som E273 i 27". Skal skærmene bruges til to vinduer side om side, er det ofte pengene værd.',
        en: 'The series also comes as the E273 at 27". If the monitors are used for two windows side by side, that is often worth the money.',
      },
    ],
  },
  {
    slug: "lenovo-thinkvision-t24i",
    name: "Lenovo ThinkVision T24i",
    brand: "Lenovo",
    format: { da: '24" skærm', en: '24" monitor' },
    group: "skaerme",
    category: "skaerme",
    tagline: {
      da: "Lenovos 23,8-tommers kontorskærm med tynde rammer til to skærme side om side.",
      en: "Lenovo's 23.8-inch office monitor, with thin bezels for two screens side by side.",
    },
    metaTitle: {
      da: "Brugt ThinkVision T24i: specs, fordele og ulemper | Kestro",
      en: "Refurbished ThinkVision T24i: specs, pros and cons | Kestro",
    },
    metaDescription: {
      da: 'Brugt Lenovo ThinkVision T24i: 23,8" IPS i Full HD, tynde rammer og fuldt justerbar fod – passer til en ThinkPad-flåde. Skriftligt tilbud med stand.',
      en: 'Refurbished Lenovo ThinkVision T24i: 23.8" IPS Full HD, thin bezels and a fully adjustable stand — a match for a ThinkPad fleet. Quote in writing.',
    },
    intro: {
      da: "ThinkVision T-serien er Lenovos erhvervsskærme og den naturlige makker til en ThinkPad-flåde. Tynde rammer gør, at to skærme ved siden af hinanden ikke får en tyk streg ned i midten.",
      en: "The ThinkVision T series is Lenovo's business monitor line and the natural partner to a ThinkPad fleet. Thin bezels mean two monitors side by side do not leave a thick bar down the middle.",
    },
    goodFor: [
      { da: "Arbejdspladser med ThinkPad-maskiner", en: "Desks running ThinkPad machines" },
      {
        da: "Opstillinger med to skærme ved siden af hinanden",
        en: "Setups with two monitors side by side",
      },
      {
        da: "Kontorer, der vil holde sig til én producent",
        en: "Offices that want to stay with one manufacturer",
      },
    ],
    specs: [
      {
        label: { da: "Model", en: "Model" },
        value: {
          da: 'Lenovo ThinkVision T24i – 23,8" erhvervsskærm',
          en: 'Lenovo ThinkVision T24i — 23.8" business monitor',
        },
      },
      {
        label: { da: "Panel", en: "Panel" },
        value: { da: "IPS med mat overflade", en: "IPS with a matte finish" },
      },
      {
        label: { da: "Opløsning", en: "Resolution" },
        value: { da: "Full HD (1920×1080)", en: "Full HD (1920×1080)" },
      },
      {
        label: { da: "Tilslutninger", en: "Connections" },
        value: {
          da: "DisplayPort, HDMI, VGA og USB-hub",
          en: "DisplayPort, HDMI, VGA and a USB hub",
        },
      },
      {
        label: { da: "Fod", en: "Stand" },
        value: { da: "Højdejustering, tilt, drej og pivot", en: "Height, tilt, swivel and pivot" },
      },
      {
        label: { da: "Ophæng", en: "Mounting" },
        value: { da: "VESA 100×100", en: "VESA 100×100" },
      },
    ],
    notes: [
      {
        da: "T-serien findes i flere generationer, der ligner hinanden. Sig, om skærmene skal matche nogle, I har i forvejen, så vi finder samme generation.",
        en: "The T series spans several generations that look alike. Tell us if the monitors have to match ones you already own, and we will find the same generation.",
      },
      {
        da: "USB-hubben virker kun, hvis der også er et USB-kabel mellem skærm og maskine – det mangler tit på brugte enheder.",
        en: "The USB hub only works if there is also a USB cable between monitor and machine — that is often missing from used units.",
      },
    ],
  },
  {
    slug: "lenovo-thinkpad-ultra-dock",
    name: "Lenovo ThinkPad Ultra Dock",
    brand: "Lenovo",
    images: [
      {
        src: "/models/lenovo-thinkpad-ultra-dock/top-view-reference.webp",
        alt: {
          da: "Lenovo ThinkPad Ultra Dock set ovenfra på en hvid overflade: den flade dockplade med dockstikket og styretappene, Lenovo- og ThinkPad-logoerne og det høje tårn i venstre ende; referencefoto, ikke en lagerført enhed",
          en: "Lenovo ThinkPad Ultra Dock seen from above on a white surface: the flat dock plate with its docking connector and guide pins, the Lenovo and ThinkPad logos and the tall tower at the left end; reference photo, not a stocked unit",
        },
        photographic: true,
        credit: {
          author: "Paowee",
          source: "https://commons.wikimedia.org/wiki/File:ThinkPad_Ultra_docking_station.JPG",
          licence: "CC BY-SA 4.0 (trimmed)",
          licenceUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
        },
      },
      {
        src: "/models/lenovo-thinkpad-ultra-dock/docked-t470-reference.webp",
        alt: {
          da: "ThinkPad Ultra Dock set ovenfra med en lukket ThinkPad T470 sat i docken; referencefoto, ikke en lagerført enhed",
          en: "ThinkPad Ultra Dock seen from above with a closed ThinkPad T470 docked on it; reference photo, not a stocked unit",
        },
        photographic: true,
        credit: {
          author: "Paowee",
          source:
            "https://commons.wikimedia.org/wiki/File:ThinkPad_T470_docked_in_the_Ultra_docking_station.JPG",
          licence: "CC BY-SA 4.0 (resized)",
          licenceUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
        },
      },
    ],
    format: { da: "Dockingstation", en: "Docking station" },
    group: "docking",
    category: "dockingstationer",
    tagline: {
      da: "Mekanisk dock, der klikker fast under maskinen.",
      en: "A mechanical dock that clicks onto the bottom of the machine.",
    },
    metaTitle: {
      da: "Brugt ThinkPad Ultra Dock: fordele og ulemper | Kestro",
      en: "Refurbished ThinkPad Ultra Dock: pros and cons | Kestro",
    },
    metaDescription: {
      da: "Brugt ThinkPad Ultra Dock: klikker fast under maskinen og giver op til tre skærme, netværk og nøglelås. Passer kun til bestemte ThinkPad-modeller.",
      en: "Refurbished ThinkPad Ultra Dock: clicks in under the laptop for up to three monitors, Ethernet and a key lock. Fits certain ThinkPad models only.",
    },
    intro: {
      da: "Ultra Dock klikker fast i bunden af maskinen i stedet for at sidde i et kabel. Det giver en fast forbindelse, der ikke ryger ud, når nogen flytter på maskinen, og medarbejderen skal kun gøre én ting, når arbejdsdagen begynder ved skrivebordet.",
      en: "The Ultra Dock clicks onto the bottom of the machine instead of hanging off a cable. That gives a solid connection that does not fall out when somebody nudges the laptop, and it leaves the employee with one thing to do when they sit down.",
    },
    goodFor: [
      {
        da: "Faste arbejdspladser til ThinkPad-flåder",
        en: "Fixed desks for ThinkPad fleets",
      },
      {
        da: "Skrivebordspladser med to eller tre skærme",
        en: "Desks running two or three monitors",
      },
      {
        da: "Kontorer med skiftende brugere ved samme plads",
        en: "Offices where different people use the same desk",
      },
    ],
    specs: [
      {
        label: { da: "Tilslutning", en: "Connection" },
        value: {
          da: "ThinkPads mekaniske dockstik i bunden af maskinen",
          en: "ThinkPad's mechanical dock connector on the underside of the machine",
        },
      },
      {
        label: { da: "Skærme", en: "Monitors" },
        value: {
          da: "Op til tre skærme samtidig via DisplayPort, DVI og VGA",
          en: "Up to three monitors at once via DisplayPort, DVI and VGA",
        },
      },
      {
        label: { da: "Porte", en: "Ports" },
        value: {
          da: "Flere USB-A, Gigabit-netværk og lydudgange",
          en: "Several USB-A, Gigabit Ethernet and audio outputs",
        },
      },
      {
        label: { da: "Strøm", en: "Power" },
        value: {
          da: "Egen strømforsyning, der også oplader maskinen",
          en: "Its own power supply, which also charges the machine",
        },
      },
      {
        label: { da: "Lås", en: "Lock" },
        value: {
          da: "Nøglelås, så docken kan låses til bordet",
          en: "Key lock, so the dock can be secured to the desk",
        },
      },
    ],
    notes: [
      {
        da: "Ultra Dock passer kun til bestemte ThinkPad-generationer. T480 og maskiner fra samme periode bruger 40A2-typen – fortæl os, hvilke maskiner I har, så vi matcher den rigtige.",
        en: "The Ultra Dock only fits certain ThinkPad generations. The T480 and machines from the same period use the 40A2 type — tell us which machines you have, and we will match the right one.",
      },
      {
        da: "Strømforsyningen mangler ofte på brugte docks, og docken virker ikke uden. Få den skrevet ind i aftalen.",
        en: "The power supply is often missing from used docks, and the dock will not work without it. Get it written into the agreement.",
      },
    ],
  },
  {
    slug: "dell-wd19",
    /* Dell's own name for it, and the one that puts "dock" in the H1. */
    name: "Dell Dock WD19",
    brand: "Dell",
    images: [
      {
        src: "/models/dell-wd19/front-reference.webp",
        alt: {
          da: "Dell WD19 USB-C-dock set forfra: tænd/sluk-knap, USB-C, USB-A og lydstik; referencefoto, ikke en lagerført enhed",
          en: "Dell WD19 USB-C dock from the front: power button, USB-C, USB-A and audio jack; reference photo, not a stocked unit",
        },
        photographic: true,
        credit: {
          author: "Raimond Spekking",
          source: "https://commons.wikimedia.org/wiki/File:Dell_WD19_(model_K20A)-5812.jpg",
          licence: "CC BY-SA 4.0 (resized)",
          licenceUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
        },
      },
      {
        src: "/models/dell-wd19/rear-ports-reference.webp",
        alt: {
          da: "Bagsiden af en Dell WD19 med lydstik, to DisplayPort, HDMI, USB-C, to USB-A, netværksstik og strømindgang; referencefoto, ikke en lagerført enhed",
          en: "The back of a Dell WD19 with audio jack, two DisplayPort, HDMI, USB-C, two USB-A, Ethernet and power input; reference photo, not a stocked unit",
        },
        photographic: true,
        credit: {
          author: "Raimond Spekking",
          source: "https://commons.wikimedia.org/wiki/File:Dell_WD19_(model_K20A)-5814.jpg",
          licence: "CC BY-SA 4.0 (cropped)",
          licenceUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
        },
      },
      {
        src: "/models/dell-wd19/vent-end-reference.webp",
        alt: {
          da: "Dell WD19 set skråt fra enden med ventilationsristen og portene langs siden; referencefoto, ikke en lagerført enhed",
          en: "Dell WD19 at an angle from one end, showing the ventilation grille and the ports along the side; reference photo, not a stocked unit",
        },
        photographic: true,
        credit: {
          author: "Raimond Spekking",
          source: "https://commons.wikimedia.org/wiki/File:Dell_WD19_(model_K20A)-5815.jpg",
          licence: "CC BY-SA 4.0 (cropped)",
          licenceUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
        },
      },
    ],
    format: { da: "USB-C-dock", en: "USB-C dock" },
    group: "docking",
    category: "dockingstationer",
    tagline: {
      da: "Ét USB-C-kabel – virker også på andre mærker.",
      en: "One USB-C cable, and it works on other brands too.",
    },
    metaTitle: {
      da: "Brugt Dell WD19-dock: specs, fordele og ulemper | Kestro",
      en: "Refurbished Dell WD19 dock: specs, pros and cons | Kestro",
    },
    metaDescription: {
      da: "Brugt Dell WD19 USB-C-dock: skærme, netværk og strøm i ét kabel – virker også med andre mærker. 130 eller 180 W. Skriftligt tilbud med stand.",
      en: "Refurbished Dell WD19 USB-C dock: monitors, network and power over one cable — it works with other brands too. 130 or 180 W. Written quote.",
    },
    intro: {
      da: "WD19 kobles til med ét USB-C-kabel og giver skærme, netværk, USB og strøm på én gang. Fordi den bruger almindelig USB-C frem for et mærkespecifikt stik, kan den også bruges på maskiner fra andre producenter – praktisk, hvis I har en blandet flåde.",
      en: "The WD19 connects with a single USB-C cable and delivers monitors, network, USB and power at once. Because it uses ordinary USB-C rather than a brand-specific connector, it also works on machines from other manufacturers — handy with a mixed fleet.",
    },
    goodFor: [
      { da: "Blandede flåder med USB-C-maskiner", en: "Mixed fleets of USB-C machines" },
      {
        da: "Arbejdspladser med to eller tre skærme",
        en: "Desks running two or three monitors",
      },
      {
        da: "Medarbejdere, der skifter mellem plads og møde",
        en: "Staff who move between a desk and meetings",
      },
    ],
    specs: [
      {
        label: { da: "Tilslutning", en: "Connection" },
        value: {
          da: "USB-C – ét kabel til data, skærm og strøm",
          en: "USB-C — one cable for data, display and power",
        },
      },
      {
        label: { da: "Skærme", en: "Monitors" },
        value: {
          da: "Op til tre skærme afhængigt af variant",
          en: "Up to three monitors depending on the variant",
        },
      },
      {
        label: { da: "Porte", en: "Ports" },
        value: {
          da: "USB-A, USB-C, Gigabit-netværk og lyd",
          en: "USB-A, USB-C, Gigabit Ethernet and audio",
        },
      },
      {
        label: { da: "Strøm", en: "Power" },
        value: {
          da: "Leveres med 130 W eller 180 W strømforsyning",
          en: "Supplied with a 130 W or 180 W power adapter",
        },
      },
    ],
    notes: [
      {
        da: "WD19 findes som WD19, WD19S og WD19TB. Thunderbolt-udgaven kræver, at maskinen selv har Thunderbolt – ellers falder den ned på færre skærme.",
        en: "The WD19 comes as WD19, WD19S and WD19TB. The Thunderbolt version needs the machine to have Thunderbolt itself — otherwise it drops to fewer monitors.",
      },
      {
        da: "Strømforsyningens størrelse skal passe til maskinen. En 130 W-dock oplader ikke en workstation ordentligt.",
        en: "The adapter size has to match the machine. A 130 W dock will not charge a workstation properly.",
      },
    ],
  },
  {
    slug: "hp-usb-c-dock-g5",
    name: "HP USB-C Dock G5",
    brand: "HP",
    format: { da: "USB-C-dock", en: "USB-C dock" },
    group: "docking",
    category: "dockingstationer",
    tagline: {
      da: "HP's universaldock til maskiner med USB-C.",
      en: "HP's universal dock for machines with USB-C.",
    },
    metaTitle: {
      da: "Brugt HP USB-C Dock G5: specs, fordele og ulemper | Kestro",
      en: "Refurbished HP USB-C Dock G5: specs, pros and cons | Kestro",
    },
    metaDescription: {
      da: "Brugt HP USB-C Dock G5: to skærme via DisplayPort og HDMI, netværk og opladning gennem ét USB-C-kabel. Skriftligt tilbud med stand pr. dock.",
      en: "Refurbished HP USB-C Dock G5: two monitors over DisplayPort and HDMI, network and charging through one USB-C cable. Quote with condition.",
    },
    intro: {
      da: "G5-docken samler skærme, netværk og opladning i ét USB-C-kabel. Den er bygget til HP's erhvervsbærbare med USB-C; kontrollér opladningseffekt og skærmudgange mod den enkelte maskine.",
      en: "The G5 dock puts monitors, network and charging on one USB-C cable. It is built for HP's USB-C business laptops; check charging power and display outputs against the machine it will be used with.",
    },
    goodFor: [
      { da: "Arbejdspladser med HP-maskiner", en: "Desks running HP machines" },
      {
        da: "Kontorer, der vil have samme dock på alle pladser",
        en: "Offices that want the same dock at every desk",
      },
      { da: "Opsætninger med to skærme", en: "Two-monitor setups" },
    ],
    specs: [
      {
        label: { da: "Tilslutning", en: "Connection" },
        value: {
          da: "USB-C – ét kabel til data, skærm og strøm",
          en: "USB-C — one cable for data, display and power",
        },
      },
      {
        label: { da: "Skærme", en: "Monitors" },
        value: {
          da: "To skærme via DisplayPort og HDMI",
          en: "Two monitors via DisplayPort and HDMI",
        },
      },
      {
        label: { da: "Porte", en: "Ports" },
        value: {
          da: "USB-A, USB-C, Gigabit-netværk og lyd",
          en: "USB-A, USB-C, Gigabit Ethernet and audio",
        },
      },
      {
        label: { da: "Strøm", en: "Power" },
        value: {
          da: "Egen strømforsyning, der oplader maskinen",
          en: "Its own power supply, which charges the machine",
        },
      },
    ],
    notes: [
      {
        da: "Den virker på de fleste USB-C-maskiner, men HP's egne funktioner som tænd/sluk fra docken virker kun sammen med HP.",
        en: "It works on most USB-C machines, but HP's own features, such as powering the machine on from the dock, only work with HP.",
      },
      {
        da: "Ældre HP UltraSlim-docks bruger et fladt stik i siden af maskinen og passer ikke til nyere modeller. Sig, hvilke maskiner I har.",
        en: "Older HP UltraSlim docks use a flat connector on the side of the machine and do not fit newer models. Tell us which machines you have.",
      },
    ],
  },
  /* One page per generation of the Lenovo business laptops; see that file. */
  ...lenovoBusinessModels,
];

export function getModel(slug: string): Model | undefined {
  return models.find((model) => model.slug === slug);
}

export function getModelsForCategory(categorySlug: string): Model[] {
  return models.filter((model) => model.category === categorySlug);
}

/*
 * The three facts that belong on a catalogue card.
 *
 * The cards used to carry a brand, a format, a name and one line of prose, and
 * nothing a buyer could compare. Eighteen of them in a grid, and the only way
 * to find out whether a machine had 8 GB or 64 GB was to open it, read, go back
 * and open the next one. Every Danish refurbisher with a shop puts the
 * specification on the listing; this is a reference catalogue rather than a
 * shop, but the reason a buyer is reading it is the same.
 *
 * Nothing new is asserted. Every chip below is the head of a sentence already
 * in that model's `specs` — the ranges these machines are actually built in —
 * and the model page still carries the whole sentence with its qualifications.
 *
 * They are written out rather than cut out of the value at render time, which
 * is what this did first. The values are prose, and prose puts its
 * qualification behind a dash here, a comma there, and a preposition somewhere
 * else — so the rule grew a list of prepositions, and then the list was a
 * Danish list. Measured: seven of the twelve computers came out with three
 * chips in Danish and two in English, because "8–32 GB DDR4 i to sokler" cut
 * where the rule expected and "8–32 GB DDR4 across two sockets" did not. A
 * table cannot do that. It is also readable: every condensation sits beside the
 * others, and a reader can check the lot against the specs above in one pass.
 *
 * A dock is chosen on what it connects, which is a sentence and not a figure,
 * so dock cards get no row. An honest gap beats a chip that says nothing.
 */
const CARD_CHIPS: Record<string, Localized[]> = {
  "lenovo-thinkpad-t480": [
    { da: "Intel i5/i7 · 8. gen", en: "Intel i5/i7 · 8th gen" },
    { da: "8 GB DDR4", en: "8 GB DDR4" },
    { da: "256 GB M.2 SSD", en: "256 GB M.2 SSD" },
  ],
  "lenovo-thinkpad-t14": [
    { da: "i5/i7 el. Ryzen PRO", en: "i5/i7 or Ryzen PRO" },
    { da: "8–16 GB DDR4", en: "8–16 GB DDR4" },
    { da: "256–512 GB NVMe SSD", en: "256–512 GB NVMe SSD" },
  ],
  "lenovo-thinkpad-x1-carbon": [
    { da: "Intel i5/i7 · 8.–10. gen", en: "Intel i5/i7 · 8th–10th gen" },
    { da: "8 eller 16 GB", en: "8 or 16 GB" },
    { da: "256 GB–1 TB NVMe SSD", en: "256 GB–1 TB NVMe SSD" },
  ],
  "lenovo-thinkpad-l14": [
    { da: "i5/i7 el. Ryzen PRO", en: "i5/i7 or Ryzen PRO" },
    { da: "8–16 GB DDR4", en: "8–16 GB DDR4" },
    { da: "256–512 GB NVMe SSD", en: "256–512 GB NVMe SSD" },
  ],
  "hp-elitebook-840": [
    { da: "Intel i5/i7 · 8. gen", en: "Intel i5/i7 · 8th gen" },
    { da: "8–32 GB DDR4", en: "8–32 GB DDR4" },
    { da: "256–512 GB NVMe SSD", en: "256–512 GB NVMe SSD" },
  ],
  "hp-probook-450": [
    { da: "Intel i5/i7 · 10.–11. gen", en: "Intel i5/i7 · 10th–11th gen" },
    { da: "8–32 GB DDR4", en: "8–32 GB DDR4" },
    { da: "256–512 GB NVMe SSD", en: "256–512 GB NVMe SSD" },
  ],
  "dell-latitude-5410": [
    { da: "Intel i5/i7 · 10. gen", en: "Intel i5/i7 · 10th gen" },
    { da: "8–32 GB DDR4", en: "8–32 GB DDR4" },
    { da: "256–512 GB NVMe SSD", en: "256–512 GB NVMe SSD" },
  ],
  "dell-latitude-7490": [
    { da: "Intel i5/i7 · 8. gen", en: "Intel i5/i7 · 8th gen" },
    { da: "8–32 GB DDR4", en: "8–32 GB DDR4" },
    { da: "256–512 GB NVMe SSD", en: "256–512 GB NVMe SSD" },
  ],
  "hp-zbook-15": [
    { da: "Intel i7 med 6 kerner el. Xeon", en: "Intel i7 6-core or Xeon" },
    { da: "16–64 GB DDR4", en: "16–64 GB DDR4" },
    { da: "512 GB–2 TB NVMe SSD", en: "512 GB–2 TB NVMe SSD" },
  ],
  "hp-elitedesk-800": [
    { da: "Intel i5/i7 · 8. gen", en: "Intel i5/i7 · 8th gen" },
    { da: "8–64 GB DDR4", en: "8–64 GB DDR4" },
    { da: "256–512 GB SSD", en: "256–512 GB SSD" },
  ],
  "lenovo-thinkcentre-m720q": [
    { da: "Intel i3/i5/i7 · 8.–9. gen", en: "Intel i3/i5/i7 · 8th–9th gen" },
    { da: "8–32 GB DDR4", en: "8–32 GB DDR4" },
    { da: "256–512 GB NVMe SSD", en: "256–512 GB NVMe SSD" },
  ],
  "dell-optiplex-5060": [
    { da: "Intel i5/i7 · 8. gen", en: "Intel i5/i7 · 8th gen" },
    { da: "8–32 GB DDR4", en: "8–32 GB DDR4" },
    { da: "256–512 GB SSD", en: "256–512 GB SSD" },
  ],
  /* Screens: the panel and what it resolves to. The size is already on the card
     in `format`, so repeating it here would spend a chip on nothing. */
  "dell-ultrasharp-u2419h": [
    { da: "IPS, mat", en: "IPS, matte" },
    { da: "Full HD (1920×1080)", en: "Full HD (1920×1080)" },
  ],
  "hp-elitedisplay-e243": [
    { da: "IPS, mat", en: "IPS, matte" },
    { da: "Full HD (1920×1080)", en: "Full HD (1920×1080)" },
  ],
  "lenovo-thinkvision-t24i": [
    { da: "IPS, mat", en: "IPS, matte" },
    { da: "Full HD (1920×1080)", en: "Full HD (1920×1080)" },
  ],
};

/** The short facts for this model's card, or none where none would help. */
export function cardSpecs(model: Model, lang: Lang): string[] {
  return (CARD_CHIPS[model.slug] ?? CARD_CHIPS_LENOVO_BUSINESS[model.slug] ?? []).map(
    (chip) => chip[lang],
  );
}
