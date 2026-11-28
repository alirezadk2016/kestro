"use client";

import { useEffect, useId, useState } from "react";
import type { Lang } from "@/lib/i18n";

/*
 * "Install the app", in the footer (28 November 2026; the owner asked for it).
 *
 * Shown only where it can do something, because a button that does nothing
 * when pressed is worse than none:
 *
 *   Chrome, Edge and Samsung Internet announce that a site can be installed
 *   with a `beforeinstallprompt` event. The button appears when that event has
 *   come, and pressing it opens the browser's own install dialog. Firefox and
 *   desktop Safari never send it, so there the button never appears.
 *
 *   On an iPhone or iPad no browser sends it, and installing is the Share
 *   menu's "Add to Home Screen". There the button appears always and opens
 *   that one instruction underneath it.
 *
 *   Inside the installed app, and once the app has been installed, it is gone.
 *
 * The event can arrive before React has hydrated the footer, and a listener
 * added after that would never hear it. So installCaptureScript, inline in
 * app/[lang]/layout.tsx like the consent and language scripts, catches it as
 * the document is parsed and keeps it on window until this component asks.
 * preventDefault() there stops Chrome on Android showing its own mini-infobar
 * as well, so the visitor is offered the install once, here.
 */

type InstallPrompt = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

declare global {
  interface Window {
    __kestroInstall?: InstallPrompt | null;
  }
}

export const installCaptureScript = `(function(){window.addEventListener("beforeinstallprompt",function(e){e.preventDefault();window.__kestroInstall=e;document.dispatchEvent(new Event("kestro:installable"))});window.addEventListener("appinstalled",function(){window.__kestroInstall=null;document.dispatchEvent(new Event("kestro:installed"))})})();`;

const APP_WINDOW =
  "(display-mode: standalone), (display-mode: fullscreen), (display-mode: minimal-ui), (display-mode: window-controls-overlay)";

/** The rounded tile of an app icon with a plus: "add an app", not "download". */
function AppGlyph() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      className="h-[18px] w-[18px] flex-none text-brand-300"
    >
      <rect x="3.5" y="3.5" width="17" height="17" rx="4.5" />
      <path d="M12 8.5v7M8.5 12h7" />
    </svg>
  );
}

/** iOS's Share symbol, so the instruction points at something recognisable. */
function ShareGlyph() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      className="inline h-[1.1em] w-[1.1em] -translate-y-px align-middle"
    >
      <path d="M8 9.5H6.5a1.5 1.5 0 0 0-1.5 1.5v8a1.5 1.5 0 0 0 1.5 1.5h11a1.5 1.5 0 0 0 1.5-1.5v-8a1.5 1.5 0 0 0-1.5-1.5H16" />
      <path d="M12 14.5V3.5M8.5 7 12 3.5 15.5 7" />
    </svg>
  );
}

export default function InstallApp({ lang }: { lang: Lang }) {
  const [mode, setMode] = useState<"none" | "prompt" | "ios">("none");
  const [open, setOpen] = useState(false);
  const id = useId();

  useEffect(() => {
    const installed =
      window.matchMedia(APP_WINDOW).matches ||
      (navigator as Navigator & { standalone?: boolean }).standalone === true;
    if (installed) return;

    /* iPadOS reports itself as a Mac; the touch screen is what gives it away. */
    const ios =
      /iPad|iPhone|iPod/.test(navigator.userAgent) ||
      (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    if (ios) {
      setMode("ios");
      return;
    }

    const check = () => setMode(window.__kestroInstall ? "prompt" : "none");
    const gone = () => setMode("none");
    check();
    document.addEventListener("kestro:installable", check);
    document.addEventListener("kestro:installed", gone);
    return () => {
      document.removeEventListener("kestro:installable", check);
      document.removeEventListener("kestro:installed", gone);
    };
  }, []);

  if (mode === "none") return null;

  /* The browser's dialog can be opened once per event: whatever the answer,
     the button goes, and comes back on a later page if the browser offers
     the install again. */
  const install = async () => {
    const event = window.__kestroInstall;
    window.__kestroInstall = null;
    setMode("none");
    if (!event) return;
    await event.prompt().catch(() => undefined);
    await event.userChoice.catch(() => undefined);
  };

  const label = lang === "da" ? "Installér appen" : "Install the app";

  return (
    <div className="mt-2">
      <button
        type="button"
        onClick={mode === "prompt" ? install : () => setOpen((value) => !value)}
        aria-expanded={mode === "ios" ? open : undefined}
        aria-controls={mode === "ios" ? id : undefined}
        data-install-app={mode}
        className="plate-sm inline-flex min-h-[44px] items-center gap-2 whitespace-nowrap rounded-lg px-4 text-sm font-semibold text-paper/85 transition hover:text-paper"
      >
        <AppGlyph />
        {label}
      </button>
      {mode === "ios" && (
        <p id={id} hidden={!open} className="mt-3 max-w-xs text-sm leading-[1.6] text-paper/75">
          {lang === "da" ? (
            <>
              Tryk på Del-knappen <ShareGlyph /> (i nyere Safari ligger den under •••), og vælg »Føj
              til hjemmeskærm«.
            </>
          ) : (
            <>
              Tap the Share button <ShareGlyph /> (in newer Safari it is under •••), then choose
              “Add to Home Screen”.
            </>
          )}
        </p>
      )}
    </div>
  );
}
