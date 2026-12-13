import { SWATCH } from "@/components/staff/shift-colors";
import { shortDate } from "@/lib/staff-copy";
import { type BoardRow } from "@/lib/staff-db";
import { type PlanWarning } from "@/lib/staff-time";

export type Query = Record<string, string | string[] | undefined>;
export const scalar = (value: Query[string]) => (typeof value === "string" ? value : "");

export const STATE: Record<BoardRow["state"]["state"], { label: string; dot: string }> = {
  in: { label: "Inde", dot: "bg-emerald-400" },
  break: { label: "Pause", dot: "bg-amber-400" },
  out: { label: "Ude", dot: "bg-white/40" },
};
export const VIEWS = [
  ["personale", "Personale"],
  ["vagtplan", "Vagtplan"],
  ["fravaer", "Anmodninger"],
  ["beskeder", "Beskeder"],
  ["ledere", "Ledere"],
  ["afdelinger", "Afdelinger"],
  /* The reminders live here with the office tablet (13 December 2026):
     under "Stempelure" alone nobody looked for them. */
  ["stempelure", "Påmindelser og ure"],
  ["eksport", "Løn-eksport"],
] as const;
/* Two parts (11 December 2026, the owner: "two sections, admin and the
   employees"): the people and their days, used daily, and the set-up and
   payroll, used now and then. */
export const VIEW_PARTS = [
  { label: "Daglig drift", views: ["personale", "vagtplan", "fravaer", "beskeder"] },
  { label: "Administration", views: ["ledere", "afdelinger", "stempelure", "eksport"] },
] as const;
export const DAY_SHORT = ["søn", "man", "tir", "ons", "tor", "fre", "lør"];
export const WARNING_TEXT: Record<PlanWarning, string> = {
  leave: "Har fravær",
  asked_leave: "Har bedt om fri",
  unavailable: "Ligger i en tid, der ikke passer",
  rest: "Under 11 timers hvile",
  seventh: "7. dag i træk",
};
export const SWAP_STATUS: Record<string, string> = {
  offered: "Venter på kollegaen",
  accepted: "Venter på dig",
  approved: "Godkendt",
  rejected: "Afvist",
  declined: "Kollegaen sagde nej",
  cancelled: "Trukket tilbage",
  expired: "Udløbet",
};
export const COLOR_NAME: Record<keyof typeof SWATCH, string> = {
  blue: "Blå",
  green: "Grøn",
  amber: "Gul",
  violet: "Lilla",
  rose: "Rød",
  teal: "Turkis",
};
/** "08:00" as "08", "07:30" as it is. */
export const hm = (time: string) => (time.endsWith(":00") ? time.slice(0, 2) : time);
export const dated = (date: string) => `${shortDate(date, "da")} ${date.slice(0, 4)}`;
export const upperFirst = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
export const names = (people: { name: string }[], max = 4) =>
  people.length
    ? `${people
        .slice(0, max)
        .map((person) => person.name)
        .join(", ")}${people.length > max ? ` og ${people.length - max} mere` : ""}`
    : "Ingen";
export type View = (typeof VIEWS)[number][0];

export const initials = (name: string) => {
  const words = name.trim().split(/\s+/);
  return (
    (words[0]?.[0] ?? "?") + (words.length > 1 ? (words.at(-1)?.[0] ?? "") : "")
  ).toLocaleUpperCase("da-DK");
};
