"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, type ReactNode } from "react";

import { STAFF_COPY, type StaffLang } from "@/lib/staff-copy";

import { CARD, DateBadge, EmptyState, Icon, Initials, StripeCard, WeekHeading } from "./look";
import type { PlanTools } from "./StaffClock";
import { field, fieldLabel, post, primaryButton, quietButton, smallButton } from "./ui";
import LeaderCrown from "@/components/admin/LeaderCrown";

/*
 * The employee's side of the plan beyond reading it (29 November 2026): the
 * notice that it changed, colleagues' offers to answer, the employee's own
 * swaps, a day they cannot work, and offering a shift. The owner's rule: no swap happens without the manager, so every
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
          className="rounded-xl border border-brand-400/40 bg-brand-50 p-4"
          data-plan-changed
        >
          <h2 id="plan-changed-title" className="font-semibold text-ink-900">
            {t.planChanged}
          </h2>
          <p className="mt-1 text-sm text-ink-700">
            {tools.changed}. {t.planChangedLead}
          </p>
        </section>
      )}

      {tools.offers.length > 0 && (
        <section aria-labelledby="offers-title" className={`${CARD} min-w-0 p-5`} data-swap-offers>
          <h2 id="offers-title" className="font-semibold text-ink-900">
            {t.offersTitle}
          </h2>
          <ul className="mt-3 space-y-3">
            {tools.offers.map((offer) => (
              <li key={offer.id} className="rounded-lg bg-ink-50 p-3" data-swap-offer={offer.id}>
                <p className="text-sm text-ink-900">
                  {fill(t.offerText, { name: offer.name, shift: offer.shift })}
                  {offer.back ? ` ${fill(t.offerBack, { shift: offer.back })}` : ""}.
                </p>
                {offer.note && <p className="mt-1 text-sm text-ink-600">“{offer.note}”</p>}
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
            <p role="alert" className="mt-3 text-sm text-amber-800">
              {problem}
            </p>
          )}
        </section>
      )}

      {tools.mine.length > 0 && (
        <section aria-labelledby="my-swaps-title" className={`${CARD} min-w-0 p-5`} data-my-swaps>
          <h2 id="my-swaps-title" className="font-semibold text-ink-900">
            {t.mySwapsTitle}
          </h2>
          <ul className="mt-2 divide-y divide-ink-200">
            {tools.mine.map((swap) => (
              <li key={swap.id} className="py-2.5 text-sm" data-my-swap={swap.status}>
                <p className="text-ink-900">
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
                      ? "text-emerald-700"
                      : swap.status === "rejected" || swap.status === "declined"
                        ? "text-amber-800"
                        : "text-ink-600"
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

/** What the details window shows about one planned day. */
export type ShiftDetail = {
  longLabel: string;
  time: string;
  hours: string;
  breakMinutes: number;
  typeName: string | null;
  /** What the employee does that day: "Kasse". */
  task: string | null;
  note: string | null;
  department: string | null;
  sentAt: string | null;
  coworkers: string | null;
};

/*
 * A day in the employee's plan. A planned shift is one tap: it opens a
 * details window (time, hours, type, department, who else is on, when it was
 * last changed) with what can be done with it ahead of the day: send it to a
 * colleague, or release it to everyone, as the planning apps the owner
 * showed do it. A free day ahead can be marked "Kan ikke" under its date.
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
  detail,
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
  detail?: ShiftDetail;
}) {
  const t = STAFF_COPY[lang];
  const { busy, problem, run } = useAction(lang);
  const sheet = useRef<HTMLDialogElement>(null);
  const [mode, setMode] = useState<"view" | "send" | "release">("view");
  const [colleague, setColleague] = useState("");
  const [back, setBack] = useState("");
  const [note, setNote] = useState("");
  const [sent, setSent] = useState(false);
  const [picking, setPicking] = useState(false);
  const [from, setFrom] = useState("16:00");
  const [to, setTo] = useState("20:00");
  const future = date > today && date <= tools.until;
  const fill = (text: string, values: Record<string, string>) =>
    Object.entries(values).reduce((out, [key, value]) => out.replace(`{${key}}`, value), text);
  const row = (action: ReactNode, below: ReactNode = null) => (
    <>
      <div className="flex items-start justify-between gap-3">
        <span className="min-w-0">
          {left}
          {action && <span className="block">{action}</span>}
        </span>
        <span className="flex-none text-end tabular-nums">{right}</span>
      </div>
      {below}
    </>
  );
  const action = `${quietButton} -ms-0.5 justify-start`;

  if (!planned || !detail) {
    if (!future || off || planned) return row(null);
    const marked = tools.unavailable.find((item) => item.date === date);
    const fixed = tools.unavailableAhead.filter((item) => item.date === date && item.repeating);
    const timeText = (item: { start: string | null; end: string | null }) =>
      item.start ? `${item.start}–${item.end}` : t.wholeDayLower;
    const mark = async (body: Record<string, unknown>) => {
      if (await run({ op: "unavailable", date, value: true, ...body })) setPicking(false);
    };
    return row(
      <>
        {fixed.map((item) => (
          <span
            key={`${item.start}`}
            className="block text-xs text-rose-700"
            data-unavailable-fixed
          >
            {fill(t.unavailableFixed, { time: timeText(item) })}
          </span>
        ))}
        {marked && (
          <span className="block text-xs text-rose-700" data-unavailable-time>
            {fill(t.unavailableAt, { time: timeText(marked) })}
          </span>
        )}
        {marked ? (
          <button
            type="button"
            disabled={busy}
            className={action}
            onClick={() => run({ op: "unavailable", date, value: false })}
            data-unavailable="yes"
          >
            {t.unavailableClear}
          </button>
        ) : (
          !picking && (
            <button
              type="button"
              className={action}
              onClick={() => setPicking(true)}
              aria-expanded={false}
              data-unavailable="no"
            >
              {t.unavailableMark}
            </button>
          )
        )}
      </>,
      <>
        {picking && !marked && (
          <div className="mt-2 grid gap-3 rounded-lg bg-ink-50 p-3" data-unavailable-picker>
            <button
              type="button"
              disabled={busy}
              className={`${smallButton} justify-start`}
              onClick={() => mark({})}
              data-unavailable-whole
            >
              {t.unavailableWhole}
            </button>
            <form
              className="grid grid-cols-2 gap-2"
              onSubmit={(event) => {
                event.preventDefault();
                mark({ start: from, end: to });
              }}
            >
              <p className="col-span-2 text-sm font-semibold text-ink-900">{t.unavailablePart}</p>
              <label className={fieldLabel}>
                {t.unavailableFrom}
                <input
                  type="time"
                  required
                  value={from}
                  onChange={(event) => setFrom(event.target.value)}
                  className={`${field} mt-1`}
                  data-unavailable-start
                />
              </label>
              <label className={fieldLabel}>
                {t.unavailableTo}
                <input
                  type="time"
                  required
                  value={to}
                  onChange={(event) => setTo(event.target.value)}
                  className={`${field} mt-1`}
                  data-unavailable-end
                />
              </label>
              <button type="button" className={smallButton} onClick={() => setPicking(false)}>
                {t.unavailableCancel}
              </button>
              <button
                type="submit"
                disabled={busy}
                className={`${primaryButton} min-h-[44px] px-4 text-sm`}
                data-unavailable-part
              >
                {t.unavailableSave}
              </button>
            </form>
          </div>
        )}
        {problem && (
          <p role="alert" className="text-[13px] leading-5 text-amber-800">
            {problem}
          </p>
        )}
      </>,
    );
  }

  const release = tools.releases.find(
    (item) => item.date === date && (item.status === "open" || item.status === "requested"),
  );
  const offered = tools.openOffers.includes(date) || sent;
  const status = release
    ? fill(t.releasedStatus[release.status], { name: release.requester ?? "" })
    : offered
      ? sent
        ? t.swapSent
        : t.swapPending
      : null;
  const person = tools.colleagues.find((item) => item.id === colleague);
  /* A shift planned into a time the employee said they cannot work: the
     manager was warned while planning; the employee is told here. */
  const [shiftStart, shiftEnd] = detail.time.split("–");
  /* Today's shift can be given away until it starts (13 December 2026, the
     owner: an employee who cannot go that day puts it in the app). A swap
     with one colleague still needs a day ahead. */
  const todayOpen = date === today && Boolean(shiftStart) && tools.nowTime < shiftStart;
  const clashes = tools.unavailableAhead
    .filter(
      (item) =>
        item.date === date &&
        (!item.start || !item.end || (shiftStart < item.end && item.start < shiftEnd)),
    )
    .map((item) =>
      fill(t.clashNote, {
        time: item.start ? `${item.start}–${item.end}` : t.wholeDayLower,
      }),
    );
  const close = () => {
    sheet.current?.close();
    setMode("view");
  };

  return (
    <>
      <button
        type="button"
        onClick={() => sheet.current?.showModal()}
        aria-haspopup="dialog"
        aria-label={`${t.sheetOpen}: ${detail.longLabel}${t.comma}${detail.time}`}
        className="flex min-h-[44px] w-full items-start justify-between gap-3 rounded-md text-start focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
        data-shift-open={date}
      >
        <span className="min-w-0">
          {left}
          {status && (
            <span
              className="block text-xs text-ink-600"
              data-swap-pending={offered ? "" : undefined}
              data-released={release ? release.status : undefined}
            >
              {status}
            </span>
          )}
          {clashes.map((text) => (
            <span key={text} className="block text-xs text-rose-700" data-shift-clash>
              {text}
            </span>
          ))}
        </span>
        <span className="flex-none text-end tabular-nums">{right}</span>
      </button>

      <dialog
        ref={sheet}
        onClose={() => setMode("view")}
        aria-labelledby={`sheet-${date}`}
        className="bottom-0 top-auto m-0 max-h-[92vh] w-full max-w-none overflow-y-auto rounded-t-3xl bg-white p-5 pt-0 pb-[max(1.25rem,env(safe-area-inset-bottom))] text-ink-900 shadow-[0_-20px_50px_-20px_rgba(11,20,38,0.45)] backdrop:bg-ink-900/50 sm:bottom-auto sm:top-[12vh] sm:mx-auto sm:max-w-md sm:rounded-3xl"
        data-shift-sheet
      >
        {/* A blue title bar and a cross, as a staff app's details open. */}
        <div className="sticky top-0 -mx-5 flex items-center justify-between gap-3 bg-brand-600 py-2 ps-5 pe-2 text-white">
          <h2 id={`sheet-${date}`} className="font-display text-lg font-extrabold">
            {t.sheetTitle}
          </h2>
          <button
            type="button"
            onClick={close}
            className="grid h-11 w-11 place-items-center rounded-full text-white transition hover:bg-white/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            <Icon name="close" className="h-7 w-7" />
            <span className="sr-only">{t.sheetClose}</span>
          </button>
        </div>
        <p className="mt-4 flex items-baseline justify-between gap-3 font-semibold text-ink-900">
          <span>{detail.longLabel}</span>
          <span className="flex-none text-sm tabular-nums text-ink-700">{detail.hours}</span>
        </p>
        <dl className="mt-3 grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-2 text-sm">
          <dt className="text-ink-600">{t.sheetPlanned}</dt>
          <dd className="font-semibold tabular-nums">{detail.time}</dd>
          <dt className="text-ink-600">{t.sheetHours}</dt>
          <dd className="tabular-nums">
            {detail.hours}
            {detail.breakMinutes > 0
              ? `${t.comma}${t.breakShort} ${detail.breakMinutes} ${t.minutesShort}`
              : ""}
          </dd>
          {detail.task && (
            <>
              <dt className="text-ink-600">{t.sheetTask}</dt>
              <dd className="font-semibold text-brand-700" data-sheet-task>
                {detail.task}
              </dd>
            </>
          )}
          {detail.typeName && (
            <>
              <dt className="text-ink-600">{t.sheetType}</dt>
              <dd>{detail.typeName}</dd>
            </>
          )}
          {detail.department && (
            <>
              <dt className="text-ink-600">{t.sheetDepartment}</dt>
              <dd>{detail.department}</dd>
            </>
          )}
          {detail.note && (
            <>
              <dt className="text-ink-600">{t.sheetNote}</dt>
              <dd>{detail.note}</dd>
            </>
          )}
          {detail.coworkers && (
            <>
              <dt className="text-ink-600">{t.coworkers.replace(/:$/, "")}</dt>
              <dd>{detail.coworkers}</dd>
            </>
          )}
          {detail.sentAt && (
            <>
              <dt className="text-ink-600">{t.sheetChanged}</dt>
              <dd className="tabular-nums">{detail.sentAt}</dd>
            </>
          )}
        </dl>

        {status && <p className="mt-4 text-sm text-ink-700">{status}</p>}
        {clashes.map((text) => (
          <p key={text} className="mt-3 text-sm text-rose-700">
            {text}. {t.clashHelp}
          </p>
        ))}
        {release && (
          <button
            type="button"
            disabled={busy}
            className={`${quietButton} -ms-0.5`}
            onClick={async () => {
              if (await run({ op: "withdraw", id: release.id })) close();
            }}
            data-release-withdraw
          >
            {t.openWithdraw}
          </button>
        )}

        {(future || todayOpen) && !release && !offered && mode === "view" && (
          <div className="mt-5 grid gap-2">
            {future && (
              <button
                type="button"
                className="inline-flex min-h-[54px] w-full items-center justify-center gap-3 rounded-full bg-brand-100 px-5 font-semibold text-brand-800 transition hover:bg-brand-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 motion-safe:active:scale-[0.98]"
                onClick={() => setMode("send")}
                data-swap-open={date}
              >
                <Icon name="swap" className="h-5 w-5" />
                {t.sheetSend}
              </button>
            )}
            <button
              type="button"
              className="inline-flex min-h-[54px] w-full items-center justify-center gap-3 rounded-full bg-brand-950 px-5 font-semibold text-white transition hover:bg-brand-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 motion-safe:active:scale-[0.98]"
              onClick={() => setMode("release")}
              data-release-open={date}
            >
              <Icon name="release" className="h-5 w-5" />
              {todayOpen ? t.sheetReleaseToday : t.sheetRelease}
            </button>
            <p className="mt-1 flex gap-2.5 text-[13px] leading-[1.55] text-ink-600">
              <Icon name="info" className="mt-px h-4 w-4 text-ink-600" />
              {todayOpen ? t.releaseTodayInfo : t.releaseInfo}
            </p>
          </div>
        )}

        {mode === "release" && (
          <form
            className="mt-4 grid gap-3 rounded-lg bg-ink-50 p-3"
            onSubmit={async (event) => {
              event.preventDefault();
              if (await run({ op: "release", date, note })) close();
            }}
            data-release-form
          >
            <p className="text-sm font-semibold text-ink-900">{t.sheetRelease}</p>
            <div>
              <label htmlFor={`release-note-${date}`} className={fieldLabel}>
                {t.releaseNote}
              </label>
              <input
                id={`release-note-${date}`}
                value={note}
                maxLength={200}
                onChange={(event) => setNote(event.target.value)}
                className={`${field} mt-1`}
              />
            </div>
            <p className="flex gap-2.5 text-[13px] leading-[1.55] text-ink-600">
              <Icon name="info" className="mt-px h-4 w-4 text-ink-600" />
              {todayOpen ? t.releaseTodayInfo : t.releaseInfo}
            </p>
            {problem && (
              <p role="alert" className="text-sm text-amber-800">
                {problem}
              </p>
            )}
            <div className="grid grid-cols-2 gap-2">
              <button type="button" className={smallButton} onClick={() => setMode("view")}>
                {t.swapClose}
              </button>
              <button
                type="submit"
                disabled={busy}
                className={`${primaryButton} min-h-[44px] px-4 text-sm`}
                data-release-confirm
              >
                {t.releaseConfirm}
              </button>
            </div>
          </form>
        )}

        {mode === "send" && (
          <form
            className="mt-4 grid gap-3 rounded-lg bg-ink-50 p-3"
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
                close();
              }
            }}
            data-swap-form
          >
            <p className="text-sm font-semibold text-ink-900">{t.swapTitle}</p>
            <p className="text-[13px] leading-5 text-ink-600">{t.swapLead}</p>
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
                    .filter(
                      (shift) => shift.date === date || !tools.myShiftDates.includes(shift.date),
                    )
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
              <p role="alert" className="text-sm text-amber-800">
                {problem}
              </p>
            )}
            <div className="grid grid-cols-2 gap-2">
              <button type="button" className={smallButton} onClick={() => setMode("view")}>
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
        )}
      </dialog>
    </>
  );
}

export type OpenView = {
  available: {
    id: string;
    label: string;
    weekdayShort: string;
    dayNumber: number;
    week: number;
    color: string | null;
    hours: string;
    time: string;
    typeName: string | null;
    task: string | null;
    note: string | null;
    owner: string | null;
    asked: boolean;
  }[];
  released: {
    id: string;
    label: string;
    time: string;
    status: "open" | "requested" | "filled" | "cancelled" | "expired";
    requester: string | null;
  }[];
};

/** "Ledige vagter": shifts nobody has, one tap to ask for one; and the employee's own releases. */
export function OpenShiftsView({ lang, open }: { lang: StaffLang; open: OpenView }) {
  const t = STAFF_COPY[lang];
  const { busy, problem, run } = useAction(lang);
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-5 lg:grid-cols-2">
      <section aria-labelledby="open-title" className={`${CARD} min-w-0 p-5 sm:p-6`} data-open-list>
        <h2 id="open-title" className="font-display text-lg font-extrabold text-ink-900">
          {t.openTitle}
        </h2>
        <p className="mt-1 text-sm text-ink-600">{t.openLead}</p>
        {open.available.length ? (
          /* By week, a date column and a card per shift, as a staff app lists them. */
          <div className="mt-4 space-y-5">
            {[...new Set(open.available.map((item) => item.week))].map((week) => (
              <div key={week}>
                <WeekHeading title={`${t.weekWord} ${week}`} />
                <ul className="mt-2.5 space-y-2.5">
                  {open.available
                    .filter((item) => item.week === week)
                    .map((item) => (
                      <li key={item.id} className="flex gap-3" data-open-shift={item.id}>
                        <DateBadge weekday={item.weekdayShort} day={item.dayNumber} />
                        <StripeCard color={item.color} className="flex-1 text-sm">
                          <div className="flex items-start justify-between gap-3">
                            <span className="min-w-0">
                              <span className="sr-only">{item.label}. </span>
                              <span className="block text-base font-semibold tabular-nums text-ink-900">
                                {item.time}
                              </span>
                              <span className="block text-xs text-ink-600">
                                {item.owner ? t.openFrom.replace("{name}", item.owner) : t.openFree}
                                {item.typeName ? `${t.comma}${item.typeName}` : ""}
                              </span>
                              {item.task && (
                                <span className="mt-0.5 inline-flex rounded-full bg-brand-50 px-2 py-0.5 text-xs font-semibold text-brand-800">
                                  {item.task}
                                </span>
                              )}
                              {item.note && (
                                <span className="block text-[13px] leading-5 text-ink-600">
                                  {item.note}
                                </span>
                              )}
                            </span>
                            <span className="flex-none text-sm font-semibold tabular-nums text-ink-900">
                              {item.hours} {t.hoursAbbr}
                            </span>
                          </div>
                          {item.asked ? (
                            <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                              <span className="text-xs text-ink-700" data-open-asked>
                                {t.openAsked}
                              </span>
                              <button
                                type="button"
                                disabled={busy}
                                className={quietButton}
                                onClick={() => run({ op: "withdraw", id: item.id })}
                              >
                                {t.openWithdraw}
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              disabled={busy}
                              className={`${smallButton} mt-2.5 w-full rounded-xl`}
                              onClick={() => run({ op: "take", id: item.id })}
                              data-open-take
                            >
                              {t.openTake}
                            </button>
                          )}
                        </StripeCard>
                      </li>
                    ))}
                </ul>
              </div>
            ))}
          </div>
        ) : (
          <EmptyState icon="calendar" text={t.openEmpty} />
        )}
        {problem && (
          <p role="alert" className="mt-3 text-sm text-amber-800">
            {problem}
          </p>
        )}
      </section>

      {open.released.length > 0 && (
        <section aria-labelledby="released-title" className={`${CARD} min-w-0 p-5 sm:p-6`}>
          <h2 id="released-title" className="font-semibold text-ink-900">
            {t.myReleasedTitle}
          </h2>
          <ul className="mt-2 divide-y divide-ink-200">
            {open.released.map((item) => (
              <li key={item.id} className="py-2.5 text-sm" data-released-item={item.status}>
                <span className="flex justify-between gap-3">
                  <span className="text-ink-900">{item.label}</span>
                  <span className="tabular-nums text-ink-900">{item.time}</span>
                </span>
                <span
                  className={`block text-xs ${item.status === "filled" ? "text-emerald-700" : "text-ink-600"}`}
                >
                  {t.releasedStatus[item.status].replace("{name}", item.requester ?? "")}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

export type TeamWeek = {
  number: number;
  days: {
    date: string;
    label: string;
    today: boolean;
    people: {
      name: string;
      time: string;
      task?: string | null;
      me: boolean;
      /** Leads a department: a crown beside the name. */
      leader?: boolean;
    }[];
  }[];
};

/** "Afdelingsplan": who works when in the employee's department, one week at a time. */
export function TeamPlanView({
  lang,
  title,
  weeks,
}: {
  lang: StaffLang;
  title: string | null;
  weeks: TeamWeek[];
}) {
  const t = STAFF_COPY[lang];
  const [index, setIndex] = useState(0);
  const week = weeks[index] ?? weeks[0];
  if (!week) return null;
  return (
    <section aria-labelledby="team-title" className={`${CARD} min-w-0 p-5 sm:p-6`} data-team-plan>
      <h2 id="team-title" className="font-display text-lg font-extrabold text-ink-900">
        {t.teamTitle}
      </h2>
      <p className="mt-1 text-sm text-ink-600">{title ?? t.teamAll}</p>
      <div className="mt-4 flex items-center justify-between gap-2">
        <button
          type="button"
          className={smallButton}
          disabled={index === 0}
          onClick={() => setIndex((value) => Math.max(0, value - 1))}
        >
          <span aria-hidden="true">{t.previousWeek}</span>
          <span className="sr-only">{t.previousWeekLabel}</span>
        </button>
        <p className="font-semibold text-ink-900">
          {t.weekWord} {week.number}
        </p>
        <button
          type="button"
          className={smallButton}
          disabled={index >= weeks.length - 1}
          onClick={() => setIndex((value) => Math.min(weeks.length - 1, value + 1))}
          data-team-next
        >
          <span aria-hidden="true">{t.nextWeek}</span>
          <span className="sr-only">{t.nextWeekLabel}</span>
        </button>
      </div>
      {/* A roster reads across: a column per day on a wide screen, a list on a phone. */}
      <ul className="mt-3 grid gap-1.5 sm:grid-cols-2 lg:grid-cols-7">
        {week.days.map((day) => (
          <li
            key={day.date}
            className={`rounded-lg px-3 py-2.5 text-sm ${day.today ? "bg-brand-50 ring-1 ring-brand-400/40" : "bg-ink-50"}`}
            data-team-day={day.date}
          >
            <p className="font-semibold text-ink-900">{day.label}</p>
            {day.people.length ? (
              <ul className="mt-1 space-y-0.5">
                {day.people.map((person) => (
                  <li
                    key={person.name}
                    className="flex items-center justify-between gap-3 py-0.5 lg:items-start lg:justify-start lg:gap-2"
                  >
                    <span className="flex min-w-0 items-center gap-2 lg:items-start">
                      <Initials name={person.name} size="sm" me={person.me} />
                      <span className="min-w-0 lg:block">
                        <span
                          className={`flex min-w-0 items-center gap-1 ${person.me ? "font-semibold text-brand-700" : "text-ink-700"}`}
                        >
                          <span className="truncate">{person.me ? t.teamYou : person.name}</span>
                          {person.leader && (
                            <LeaderCrown className="text-amber-600" label={t.crownLabel} />
                          )}
                        </span>
                        {person.task && (
                          <span
                            className="block truncate text-xs font-semibold text-brand-700"
                            data-team-task
                          >
                            {person.task}
                          </span>
                        )}
                        <span className="hidden tabular-nums text-xs text-ink-600 lg:block">
                          {person.time}
                        </span>
                      </span>
                    </span>
                    <span className="tabular-nums text-ink-700 lg:hidden">{person.time}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-0.5 text-ink-600">{t.teamNobody}</p>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

/** "Firmanyt": what the manager posted to everyone or the department. */
export function NewsView({
  lang,
  news,
}: {
  lang: StaffLang;
  news: {
    id: string;
    title: string;
    body: string;
    when: string;
    fresh: boolean;
    author: string | null;
  }[];
}) {
  const t = STAFF_COPY[lang];
  return (
    <section aria-labelledby="news-title" className={`${CARD} min-w-0 p-5 sm:p-6`} data-news>
      <h2 id="news-title" className="font-display text-lg font-extrabold text-ink-900">
        {t.segNews}
      </h2>
      {news.length ? (
        <ul className="mt-4 space-y-3">
          {news.map((item) => (
            <li key={item.id} className="rounded-lg bg-ink-50 p-4" data-news-item>
              <p className="flex flex-wrap items-center gap-2">
                <span className="font-semibold text-ink-900">{item.title}</span>
                {item.fresh && (
                  <span className="rounded-full bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-800">
                    {t.planNew}
                  </span>
                )}
              </p>
              <p className="text-xs text-ink-600">
                {item.author ? `${t.newsFrom} ${item.author}, ` : ""}
                {item.when}
              </p>
              <p className="mt-2 whitespace-pre-line text-sm text-ink-700">{item.body}</p>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState icon="news" text={t.newsEmpty} />
      )}
    </section>
  );
}

/** "When you can't work": the days marked, the fixed times, and a form for a new fixed time. */
export function AvailabilityView({ lang, tools }: { lang: StaffLang; tools: PlanTools }) {
  const t = STAFF_COPY[lang];
  const { busy, problem, run } = useAction(lang);
  const a = tools.availability;
  const [adding, setAdding] = useState(false);
  const [day, setDay] = useState("1");
  const [weeks, setWeeks] = useState<"all" | "even" | "odd">("all");
  const [whole, setWhole] = useState(true);
  const [start, setStart] = useState("16:00");
  const [end, setEnd] = useState("20:00");
  const [from, setFrom] = useState(a.tomorrow);
  const [until, setUntil] = useState("");
  const [note, setNote] = useState("");
  const fill = (text: string, values: Record<string, string>) =>
    Object.entries(values).reduce((out, [key, value]) => out.replace(`{${key}}`, value), text);
  const choice = (selected: boolean) =>
    `flex min-h-[44px] items-center gap-2 rounded-lg px-3 text-sm ${
      selected ? "bg-brand-50 ring-1 ring-brand-400/50" : "bg-ink-50"
    }`;

  return (
    <section
      aria-labelledby="availability-title"
      className={`${CARD} min-w-0 p-5 sm:p-6`}
      data-availability
    >
      <h2
        id="availability-title"
        className="inline-block border-b-[3px] border-brand-600 pb-1 font-display text-lg font-extrabold tracking-tight text-ink-900"
      >
        {t.availTitle}
      </h2>
      <p className="mt-2 text-sm leading-[1.6] text-ink-600">{t.availLead}</p>
      <p className="mt-1 text-[13px] leading-5 text-ink-600" data-week-parity>
        {fill(t.availWeekNow, {
          week: String(a.weekNumber),
          parity: a.even ? t.parityEven : t.parityOdd,
        })}
      </p>

      {a.rules.length === 0 && a.days.length === 0 && (
        <p className="mt-4 text-sm text-ink-600">{t.availNone}</p>
      )}
      {a.rules.length > 0 && (
        /* The week on a line from 00 to 24, as an availability screen draws
           it: a fixed time is a bar on its weekday, an even or odd week's a
           lighter one with the weeks written beside it. The list under it
           says the same in words, so the drawing is hidden from a reader. */
        <div className="mt-5" aria-hidden="true" data-availability-grid>
          <p className="text-sm font-semibold text-ink-900">{t.availGridTitle}</p>
          <div className="mt-2 grid grid-cols-[2.25rem_minmax(0,1fr)] gap-x-2 text-xs text-ink-600">
            <span />
            <span className="flex justify-between tabular-nums">
              <span>00</span>
              <span>06</span>
              <span>12</span>
              <span>18</span>
              <span>24</span>
            </span>
          </div>
          <div className="mt-1 space-y-1">
            {t.weekdayNames.map((name, index) => {
              const own = a.rules.filter((rule) => rule.weekday === index + 1);
              return (
                <div
                  key={name}
                  className="grid grid-cols-[2.25rem_minmax(0,1fr)] items-center gap-x-2"
                >
                  <span className="text-xs text-ink-600">
                    {lang === "fa" ? t.calWeekdays[index] : upperFirst(name).slice(0, 3)}
                  </span>
                  <span className="relative h-7 overflow-hidden rounded-md bg-ink-50 ring-1 ring-ink-200">
                    {[25, 50, 75].map((at) => (
                      <span
                        key={at}
                        className="absolute inset-y-0 w-px bg-ink-100"
                        style={{ insetInlineStart: `${at}%` }}
                      />
                    ))}
                    {own.map((rule) => {
                      const from = rule.start ? minutesOf(rule.start) : 0;
                      const to = rule.end ? minutesOf(rule.end) : 24 * 60;
                      return (
                        <span
                          key={rule.id}
                          className={`absolute inset-y-1 rounded ${
                            rule.weeks === "all"
                              ? "bg-rose-400/70"
                              : "bg-rose-400/25 ring-1 ring-inset ring-rose-300/70"
                          }`}
                          style={{
                            insetInlineStart: `${(from / 1440) * 100}%`,
                            width: `${((to - from) / 1440) * 100}%`,
                          }}
                        ></span>
                      );
                    })}
                  </span>
                </div>
              );
            })}
          </div>
          <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-700">
            <span className="flex items-center gap-1.5">
              <span className="h-3 w-5 rounded-sm bg-rose-400/70" />
              {t.availWeeksOptions.all}
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-3 w-5 rounded-sm bg-rose-400/25 ring-1 ring-inset ring-rose-300/70" />
              {t.availGridSome}
            </span>
          </p>
        </div>
      )}
      {a.rules.length > 0 && (
        <>
          <h3 className="mt-5 text-sm font-semibold text-ink-900">{t.availRules}</h3>
          <ul className="mt-2 space-y-2">
            {a.rules.map((rule) => (
              <li
                key={rule.id}
                className="flex items-start justify-between gap-3 rounded-lg bg-ink-50 px-3 py-2 text-sm"
                data-availability-rule
              >
                <span className="min-w-0 py-1.5">
                  <span className="block text-ink-900">{rule.text}</span>
                  {rule.note && <span className="block text-xs text-ink-600">{rule.note}</span>}
                </span>
                <button
                  type="button"
                  disabled={busy}
                  className={quietButton}
                  onClick={() => run({ op: "rule-remove", id: rule.id })}
                  data-availability-remove
                >
                  {t.availRemove}
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
      {a.days.length > 0 && (
        <>
          <h3 className="mt-5 text-sm font-semibold text-ink-900">{t.availDays}</h3>
          <ul className="mt-2 space-y-1 text-sm text-ink-700" data-unavailable-days>
            {a.days.map((item) => (
              <li key={item.date}>{item.text}</li>
            ))}
          </ul>
        </>
      )}

      {!adding ? (
        <button
          type="button"
          className={`${smallButton} mt-5`}
          onClick={() => setAdding(true)}
          data-availability-add
        >
          {t.availAdd}
        </button>
      ) : (
        <form
          className="mt-5 grid grid-cols-2 gap-3 rounded-lg bg-ink-50 p-3"
          onSubmit={async (event) => {
            event.preventDefault();
            const saved = await run({
              op: "rule-add",
              weekday: Number(day),
              weeks,
              start: whole ? null : start,
              end: whole ? null : end,
              from,
              until: until || null,
              note,
            });
            if (saved) {
              setAdding(false);
              setNote("");
              setUntil("");
            }
          }}
          data-availability-form
        >
          <p className="col-span-2 text-sm font-semibold text-ink-900">{t.availAdd}</p>
          <label className={fieldLabel}>
            {t.availWeekday}
            <select
              value={day}
              onChange={(event) => setDay(event.target.value)}
              className={`${field} mt-1`}
              data-availability-weekday
            >
              {t.weekdayNames.map((name, index) => (
                <option key={name} value={String(index + 1)}>
                  {name.charAt(0).toUpperCase() + name.slice(1)}
                </option>
              ))}
            </select>
          </label>
          <label className={fieldLabel}>
            {t.availWeeks}
            <select
              value={weeks}
              onChange={(event) => setWeeks(event.target.value as typeof weeks)}
              className={`${field} mt-1`}
              data-availability-weeks
            >
              {(["all", "even", "odd"] as const).map((value) => (
                <option key={value} value={value}>
                  {t.availWeeksOptions[value]}
                </option>
              ))}
            </select>
          </label>
          <fieldset className="col-span-2 grid gap-2">
            <legend className={fieldLabel}>{t.availTime}</legend>
            <div className="mt-1 grid grid-cols-2 gap-2">
              <label className={choice(whole)}>
                <input
                  type="radio"
                  name="availability-time"
                  checked={whole}
                  onChange={() => setWhole(true)}
                  className="accent-brand-400"
                />
                {t.unavailableWhole}
              </label>
              <label className={choice(!whole)}>
                <input
                  type="radio"
                  name="availability-time"
                  checked={!whole}
                  onChange={() => setWhole(false)}
                  className="accent-brand-400"
                  data-availability-part
                />
                {t.unavailablePart}
              </label>
            </div>
            {!whole && (
              <div className="grid grid-cols-2 gap-2">
                <label className={fieldLabel}>
                  {t.unavailableFrom}
                  <input
                    type="time"
                    required
                    value={start}
                    onChange={(event) => setStart(event.target.value)}
                    className={`${field} mt-1`}
                    data-availability-start
                  />
                </label>
                <label className={fieldLabel}>
                  {t.unavailableTo}
                  <input
                    type="time"
                    required
                    value={end}
                    onChange={(event) => setEnd(event.target.value)}
                    className={`${field} mt-1`}
                    data-availability-end
                  />
                </label>
              </div>
            )}
          </fieldset>
          <label className={fieldLabel}>
            {t.availFromDate}
            <input
              type="date"
              required
              value={from}
              min={a.today}
              onChange={(event) => setFrom(event.target.value)}
              className={`${field} mt-1`}
            />
          </label>
          <label className={fieldLabel}>
            {t.availUntilDate}
            <input
              type="date"
              value={until}
              min={from}
              onChange={(event) => setUntil(event.target.value)}
              className={`${field} mt-1`}
            />
          </label>
          <label className={`${fieldLabel} col-span-2`}>
            {t.availNote}
            <input
              value={note}
              maxLength={200}
              onChange={(event) => setNote(event.target.value)}
              className={`${field} mt-1`}
            />
          </label>
          {problem && (
            <p role="alert" className="col-span-2 text-sm text-amber-800">
              {problem}
            </p>
          )}
          <button type="button" className={smallButton} onClick={() => setAdding(false)}>
            {t.unavailableCancel}
          </button>
          <button
            type="submit"
            disabled={busy}
            className={`${primaryButton} min-h-[44px] px-4 text-sm`}
            data-availability-save
          >
            {t.unavailableSave}
          </button>
        </form>
      )}
      {!adding && problem && (
        <p role="alert" className="mt-3 text-sm text-amber-800">
          {problem}
        </p>
      )}
    </section>
  );
}

const minutesOf = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));
const upperFirst = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
