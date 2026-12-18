import { SWATCH } from "@/components/staff/shift-colors";
import { k, type T } from "@/lib/panel-i18n";
import { type BoardRow } from "@/lib/staff-db";
import { type PlanWarning } from "@/lib/staff-time";

export type Query = Record<string, string | string[] | undefined>;
export const scalar = (value: Query[string]) => (typeof value === "string" ? value : "");

export const STATE: Record<BoardRow["state"]["state"], { label: string; dot: string }> = {
  in: { label: k("Inde"), dot: "bg-emerald-400" },
  break: { label: k("Pause"), dot: "bg-amber-400" },
  out: { label: k("Ude"), dot: "bg-white/40" },
};
export const VIEWS = [
  ["personale", k("Personale")],
  ["vagtplan", k("Vagtplan")],
  ["fravaer", k("Anmodninger")],
  ["beskeder", k("Beskeder")],
  ["ledere", k("Ledere")],
  ["afdelinger", k("Afdelinger")],
  /* The reminders live here with the office tablet (13 December 2026):
     under "Stempelure" alone nobody looked for them. */
  ["stempelure", k("Påmindelser og ure")],
  ["eksport", k("Løn-eksport")],
] as const;
/* Two parts (11 December 2026, the owner: "two sections, admin and the
   employees"): the people and their days, used daily, and the set-up and
   payroll, used now and then. */
export const VIEW_PARTS = [
  { label: k("Daglig drift"), views: ["personale", "vagtplan", "fravaer", "beskeder"] },
  { label: k("Administration"), views: ["ledere", "afdelinger", "stempelure", "eksport"] },
] as const;
export const WARNING_TEXT: Record<PlanWarning, string> = {
  leave: k("Har fravær"),
  asked_leave: k("Har bedt om fri"),
  unavailable: k("Ligger i en tid, der ikke passer"),
  rest: k("Under 11 timers hvile"),
  seventh: k("7. dag i træk"),
};
export const SWAP_STATUS: Record<string, string> = {
  offered: k("Venter på kollegaen"),
  accepted: k("Venter på dig"),
  approved: k("Godkendt"),
  rejected: k("Afvist"),
  declined: k("Kollegaen sagde nej"),
  cancelled: k("Trukket tilbage"),
  expired: k("Udløbet"),
};
export const COLOR_NAME: Record<keyof typeof SWATCH, string> = {
  blue: k("Blå"),
  green: k("Grøn"),
  amber: k("Gul"),
  violet: k("Lilla"),
  rose: k("Rød"),
  teal: k("Turkis"),
};
/** "08:00" as "08", "07:30" as it is. */
export const hm = (time: string) => (time.endsWith(":00") ? time.slice(0, 2) : time);
/** A short list of names, the rest counted, in the panel's language. */
export const names = (t: T, people: { name: string }[], max = 4) =>
  people.length
    ? `${t.join(people.slice(0, max).map((person) => person.name))}${
        people.length > max ? ` ${t("og {n} mere", { n: people.length - max })}` : ""
      }`
    : t("Ingen");
export type View = (typeof VIEWS)[number][0];

export const initials = (name: string) => {
  const words = name.trim().split(/\s+/);
  return (
    (words[0]?.[0] ?? "?") + (words.length > 1 ? (words.at(-1)?.[0] ?? "") : "")
  ).toLocaleUpperCase("da-DK");
};
