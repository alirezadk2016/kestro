"use client";

import { useEffect, useId, useRef, useState } from "react";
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
 *   On an iPhone or iPad no browser sends it: Apple lets no website install
 *   itself, and the only way in is the Share menu's "Add to Home Screen".
 *   There the button appears always and opens a sheet with those three taps,
 *   each beside the icon Safari shows for it. It opened one line of text
 *   under the button at first, and the owner, pressing it in Safari,
 *   reported it as broken: a line appearing below a button reads as nothing
 *   having happened. The sheet is what pressing it should look like.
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
function AppGlyph({ className = "text-brand-300" }: { className?: string }) {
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
      className={`h-[18px] w-[18px] flex-none ${className}`}
    >
      <rect x="3.5" y="3.5" width="17" height="17" rx="4.5" />
      <path d="M12 8.5v7M8.5 12h7" />
    </svg>
  );
}

/** iOS's Share symbol, so the step points at something recognisable. */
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
      className="h-5 w-5 flex-none"
    >
      <path d="M8 9.5H6.5a1.5 1.5 0 0 0-1.5 1.5v8a1.5 1.5 0 0 0 1.5 1.5h11a1.5 1.5 0 0 0 1.5-1.5v-8a1.5 1.5 0 0 0-1.5-1.5H16" />
      <path d="M12 14.5V3.5M8.5 7 12 3.5 15.5 7" />
    </svg>
  );
}

const SHEET = {
  da: {
    title: "{name} på hjemmeskærmen",
    lead: "Apple lader ikke en hjemmeside installere sig selv, så på iPhone og iPad sker det i Safaris egen menu. Det tager tre tryk.",
    close: "Luk vejledningen",
    steps: [
      {
        title: "Tryk på Del",
        text: "Knappen sidder i Safaris værktøjslinje. I nyere Safari ligger den under •••.",
      },
      {
        title: "Vælg »Føj til hjemmeskærm«",
        text: "Rul lidt ned i listen, hvis den ikke er synlig med det samme.",
      },
      {
        title: "Tryk på »Tilføj«",
        text: "{name} ligger nu på hjemmeskærmen og åbner i sit eget vindue.",
      },
    ],
  },
  en: {
    title: "{name} on your Home Screen",
    lead: "Apple does not let a website install itself, so on iPhone and iPad it happens in Safari’s own menu. It takes three taps.",
    close: "Close the guide",
    steps: [
      {
        title: "Tap Share",
        text: "The button is in Safari’s toolbar. In newer Safari it is under •••.",
      },
      {
        title: "Choose “Add to Home Screen”",
        text: "Scroll down the list a little if you do not see it straight away.",
      },
      {
        title: "Tap “Add”",
        text: "{name} is now on your Home Screen and opens in its own window.",
      },
    ],
  },
  /* The time clock in Persian (18 December 2026); the site itself has no
     Persian. Safari's own words are given as an iPhone set to Persian shows
     them. */
  fa: {
    title: "{name} روی صفحه‌ی اصلی",
    lead: "اپل اجازه نمی‌دهد وب‌سایت خودش را نصب کند، پس روی آیفون و آیپد این کار از منوی خود سافاری انجام می‌شود. سه لمس کافی است.",
    close: "بستن راهنما",
    steps: [
      {
        title: "«اشتراک‌گذاری» را بزنید",
        text: "دکمه در نوار ابزار سافاری است. در سافاری‌های تازه‌تر زیر ••• قرار دارد.",
      },
      {
        title: "«افزودن به صفحه‌ی اصلی» را انتخاب کنید",
        text: "اگر بی‌درنگ دیده نمی‌شود، فهرست را کمی پایین بکشید.",
      },
      {
        title: "«افزودن» را بزنید",
        text: "{name} حالا روی صفحه‌ی اصلی است و در پنجره‌ی خودش باز می‌شود.",
      },
    ],
  },
} satisfies Record<
  Lang | "fa",
  { title: string; lead: string; close: string; steps: { title: string; text: string }[] }
>;

/* What each step points at: Safari's Share symbol, its Add to Home Screen
   symbol, and the icon the app gets. */
const STEP_ICONS = [
  <ShareGlyph key="share" />,
  <AppGlyph key="add" />,
  <svg key="app" width="22" height="19" viewBox="0 0 114 100" fill="#FFFFFF" aria-hidden="true">
    <path d="M0 0 H34 V44 L22 100 H0 Z" />
    <path d="M36 52 L60 0 H114 L67 52 Z" />
    <path d="M67 52 L114 100 H56 L36 52 Z" opacity="0.72" />
  </svg>,
];

/*
 * `name` is the app's name in the iPhone sheet (the time clock installs as
 * "Stempelur"); `frame` wraps the button in whatever introduces it, so the
 * introduction appears only where the button does.
 */
export default function InstallApp({
  lang,
  name = "Kestro",
  frame,
  tone = "dark",
}: {
  /** The site's language, or Persian inside the time clock. */
  lang: Lang | "fa";
  name?: string;
  frame?: (control: React.ReactNode) => React.ReactNode;
  /** "light" inside the time clock, which is light since 30 November 2026. */
  tone?: "dark" | "light";
}) {
  const [mode, setMode] = useState<"none" | "prompt" | "ios">("none");
  const [open, setOpen] = useState(false);
  const sheet = useRef<HTMLDialogElement>(null);
  const titleId = useId();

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

  const showSheet = () => {
    sheet.current?.showModal();
    setOpen(true);
  };
  /* The dialog's own close event updates the state too, but it arrives a
     task later; setting it here keeps the button's aria-expanded true to the
     screen the moment the sheet goes. */
  const closeSheet = () => {
    sheet.current?.close();
    setOpen(false);
  };

  const label = { da: "Installér appen", en: "Install the app", fa: "نصب برنامه" }[lang];
  const t = SHEET[lang];
  const c =
    tone === "light"
      ? {
          button:
            "inline-flex min-h-[44px] items-center gap-2 whitespace-nowrap rounded-full bg-brand-600 px-5 text-sm font-semibold text-white shadow-[0_6px_16px_-8px_rgba(30,64,255,0.7)] transition hover:bg-brand-700",
          glyph: "text-white",
          sheet: "border-ink-200 bg-white text-ink-900 backdrop:bg-ink-900/50",
          title: "text-ink-900",
          close: "text-ink-600 hover:text-ink-900",
          lead: "text-ink-600",
          spine: "bg-ink-200",
          step: "bg-brand-50 text-brand-600",
          stepTitle: "text-ink-900",
          stepText: "text-ink-600",
        }
      : {
          button:
            "plate-sm inline-flex min-h-[44px] items-center gap-2 whitespace-nowrap rounded-lg px-4 text-sm font-semibold text-paper/85 transition hover:text-paper",
          glyph: "text-brand-300",
          sheet: "border-white/15 bg-brand-950 text-paper backdrop:bg-black/70",
          title: "text-paper",
          close: "text-paper/75 hover:text-paper",
          lead: "text-paper/75",
          spine: "bg-white/15",
          step: "plate-sm text-brand-300",
          stepTitle: "text-paper",
          stepText: "text-paper/75",
        };

  const control = (
    <div className={frame ? undefined : "mt-2"}>
      <button
        type="button"
        onClick={mode === "prompt" ? install : showSheet}
        aria-haspopup={mode === "ios" ? "dialog" : undefined}
        aria-expanded={mode === "ios" ? open : undefined}
        data-install-app={mode}
        className={c.button}
      >
        <AppGlyph className={c.glyph} />
        {label}
      </button>
      {mode === "ios" && (
        /* A sheet from the bottom on a phone, where the thumb and Safari's
           toolbar are; a centred panel on an iPad. */
        <dialog
          ref={sheet}
          aria-labelledby={titleId}
          data-install-sheet
          onClose={() => setOpen(false)}
          onClick={(event) => {
            if (event.target === event.currentTarget) closeSheet();
          }}
          className={`m-0 mt-auto max-h-[85svh] w-full max-w-none overflow-y-auto rounded-t-2xl border-t p-0 sm:m-auto sm:w-[min(92vw,26rem)] sm:rounded-2xl sm:border ${c.sheet}`}
        >
          <div className="px-5 pb-8 pt-5 sm:p-6">
            <div className="flex items-start justify-between gap-4">
              <h2
                id={titleId}
                className={`pt-2 font-display text-xl font-extrabold tracking-tight ${c.title}`}
              >
                {t.title.replace("{name}", name)}
              </h2>
              <button
                type="button"
                onClick={closeSheet}
                aria-label={t.close}
                className={`-me-2 inline-flex h-11 w-11 flex-none items-center justify-center rounded-lg transition ${c.close}`}
              >
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={1.75}
                  strokeLinecap="round"
                  aria-hidden="true"
                  className="h-5 w-5"
                >
                  <path d="M6 6l12 12M18 6L6 18" />
                </svg>
              </button>
            </div>
            <p className={`mt-2 text-sm leading-[1.6] ${c.lead}`}>{t.lead}</p>
            {/* Steps on a spine, as everywhere on the site. */}
            <ol className="mt-6 space-y-5">
              {t.steps.map((step, index) => (
                <li key={step.title} className="relative flex gap-4">
                  {index < t.steps.length - 1 && (
                    <span
                      aria-hidden="true"
                      className={`absolute -bottom-5 start-[21.5px] top-11 w-px ${c.spine}`}
                    />
                  )}
                  <span
                    aria-hidden="true"
                    className={`flex h-11 w-11 flex-none items-center justify-center rounded-[10px] ${
                      index === 2 ? "bg-brand-600 text-white" : c.step
                    }`}
                  >
                    {STEP_ICONS[index]}
                  </span>
                  <div className="min-w-0 pt-0.5">
                    <p className={`text-[0.9375rem] font-semibold leading-snug ${c.stepTitle}`}>
                      {step.title}
                    </p>
                    <p className={`mt-1 text-sm leading-[1.55] ${c.stepText}`}>
                      {step.text.replace("{name}", name)}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </dialog>
      )}
    </div>
  );
  return frame ? frame(control) : control;
}
