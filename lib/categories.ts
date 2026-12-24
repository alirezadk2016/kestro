import type { Localized } from "./i18n";

export type Category = {
  slug: string;
  name: Localized;
  /**
   * The page's heading, when it should carry the search phrase and the
   * short `name` (menus, cards, breadcrumbs) should not. Mak rule 5.
   */
  h1?: Localized;
  shortName: Localized;
  tagline: Localized;
  metaTitle: Localized;
  metaDescription: Localized;
  intro: Localized;
  /** Brand and product-line names — the same in both languages. */
  brands: string[];
  useCases: { title: Localized; description: Localized }[];
  specNote: Localized;
  /**
   * Slug of a model in lib/models that stands as a good example of what we
   * source in this category. Not stock — we buy per order.
   */
  exampleModel?: string;
  /**
   * Guides that answer a question this category's buyer actually asks.
   * Step 3's rule: the commercial page links to the guide that removes the
   * objection, and the guide links back.
   */
  guides?: { href: string; label: Localized }[];
};

export const categories: Category[] = [
  {
    slug: "baerbare-computere",
    name: { da: "Bærbare computere", en: "Business laptops" },
    h1: { da: "Brugte bærbare computere", en: "Refurbished business laptops" },
    shortName: { da: "Bærbare", en: "Laptops" },
    /* The visible lead under the heading, before the count (16 December
       2026: "laptops" beside "bærbare", the word Search Console showed
       people use). */
    tagline: {
      da: "Renoverede erhvervsbærbare og laptops til kontor og hybridarbejde",
      en: "Refurbished business laptops for office and hybrid work",
    },
    metaTitle: {
      /* "laptops" beside "bærbare computere" (16 December 2026): Search
         Console sent "brugte laptops" to /modeller, never to this page. */
      da: "Brugte bærbare computere og laptops, dansk tastatur | Kestro",
      en: "Refurbished business laptops with Nordic keyboards | Kestro",
    },
    metaDescription: {
      da: "Brugte laptops til virksomheder – til kontor, startup eller hjemmearbejde. Afklar budget, batteri og dansk eller norsk tastatur, og få råd, før I vælger.",
      en: "Find a used laptop for work, a startup or home office. Check budget, battery and Danish or Norwegian keys. Ask for advice before choosing a laptop.",
    },
    intro: {
      da: "Det er programmerne, batteriet, skærmen og tastaturet, der skal passe til hverdagen, så start med opgaven og ikke med modellen.",
      en: "It is the software, battery, display and keyboard that have to fit the working day, so start with the work, not the model.",
    },
    brands: [
      "Lenovo ThinkPad",
      "Apple MacBook Air",
      "Apple MacBook Pro",
      "Dell Latitude",
      "Dell XPS",
      "HP EliteBook",
      "HP ProBook",
      "Lenovo ThinkBook",
      "Microsoft Surface Laptop",
      "ASUS ExpertBook",
      "Acer TravelMate",
      "Fujitsu Lifebook",
    ],
    useCases: [
      {
        title: {
          da: "Bærbar til startup og iværksættere",
          en: "Laptops for startups and founders",
        },
        description: {
          da: "Start med de programmer, I skal bruge nu, og plads til næste medarbejder. Oplys budget pr. arbejdsplads med skærm, dock, licenser og tilbehør.",
          en: "Start with the applications you need now and room for the next employee. State a budget per desk that includes monitor, dock, licences and accessories.",
        },
      },
      {
        title: { da: "Kontor og administration", en: "Office and administration" },
        description: {
          da: "Maskiner til Office, mail, browser og videomøder – hvor stabilitet og batteritid betyder mere end topydelse.",
          en: "Machines for Office, mail, browser and video calls — where reliability and battery life matter more than raw speed.",
        },
      },
      {
        title: { da: "Hybridarbejde", en: "Hybrid work" },
        description: {
          da: "Lette enheder til medarbejdere, der skifter mellem kontor og hjemmearbejdsplads.",
          en: "Light machines for people who move between the office and a desk at home.",
        },
      },
      {
        title: { da: "Udvikling og tungere arbejde", en: "Development and heavier work" },
        description: {
          da: "Modeller med mere RAM og stærkere CPU til udviklere, designere og analysearbejde.",
          en: "Models with more memory and a stronger processor, for developers, designers and analysis work.",
        },
      },
    ],
    specNote: {
      da: "Kontrollér RAM, SSD-størrelse, skærm, CPU-generation og fysisk tastaturlayout for den konkrete konfiguration hos sælgeren.",
      en: "Check the memory, SSD capacity, display, processor generation and physical keyboard layout of the exact configuration with the seller.",
    },
    exampleModel: "lenovo-thinkpad-t480",
    guides: [
      {
        href: "/vejledninger/refurbished-eller-ny-baerbar",
        label: { da: "Refurbished eller ny bærbar?", en: "Refurbished or new laptop?" },
      },
      {
        href: "/vejledninger/thinkpad-elitebook-latitude",
        label: {
          da: "ThinkPad, EliteBook eller Latitude?",
          en: "ThinkPad, EliteBook or Latitude?",
        },
      },
      {
        href: "/vejledninger/hvor-meget-kan-en-baerbar-opgraderes",
        label: { da: "Kan den gamle bærbare opgraderes?", en: "Can the old laptop be upgraded?" },
      },
      {
        href: "/vejledninger/tjek-brugt-baerbar-foer-koeb",
        label: { da: "Hvilken bærbar passer til mit behov?", en: "Which laptop fits my needs?" },
      },
      {
        href: "/vejledninger/windows-11-paa-aeldre-maskine",
        label: {
          da: "Windows 11 på ældre maskiner",
          en: "Windows 11 on older machines",
        },
      },
      {
        href: "/ydelser/nordisk-tilpasning",
        label: {
          da: "Dansk eller norsk tastatur på bærbar",
          en: "Danish or Norwegian laptop keyboard",
        },
      },
      {
        href: "/reparation/ram-og-ssd-opgradering",
        label: {
          da: "RAM og SSD opgraderet på værkstedet",
          en: "Memory and SSD fitted in the workshop",
        },
      },
      {
        href: "/flaadeloesninger",
        label: { da: "Køb bærbare i større antal", en: "Buy laptops in bulk" },
      },
    ],
  },
  {
    slug: "stationaere-computere",
    name: { da: "Stationære computere", en: "Desktop computers" },
    h1: { da: "Brugte stationære computere", en: "Refurbished business desktops" },
    shortName: { da: "Stationære", en: "Desktops" },
    tagline: {
      da: "Renoverede stationære pc'er og workstations til faste arbejdspladser",
      en: "Refurbished desktops and workstations for fixed desks",
    },
    metaTitle: {
      da: "Brugte stationære computere og pc'er til erhverv | Kestro",
      en: "Refurbished business desktops and workstations | Kestro",
    },
    metaDescription: {
      da: "Brugt stationær pc eller workstation: OptiPlex, EliteDesk og ThinkCentre i tårn, lille kabinet eller mini, refurbished og skaffet til ordren. Stand på skrift.",
      en: "Refurbished desktops and workstations: OptiPlex, EliteDesk and ThinkCentre as tower, small or mini. Sourced per order, with condition in writing.",
    },
    intro: {
      da: "Standen på hver maskine står på skrift i tilbuddet, så I ved, hvad I får, før I siger ja.",
      en: "The condition of each machine is written into the quote, so you know what you are getting before you say yes.",
    },
    brands: [
      "Dell OptiPlex",
      "HP EliteDesk",
      "HP ProDesk",
      "Lenovo ThinkCentre",
      "Dell Precision",
      "HP Z Workstation",
      "Lenovo ThinkStation",
      "Apple iMac",
      "Apple Mac mini",
    ],
    useCases: [
      {
        title: { da: "Kontorarbejdspladser", en: "Office desks" },
        description: {
          da: "Standardmaskiner til faste skriveborde, hvor der ikke er behov for mobilitet.",
          en: "Standard machines for fixed desks, where nobody needs to carry anything around.",
        },
      },
      {
        title: { da: "Reception og fælles pc'er", en: "Reception and shared PCs" },
        description: {
          da: "Robuste maskiner til fælles brug, kantine, lager eller mødelokaler.",
          en: "Sturdy machines for shared use in reception, canteen, warehouse or meeting rooms.",
        },
      },
      {
        title: { da: "Workstations", en: "Workstations" },
        description: {
          da: "Kraftigere maskiner til CAD, video, 3D og andre opgaver, der kræver mere CPU, RAM og grafik.",
          en: "Stronger machines for CAD, video, 3D and other work that needs more processor, memory and graphics.",
        },
      },
    ],
    specNote: {
      da: "Vi tilpasser kabinettet (tårn, lille kabinet eller mini-pc), RAM, lagring og grafikkort efter jeres behov.",
      en: "We match the case (tower, small form factor or mini PC), memory, storage and graphics card to what you need.",
    },
    guides: [
      {
        href: "/vejledninger/mini-pc-eller-stationaer",
        label: {
          da: "Tårn, lille kabinet eller mini-pc?",
          en: "Tower, small form factor or mini PC?",
        },
      },
      {
        href: "/vejledninger/reparere-eller-koebe-ny",
        label: { da: "Reparere eller købe ny?", en: "Repair or replace?" },
      },
      {
        href: "/vejledninger/tco-paa-firmacomputere",
        label: {
          da: "Hvad koster en pc over hele levetiden?",
          en: "What a PC costs over its whole life",
        },
      },
    ],
  },
  {
    slug: "skaerme",
    name: { da: "Skærme", en: "Monitors" },
    h1: { da: "Brugte skærme til kontoret", en: "Refurbished monitors for the office" },
    shortName: { da: "Skærme", en: "Monitors" },
    tagline: {
      da: "Renoverede computerskærme til faste arbejdspladser, 22 til 27 tommer",
      en: "Refurbished business monitors for fixed desks, 22 to 27 inch",
    },
    metaTitle: {
      da: "Brugte skærme – refurbished, 22 til 27 tommer | Kestro",
      /* "business" (16 December 2026): the English searches that reach this
         page ask for business and enterprise monitors. */
      en: "Refurbished business monitors — 22 to 27 inch | Kestro",
    },
    metaDescription: {
      da: "Brugte og refurbished kontorskærme fra Dell, HP og Lenovo i 22 til 27 tommer. Tjekket for døde pixels og sendt med maskiner og docks. Skriv til os.",
      en: "Used office monitors from Dell, HP and Lenovo, 22 to 27 inch, checked for dead pixels and delivered with the machines and docks. A written quote.",
    },
    intro: {
      da: "Vi vælger modeller med matte paneler, højdejustering og de tilslutninger, jeres maskiner rent faktisk har, og skærmene tjekkes for døde pixels og indbrændinger, inden de sendes af sted.",
      en: "We choose models with matte panels, height adjustment and the connectors your machines actually have, and the monitors are checked for dead pixels and burn-in before they ship.",
    },
    brands: ["Dell", "HP", "Lenovo", "Philips", "AOC", "Samsung", "EIZO"],
    useCases: [
      {
        title: { da: "To skærme pr. arbejdsplads", en: "Two monitors per desk" },
        description: {
          da: "En ekstra skærm giver plads til to programmer side om side, fx et regneark og mailen.",
          en: "A second monitor leaves room for two programs side by side, such as a spreadsheet and email.",
        },
      },
      {
        title: { da: "Udskiftning af gamle skærme", en: "Replacing older monitors" },
        description: {
          da: 'Står der stadig 19"-skærme med tykke rammer rundt om i huset, kan de skiftes til moderne paneler uden at røre computerne.',
          en: 'If there are still 19" monitors with thick bezels around the building, they can be swapped for modern panels without touching the computers.',
        },
      },
      {
        title: { da: "Møde- og infoskærme", en: "Meeting and information screens" },
        description: {
          da: "Større paneler til mødelokaler, produktion og reception, hvor de bare skal vise noget hele dagen.",
          en: "Larger panels for meeting rooms, production and reception, where they simply have to display something all day.",
        },
      },
    ],
    specNote: {
      da: "Størrelse, opløsning, tilslutninger og fod aftales for den enkelte ordre – fortæl os, hvilke maskiner skærmene skal sidde på, så matcher vi stikkene.",
      en: "Size, resolution, connectors and stand are agreed per order — tell us which machines the monitors will sit on, and we will match the ports.",
    },
    guides: [
      {
        href: "/vejledninger/dobbeltskaerm-opsaetning",
        label: { da: "Sådan sætter I to skærme op", en: "How to set up two monitors" },
      },
      {
        href: "/produkter/dockingstationer",
        label: { da: "Docks, der driver skærmene", en: "Docks that drive the monitors" },
      },
      {
        href: "/produkter/mini-pc",
        label: { da: "Mini-pc'er, der sidder bag skærmen", en: "Mini PCs that sit behind the monitor" },
      },
      {
        href: "/vejledninger/standardiser-firmacomputere",
        label: {
          da: "Ens udstyr på alle arbejdspladser",
          en: "The same equipment at every desk",
        },
      },
      {
        href: "/ydelser/opstart-af-arbejdspladser",
        label: {
          da: "Komplette arbejdspladser til nye medarbejdere",
          en: "Complete desks for new staff",
        },
      },
      {
        href: "/flaadeloesninger",
        label: { da: "Skærme til mange pladser på én gang", en: "Monitors for many desks at once" },
      },
      {
        href: "/vejledninger/tjek-brugt-baerbar-foer-koeb",
        label: { da: "Sådan tjekker I brugt udstyr", en: "How to check used equipment" },
      },
    ],
  },
  {
    slug: "mini-pc",
    name: { da: "Mini-pc'er", en: "Mini PCs" },
    h1: { da: "Brugte mini-pc'er", en: "Refurbished mini PCs" },
    shortName: { da: "Mini-pc", en: "Mini PCs" },
    tagline: {
      da: "Kompakte maskiner til steder, hvor pladsen er trang",
      en: "Compact machines for desks with no room to spare",
    },
    metaTitle: {
      da: "Brugte mini-pc'er til erhverv – fx ThinkCentre Tiny | Kestro",
      en: "Refurbished business mini PCs — ThinkCentre Tiny | Kestro",
    },
    metaDescription: {
      da: "Brugte og refurbished mini-pc'er til reception, kasse og trange kontorpladser – fx Lenovo ThinkCentre Tiny og Dell OptiPlex Micro. Skaffet til ordren.",
      en: "Refurbished mini PCs for reception, tills and tight office desks, such as the Lenovo ThinkCentre Tiny and Dell OptiPlex Micro. Sourced for the order.",
    },
    intro: {
      da: "En mini-pc klarer det samme kontorarbejde som en almindelig stationær, i et kabinet, der kan skjules bag skærmen eller monteres under bordet. Den passer, hvor der er begrænset plads, eller hvor et rent skrivebord er vigtigt.",
      en: "A mini PC handles the same office work as an ordinary desktop, in a case that hides behind the monitor or mounts under the desk. It suits places where space is tight, or where a clear desk matters.",
    },
    brands: [
      "Lenovo ThinkCentre Tiny",
      "Dell OptiPlex Micro",
      "HP EliteDesk Mini",
      "HP ProDesk Mini",
      "Intel NUC",
      "Apple Mac mini",
      "ASUS Mini PC",
    ],
    useCases: [
      {
        title: { da: "Trange arbejdspladser", en: "Tight workspaces" },
        description: {
          da: "Kontorer, receptioner og butikker, hvor der ikke er plads til et almindeligt tårn.",
          en: "Offices, reception desks and shops where there is no room for a tower.",
        },
      },
      {
        title: { da: "Digital skiltning", en: "Digital signage" },
        description: {
          da: "Maskiner til infoskærme, menutavler og displays i butik eller kantine.",
          en: "Machines for information screens, menu boards and displays in a shop or canteen.",
        },
      },
      {
        title: { da: "Mødelokaler", en: "Meeting rooms" },
        description: {
          da: "Diskrete maskiner bag skærmen til præsentation og videomøder.",
          en: "Discreet machines behind the screen for presentations and video calls.",
        },
      },
    ],
    specNote: {
      da: "Mini-pc'er fås i flere ydelsesniveauer – fra let kontorarbejde til modeller, der kan måle sig med en almindelig stationær.",
      en: "Mini PCs come at several performance levels — from light office use to models that match an ordinary desktop.",
    },
    guides: [
      {
        href: "/vejledninger/mini-pc-eller-stationaer",
        label: {
          da: "Mini-pc eller stationær med plads til mere?",
          en: "A mini PC or a desktop with room for more?",
        },
      },
      {
        href: "/vejledninger/dobbeltskaerm-opsaetning",
        label: { da: "To skærme på en mini-pc", en: "Two monitors on a mini PC" },
      },
      {
        href: "/produkter/skaerme",
        label: { da: "Skærme med VESA-beslag", en: "Monitors with a VESA mount" },
      },
    ],
  },
  {
    slug: "tablets",
    name: { da: "Tablets", en: "Tablets" },
    h1: { da: "Brugte tablets til erhverv", en: "Refurbished business tablets" },
    shortName: { da: "Tablets", en: "Tablets" },
    tagline: {
      da: "Renoverede tablets til feltarbejde, butik og præsentationer",
      en: "Refurbished tablets for field work, shops and presentations",
    },
    metaTitle: {
      da: "Brugte tablets til erhverv – iPad, Galaxy, Surface | Kestro",
      en: "Refurbished business tablets: iPad, Galaxy, Surface | Kestro",
    },
    metaDescription: {
      da: "Brugte tablets til erhverv: iPad, Galaxy Tab og Surface til lager, service og møder. Skaffet pr. ordre, med stand og batteri oplyst, før I bestiller.",
      en: "Used tablets for business: iPad, Galaxy Tab and Surface for warehouse, service and meetings. Sourced per order, condition and battery stated first.",
    },
    intro: {
      da: "Tablets er velegnede til medarbejdere i marken, i butikken eller på lageret, hvor en bærbar er for tung og en telefon for lille. Vi klargør enhederne, så de er nulstillet og klar til jeres system til styring af enheder (MDM).",
      en: "Tablets suit people in the field, in the shop or in the warehouse, where a laptop is too heavy and a phone too small. We prepare the devices so they arrive reset and ready for your device management (MDM) setup.",
    },
    brands: [
      "Apple iPad",
      "Apple iPad Air",
      "Apple iPad Pro",
      "Samsung Galaxy Tab",
      "Microsoft Surface Pro",
      "Microsoft Surface Go",
      "Lenovo Tab",
    ],
    useCases: [
      {
        title: { da: "Feltarbejde og service", en: "Field work and service" },
        description: {
          da: "Registrering, dokumentation og ordrehåndtering ude hos kunden.",
          en: "Logging, documentation and order handling out at the customer.",
        },
      },
      {
        title: { da: "Butik og kundemøder", en: "Shops and customer meetings" },
        description: {
          da: "Salgsmateriale, katalog og underskrifter direkte på skærmen.",
          en: "Sales material, catalogue and signatures straight on the screen.",
        },
      },
      {
        title: { da: "Lager og produktion", en: "Warehouse and production" },
        description: {
          da: "Robuste enheder til scanning, opslag og statusregistrering.",
          en: "Sturdy devices for scanning, lookups and status logging.",
        },
      },
    ],
    specNote: {
      da: "Vi kan levere med eller uden mobildata (SIM), i forskellige skærmstørrelser og lagerstørrelser.",
      en: "We can supply with or without mobile data (SIM), in different screen and storage sizes.",
    },
  },
  {
    slug: "smartphones",
    name: { da: "Smartphones", en: "Smartphones" },
    h1: { da: "Brugte firmatelefoner og smartphones", en: "Refurbished company phones" },
    shortName: { da: "Smartphones", en: "Smartphones" },
    tagline: {
      da: "Renoverede telefoner og smartwatches til medarbejdere",
      en: "Refurbished phones and smartwatches for employees",
    },
    metaTitle: {
      da: "Brugte firmatelefoner – refurbished iPhone, Samsung | Kestro",
      en: "Refurbished business phones — iPhone and Samsung | Kestro",
    },
    metaDescription: {
      da: "Refurbished firmatelefoner skaffet til den enkelte ordre. Stand og batteri oplyses pr. enhed, og jeres gamle telefoner kan hentes retur og slettes.",
      en: "Refurbished company phones sourced for each order. The condition and battery are stated per unit, and old phones can all be collected and erased.",
    },
    intro: {
      da: "En renoveret telefon af en nyere model kan dække det samme behov som en ny, også når der skal udstyres flere medarbejdere på én gang.",
      en: "A refurbished phone of a recent model can meet the same need as a new one, including when a whole team has to be equipped at once.",
    },
    brands: [
      "Apple iPhone",
      "Samsung Galaxy S",
      "Samsung Galaxy A",
      "Google Pixel",
      "Sony Xperia",
      "Nokia",
      "Apple Watch",
      "Samsung Galaxy Watch",
    ],
    useCases: [
      {
        title: { da: "Firmatelefoner", en: "Company phones" },
        description: {
          da: "Standardtelefoner til medarbejdere med behov for mail, kalender og opkald.",
          en: "Standard phones for staff who need mail, calendar and calls.",
        },
      },
      {
        title: { da: "Feltmedarbejdere", en: "Field staff" },
        description: {
          da: "Robuste enheder til teknikere, chauffører og servicepersonale.",
          en: "Sturdy devices for technicians, drivers and service staff.",
        },
      },
      {
        title: { da: "Udskiftningsenheder", en: "Loan devices" },
        description: {
          da: "Reserveenheder til udlån, når en medarbejders telefon er til reparation.",
          en: "Spare devices to lend out while someone's phone is being repaired.",
        },
      },
      {
        title: { da: "Smartwatches til teams", en: "Smartwatches for teams" },
        description: {
          da: "Til medarbejdere, der ikke altid kan have telefonen fremme. Vi kan skaffe Apple Watch og Galaxy Watch sammen med telefonerne.",
          en: "For staff who cannot always have a phone in their hand. We can source Apple Watch and Galaxy Watch alongside the phones.",
        },
      },
    ],
    specNote: {
      da: "Enhederne leveres nulstillet og fjernet fra tidligere ejeres konti, klar til jeres opsætning. Smartwatches fås med eller uden mobilforbindelse, og remme kan leveres nye.",
      en: "Devices arrive reset and released from previous accounts, ready for your setup. Smartwatches come with or without mobile connectivity, and straps can be supplied new.",
    },
  },
  {
    slug: "dockingstationer",
    name: { da: "Dockingstationer og tilbehør", en: "Docking stations and accessories" },
    h1: {
      da: "Dockingstationer til bærbare og tilbehør",
      en: "Docking stations for business laptops",
    },
    shortName: { da: "Docking", en: "Docking" },
    tagline: {
      da: "Docks, kabler og tilbehør, der gør arbejdspladsen komplet",
      en: "Docks, cables and accessories that complete the desk",
    },
    metaTitle: {
      da: "Dockingstation til bærbar – brugte erhvervsdocks | Kestro",
      en: "Docking stations for business laptops, refurbished | Kestro",
    },
    metaDescription: {
      da: "Brugte dockingstationer fra Lenovo, Dell og HP – plus kabler og tilbehør, der passer til jeres maskiner, så skærme og netværk virker fra første dag.",
      en: "Used docking stations from Lenovo, Dell and HP, plus cables and accessories that fit your machines, so screens and network work on the first day.",
    },
    intro: {
      da: "En komplet arbejdsplads er mere end maskinen. Vi leverer docking, skærme og tilbehør sammen med enhederne, så I kan sætte hele arbejdspladsen op i én leverance.",
      en: "A finished workstation is more than the machine. We supply docks, monitors and accessories alongside the computers, so a whole desk can be set up from one delivery.",
    },
    brands: [
      "Lenovo ThinkPad Dock",
      "Dell WD",
      "HP Thunderbolt Dock",
      "Dell Universal Dock",
      "HP USB-C Dock",
      "Anker",
      "Kensington",
    ],
    useCases: [
      {
        title: { da: "Fast skrivebordsopsætning", en: "Permanent desk setup" },
        description: {
          da: "Én kabelforbindelse til skærm, netværk, strøm og tilbehør.",
          en: "One cable for monitor, network, power and accessories.",
        },
      },
      {
        title: { da: "Delte skriveborde", en: "Hot-desking" },
        description: {
          da: "Medarbejderne sætter sig, hvor der er plads, og tilslutter deres egen bærbare med ét kabel.",
          en: "Shared desks where people plug in their own laptop.",
        },
      },
      {
        title: { da: "Skærme og tilbehør", en: "Monitors and accessories" },
        description: {
          da: "Renoverede erhvervsskærme, tastaturer med nordisk layout, mus og headsets.",
          en: "Refurbished business monitors, keyboards with a Danish or Norwegian layout, mice and headsets.",
        },
      },
    ],
    specNote: {
      da: "Docking skal matche maskinens porte (USB-C, Thunderbolt eller ældre stik, der kun passer til ét mærke) – vi sikrer, at det passer til jeres enheder.",
      en: "A dock has to match the machine's ports (USB-C, Thunderbolt or an older connector that only fits one brand) — we make sure it fits the machines you have.",
    },
    guides: [
      {
        href: "/vejledninger/vaelg-dockingstation",
        label: {
          da: "Hvilken dockingstation passer til jeres bærbare?",
          en: "Which docking station fits your laptops?",
        },
      },
      {
        href: "/vejledninger/dobbeltskaerm-opsaetning",
        label: { da: "To skærme på én dock", en: "Two monitors on one dock" },
      },
      {
        href: "/vejledninger/thinkpad-elitebook-latitude",
        label: {
          da: "Forskellen på docks i ThinkPad, EliteBook og Latitude",
          en: "How docks differ across ThinkPad, EliteBook and Latitude",
        },
      },
      {
        href: "/produkter/skaerme",
        label: { da: "Brugte skærme til docken", en: "Refurbished monitors for the dock" },
      },
    ],
  },
];

/*
 * The five equipment types the products hub and the header menu show.
 *
 * Tablets and smartphones have no model and no picture, and beside the rest
 * they read as stocked categories. The owner had them taken off the hub
 * (2026-11-14) and left the menu to us (2026-11-18): they leave the menu
 * too, so the menu and the hub list the same things. Their pages stay and
 * stay linked from the footer, last, and no URL moves.
 *
 * Out of Google's index too, since 2026-11-25 (the owner's yes to item five
 * of that day's SEO review): a category is a list of products, and these two
 * list none, while page one for "brugte firmatelefoner" and "brugte tablets
 * til erhverv" is retailers' product pages and marketplace listings (searched
 * that day). noindex,follow and no sitemap entry until they have models;
 * then they leave this set.
 */
const ON_REQUEST = new Set(["tablets", "smartphones"]);
export const categoryIndexed = (slug: string) => !ON_REQUEST.has(slug);
export const directoryCategories = categories.filter((category) => !ON_REQUEST.has(category.slug));
export const onRequestCategories = categories.filter((category) => ON_REQUEST.has(category.slug));

/*
 * The name menus and link lists use. The category is "Dockingstationer og
 * tilbehør", but its models are docks; the products hub dropped "og
 * tilbehør" so a card would not promise accessories its page does not have,
 * and the menu and footer say the same.
 */
export function menuCategoryName(category: Category): Category["name"] {
  return category.slug === "dockingstationer"
    ? { da: "Dockingstationer", en: "Docking stations" }
    : category.name;
}

export function getCategory(slug: string): Category | undefined {
  return categories.find((c) => c.slug === slug);
}
