"use client";

import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";

import { STAFF_COPY, type StaffLang } from "@/lib/staff-copy";

import type { PlanTools } from "./StaffClock";
import { field, fieldLabel, post, primaryButton, quietButton, smallButton } from "./ui";

/*
 * The employee's side of the plan beyond reading it (29 November 2026): the
 * notice that it changed, the shifts as a calendar file, colleagues' offers
 * to answer, the employee's own swaps, a day they cannot work, and offering a
 * shift. The owner's rule: no swap happens without the manager, so every
 * yes here is a step towards the manager's decision, and the screen says so.
 */

type Problem = keyof (typeof STAFF_COPY)["da"]["swapProblem"];

function useAction(lang: StaffLang) {
  const router = useRouter();
  const t = STAFF_COPY[lang];
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const run = async (body: Record<string, unknown>): Promise<boolean> => {
    setBusy(true);
    setProblem(null);
    const { status, data } = await post("/api/medarbejder/plan", body);
    setBusy(false);
    if (status === 401) {
      window.location.reload();
      return false;
    }
    if (status !== 200) {
      const reason = String(data.reason ?? "");
      setProblem(reason in t.swapProblem ? t.swapProblem[reason as Problem] : t.swapProblem.error);
      return false;
    }
    router.refresh();
    return true;
  };
  return { busy, problem, run };
}

/** The notices above the plan: changed, offers to answer, the employee's swaps, the calendar. */
export function PlanNotices({ lang, tools }: { lang: StaffLang; tools: PlanTools }) {
  const t = STAFF_COPY[lang];
  const { busy, problem, run } = useAction(lang);
  const fill = (text: string, values: Record<string, string>) =>
    Object.entries(values).reduce((out, [key, value]) => out.replace(`{${key}}`, value), text);

  return (
    <>
      {tools.changed && (
        <section
          aria-labelledby="plan-changed-title"
          className="rounded-xl border border-brand-400/40 bg-brand-500/15 p-4"
          data-plan-changed
        >
          <h2 id="plan-changed-title" className="font-semibold text-paper">
            {t.planChanged}
          </h2>
          <p className="mt-1 text-sm text-paper/85">
            {tools.changed}. {t.planChangedLead}
          </p>
        </section>
      )}

      {tools.offers.length > 0 && (
        <section aria-labelledby="offers-title" className="plate min-w-0 p-5" data-swap-offers>
          <h2 id="offers-title" className="font-semibold text-paper">
            {t.offersTitle}
          </h2>
          <ul className="mt-3 space-y-3">
            {tools.offers.map((offer) => (
              <li
                key={offer.id}
                className="rounded-lg bg-white/[0.04] p-3"
                data-swap-offer={offer.id}
              >
                <p className="text-sm text-paper">
                  {fill(t.offerText, { name: offer.name, shift: offer.shift })}
                  {offer.back ? ` ${fill(t.offerBack, { shift: offer.back })}` : ""}.
                </p>
                {offer.note && <p className="mt-1 text-sm text-paper/75">“{offer.note}”</p>}
                <div className="mt-3 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    className={smallButton}
                    onClick={() => run({ op: "answer", id: offer.id, accept: true })}
                    data-swap-yes
                  >
                    {t.offerYes}
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    className={smallButton}
                    onClick={() => run({ op: "answer", id: offer.id, accept: false })}
                    data-swap-no
                  >
                    {t.offerNo}
                  </button>
                </div>
              </li>
            ))}
          </ul>
          {problem && (
            <p role="alert" className="mt-3 text-sm text-amber-200">
              {problem}
            </p>
          )}
        </section>
      )}

      {tools.unavailableLabels.length > 0 && (
        <section
          aria-labelledby="unavailable-title"
          className="plate min-w-0 p-5"
          data-unavailable-days
        >
          <h2 id="unavailable-title" className="font-semibold text-paper">
            {t.unavailableTitle}
          </h2>
          <p className="mt-1 text-sm text-paper/85">
            {new Intl.ListFormat(lang === "da" ? "da" : "en", { type: "conjunction" }).format(
              tools.unavailableLabels,
            )}
            .
          </p>
          <p className="mt-1 text-xs text-paper/75">{t.unavailableLead}</p>
        </section>
      )}

      {tools.mine.length > 0 && (
        <section aria-labelledby="my-swaps-title" className="plate min-w-0 p-5" data-my-swaps>
          <h2 id="my-swaps-title" className="font-semibold text-paper">
            {t.mySwapsTitle}
          </h2>
          <ul className="mt-2 divide-y divide-white/10">
            {tools.mine.map((swap) => (
              <li key={swap.id} className="py-2.5 text-sm" data-my-swap={swap.status}>
                <p className="text-paper">
                  {swap.offeredByMe
                    ? swap.back
                      ? fill(t.swapFor, { shift: swap.shift, name: swap.name, back: swap.back })
                      : fill(t.swapGive, { shift: swap.shift, name: swap.name })
                    : `${fill(t.offerText, { name: swap.name, shift: swap.shift })}${
                        swap.back ? ` ${fill(t.offerBack, { shift: swap.back })}` : ""
                      }`}
                </p>
                <p
                  className={`mt-0.5 ${
                    swap.status === "approved"
                      ? "text-emerald-300"
                      : swap.status === "rejected" || swap.status === "declined"
                        ? "text-amber-200"
                        : "text-paper/75"
                  }`}
                >
                  {fill(t.swapStatus[swap.status], { name: swap.name })}
                </p>
                {swap.offeredByMe && (swap.status === "offered" || swap.status === "accepted") && (
                  <button
                    type="button"
                    disabled={busy}
                    className={quietButton}
                    onClick={() => run({ op: "cancel", id: swap.id })}
                    data-swap-cancel
                  >
                    {t.swapCancel}
                  </button>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}

/** The calendar file: every shift from a week back, into the phone's calendar. */
export function CalendarLink({ lang }: { lang: StaffLang }) {
  const t = STAFF_COPY[lang];
  return (
    <div className="mt-4 border-t border-white/10 pt-3">
      <a href="/api/medarbejder/kalender" download className={quietButton} data-calendar>
        {t.calendarLink}
      </a>
      <p className="text-xs text-paper/75">{t.calendarHint}</p>
    </div>
  );
}

/*
 * A day in the employee's plan, with what it offers: a shift to swap, or a
 * free day to mark. The action sits under the date, beside the time, so a
 * day stays one compact row; the swap form opens full width below it.
 */
export function DayActions({
  lang,
  tools,
  date,
  planned,
  off,
  today,
  left,
  right,
}: {
  lang: StaffLang;
  tools: PlanTools;
  date: string;
  /** The day holds a shift from the plan (not the fixed week or the norm). */
  planned: boolean;
  /** Leave or a public holiday: nothing to mark. */
  off: boolean;
  today: string;
  left: ReactNode;
  right: ReactNode;
}) {
  const t = STAFF_COPY[lang];
  const { busy, problem, run } = useAction(lang);
  const [open, setOpen] = useState(false);
  const [colleague, setColleague] = useState("");
  const [back, setBack] = useState("");
  const [note, setNote] = useState("");
  const [sent, setSent] = useState(false);
  const row = (action: ReactNode, below: ReactNode = null) => (
    <>
      <div className="flex items-start justify-between gap-3">
        <span className="min-w-0">
          {left}
          {action && <span className="block">{action}</span>}
        </span>
        <span className="flex-none text-right tabular-nums">{right}</span>
      </div>
      {below}
    </>
  );
  if (date <= today || date > tools.until || (off && !planned)) return row(null);
  const marked = tools.unavailable.includes(date);
  const action = `${quietButton} -ml-0.5 justify-start`;

  if (!planned) {
    return row(
      <>
        {marked && <span className="block text-xs text-rose-200">{t.unavailableSet}</span>}
        <button
          type="button"
          disabled={busy}
          className={action}
          onClick={() => run({ op: "unavailable", date, value: !marked })}
          data-unavailable={marked ? "yes" : "no"}
        >
          {marked ? t.unavailableClear : t.unavailableMark}
        </button>
      </>,
      problem && (
        <p role="alert" className="text-xs text-amber-200">
          {problem}
        </p>
      ),
    );
  }

  if (tools.openOffers.includes(date) || sent) {
    return row(
      <span className="block text-xs text-paper/75" data-swap-pending>
        {sent ? t.swapSent : t.swapPending}
      </span>,
    );
  }

  const person = tools.colleagues.find((item) => item.id === colleague);
  return row(
    !open && (
      <button type="button" className={action} onClick={() => setOpen(true)} data-swap-open={date}>
        {t.swapOpen}
      </button>
    ),
    open && (
      <form
        className="mt-1 grid gap-3 rounded-lg bg-brand-950/50 p-3"
        onSubmit={async (event) => {
          event.preventDefault();
          if (!colleague) return;
          const done = await run({
            op: "offer",
            fromDate: date,
            toStaff: colleague,
            toDate: back || null,
            note,
          });
          if (done) {
            setSent(true);
            setOpen(false);
          }
        }}
        data-swap-form
      >
        <p className="text-sm font-semibold text-paper">{t.swapTitle}</p>
        <p className="text-xs text-paper/75">{t.swapLead}</p>
        <div>
          <label htmlFor={`swap-to-${date}`} className={fieldLabel}>
            {t.swapColleague}
          </label>
          <select
            id={`swap-to-${date}`}
            value={colleague}
            required
            onChange={(event) => {
              setColleague(event.target.value);
              setBack("");
            }}
            className={`${field} mt-1`}
          >
            <option value="">{t.swapChoose}</option>
            {tools.colleagues.map((item) => (
              <option key={item.id} value={item.id}>
                {item.label}
              </option>
            ))}
          </select>
        </div>
        {person && (
          <div>
            <label htmlFor={`swap-back-${date}`} className={fieldLabel}>
              {t.swapReturn}
            </label>
            <select
              id={`swap-back-${date}`}
              value={back}
              onChange={(event) => setBack(event.target.value)}
              className={`${field} mt-1`}
            >
              <option value="">{t.swapGiveAway}</option>
              {person.shifts
                /* Only a day the employee is free, or this same day. */
                .filter((shift) => shift.date === date || !tools.myShiftDates.includes(shift.date))
                .map((shift) => (
                  <option key={shift.date} value={shift.date}>
                    {shift.text}
                  </option>
                ))}
            </select>
          </div>
        )}
        <div>
          <label htmlFor={`swap-note-${date}`} className={fieldLabel}>
            {t.swapNote}
          </label>
          <input
            id={`swap-note-${date}`}
            value={note}
            maxLength={200}
            onChange={(event) => setNote(event.target.value)}
            className={`${field} mt-1`}
          />
        </div>
        {problem && (
          <p role="alert" className="text-sm text-amber-200">
            {problem}
          </p>
        )}
        <div className="grid grid-cols-2 gap-2">
          <button type="button" className={smallButton} onClick={() => setOpen(false)}>
            {t.swapClose}
          </button>
          <button
            type="submit"
            disabled={busy || !colleague}
            className={`${primaryButton} min-h-[44px] px-4 text-sm`}
          >
            {t.swapSend}
          </button>
        </div>
      </form>
    ),
  );
}
