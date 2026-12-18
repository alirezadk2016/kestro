"use client";

import { useEffect, useState } from "react";

import {
  PANEL_LANG_COOKIE,
  PANEL_LANG_NAME,
  PANEL_LANGS,
  type PanelLang,
} from "@/lib/panel-i18n";

/*
 * Dansk, English, فارسی: each language named in its own words, so the one a
 * manager reads is findable whichever is showing. The choice is a cookie on
 * /admin for a year, a preference and nothing else (the server accepts only
 * the three values), and the page is loaded again in it. A full load, not
 * router.refresh(): on a phone the refreshed page was fetched and then not
 * applied (18 December 2026, measured), as the team editor's photograph once
 * was, and a language is chosen rarely enough that a load costs nothing.
 */
export default function PanelLanguageSwitch({
  current,
  label,
}: {
  current: PanelLang;
  label: string;
}) {
  const [pending, setPending] = useState(false);
  /* Marked once the buttons answer a press, so a test presses then. */
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  const choose = (lang: PanelLang) => {
    if (lang === current) return;
    document.cookie = `${PANEL_LANG_COOKIE}=${lang}; Path=/admin; Max-Age=31536000; SameSite=Lax${
      location.protocol === "https:" ? "; Secure" : ""
    }`;
    setPending(true);
    window.location.reload();
  };
  return (
    <div
      role="group"
      aria-label={label}
      aria-busy={pending || undefined}
      data-panel-switch
      data-ready={ready || undefined}
      className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-white/10 bg-white/[0.03] p-1"
    >
      {PANEL_LANGS.map((lang) => (
        <button
          key={lang}
          type="button"
          lang={lang}
          dir={lang === "fa" ? "rtl" : "ltr"}
          aria-pressed={lang === current}
          onClick={() => choose(lang)}
          className={`inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg px-3 text-sm font-medium transition-colors ${
            lang === current
              ? "bg-brand-500/25 text-paper ring-1 ring-brand-300/50"
              : "text-paper/75 hover:bg-white/[0.06] hover:text-paper"
          }`}
        >
          {PANEL_LANG_NAME[lang]}
        </button>
      ))}
    </div>
  );
}
