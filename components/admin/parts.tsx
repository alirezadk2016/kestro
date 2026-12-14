import type { ReactElement, ReactNode } from "react";

import { EYEBROW, FIGURE, HAIRLINE, PAGE_TITLE } from "@/components/admin/tokens";
import { decimal, flag } from "@/lib/format";
import type { Breakdown } from "@/lib/db";

export function AdminPageHeader({
  eyebrow,
  title,
  description,
  actions,
  compactMobile = false,
}: {
  eyebrow: string;
  title: string;
  description?: string;
  actions?: ReactNode;
  /** For short overview titles whose description is repeated by the work below. */
  compactMobile?: boolean;
}) {
  return (
    <header
      className={`flex flex-wrap items-end justify-between ${compactMobile ? "gap-x-4 gap-y-3 sm:gap-x-8 sm:gap-y-5" : "gap-x-8 gap-y-5"}`}
    >
      {/* The eyebrow is accepted and not shown: "Kestro · arbejdsrum" above
          every title repeated what the sidebar already says. */}
      <div className="min-w-0" data-section={eyebrow}>
        <h1 className={PAGE_TITLE}>{title}</h1>
        {description && (
          <p
            /* On a phone the title says enough; the line returns from sm. */
            className="mt-2 hidden max-w-2xl text-sm leading-6 text-paper/75 sm:block"
          >
            {description}
          </p>
        )}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}

export function EmptyState({
  title,
  description,
  action,
  Icon,
  headingLevel = 2,
}: {
  title: string;
  description: string;
  action?: ReactNode;
  Icon?: (props: { className?: string }) => ReactElement;
  headingLevel?: 2 | 3;
}) {
  const Heading = headingLevel === 3 ? "h3" : "h2";
  return (
    <div className="rounded-lg bg-[var(--admin-inset)] px-5 py-8 sm:px-6">
      {Icon && <Icon className="mb-4 h-6 w-6 text-brand-200" />}
      <Heading className="text-base font-semibold text-paper">{title}</Heading>
      <p className="mt-2 max-w-xl text-sm leading-6 text-paper/70">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

/**
 * The panel's shared furniture.
 *
 * One definition of a card, a section heading, a figure and a ranked list, so
 * two pages cannot drift into two slightly different versions of the same
 * thing — which is the specific way an interface built a screen at a time ends
 * up looking assembled rather than designed.
 */

export function SectionHead({
  title,
  note,
  aside,
}: {
  title: string;
  note?: string;
  aside?: React.ReactNode;
}) {
  return (
    <div
      className={`flex flex-wrap items-end justify-between gap-x-6 gap-y-3 border-b pb-4 ${HAIRLINE}`}
    >
      <div>
        {/* A rule under every section heading, so the page has a structure the
            eye can follow at a glance instead of an even stack of blocks. */}
        <h2 className="font-display text-[1.0625rem] font-bold tracking-tight">{title}</h2>
        {note && <p className="mt-1.5 max-w-2xl text-sm leading-[1.6] text-paper/65">{note}</p>}
      </div>
      {aside}
    </div>
  );
}

/**
 * One figure.
 *
 * The hairline above it is the only ornament, and it earns its place: five of
 * these in a row on one flat surface read as a paragraph of numbers, and a
 * single line at the top of each turns them back into five separate things
 * without adding a box around every one.
 */
export function Figure({
  label,
  value,
  note,
  Icon,
  className = "",
}: {
  label: string;
  value: string;
  note?: string;
  Icon?: (props: { className?: string }) => ReactElement;
  className?: string;
}) {
  return (
    <div className={`relative bg-[var(--admin-panel)] p-5 ${className}`}>
      <div className={`flex items-center gap-2 ${EYEBROW}`}>
        {Icon && <Icon className="h-4 w-4 flex-none text-paper/65" />}
        {label}
      </div>
      <p className={`mt-3.5 text-[2rem] leading-none ${FIGURE}`}>{value}</p>
      {note && <p className="mt-2 text-[13px] leading-[1.45] text-paper/65">{note}</p>}
    </div>
  );
}

/**
 * A ranked breakdown, as bars behind the rows.
 *
 * Sorted descending with the value written on every row, because the ranking
 * is the whole insight and a bar whose only label is its own length cannot be
 * read by anyone who cannot see it. The bar is decoration over text that
 * already says everything — which is why it is hidden from the accessibility
 * tree rather than given a label of its own.
 */
export function Ranked({
  title,
  rows,
  Icon,
  empty,
  withFlags = false,
  totalVisits,
}: {
  title: string;
  rows: (Breakdown & { code?: string })[];
  Icon?: (props: { className?: string }) => ReactElement;
  empty: string;
  withFlags?: boolean;
  totalVisits?: number;
}) {
  const peak = Math.max(...rows.map((row) => row.visits), 1);
  const total = totalVisits ?? rows.reduce((sum, row) => sum + row.visits, 0);

  return (
    <div className="bg-[var(--admin-panel)] p-5">
      <h3 className={`flex items-center gap-2 ${EYEBROW}`}>
        {Icon && <Icon className="h-4 w-4 flex-none text-paper/65" />}
        {title}
      </h3>

      {rows.length === 0 ? (
        <p className="mt-4 text-sm leading-[1.6] text-paper/65">{empty}</p>
      ) : (
        <ul className="mt-4 space-y-0.5">
          {rows.map((row) => (
            <li
              key={row.name}
              className="relative flex items-baseline justify-between gap-3 py-2 pl-2.5 pr-2"
            >
              {/* The bar sits behind the row with a lit left edge, so the
                  ranking is readable as a shape and the label is not printed
                  on top of a hard boundary. */}
              <span
                aria-hidden="true"
                style={{ width: `${(row.visits / peak) * 100}%` }}
                className="absolute inset-y-0 left-0 border-l-2 border-brand-400/60 bg-brand-500/[0.13]"
              />
              <span className="relative min-w-0 truncate text-sm text-paper/85">
                {withFlags && row.code && <span aria-hidden="true">{flag(row.code)} </span>}
                {row.name}
              </span>
              <span className="relative flex-none tabular-nums text-sm text-paper/70">
                {decimal(row.visits)}
                <span className="ml-2 text-xs text-paper/65">
                  {total > 0 ? `${Math.round((row.visits / total) * 100)} %` : ""}
                </span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

const ADMIN_TZ = "Europe/Copenhagen";
const yearIn = (date: Date) =>
  new Intl.DateTimeFormat("da-DK", { year: "numeric", timeZone: ADMIN_TZ }).format(date);

/**
 * The time of day with a colon, "07:30", in Copenhagen time (14 December
 * 2026). The Danish locale writes "07.30" and the staff pages "07:30", so
 * one panel showed both side by side.
 */
export const clockOf = (iso: string) =>
  new Intl.DateTimeFormat("da-DK", {
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    timeZone: ADMIN_TZ,
  })
    .format(new Date(iso))
    .replace(".", ":");

/** "14. dec. 2026 kl. 10:30", or with the month written out. */
export const longWhen = (iso: string, style: "long" | "medium" = "medium") =>
  `${new Date(iso).toLocaleDateString("da-DK", { dateStyle: style, timeZone: ADMIN_TZ })} kl. ${clockOf(iso)}`;

/**
 * A list's date: "14. dec. 10:30" this year, "3. nov. 2025" before it. A
 * date without a year read as this year's on a message from the last one.
 */
export const shortWhen = (iso: string) => {
  const date = new Date(iso);
  if (yearIn(date) !== yearIn(new Date()))
    return date.toLocaleDateString("da-DK", {
      day: "numeric",
      month: "short",
      year: "numeric",
      timeZone: ADMIN_TZ,
    });
  return `${date.toLocaleDateString("da-DK", { day: "numeric", month: "short", timeZone: ADMIN_TZ })} ${clockOf(iso)}`;
};
