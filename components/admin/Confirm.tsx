import type { ReactNode } from "react";

import { BUTTON, CARD } from "./tokens";

/*
 * An action that cannot be taken back asks once more (13 December 2026):
 * a new PIN, signing someone out everywhere, locking a month, deleting a
 * notice, removing a leader, cancelling approved leave. The button opens a
 * small panel that says what will happen, with a tick the form requires and
 * the server checks. A <details>, so it works without script, and Escape-free
 * on a phone: tapping the button again folds it.
 */
export default function Confirm({
  label,
  action,
  fields,
  tick,
  note,
  submitLabel,
  children,
  align = "left",
}: {
  label: string;
  action: string;
  fields: Record<string, string>;
  /** The sentence beside the tick; without one, the panel needs no tick. */
  tick?: string;
  note?: string;
  submitLabel?: string;
  /** More fields, such as a reason. */
  children?: ReactNode;
  align?: "left" | "right";
}) {
  return (
    <details className="group" data-confirm={label}>
      <summary
        className={`${BUTTON} cursor-pointer list-none group-open:border-brand-300 [&::-webkit-details-marker]:hidden`}
      >
        {label}
      </summary>
      <form
        method="post"
        action={action}
        className={`${CARD} mt-2 w-full max-w-sm space-y-3 p-4 text-left text-sm ${align === "right" ? "sm:ml-auto" : ""}`}
      >
        {Object.entries(fields).map(([name, value]) => (
          <input key={name} type="hidden" name={name} value={value} />
        ))}
        {note && <p className="leading-6 text-paper/80">{note}</p>}
        {children}
        {tick && (
          <label className="flex min-h-11 cursor-pointer items-start gap-3 leading-6">
            <input type="checkbox" name="confirm" value="on" required className="check mt-0.5" />
            <span>{tick}</span>
          </label>
        )}
        <button className={BUTTON} data-confirm-submit>
          {submitLabel ?? label}
        </button>
      </form>
    </details>
  );
}
