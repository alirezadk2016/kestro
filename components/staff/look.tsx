import type { ReactNode } from "react";

/*
 * The pieces a staff app's screens are built from (30 November 2026, after
 * the owner asked for the clock to look like the two planning apps they
 * showed, and then, the same day, called the first dark attempt amateur
 * next to them): a light grey page, white cards lifted by a soft shadow, a
 * date column beside each card, a thick stripe in the shift type's colour,
 * centred week headings, initials for a person, small line icons and an
 * empty state. Kestro's own blue; nothing of the other apps' branding.
 * Icons follow the site's mark language: 1.5 stroke, round caps.
 */

/** The surface every panel and card sits on: white, rounded, a soft shadow. */
export const CARD =
  "rounded-2xl bg-white shadow-[0_1px_2px_rgba(11,20,38,0.05),0_10px_28px_-16px_rgba(11,20,38,0.28)] ring-1 ring-ink-200/70";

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
    <span aria-hidden="true" className="flex w-12 flex-none flex-col items-center pt-2">
      <span className={`text-[13px] font-semibold ${today ? "text-brand-700" : "text-ink-900"}`}>
        {weekday}
      </span>
      <span
        className={`mt-0.5 grid h-9 w-9 place-items-center rounded-full font-display text-xl font-extrabold tabular-nums ${
          today ? "bg-brand-600 text-white" : "text-ink-900"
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
    <div className={`relative min-w-0 overflow-hidden ${CARD} py-3 ps-6 pe-4 ${className}`}>
      <span
        aria-hidden="true"
        className={`absolute inset-y-0 start-0 w-2.5 ${muted ? "bg-ink-300" : stripeClass(color)}`}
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
  tone = "light",
}: {
  name: string;
  size?: "sm" | "md" | "lg";
  me?: boolean;
  /** "dark" in the manager's panel, which keeps the site's dark look. */
  tone?: "light" | "dark";
}) {
  const letters = name
    .replace(/\./g, "")
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => part[0])
    .slice(0, 2)
    /* Persian letters join: a zero-width non-joiner keeps two initials two. */
    .join(/[\u0600-\u06ff]/.test(name) ? "\u200c" : "")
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
      } ${
        me
          ? "bg-brand-600 text-white"
          : tone === "dark"
            ? "bg-white/[0.1] text-paper"
            : "bg-brand-50 text-brand-800"
      }`}
    >
      {letters}
    </span>
  );
}

/** "Uge 49" and what the week spans, centred over the week's cards. */
export function WeekHeading({ title, sub }: { title: string; sub?: string }) {
  return (
    <p className="pb-1 pt-2 text-center">
      <span className="font-display text-[17px] font-extrabold tracking-tight text-ink-900">
        {title}
      </span>
      {sub && <span className="ms-2 text-sm font-medium tabular-nums text-ink-600">{sub}</span>}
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
  menu: <path d="M4.5 7h15M4.5 12h15M4.5 17h15" />,
  close: <path d="M6 6l12 12M18 6 6 18" />,
  logout: (
    <>
      <path d="M12 3.5v8" />
      <path d="M7.2 6.3a7.5 7.5 0 1 0 9.6 0" />
    </>
  ),
  chevron: <path d="m9 6 6 6-6 6" />,
  people: (
    <>
      <circle cx="9" cy="8.5" r="3" />
      <path d="M3.5 19c.8-3 2.8-4.5 5.5-4.5s4.7 1.5 5.5 4.5" />
      <circle cx="16.5" cy="9.5" r="2.5" />
      <path d="M15.5 14.6c2.3-.3 4.2 1.1 5 4.4" />
    </>
  ),
  search: (
    <>
      <circle cx="11" cy="11" r="6.5" />
      <path d="m16 16 4 4" />
    </>
  ),
  phone: (
    <path d="M6.6 4.5h2.6l1.4 3.6-1.9 1.3a10.5 10.5 0 0 0 5.9 5.9l1.3-1.9 3.6 1.4v2.6a1.6 1.6 0 0 1-1.7 1.6C11.4 18.5 5.5 12.6 5 6.2a1.6 1.6 0 0 1 1.6-1.7Z" />
  ),
  tool: (
    <>
      <path d="M14.5 5.2a4 4 0 0 0-5 5L4.8 14.9a1.8 1.8 0 0 0 2.5 2.5l4.7-4.7a4 4 0 0 0 5-5l-2.4 2.4-2.1-.4-.4-2.1Z" />
    </>
  ),
  clipboard: (
    <>
      <rect x="5.5" y="5" width="13" height="15.5" rx="2" />
      <path d="M9 5V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v1" />
      <path d="M9 11h6M9 15h4" />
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
      /* A chevron points the way the reading goes: mirrored right to left. The
         logout arrow leaves the page the same way in both. */
      className={`flex-none ${name === "chevron" ? "rtl:-scale-x-100" : ""} ${className}`}
    >
      {ICONS[name]}
    </svg>
  );
}

/** Nothing to show: an icon in a circle and one line, as a staff app says it. */
export function EmptyState({ icon, text }: { icon: IconName; text: string }) {
  return (
    <div className="flex flex-col items-center gap-4 px-4 py-10 text-center" data-empty>
      <span className="grid h-24 w-24 place-items-center rounded-full bg-brand-50 text-brand-600 ring-8 ring-brand-50/50">
        <Icon name={icon} className="h-11 w-11" />
      </span>
      <p className="max-w-[30ch] text-[15px] font-semibold text-ink-600">{text}</p>
    </div>
  );
}

/** A card with its title underlined in Kestro blue, or a flat one with a ruled title. */
export function Section({
  id,
  title,
  children,
  lead,
  flat = false,
}: {
  id: string;
  title: string;
  lead?: string;
  children: ReactNode;
  flat?: boolean;
}) {
  return (
    <section
      aria-labelledby={`${id}-title`}
      className={flat ? "min-w-0" : `${CARD} min-w-0 p-5 sm:p-6`}
    >
      {flat ? (
        <h2
          id={`${id}-title`}
          className="flex items-center gap-3 text-center font-display text-lg font-extrabold tracking-tight text-ink-900 before:h-px before:flex-1 before:bg-ink-300 after:h-px after:flex-1 after:bg-ink-300"
        >
          {title}
        </h2>
      ) : (
        <h2
          id={`${id}-title`}
          className="inline-block border-b-[3px] border-brand-600 pb-1 font-display text-lg font-extrabold tracking-tight text-ink-900"
        >
          {title}
        </h2>
      )}
      {lead && (
        <p className={`mt-2 text-sm leading-[1.6] text-ink-600 ${flat ? "text-center" : ""}`}>
          {lead}
        </p>
      )}
      <div className="mt-4">{children}</div>
    </section>
  );
}
