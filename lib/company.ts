import type { Lang, Localized } from "./i18n";
import teamPhotos from "./team-photos.json";

/**
 * Single source of truth for company contact details.
 * Update here and every page picks it up.
 */
export const company = {
  name: "Kestro",
  email: "kontakt@kestro.dk",
  /*
   * Empty until there is a number to publish. Nothing renders a phone that is
   * not here — the header's call button, the contact card, the footer's legal
   * line and the Organization schema all check first — so the site simply
   * routes people to email and the form instead.
   *
   * Left blank rather than printed as "+45 XX XX XX XX" for the same reason
   * "CVR: Tilføjes snarest" came out: a visible placeholder tells a buyer the
   * company is not ready. Filling these two fields in turns the phone back on
   * everywhere at once.
   */
  phoneDisplay: "" as string,
  /** tel: href format, digits and a leading +. */
  phoneHref: "" as string,
  city: "Aarhus",
  country: { da: "Danmark", en: "Denmark" } as Localized,
  /** Shown wherever a short location line is needed */
  locationShort: { da: "Aarhus, Danmark", en: "Aarhus, Denmark" } as Localized,
  /** Markets served */
  serves: { da: "Danmark og Norge", en: "Denmark & Norway" } as Localized,
  /*
   * The legal identity, as e-handelsloven §7 requires it and as a procurement
   * manager will look for it before placing an order.
   *
   * Empty until the real values exist. Nothing renders a field that is empty:
   * a blank row is better than "to be added shortly", which tells a buyer the
   * company is not registered yet. Filling these in is the only step needed —
   * the contact page, the footer and the Organization schema all read from
   * here.
   */
  /* Annotated as string rather than left to `as const`, which would type an
     empty field as the literal "" and make every `company.cvr ? …` branch
     unreachable to the compiler. */
  cvr: "" as string,
  /** e.g. "ApS", "A/S", "Enkeltmandsvirksomhed". */
  legalForm: "" as string,
  /** Street and number. */
  street: "" as string,
  /** Four digits in Denmark. */
  postcode: "" as string,
  /** When there is a place to meet. Empty means "by appointment" only. */
  openingHours: { da: "", en: "" } as Localized,
  /*
   * The profiles that are demonstrably Kestro's, and the reason they are here
   * rather than hard-coded into the footer: they also go into the Organization
   * schema as sameAs, which is how a search engine ties this site to those
   * accounts as one entity rather than three unrelated pages. One list, read
   * by both.
   *
   * Both are the canonical profile addresses, with no tracking parameters on
   * them. LinkedIn hands out share links carrying a ?lipi=... session token;
   * that token belongs to whoever copied the link, and publishing it would put
   * one person's tracking id on every page of the site as well as making the
   * sameAs value point at a URL that is not the profile's own.
   */
  social: [
    { name: "Instagram", href: "https://www.instagram.com/kestro.dk/" },
    { name: "LinkedIn", href: "https://www.linkedin.com/company/kestro-dk" },
  ],
  /*
   * Listings of the company elsewhere: the same entity, so they join `social`
   * in the schema's sameAs, but not accounts a customer follows, so the
   * footer does not draw them. Crunchbase since 18 December 2026, filled in
   * by the owner from docs/seo-directories.md; the Danish directories join
   * once Kestro has a CVR number.
   */
  listings: [{ name: "Crunchbase", href: "https://www.crunchbase.com/organization/kestro" }],
} as const;

/** Whether there is enough to publish a legal-details block at all. */
export const hasLegalDetails = Boolean(company.cvr);

/** The postal address on one line, as much of it as exists. */
export function postalAddress(lang: Lang): string {
  return (
    [company.street, [company.postcode, company.city].filter(Boolean).join(" ")]
      .filter(Boolean)
      .join(", ")
      .trim() || company.locationShort[lang]
  );
}

export type TeamMember = {
  /**
   * Stable key. It is what the photo on disk is named after
   * (public/team/<id>.webp) and what the pages that need one specific person
   * look up, so reordering the list below never moves a face or a name.
   */
  id: string;
  name: string;
  role: Localized;
  /** Short intro shown on the team card. */
  bio: Localized;
  /**
   * Everything below is optional on purpose. A card renders with a name, a
   * role and the company address alone — a direct line, a personal address or
   * a photo is added when there is a real one to add, not filled in with a
   * placeholder.
   */
  phoneDisplay?: string;
  phoneHref?: string;
  photo?: string;
  email?: string;
  /**
   * Whether this person is one of the people an enquiry actually reaches.
   *
   * The closing band on every page says "dem I kommer til at tale med", and
   * that has to stay literally true: the whole team belongs on /om-os, but a
   * buyer writing about a delivery is answered by the two who handle
   * deliveries.
   */
  handlesEnquiries?: boolean;
  /**
   * The market this person is the first contact for: Danish for the Nordic
   * buyer, English for everyone writing in from abroad. One person per
   * market at most; the panel's team section keeps it so (lib/team-db.ts).
   */
  primaryFor?: Lang;
};

/*
 * No phone numbers here, deliberately: the two fields exist because the
 * layouts read them, not because a number is coming. See the note on
 * company.phoneDisplay above — the same reasoning applies per person.
 */
const people: TeamMember[] = [
  {
    id: "ismail-masoumabadi",
    name: "Ismail Masoumabadi",
    role: {
      da: "Netværkssikkerhed og international salgsledelse",
      en: "Network Security and International Sales Management",
    },
    bio: {
      da: "Han står for indkøbene i udlandet og for netværkssikkerheden i virksomheden. Han finder partierne hos leverandørerne i Sydeuropa, kontrollerer, hvad der reelt er i dem, og sørger for, at det, I sender os gennem siden, bliver håndteret forsvarligt.",
      en: "He runs the sourcing abroad and the company's network security. He finds the batches with suppliers in Southern Europe, checks what is actually in them, and makes sure that what you send us through this site is handled properly.",
    },
    handlesEnquiries: true,
    primaryFor: "en",
  },
  {
    id: "mehdi",
    name: "Mehdi",
    role: {
      da: "Salgsrådgiver og chef for marketing og salg",
      en: "Sales Advisor and Head of Marketing and Sales",
    },
    bio: {
      da: "Han er den, I taler med om en leverance. Han tager imod jeres behov, henter priserne hjem og sender et skriftligt tilbud, I kan regne på – uden at I binder jer til noget.",
      en: "He is the one you talk to about a delivery. He takes your requirements, gets the prices in and sends a written quote you can work with — with nothing committed.",
    },
    handlesEnquiries: true,
    primaryFor: "da",
  },
  {
    id: "alireza",
    name: "Alireza Makvandi",
    role: {
      da: "Medstifter og teknisk ansvarlig",
      en: "Co-founder & Technical Director",
    },
    bio: {
      da: "Han har ansvaret for den tekniske side af Kestro: sitet, produktdata og den tekniske kontrol, før en maskine bliver præsenteret. Han sikrer, at specifikationerne er korrekte, at komponenterne er kompatible, og at det, der står på siden, stemmer overens med det, der indgår i tilbuddet.",
      en: "He is responsible for the technical side of Kestro: the site, the product data and the technical checks before a machine is presented. He makes sure the specifications are correct, that the components are compatible, and that what the site says matches what goes into the quote.",
    },
  },
];

/*
 * A face is shown when a face exists on disk. scripts/build-team-photos.mjs
 * writes team-photos.json from whatever is in assets/team/, so dropping a
 * photograph in and running the script is the whole job: no edit here, and no
 * page left pointing at a file that 404s because it was named in advance.
 *
 * Since 7 December 2026 this is the built-in team, not the live one: the
 * panel's Team section (app/admin/team) keeps the people, their words and
 * their photographs in the database, and the pages read them through
 * getTeam() in lib/team.ts. This list is what a site with no database shows,
 * what the database is seeded with the first time the section opens, and
 * what the pages fall back to if the database cannot be read.
 */
export const defaultTeam: TeamMember[] = people.map((person) => {
  const photo = (teamPhotos as Record<string, string>)[person.id];
  return photo ? { ...person, photo } : person;
});

/**
 * A named person, by id, from the team the page was given.
 *
 * An article carries an author id instead of a name typed into content: the
 * byline, the photograph and the Person schema then all come from the one
 * place the role is actually maintained. A person the live list does not
 * have falls back to the built-in one of that id before anybody else, so an
 * article is never credited to the wrong name.
 */
export function teamMember(id: string, team: TeamMember[]): TeamMember {
  return (
    team.find((member) => member.id === id) ??
    defaultTeam.find((member) => member.id === id) ??
    team[0] ??
    defaultTeam[0]
  );
}

/**
 * Who a buyer is put in front of, by market.
 *
 * A visitor reading the Danish site is in Scandinavia and should land on the
 * person who handles the Nordic sales; a visitor reading the English site is
 * writing in from outside it and should land on the international side. Both
 * are real people with real roles — this only decides which of them is named
 * first. The panel marks who that is per market (primaryFor); without a mark
 * it is the first person who answers enquiries.
 *
 * Keyed off the language rather than off the request's country, because the
 * language is what the reader actually sees, and it is settled once by the
 * middleware rather than re-derived on every page.
 */
export function primaryContact(lang: Lang, team: TeamMember[]): TeamMember {
  return (
    team.find((member) => member.primaryFor === lang) ??
    team.find((member) => member.handlesEnquiries) ??
    team[0] ??
    defaultTeam[0]
  );
}

/** The team with the market's own contact first. */
export function teamFor(lang: Lang, team: TeamMember[]): TeamMember[] {
  const first = primaryContact(lang, team);
  return [first, ...team.filter((member) => member.id !== first.id)];
}

/**
 * Only the people an enquiry reaches, the market's own contact first. Nobody
 * marked in the panel is the market's first contact alone, never an empty
 * list under "dem, I kommer til at tale med".
 */
export function enquiryContacts(lang: Lang, team: TeamMember[]): TeamMember[] {
  const answering = teamFor(lang, team).filter((member) => member.handlesEnquiries);
  return answering.length ? answering : [primaryContact(lang, team)];
}
