import type { ReactNode } from "react";

/*
 * The pieces a staff app's screens are built from (30 November 2026, after
 * the owner asked for the clock to look like the two planning apps they
 * showed): a date column beside each card, a stripe in the shift type's
 * colour, initials for a person, small line icons and an empty state. In
 * Kestro's own colours; nothing of the other apps' look but the patterns.
 * Icons follow the site's mark language: 1.5 stroke, round caps.
 */

/** The shift type's colour as the stripe down a card's left edge. */
export const STRIPE: Record<string, string> = {
  blue: "bg-sky-400",
  green: "bg-emerald-400",
  amber: "bg-amber-400",
  violet: "bg-violet-400",
  rose: "bg-rose-400",
  teal: "bg-teal-400",
};
export const stripeClass = (color: string | null | undefined) =>
  (color && STRIPE[color]) || "bg-brand-400";

/** "Man" over "30": the date column a shift list reads down. */
export function DateBadge({
  weekday,
  day,
  today = false,
}: {
  weekday: string;
  day: number;
  today?: boolean;
}) {
  return (
    <span aria-hidden="true" className="flex w-11 flex-none flex-col items-center pt-1">
      <span className={`text-xs ${today ? "font-semibold text-brand-200" : "text-paper/75"}`}>
        {weekday}
      </span>
      <span
        className={`mt-0.5 grid h-9 w-9 place-items-center rounded-full font-display text-lg font-extrabold tabular-nums ${
          today ? "bg-brand-600 text-white" : "text-paper"
        }`}
      >
        {day}
      </span>
    </span>
  );
}

/** A card with its type's stripe down the left edge. */
export function StripeCard({
  color,
  muted = false,
  children,
  className = "",
}: {
  color?: string | null;
  muted?: boolean;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`relative min-w-0 overflow-hidden rounded-xl bg-white/[0.05] py-2.5 pl-4 pr-3 shadow-[0_1px_0_rgba(255,255,255,0.04)_inset,0_6px_16px_-10px_rgba(0,0,0,0.6)] ring-1 ring-white/10 ${className}`}
    >
      <span
        aria-hidden="true"
        className={`absolute inset-y-0 left-0 w-1.5 ${muted ? "bg-white/20" : stripeClass(color)}`}
      />
      {children}
    </div>
  );
}

/** "MK": a person's initials in a circle. */
export function Initials({
  name,
  size = "md",
  me = false,
}: {
  name: string;
  size?: "sm" | "md" | "lg";
  me?: boolean;
}) {
  const letters = name
    .replace(/\./g, "")
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => part[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
  return (
    <span
      aria-hidden="true"
      className={`grid flex-none place-items-center rounded-full font-semibold ${
        size === "sm"
          ? "h-7 w-7 text-[11px]"
          : size === "lg"
            ? "h-14 w-14 text-lg"
            : "h-10 w-10 text-sm"
      } ${me ? "bg-brand-600 text-white" : "bg-white/[0.1] text-paper"}`}
    >
      {letters}
    </span>
  );
}

/** "Uge 49" and what the week spans: the header over a week's cards. */
export function WeekHeading({ title, sub }: { title: string; sub?: string }) {
  return (
    <p className="flex items-baseline justify-between gap-3 border-b border-white/10 pb-1.5">
      <span className="font-semibold text-paper">{title}</span>
      {sub && <span className="text-xs tabular-nums text-paper/75">{sub}</span>}
    </p>
  );
}

const ICONS = {
  swap: (
    <>
      <path d="M4 8h13l-3-3" />
      <path d="M20 16H7l3 3" />
    </>
  ),
  release: (
    <>
      <path d="M12 3v10" />
      <path d="M8 7l4-4 4 4" />
      <path d="M5 14v4a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-4" />
    </>
  ),
  info: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 11v5" />
      <path d="M12 7.5v.5" />
    </>
  ),
  download: (
    <>
      <path d="M12 4v11" />
      <path d="M7.5 10.5 12 15l4.5-4.5" />
      <path d="M5 19h14" />
    </>
  ),
  calendar: (
    <>
      <rect x="4" y="5" width="16" height="15" rx="2" />
      <path d="M4 10h16" />
      <path d="M9 3v4" />
      <path d="M15 3v4" />
    </>
  ),
  news: (
    <>
      <path d="M4 10v4a1 1 0 0 0 1 1h2l5 4V5L7 9H5a1 1 0 0 0-1 1Z" />
      <path d="M16 9a4 4 0 0 1 0 6" />
    </>
  ),
  lock: (
    <>
      <rect x="5" y="10.5" width="14" height="9.5" rx="2" />
      <path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5" />
    </>
  ),
  inbox: (
    <>
      <path d="M4 13 6.5 6h11L20 13v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1Z" />
      <path d="M4 13h4.5l1 2h5l1-2H20" />
    </>
  ),
  copy: (
    <>
      <rect x="8.5" y="8.5" width="11" height="11" rx="2" />
      <path d="M15.5 8.5V6a1.5 1.5 0 0 0-1.5-1.5H6A1.5 1.5 0 0 0 4.5 6v8A1.5 1.5 0 0 0 6 15.5h2.5" />
    </>
  ),
} as const;

export type IconName = keyof typeof ICONS;

export function Icon({ name, className = "h-5 w-5" }: { name: IconName; className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`flex-none ${className}`}
    >
      {ICONS[name]}
    </svg>
  );
}

/** Nothing to show: an icon in a circle and one line, as a staff app says it. */
export function EmptyState({ icon, text }: { icon: IconName; text: string }) {
  return (
    <div className="flex flex-col items-center gap-3 px-4 py-8 text-center" data-empty>
      <span className="grid h-14 w-14 place-items-center rounded-full bg-white/[0.06] text-brand-200">
        <Icon name={icon} className="h-7 w-7" />
      </span>
      <p className="max-w-[28ch] text-sm text-paper/85">{text}</p>
    </div>
  );
}
