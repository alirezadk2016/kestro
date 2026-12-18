"use client";

import { useState } from "react";

/*
 * A password field with a "Vis" button (14 December 2026): a password typed
 * on a phone could not be checked before it was sent, and the fifth wrong
 * guess locks the account for fifteen minutes. The button is type="button"
 * so it never submits, and without JavaScript the field is a plain one.
 */
export default function PasswordField({
  id,
  name,
  label,
  autoComplete,
  autoFocus = false,
  minLength,
  hint,
  words = { show: "Vis", hide: "Skjul", what: "adgangskoden" },
}: {
  id: string;
  name: string;
  label: string;
  autoComplete: string;
  autoFocus?: boolean;
  minLength?: number;
  hint?: string;
  /** The button's words in the panel's language (passwordWords). */
  words?: { show: string; hide: string; what: string };
}) {
  const [shown, setShown] = useState(false);
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-paper/80">
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          name={name}
          type={shown ? "text" : "password"}
          required
          minLength={minLength}
          maxLength={200}
          autoComplete={autoComplete}
          autoFocus={autoFocus}
          spellCheck={false}
          autoCapitalize="off"
          aria-describedby={hint ? `${id}-hint` : undefined}
          className="min-h-12 w-full rounded-lg border border-[#64748b] bg-[#0e1726] py-3 pe-20 ps-4 text-base text-paper transition-colors focus:border-brand-300 focus:outline-none focus:ring-2 focus:ring-brand-400/40"
        />
        <button
          type="button"
          onClick={() => setShown((value) => !value)}
          aria-pressed={shown}
          aria-controls={id}
          className="absolute inset-y-1 end-1 inline-flex min-w-16 items-center justify-center rounded-md px-3 text-sm font-medium text-brand-200 hover:text-paper focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-300"
        >
          {shown ? words.hide : words.show}
          <span className="sr-only"> {words.what}</span>
        </button>
      </div>
      {hint && (
        <p id={`${id}-hint`} className="mt-1.5 text-[13px] leading-5 text-paper/70">
          {hint}
        </p>
      )}
    </div>
  );
}
