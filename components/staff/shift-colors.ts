/* A shift type's colour as a solid dot. Its own module, not ShiftPlanner.tsx:
   that one is a client component, and an object imported from a client
   module into the server's page arrives there as a reference, not the
   object, so every dot in the plan's legend and the type list rendered
   with the class "undefined" (round 5, 9 December 2026). */
export type PlannerColor = "blue" | "green" | "amber" | "violet" | "rose" | "teal";

export const SWATCH: Record<PlannerColor, string> = {
  blue: "bg-sky-300",
  green: "bg-emerald-300",
  amber: "bg-amber-300",
  violet: "bg-violet-300",
  rose: "bg-rose-300",
  teal: "bg-teal-300",
};
