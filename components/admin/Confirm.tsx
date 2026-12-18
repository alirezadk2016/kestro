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
  tone = "plain",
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
  /**
   * How it looks (14 December 2026): "danger" for what deletes or ends
   * something, in red beside the plain buttons it used to look exactly
   * like; "quiet" for the same in a row where it must not outweigh the
   * everyday action next to it.
   */
  tone?: "plain" | "danger" | "quiet";
}) {
  const summary =
    tone === "quiet"
      ? "inline-flex min-h-11 cursor-pointer list-none items-center px-1 text-sm font-medium text-red-200 underline decoration-red-300/40 underline-offset-4 hover:text-red-100 [&::-webkit-details-marker]:hidden"
      : `${BUTTON} cursor-pointer list-none [&::-webkit-details-marker]:hidden ${tone === "danger" ? "border-red-400/40 text-red-100 hover:border-red-300/70 group-open:border-red-300" : "group-open:border-brand-300"}`;
  return (
    <details className="group" data-confirm={label}>
      <summary className={summary}>
        {label}
      </summary>
      <form
        method="post"
        action={action}
        className={`${CARD} mt-2 w-full max-w-sm space-y-3 p-4 text-start text-sm ${align === "right" ? "sm:ms-auto" : ""}`}
      >
        {Object.entries(fields).map(([name, value]) => (
          <input key={name} type="hidden" name={name} value={value} />
        ))}
        {note && <p className="leading-6 text-paper/80">{note}</p>}
        {children}
        {tick && (
          <label className="flex min-h-11 cursor-pointer items-start gap-3 leading-6">
            <input
              type="checkbox"
              name="confirm"
              value="on"
              required
              className={`check mt-0.5 ${tone === "plain" ? "" : "check-danger"}`}
            />
            <span>{tick}</span>
          </label>
        )}
        <button
          className={`${BUTTON} ${tone === "plain" ? "" : "border-red-400/40 text-red-100 hover:border-red-300/70"}`}
          data-confirm-submit
        >
          {submitLabel ?? label}
        </button>
      </form>
    </details>
  );
}
