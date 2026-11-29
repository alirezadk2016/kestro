"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import Logo from "@/components/Logo";
import { STAFF_COPY, type StaffLang } from "@/lib/staff-copy";
import LanguageSwitch from "./LanguageSwitch";
import { field, fieldLabel, post, primaryButton } from "./ui";

export default function StaffLogin({
  lang,
  expired = false,
}: {
  lang: StaffLang;
  expired?: boolean;
}) {
  const t = STAFF_COPY[lang];
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(expired ? t.sessionExpired : null);

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center px-4 py-10">
      <div className="flex items-center justify-between gap-4">
        <span className="inline-flex items-center gap-3 font-display text-xl font-extrabold tracking-tight">
          <Logo className="h-8 w-auto" idPrefix="staff-login" />
          Kestro
        </span>
        <LanguageSwitch lang={lang} label={t.language} />
      </div>
      <div className="plate mt-8 p-5 sm:p-7">
        <h1 className="font-display text-2xl font-extrabold tracking-tight text-paper">
          {t.loginTitle}
        </h1>
        <p className="mt-2 text-sm leading-[1.6] text-paper/75">{t.loginLead}</p>
        <form
          className="mt-6 space-y-4"
          onSubmit={async (event) => {
            event.preventDefault();
            const form = new FormData(event.currentTarget);
            setBusy(true);
            setMessage(null);
            const { status, data } = await post("/api/medarbejder/login", {
              identifier: String(form.get("identifier") ?? "").trim(),
              pin: String(form.get("pin") ?? ""),
            });
            setBusy(false);
            if (data.ok) return router.refresh();
            setMessage(
              status === 429
                ? t.loginLocked
                : status === 503
                  ? t.unavailable
                  : status === 401
                    ? data.reason === "identifier"
                      ? t.loginIdentifier
                      : t.loginWrong
                    : t.error,
            );
          }}
        >
          <div>
            <label htmlFor="staff-number" className={fieldLabel}>
              {t.number}
            </label>
            {/* A number or a username, so the keyboard is the ordinary one:
                a numeric pad and a digits pattern kept every username out. */}
            <input
              id="staff-number"
              name="identifier"
              autoComplete="username"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              required
              maxLength={32}
              className={`${field} mt-1.5`}
            />
          </div>
          <div>
            <label htmlFor="staff-pin" className={fieldLabel}>
              {t.pin}
            </label>
            <input
              id="staff-pin"
              name="pin"
              type="password"
              inputMode="numeric"
              pattern="[0-9]{6}"
              autoComplete="current-password"
              required
              minLength={6}
              maxLength={6}
              className={`${field} mt-1.5 tracking-[0.3em]`}
            />
          </div>
          {message && (
            <p role="alert" className="rounded-lg bg-white/[0.06] px-3 py-2.5 text-sm text-paper">
              {message}
            </p>
          )}
          <button type="submit" disabled={busy} className={`${primaryButton} w-full`}>
            {t.login}
          </button>
        </form>
      </div>
    </main>
  );
}
