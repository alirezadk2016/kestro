/*
 * What the panel's Team section accepts (7 December 2026).
 *
 * Pure functions, no database and no server import, so the form in the
 * browser and the route on the server hold a field to the same limits: the
 * form says so before it is sent, the route refuses what got past it.
 */

export const TEAM_LIMITS = {
  name: { min: 2, max: 80 },
  role: { min: 2, max: 120 },
  /* A card is a name, a role and a short paragraph. Up to 700 is accepted;
     the counter turns amber past 400, which is what the three first cards
     run to and what a card holds without towering over its neighbours. */
  bio: { min: 20, max: 700, advised: 400 },
  email: { max: 120 },
  phone: { max: 24 },
  /** Enough for a team page; a list longer than this is a directory. */
  members: 24,
} as const;

/** The photograph: what the browser may send, and what is kept. */
export const TEAM_PHOTO = {
  /* Vercel refuses a function body over 4.5 MB before the route sees it, so
     the route's own limit sits under that and the message is ours. The
     cropper in the panel sends an 800px square, far under it; the limit
     matters for the form without JavaScript, which sends the file as is. */
  maxBytes: 4 * 1024 * 1024,
  /** The side of the square kept: four times the largest slot (160px). */
  size: 640,
  /** The smallest square worth showing. */
  minSide: 200,
  /** The square the cropper draws and sends. */
  cropSide: 800,
  accept: "image/jpeg,image/png,image/webp",
} as const;

export const TEAM_ID = /^[a-z0-9](?:[a-z0-9-]{0,46}[a-z0-9])?$/;
export const PHOTO_VERSION = /^[a-f0-9]{16}$/;

export type TeamInput = {
  name: string;
  roleDa: string;
  roleEn: string;
  bioDa: string;
  bioEn: string;
  email: string | null;
  phone: string | null;
  visible: boolean;
  handlesEnquiries: boolean;
  primaryFor: "da" | "en" | null;
};

export type TeamInputError =
  "name" | "role_da" | "role_en" | "bio_da" | "bio_en" | "email" | "phone" | "primary";

/** One line, no control characters, single spaces. */
const line = (value: string) =>
  value
    .replace(/[\u0000-\u001f\u007f\u2028\u2029]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

const within = (value: string, { min, max }: { min: number; max: number }) =>
  value.length >= min && value.length <= max;

/* No angle brackets in anything that reaches a page. React escapes them and
   every JSON-LD block escapes them again, so this is not the defence; it is
   the line that says a name is a name, not markup somebody pasted in. */
const plain = (value: string) => !/[<>]/.test(value);

export const EMAIL = /^[^\s@<>()[\]\\,;:"]+@[^\s@<>()[\]\\,;:"]+\.[a-z]{2,}$/i;
export const PHONE = /^\+?[0-9][0-9 ()-]{4,22}[0-9]$/;

/**
 * The fields of the form, checked. Returns the input or the first field that
 * does not hold, in the order the form shows them.
 */
export function teamInputFrom(
  get: (name: string) => string,
): { ok: true; input: TeamInput } | { ok: false; error: TeamInputError } {
  const name = line(get("name"));
  const roleDa = line(get("role_da"));
  const roleEn = line(get("role_en"));
  const bioDa = line(get("bio_da"));
  const bioEn = line(get("bio_en"));
  const email = line(get("email"));
  const phone = line(get("phone"));
  const primary = get("primary_for");

  if (!within(name, TEAM_LIMITS.name) || !plain(name)) return { ok: false, error: "name" };
  if (!within(roleDa, TEAM_LIMITS.role) || !plain(roleDa)) return { ok: false, error: "role_da" };
  if (!within(roleEn, TEAM_LIMITS.role) || !plain(roleEn)) return { ok: false, error: "role_en" };
  if (!within(bioDa, TEAM_LIMITS.bio) || !plain(bioDa)) return { ok: false, error: "bio_da" };
  if (!within(bioEn, TEAM_LIMITS.bio) || !plain(bioEn)) return { ok: false, error: "bio_en" };
  if (email && (email.length > TEAM_LIMITS.email.max || !EMAIL.test(email)))
    return { ok: false, error: "email" };
  if (
    phone &&
    (phone.length > TEAM_LIMITS.phone.max ||
      !PHONE.test(phone) ||
      phone.replace(/\D/g, "").length < 6)
  )
    return { ok: false, error: "phone" };
  if (primary && primary !== "da" && primary !== "en") return { ok: false, error: "primary" };

  return {
    ok: true,
    input: {
      name,
      roleDa,
      roleEn,
      bioDa,
      bioEn,
      email: email ? email.toLowerCase() : null,
      phone: phone || null,
      visible: get("visible") === "on",
      handlesEnquiries: get("handles") === "on",
      /* A hidden person is nobody's first contact: the site would show
         someone else while the panel said it was them. */
      primaryFor:
        get("visible") === "on" && (primary === "da" || primary === "en") ? primary : null,
    },
  };
}

/** Where a phone number is dialled from: the plus and the digits. */
export const phoneHref = (phone: string) => phone.replace(/[^\d+]/g, "");

/**
 * A new person's id, from their name: what /om-os#<id> and the Person schema
 * carry for good, so it is made once and never changes with the name.
 * "Søren Ærø" is soeren-aeroe.
 */
export function teamIdFrom(name: string): string {
  const slug = name
    .toLowerCase()
    .replace(/æ/g, "ae")
    .replace(/ø/g, "oe")
    .replace(/å/g, "aa")
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/ß/g, "ss")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40)
    .replace(/-+$/g, "");
  return slug || "person";
}

/** The message for a field that did not hold, as the form shows it. */
export const TEAM_ERRORS: Record<
  TeamInputError | "db" | "full" | "author" | "missing" | "confirm",
  string
> = {
  name: `Navnet skal være ${TEAM_LIMITS.name.min} til ${TEAM_LIMITS.name.max} tegn, uden < og >.`,
  role_da: `Rollen på dansk skal være ${TEAM_LIMITS.role.min} til ${TEAM_LIMITS.role.max} tegn.`,
  role_en: `Rollen på engelsk skal være ${TEAM_LIMITS.role.min} til ${TEAM_LIMITS.role.max} tegn.`,
  bio_da: `Præsentationen på dansk skal være ${TEAM_LIMITS.bio.min} til ${TEAM_LIMITS.bio.max} tegn.`,
  bio_en: `Præsentationen på engelsk skal være ${TEAM_LIMITS.bio.min} til ${TEAM_LIMITS.bio.max} tegn.`,
  email: "E-mailadressen ser ikke rigtig ud.",
  phone: "Telefonnummeret må kun have cifre, mellemrum, bindestreg, parentes og et + foran.",
  primary: "Vælg dansk, engelsk eller ingen.",
  db: "Det blev ikke gemt: databasen svarede ikke. Prøv igen om lidt.",
  full: `Teamet har allerede ${TEAM_LIMITS.members} personer.`,
  author: "Personen står som forfatter på artikler og kan derfor ikke skjules eller slettes.",
  missing: "Personen findes ikke længere.",
  confirm: "Sæt flueben for at bekræfte, at personen skal slettes.",
};

/** A message by a key from the address, never one Object.prototype has. */
export const ownMessage = <T>(table: Record<string, T>, key: string): T | undefined =>
  Object.hasOwn(table, key) ? table[key] : undefined;

/** What came of a photograph, as the panel says it. */
export const PHOTO_OUTCOMES: Record<string, { tone: "ok" | "error"; text: string }> = {
  gemt: { tone: "ok", text: "Billedet er gemt. Siden viser det ved næste besøg." },
  fjernet: { tone: "ok", text: "Billedet er fjernet. Siden viser initialerne i stedet." },
  type: { tone: "error", text: "Filen er ikke et JPEG-, PNG- eller WebP-billede." },
  small: {
    tone: "error",
    text: `Billedet er for lille. Brug mindst ${TEAM_PHOTO.minSide} × ${TEAM_PHOTO.minSide} pixel.`,
  },
  unreadable: { tone: "error", text: "Billedet kunne ikke læses. Prøv et andet." },
  big: { tone: "error", text: "Filen er større end 4 MB. Vælg et mindre billede." },
  none: { tone: "error", text: "Vælg et billede først." },
  db: {
    tone: "error",
    text: "Billedet blev ikke gemt: databasen svarede ikke. Prøv igen om lidt.",
  },
  missing: { tone: "error", text: "Personen findes ikke længere." },
};
