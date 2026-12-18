/*
 * The staff section of the panel in three languages (18 December 2026, the
 * owner: Danish, English and Persian, Persian right to left, this section
 * only). Everything under /admin/medarbejdere, and the components it draws,
 * says its words through a translator made here; the rest of the panel stays
 * Danish.
 *
 * The keys are the Danish sentences themselves, as gettext does: the page
 * still reads as Danish in the source, the Danish panel needs no table at
 * all, and a key that is missing from a table falls back to the Danish
 * words rather than to nothing. scripts/verify/panel-i18n.mjs fails the gate
 * on a key used in the source that a table lacks, on a translation whose
 * {placeholders} differ from the Danish, and on a Persian line with no
 * Persian in it.
 *
 * What is never translated: what people typed (names, departments, shift
 * types, tasks, messages, notes), and the export files, which payroll
 * systems read in Danish.
 *
 * Dates stay on the Gregorian calendar in every language: the weeks, the
 * months that are locked and the holiday year are Danish. Persian shows
 * Persian digits in what the panel writes itself (times, counts, dates,
 * money); what people typed keeps its own.
 *
 * No server-only import here: the shift planner is a client component and
 * uses the same translator with its own table.
 */

export type PanelLang = "da" | "en" | "fa";
export const PANEL_LANGS: readonly PanelLang[] = ["da", "en", "fa"];
export const PANEL_LANG_COOKIE = "kestro_panel_lang";
/** Each language in its own words, for the switch. */
export const PANEL_LANG_NAME: Record<PanelLang, string> = {
  da: "Dansk",
  en: "English",
  fa: "فارسی",
};

export const panelLang = (value: string | undefined): PanelLang =>
  value === "en" || value === "fa" ? value : "da";

/** English and Persian for one Danish key. */
export type Dict = Record<string, readonly [en: string, fa: string]>;
type Vars = Record<string, string | number>;

export const LOCALE: Record<PanelLang, string> = {
  da: "da-DK",
  en: "en-GB",
  fa: "fa-u-ca-gregory",
};

const PERSIAN_DIGITS = "۰۱۲۳۴۵۶۷۸۹";

export type T = {
  (key: string, vars?: Vars): string;
  /** One for one, the other for every other count: "1 dag", "3 dage". */
  n: (one: string, many: string, count: number, vars?: Vars) => string;
  lang: PanelLang;
  dir: "ltr" | "rtl";
  /** The staff app's own language for its labels (lib/staff-copy.ts), Persian included. */
  staff: PanelLang;
  /** Digits as the language writes them, in text the panel made itself. */
  d: (text: string | number) => string;
  /** A count or amount with the language's digits and grouping. */
  num: (value: number) => string;
  /** "18. dec.", "18 Dec", "۱۸ دسامبر". */
  date: (iso: string) => string;
  /** The same with the year. */
  dated: (iso: string) => string;
  /** "torsdag 18. december", "Thursday 18 December", "پنجشنبه ۱۸ دسامبر". */
  long: (iso: string) => string;
  /** The weekday's short name, capitalised where the language does. */
  day: (iso: string) => string;
  /** The weekday's full name: "Mandag", "Monday", "دوشنبه". */
  weekday: (iso: string) => string;
  /** "december 2026" for "2026-12". */
  month: (month: string) => string;
  /** Øre as money: "4.125,00 kr.", "DKK 4,125.00", "۴٬۱۲۵٫۰۰ کرون". */
  kr: (ore: number) => string;
  /**
   * A number as a form field shows it, for the reader to change: "37,5",
   * "37.5", "۳۷٫۵". The server reads all three (numberField).
   */
  input: (value: string | number) => string;
  /**
   * A shift type's name: the three the clock seeded (Tidlig, Dag, Sen) in the
   * language, a name the manager typed as typed.
   */
  typeName: (name: string) => string;
  /**
   * An office tablet's name: the one the panel suggests ("Kontoret") in the
   * language, a name the manager typed as typed.
   */
  deviceName: (name: string) => string;
  /** A list of names: "A, B og C", "A, B and C", "A، B و C". */
  list: (items: string[]) => string;
  /** Items side by side: "A, B", "A، B". */
  join: (items: string[]) => string;
};

/**
 * Marks a Danish key that is looked up later, in a table of labels, so the
 * gate's dictionary check finds it: k("Inde nu") is "Inde nu".
 */
export const k = <S extends string>(key: S): S => key;

const toDigits = (lang: PanelLang, text: string | number) =>
  lang === "fa"
    ? String(text).replace(/[0-9]/g, (digit) => PERSIAN_DIGITS[Number(digit)])
    : String(text);

/* The shift types createSchema seeds once (lib/staff-db.ts); their keys are
   in COMMON and PLANNER. */
const SEEDED_TYPES: Record<string, string> = {
  Tidlig: "Tidlig|vagttype",
  Dag: "Dag|vagttype",
  Sen: "Sen|vagttype",
};

const at = (iso: string) => new Date(`${iso.slice(0, 10)}T12:00:00Z`);

/*
 * A Latin name, email or username inside a Persian sentence is set apart
 * with the Unicode isolates (FSI … PDI), as ICU does for placeholders: the
 * name keeps its own direction and the commas, colons and brackets around it
 * stay where the Persian sentence put them. Digits and Persian words are left
 * in the sentence's flow, so a time range still reads from the right.
 */
const isolate = (lang: PanelLang, value: string) =>
  lang === "fa" && !value.includes("\u2068") && /[A-Za-z\u00C0-\u024F]/.test(value)
    ? `\u2068${value}\u2069`
    : value;
/* A value that already holds isolates is a list the translator composed
   (t.list, t.join): its Latin names are isolated one by one, and wrapping
   the whole list again made it one left-to-right block, so a Persian
   sentence read "Microsoft Authenticator، Google Authenticator" backwards
   (19 December 2026). */

function fill(lang: PanelLang, text: string, vars?: Vars) {
  if (!vars) return text;
  return text.replace(/\{(\w+)\}/g, (whole, name: string) => {
    const value = vars[name];
    if (value === undefined) return whole;
    return typeof value === "number" ? toDigits(lang, value) : isolate(lang, value);
  });
}

/** A translator for one language, over one or more tables. */
export function makeT(lang: PanelLang, ...dicts: Dict[]): T {
  const index = lang === "en" ? 0 : 1;
  /* "Pause|kolonne": one Danish word with two meanings gets a context after
     a bar, which Danish never shows. */
  const look = (key: string) => {
    const bar = key.indexOf("|");
    const danish = bar < 0 ? key : key.slice(0, bar);
    if (lang === "da") return danish;
    for (const dict of dicts) {
      const entry = dict[key];
      if (entry) return entry[index];
    }
    return danish;
  };
  const date = (iso: string, options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat(LOCALE[lang], { ...options, timeZone: "UTC" }).format(at(iso));
  const t = ((key: string, vars?: Vars) => fill(lang, look(key), vars)) as T;
  t.n = (one, many, count, vars) =>
    fill(lang, look(count === 1 ? one : many), { n: count, ...vars });
  t.lang = lang;
  t.dir = lang === "fa" ? "rtl" : "ltr";
  t.staff = lang;
  t.d = (text) => toDigits(lang, text);
  t.typeName = (name) => (SEEDED_TYPES[name] ? look(SEEDED_TYPES[name]) : name);
  t.deviceName = (name) => (name === "Kontoret" ? look("Kontoret|enhed") : name);
  t.input = (value) => {
    const text = String(value);
    if (lang === "da") return text.replace(".", ",");
    if (lang === "en") return text;
    return toDigits(lang, text).replace(".", "\u066B");
  };
  t.num = (value) => new Intl.NumberFormat(LOCALE[lang]).format(value);
  t.date = (iso) => date(iso, { day: "numeric", month: "short" });
  t.dated = (iso) => date(iso, { day: "numeric", month: "short", year: "numeric" });
  t.long = (iso) => date(iso, { weekday: "long", day: "numeric", month: "long" });
  t.day = (iso) => {
    const name = date(iso, { weekday: lang === "fa" ? "long" : "short" }).replace(/\.$/, "");
    return name.charAt(0).toLocaleUpperCase(LOCALE[lang]) + name.slice(1);
  };
  t.weekday = (iso) => {
    const name = date(iso, { weekday: "long" });
    return name.charAt(0).toLocaleUpperCase(LOCALE[lang]) + name.slice(1);
  };
  t.month = (month) => date(`${month}-15`, { month: "long", year: "numeric" });
  t.kr = (ore) =>
    lang === "fa"
      ? `${new Intl.NumberFormat("fa", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(ore / 100)} کرون`
      : new Intl.NumberFormat(LOCALE[lang], {
          style: "currency",
          currency: "DKK",
          minimumFractionDigits: 2,
        }).format(ore / 100);
  /* Persian by hand: ICU writes "A،‏ B، و C", with a comma before "و" that
     Persian does not use. */
  t.list = (items) => {
    if (lang !== "fa")
      return new Intl.ListFormat(LOCALE[lang], { style: "long", type: "conjunction" }).format(
        items,
      );
    const names = items.map((item) => isolate(lang, item));
    return names.length > 1
      ? `${names.slice(0, -1).join("، ")} و ${names.at(-1)}`
      : (names[0] ?? "");
  };
  t.join = (items) =>
    lang === "fa" ? items.map((item) => isolate(lang, item)).join("، ") : items.join(", ");
  return t;
}
