"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import Logo from "@/components/Logo";
import { STAFF_COPY, type StaffLang } from "@/lib/staff-copy";
import LanguageSwitch from "./LanguageSwitch";
import { CARD } from "./look";
import { field, fieldLabel, post, primaryButton, quietButton } from "./ui";

/*
 * The login, and since 30 November 2026 the way back from a forgotten PIN:
 * the number or username, a code by email, a new PIN (lib/staff-db.ts,
 * staffRequestPinCode). Offered only where email can be sent.
 */
type Mode = "login" | "ask" | "code";

export default function StaffLogin({
  lang,
  expired = false,
  resetByEmail = false,
}: {
  lang: StaffLang;
  expired?: boolean;
  resetByEmail?: boolean;
}) {
  const t = STAFF_COPY[lang];
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(expired ? t.sessionExpired : null);
  const [mode, setMode] = useState<Mode>("login");
  const [who, setWho] = useState("");
  const [note, setNote] = useState<string | null>(null);
  /* An invitation's code (11 December 2026): the code is already in the
     email, so the number is asked on the code screen instead of before it,
     and no new code is sent, which would void the invitation's. */
  const [inviting, setInviting] = useState(false);

  const go = (next: Mode) => {
    setMode(next);
    setMessage(null);
    if (next !== "code") setInviting(false);
  };

  async function askForCode(identifier: string) {
    setBusy(true);
    setMessage(null);
    const { status } = await post("/api/medarbejder/glemt-pin", { op: "request", identifier });
    setBusy(false);
    if (status === 200) {
      setWho(identifier);
      setNote(t.forgotSent);
      setMode("code");
      return;
    }
    setMessage(
      status === 429
        ? t.forgotTooMany
        : status === 422
          ? t.loginIdentifier
          : status === 503
            ? t.unavailable
            : t.error,
    );
  }

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center px-4 py-10">
      <div className="flex items-center justify-between gap-4">
        <span className="inline-flex items-center gap-3 font-display text-xl font-extrabold tracking-tight">
          <Logo className="h-8 w-auto" idPrefix="staff-login" />
          Kestro
        </span>
        <LanguageSwitch lang={lang} label={t.language} />
      </div>
      {mode === "login" && (
        <div className={`${CARD} mt-8 p-5 sm:p-7`}>
          <h1 className="font-display text-2xl font-extrabold tracking-tight text-ink-900">
            {t.loginTitle}
          </h1>
          <p className="mt-2 text-sm leading-[1.6] text-ink-600">{t.loginLead}</p>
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
                defaultValue={who}
                onChange={(event) => setWho(event.currentTarget.value.trim())}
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
                pattern="[0-9۰-۹٠-٩]{6}"
                autoComplete="current-password"
                required
                minLength={6}
                maxLength={6}
                className={`${field} mt-1.5 tracking-[0.3em]`}
              />
            </div>
            {message && (
              <p role="alert" className="rounded-lg bg-ink-50 px-3 py-2.5 text-sm text-ink-900">
                {message}
              </p>
            )}
            <button type="submit" disabled={busy} className={`${primaryButton} w-full`}>
              {t.login}
            </button>
          </form>
          {resetByEmail && (
            <button
              type="button"
              onClick={() => go("ask")}
              className={`${quietButton} me-5 mt-3`}
              data-pin-forgot
            >
              {t.forgotLink}
            </button>
          )}
          {resetByEmail && (
            <button
              type="button"
              onClick={() => {
                setWho("");
                setNote(t.inviteLead);
                setInviting(true);
                setMode("code");
                setMessage(null);
              }}
              className={`${quietButton} mt-1`}
              data-pin-invite
            >
              {t.inviteLink}
            </button>
          )}
        </div>
      )}

      {mode === "ask" && (
        <div className={`${CARD} mt-8 p-5 sm:p-7`} data-pin-forgot-step="ask">
          <h1 className="font-display text-2xl font-extrabold tracking-tight text-ink-900">
            {t.forgotTitle}
          </h1>
          <p className="mt-2 text-sm leading-[1.6] text-ink-600">{t.forgotLead}</p>
          <form
            className="mt-6 space-y-4"
            onSubmit={(event) => {
              event.preventDefault();
              const form = new FormData(event.currentTarget);
              void askForCode(String(form.get("identifier") ?? "").trim());
            }}
          >
            <div>
              <label htmlFor="forgot-number" className={fieldLabel}>
                {t.number}
              </label>
              <input
                id="forgot-number"
                name="identifier"
                autoComplete="username"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                required
                maxLength={32}
                defaultValue={who}
                className={`${field} mt-1.5`}
              />
            </div>
            {message && (
              <p role="alert" className="rounded-lg bg-ink-50 px-3 py-2.5 text-sm text-ink-900">
                {message}
              </p>
            )}
            <button
              type="submit"
              disabled={busy}
              className={`${primaryButton} w-full`}
              data-pin-forgot-send
            >
              {t.forgotSend}
            </button>
          </form>
          <button type="button" onClick={() => go("login")} className={`${quietButton} mt-3`}>
            {t.forgotBack}
          </button>
        </div>
      )}

      {mode === "code" && (
        <div className={`${CARD} mt-8 p-5 sm:p-7`} data-pin-forgot-step="code">
          <h1 className="font-display text-2xl font-extrabold tracking-tight text-ink-900">
            {inviting ? t.inviteTitle : t.forgotTitle}
          </h1>
          <p aria-live="polite" className="mt-2 text-sm leading-[1.6] text-ink-700">
            {note}
          </p>
          <form
            className="mt-6 space-y-4"
            onSubmit={async (event) => {
              event.preventDefault();
              const form = new FormData(event.currentTarget);
              const pin = String(form.get("pin") ?? "");
              if (pin !== String(form.get("repeat") ?? "")) {
                setMessage(t.forgotMismatch);
                return;
              }
              setBusy(true);
              setMessage(null);
              const { status, data } = await post("/api/medarbejder/glemt-pin", {
                op: "reset",
                identifier: inviting ? String(form.get("identifier") ?? "").trim() : who,
                code: String(form.get("code") ?? "").trim(),
                pin,
              });
              setBusy(false);
              if (data.ok) return router.refresh();
              setMessage(
                status === 429
                  ? t.forgotTooMany
                  : data.reason === "weak"
                    ? t.pinWeak
                    : status === 401
                      ? t.forgotWrongCode
                      : status === 503
                        ? t.unavailable
                        : t.error,
              );
            }}
          >
            {inviting && (
              <div>
                <label htmlFor="invite-number" className={fieldLabel}>
                  {t.number}
                </label>
                <input
                  id="invite-number"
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
            )}
            <div>
              <label htmlFor="forgot-code" className={fieldLabel}>
                {t.forgotCode}
              </label>
              <input
                id="forgot-code"
                name="code"
                inputMode="numeric"
                pattern="[0-9۰-۹٠-٩]{6}"
                autoComplete="one-time-code"
                required
                minLength={6}
                maxLength={6}
                className={`${field} mt-1.5 tracking-[0.3em]`}
              />
            </div>
            <div>
              <label htmlFor="forgot-pin" className={fieldLabel}>
                {t.forgotNewPin}
              </label>
              <input
                id="forgot-pin"
                name="pin"
                type="password"
                inputMode="numeric"
                pattern="[0-9۰-۹٠-٩]{6}"
                autoComplete="new-password"
                required
                minLength={6}
                maxLength={6}
                className={`${field} mt-1.5 tracking-[0.3em]`}
              />
            </div>
            <div>
              <label htmlFor="forgot-repeat" className={fieldLabel}>
                {t.forgotRepeat}
              </label>
              <input
                id="forgot-repeat"
                name="repeat"
                type="password"
                inputMode="numeric"
                pattern="[0-9۰-۹٠-٩]{6}"
                autoComplete="new-password"
                required
                minLength={6}
                maxLength={6}
                className={`${field} mt-1.5 tracking-[0.3em]`}
              />
            </div>
            {message && (
              <p role="alert" className="rounded-lg bg-ink-50 px-3 py-2.5 text-sm text-ink-900">
                {message}
              </p>
            )}
            <button
              type="submit"
              disabled={busy}
              className={`${primaryButton} w-full`}
              data-pin-forgot-save
            >
              {t.forgotSave}
            </button>
          </form>
          <div className="mt-3 flex flex-wrap gap-x-4">
            {!inviting && (
              <button
                type="button"
                disabled={busy}
                onClick={() => void askForCode(who)}
                className={quietButton}
                data-pin-forgot-again
              >
                {t.forgotAgain}
              </button>
            )}
            <button type="button" onClick={() => go("login")} className={quietButton}>
              {t.forgotBack}
            </button>
          </div>
        </div>
      )}
    </main>
  );
}
