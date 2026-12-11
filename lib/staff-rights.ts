/*
 * A leader's rights (11 December 2026, the owner: a leader is added beside
 * the employees, and the panel gives each one the rights they should have).
 * A leader is an employee who leads one or more departments; these say what
 * they may do there. Pay, the panel and a leader's own requests are never
 * among them.
 *
 * Plain data, no server code: the panel's form, the employee's screen and
 * lib/staff-db.ts all read the same list.
 */

export const LEADER_RIGHTS = [
  "absence",
  "corrections",
  "reports",
  "plan",
  "news",
  "hours",
] as const;
export type LeaderRight = (typeof LEADER_RIGHTS)[number];
export type LeaderRights = Record<LeaderRight, boolean>;

/** What a leader named before rights existed could do, and what a new one starts with. */
export const DEFAULT_RIGHTS: LeaderRights = {
  absence: true,
  corrections: true,
  reports: true,
  plan: false,
  news: false,
  hours: false,
};

/** The panel's words: a label and one line on what it allows. */
export const RIGHT_COPY: Record<LeaderRight, { label: string; detail: string }> = {
  absence: {
    label: "Godkende fravær og ferie",
    detail: "Svarer ja eller nej, når nogen i afdelingen beder om fri.",
  },
  corrections: {
    label: "Godkende rettelser af tider",
    detail: "Svarer på en glemt stempling eller en forkert tid.",
  },
  reports: {
    label: "Svare på mangler og fejl",
    detail: "Tager og lukker det, afdelingen melder mangler eller er i stykker.",
  },
  plan: {
    label: "Lægge vagter",
    detail: "Planlægger afdelingens kommende vagter og sender dem til medarbejderne.",
  },
  news: {
    label: "Skrive nyt til afdelingen",
    detail: "Sender en besked til alle i afdelingen, som Firmanyt.",
  },
  hours: {
    label: "Se afdelingens timer",
    detail: "Ser ugens og månedens arbejdstimer for hver medarbejder, aldrig løn.",
  },
};

/** Rights as the database or a form gave them, every key a boolean. */
export function rightsFrom(value: Partial<Record<LeaderRight, unknown>> | null): LeaderRights {
  if (!value) return { ...DEFAULT_RIGHTS };
  return Object.fromEntries(
    LEADER_RIGHTS.map((right) => [right, value[right] === true || value[right] === "t"]),
  ) as LeaderRights;
}
