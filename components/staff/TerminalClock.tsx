"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import Logo from "@/components/Logo";
import { ACTION_LABEL, KIND_LABEL, STAFF_COPY, type StaffLang } from "@/lib/staff-copy";
import {
  allowedActions,
  formatMinutes,
  type Deviation,
  type EventKind,
  type ReasonCode,
} from "@/lib/staff-time";
import LanguageSwitch from "./LanguageSwitch";
import { Initials } from "./look";
import { ReasonSheet } from "./StaffClock";
import { post, primaryButton, secondaryButton } from "./ui";

/*
 * The office tablet (28 November 2026).
 *
 * Name, PIN, action, done. The PIN lives in this component's state for one
 * person's turn and is cleared when the turn ends — on success, on "Back",
 * and after 30 seconds of nothing. The tablet never keeps a person signed
 * in: the next tap on a name starts from nothing.
 */
const clockFormat = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Europe/Copenhagen",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

type Person = { id: string; label: string };
type Step =
  | { kind: "pick" }
  | { kind: "pin"; person: Person }
  | {
      kind: "act";
      person: Person;
      name: string;
      state: "out" | "in" | "break";
      todayMinutes: number;
      /* Set when the server asked why: late, early or overtime. */
      ask?: { kind: EventKind; deviation: Deviation; minutes: number };
    }
  | { kind: "done"; title: string; thanks: string };

const IDLE_MS = 30_000;

export default function TerminalClock({
  lang,
  roster,
  serverNow,
}: {
  lang: StaffLang;
  roster: Person[];
  serverNow: string;
}) {
  const t = STAFF_COPY[lang];
  const offset = useMemo(() => Date.parse(serverNow) - Date.now(), [serverNow]);
  const [now, setNow] = useState(() => Date.parse(serverNow));
  const [step, setStep] = useState<Step>({ kind: "pick" });
  const [pin, setPin] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const idle = useRef<number | null>(null);

  const reset = useCallback(() => {
    setStep({ kind: "pick" });
    setPin("");
    setMessage(null);
    setBusy(false);
  }, []);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now() + offset), 1000);
    return () => window.clearInterval(timer);
  }, [offset]);

  /* Any turn that is left alone ends by itself, PIN and all. */
  useEffect(() => {
    if (idle.current) window.clearTimeout(idle.current);
    if (step.kind !== "pick") {
      idle.current = window.setTimeout(reset, step.kind === "done" ? 5000 : IDLE_MS);
    }
    return () => {
      if (idle.current) window.clearTimeout(idle.current);
    };
  }, [step, pin, reset]);

  async function check(person: Person, value: string) {
    setBusy(true);
    const { status, data } = await post("/api/medarbejder/terminal", {
      op: "check",
      staffId: person.id,
      pin: value,
    });
    setBusy(false);
    if (data.ok) {
      const view = data.view as {
        name: string;
        state: { state: "out" | "in" | "break" };
        todayMinutes: number;
      };
      setMessage(null);
      setStep({
        kind: "act",
        person,
        name: view.name,
        state: view.state.state,
        todayMinutes: view.todayMinutes,
      });
      return;
    }
    setPin("");
    setMessage(
      status === 429
        ? t.loginLocked
        : status === 401 && data.reason === "session"
          ? t.terminalNotSetUp
          : t.loginWrong,
    );
  }

  const [otherOpen, setOtherOpen] = useState(false);
  const [otherText, setOtherText] = useState("");

  async function act(kind: EventKind, reason?: { code: ReasonCode; text?: string }) {
    if (step.kind !== "act") return;
    setBusy(true);
    const { status, data } = await post("/api/medarbejder/terminal", {
      op: "stamp",
      staffId: step.person.id,
      pin,
      kind,
      reason,
    });
    setBusy(false);
    /* Asked why: the PIN is kept for the answer, and the tablet's own idle
       timer still sends it back to the names if nobody answers. */
    if (status === 422 && data.reason === "reason_required") {
      setOtherOpen(false);
      setOtherText("");
      setStep({
        ...step,
        ask: { kind, deviation: data.deviation as Deviation, minutes: Number(data.minutes) || 0 },
      });
      return;
    }
    if (status === 422 && data.reason === "reason_text") {
      setOtherOpen(true);
      return;
    }
    setPin("");
    setOtherOpen(false);
    setOtherText("");
    if (data.ok) {
      const at = typeof data.at === "string" ? clockFormat.format(new Date(data.at)) : "";
      setStep({
        kind: "done",
        /* "Stemplet ud kl. 16:02", with a tick and the name under it. It
           read "Pause startet. Tak. Registreret kl. 03:14." before: three
           sentences where the employee looks for one. */
        title: `${KIND_LABEL[lang][kind]} ${t.at} ${at}`,
        thanks: `${t.terminalThanks}${t.comma}${step.name.split(/\s+/)[0]}.`,
      });
      return;
    }
    setMessage(status === 409 ? t.notAllowed : t.error);
    setStep({ kind: "pick" });
  }

  function press(digit: string) {
    if (step.kind !== "pin" || busy) return;
    const value = (pin + digit).slice(0, 6);
    setPin(value);
    if (value.length === 6) void check(step.person, value);
  }

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-5xl flex-col px-4 py-5 sm:px-8">
      <header className="flex items-center justify-between gap-4">
        <span className="inline-flex items-center gap-3">
          <Logo className="h-9 w-auto" idPrefix="terminal" />
          <span className="font-display text-lg font-extrabold tracking-tight">
            {t.terminalTitle}
          </span>
        </span>
        <LanguageSwitch lang={lang} label={t.language} />
      </header>

      <p className="mt-6 text-center font-display text-6xl font-extrabold tabular-nums tracking-tight sm:text-7xl">
        {clockFormat.format(new Date(now))}
      </p>

      <div className="mt-8 flex-1">
        {step.kind === "pick" && (
          <section aria-labelledby="pick-title">
            <h1
              id="pick-title"
              className="text-center font-display text-2xl font-extrabold tracking-tight"
            >
              {t.terminalPick}
            </h1>
            {message && (
              <p
                role="alert"
                className="mx-auto mt-4 max-w-md rounded-lg bg-ink-50 px-4 py-3 text-center text-ink-900"
              >
                {message}
              </p>
            )}
            {roster.length ? (
              <ul className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                {roster.map((person) => (
                  <li key={person.id}>
                    <button
                      type="button"
                      data-terminal-person={person.id}
                      onClick={() => {
                        setMessage(null);
                        setPin("");
                        setStep({ kind: "pin", person });
                      }}
                      className="rounded-2xl bg-white shadow-[0_1px_2px_rgba(11,20,38,0.05),0_10px_28px_-16px_rgba(11,20,38,0.28)] ring-1 ring-ink-200/70 flex min-h-[112px] w-full flex-col items-center justify-center gap-2 px-3 py-3 text-center text-lg font-semibold text-ink-900 transition hover:ring-2 hover:ring-brand-500 motion-safe:active:scale-[0.98]"
                    >
                      <Initials name={person.label} size="lg" />
                      <span className="min-w-0 break-words" data-terminal-name>
                        {person.label}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-6 text-center text-ink-600">{t.terminalEmpty}</p>
            )}
          </section>
        )}

        {step.kind === "pin" && (
          <section aria-labelledby="pin-title" className="mx-auto max-w-sm text-center">
            <span className="flex justify-center">
              <Initials name={step.person.label} size="lg" me />
            </span>
            <h1 id="pin-title" className="mt-3 font-display text-2xl font-extrabold tracking-tight">
              {step.person.label}
            </h1>
            <p className="mt-1 text-ink-600">{t.terminalPin}</p>
            <p
              aria-live="polite"
              className="mt-5 flex justify-center gap-3"
              data-pin-length={pin.length}
            >
              {Array.from({ length: 6 }, (_, index) => (
                <span
                  key={index}
                  aria-hidden="true"
                  className={`h-4 w-4 rounded-full ${index < pin.length ? "bg-paper" : "bg-ink-200"}`}
                />
              ))}
              <span className="sr-only">{pin.length} / 6</span>
            </p>
            {message && (
              <p role="alert" className="mt-4 rounded-lg bg-ink-50 px-4 py-3 text-ink-900">
                {message}
              </p>
            )}
            <div className="mt-6 grid grid-cols-3 gap-3">
              {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((digit) => (
                <button
                  key={digit}
                  type="button"
                  data-pin-digit={digit}
                  disabled={busy}
                  onClick={() => press(digit)}
                  className="rounded-2xl bg-white shadow-[0_1px_2px_rgba(11,20,38,0.05),0_10px_28px_-16px_rgba(11,20,38,0.28)] ring-1 ring-ink-200/70 min-h-[72px] text-2xl font-bold tabular-nums text-ink-900 transition hover:bg-brand-50 motion-safe:active:scale-[0.97]"
                >
                  {digit}
                </button>
              ))}
              <button
                type="button"
                onClick={reset}
                className="min-h-[72px] rounded-xl text-base font-semibold text-ink-700 hover:text-ink-900"
              >
                {t.terminalBack}
              </button>
              <button
                type="button"
                data-pin-digit="0"
                disabled={busy}
                onClick={() => press("0")}
                className="rounded-2xl bg-white shadow-[0_1px_2px_rgba(11,20,38,0.05),0_10px_28px_-16px_rgba(11,20,38,0.28)] ring-1 ring-ink-200/70 min-h-[72px] text-2xl font-bold tabular-nums text-ink-900 transition hover:bg-brand-50 motion-safe:active:scale-[0.97]"
              >
                0
              </button>
              <button
                type="button"
                onClick={() => setPin((value) => value.slice(0, -1))}
                className="min-h-[72px] rounded-xl text-base font-semibold text-ink-700 hover:text-ink-900"
              >
                {t.terminalClear}
              </button>
            </div>
          </section>
        )}

        {step.kind === "act" && (
          <section aria-labelledby="act-title" className="mx-auto max-w-md text-center">
            <span className="flex justify-center">
              <Initials name={step.name} size="lg" me />
            </span>
            <h1 id="act-title" className="mt-3 font-display text-3xl font-extrabold tracking-tight">
              {t.terminalHello}, {step.name.split(/\s+/)[0]}
            </h1>
            <p className="mt-2 text-ink-600">
              {step.state === "out" ? t.statusOut : step.state === "in" ? t.stateIn : t.stateBreak}
              {". "}
              {t.terminalTodaySoFar}: {formatMinutes(step.todayMinutes)}
            </p>
            {step.ask ? (
              <div className="mt-8 text-start">
                <ReasonSheet
                  lang={lang}
                  ask={step.ask}
                  busy={busy}
                  otherOpen={otherOpen}
                  otherText={otherText}
                  onOther={() => setOtherOpen(true)}
                  onOtherText={setOtherText}
                  onChoose={(code) =>
                    step.ask &&
                    act(step.ask.kind, code === "other" ? { code, text: otherText } : { code })
                  }
                  onBack={() => setStep({ ...step, ask: undefined })}
                />
              </div>
            ) : (
              <div className="mt-8 grid gap-3">
                {allowedActions(step.state).map((kind, index) => (
                  <button
                    key={kind}
                    type="button"
                    data-terminal-stamp={kind}
                    disabled={busy}
                    onClick={() => act(kind)}
                    className={`${index === 0 ? primaryButton : secondaryButton} min-h-[72px] w-full text-xl`}
                  >
                    {ACTION_LABEL[lang][kind]}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={reset}
                  className="min-h-[52px] text-base font-semibold text-ink-700 hover:text-ink-900"
                >
                  {t.terminalBack}
                </button>
              </div>
            )}
          </section>
        )}

        {step.kind === "done" && (
          <section aria-live="polite" className="mx-auto max-w-md text-center" data-terminal-done>
            <span
              aria-hidden="true"
              className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-emerald-50 text-emerald-700"
            >
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth={2}
                strokeLinecap="round"
                strokeLinejoin="round"
                className="h-8 w-8"
              >
                <path d="M5 12.5l4.5 4.5L19 7.5" />
              </svg>
            </span>
            <p className="mt-5 font-display text-3xl font-extrabold tracking-tight">{step.title}</p>
            <p className="mt-2 text-lg text-ink-700">{step.thanks}</p>
            <p className="mt-1 text-sm text-ink-600">{t.terminalReturn}</p>
            <button type="button" onClick={reset} className={`${secondaryButton} mt-8`}>
              {t.terminalBack}
            </button>
          </section>
        )}
      </div>
    </main>
  );
}
