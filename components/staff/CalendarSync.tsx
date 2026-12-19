"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { STAFF_COPY, type StaffLang } from "@/lib/staff-copy";
import { Icon, type IconName } from "./look";
import { post, primaryButton, quietButton } from "./ui";

export type CalendarFeedView = {
  on: boolean;
  /** It was on, and a new PIN or "Log ud på alle enheder" stopped it. */
  lapsed: boolean;
  /** The link a calendar fetches (https), and the same as Apple and Google open it. */
  url: string | null;
  apple: string | null;
  google: string | null;
  /** When a calendar last fetched it, as the screen says it. */
  read: string | null;
};

const row =
  "flex min-h-[56px] w-full items-center justify-between gap-3 rounded-xl bg-ink-50 px-4 py-2 text-start ring-1 ring-ink-200 transition-colors hover:bg-ink-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500";

function RowMark({ icon }: { icon: IconName }) {
  return (
    <span className="grid h-10 w-10 flex-none place-items-center rounded-full bg-brand-50 text-brand-700">
      <Icon name={icon} />
    </span>
  );
}

/*
 * The shifts in the phone's own calendar, kept in step with the plan
 * (30 November 2026, the owner's request). One tap hands the calendar app
 * the employee's link: Apple's calendar takes a webcal address, Google's a
 * link to its own "add by URL", anything else the copied address. From
 * then on the calendar fetches by itself; the screen says when it last did,
 * which is how the employee sees that it works.
 */
export default function CalendarSync({ lang, feed }: { lang: StaffLang; feed: CalendarFeedView }) {
  const t = STAFF_COPY[lang];
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  /* Android's browsers hand a webcal address to nothing, so there only
     Google's button is shown; everywhere else both. */
  const [android, setAndroid] = useState(false);
  useEffect(() => setAndroid(/Android/i.test(navigator.userAgent)), []);

  async function run(op: "on" | "new" | "off") {
    setBusy(true);
    setNote(null);
    const { status } = await post("/api/medarbejder/kalenderlink", { op });
    setBusy(false);
    if (status === 401) return window.location.reload();
    if (status !== 200) return setNote(t.calSyncProblem);
    if (op === "new") setNote(t.calSyncNewDone);
    router.refresh();
  }

  async function copy() {
    if (!feed.url) return;
    try {
      await navigator.clipboard.writeText(feed.url);
      setNote(t.calSyncCopied);
    } catch {
      setNote(t.calSyncCopyFailed);
    }
  }

  if (!feed.on || !feed.url) {
    return (
      <div data-cal-sync={feed.lapsed ? "lapsed" : "off"}>
        {feed.lapsed && (
          <p className="mb-3 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800 ring-1 ring-amber-200">
            {t.calSyncLapsed}
          </p>
        )}
        <button
          type="button"
          disabled={busy}
          onClick={() => run("on")}
          className={primaryButton}
          data-cal-sync-connect
        >
          {t.calSyncConnect}
        </button>
        <p aria-live="polite" className="mt-2 text-sm text-ink-700">
          {note}
        </p>
        <div className="mt-2">
          <a href={`/api/medarbejder/kalender?sprog=${lang}`} download className={quietButton} data-calendar>
            {t.calendarLink}
          </a>
          <p className="text-[13px] leading-5 text-ink-600">{t.calendarHint}</p>
        </div>
      </div>
    );
  }

  const google = (
    <a
      href={feed.google ?? "#"}
      target="_blank"
      rel="noopener noreferrer"
      className={row}
      data-cal-sync-google
    >
      <span className="font-semibold text-ink-900">
        {t.calSyncGoogle} <span aria-hidden="true">↗</span>
      </span>
      <RowMark icon="calendar" />
    </a>
  );

  return (
    <div data-cal-sync="on">
      <div className="space-y-2">
        {!android && (
          <a href={feed.apple ?? "#"} className={row} data-cal-sync-apple>
            <span className="font-semibold text-ink-900">{t.calSyncApple}</span>
            <RowMark icon="calendar" />
          </a>
        )}
        {google}
        <button
          type="button"
          onClick={copy}
          className={row}
          data-cal-sync-copy
          data-cal-sync-url={feed.url}
        >
          <span className="font-semibold text-ink-900">{t.calSyncCopy}</span>
          <RowMark icon="copy" />
        </button>
      </div>

      <p
        className="mt-4 flex items-start gap-2 text-sm text-ink-700"
        data-cal-sync-status={feed.read ? "read" : "waiting"}
      >
        <span
          aria-hidden="true"
          className={`mt-1.5 h-2.5 w-2.5 flex-none rounded-full ${feed.read ? "bg-emerald-400" : "bg-amber-300"}`}
        />
        <span>{feed.read ? t.calSyncRead.replace("{when}", feed.read) : t.calSyncWaiting}</span>
      </p>
      <p className="mt-1 text-xs text-ink-600">{t.calSyncTiming}</p>
      <p aria-live="polite" className="mt-2 text-sm text-ink-700">
        {note}
      </p>

      <div className="mt-3 flex flex-wrap items-center gap-x-4 border-t border-ink-200 pt-2">
        <button
          type="button"
          disabled={busy}
          onClick={() => run("new")}
          className={quietButton}
          data-cal-sync-new
        >
          {t.calSyncNew}
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => run("off")}
          className={quietButton}
          data-cal-sync-off
        >
          {t.calSyncOff}
        </button>
      </div>
      <p className="text-xs text-ink-600">{t.calSyncOffNote}</p>
    </div>
  );
}
