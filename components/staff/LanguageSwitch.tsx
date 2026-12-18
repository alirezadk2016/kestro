"use client";

import { useEffect, useState } from "react";

import { STAFF_LANG_COOKIE, STAFF_LANG_NAME, STAFF_LANGS, type StaffLang } from "@/lib/staff-copy";

/*
 * The clock's language for this device: Danish, English or Persian (since 18
 * December 2026), each named in its own words and its own direction. A
 * choice reloads the page: the frame's direction and font change with it,
 * and a refresh of the server components alone was not always applied on a
 * phone (the panel's switch found that first).
 */
export default function LanguageSwitch({ lang, label }: { lang: StaffLang; label: string }) {
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  return (
    <div
      role="group"
      aria-label={label}
      data-staff-lang-switch
      data-ready={ready ? "" : undefined}
      className="inline-flex shrink-0 items-center gap-0.5 rounded-full bg-ink-100 p-0.5"
    >
      {STAFF_LANGS.map((code) => (
        <button
          key={code}
          type="button"
          lang={code}
          dir={code === "fa" ? "rtl" : "ltr"}
          aria-pressed={code === lang}
          onClick={() => {
            if (code === lang) return;
            document.cookie = `${STAFF_LANG_COOKIE}=${code}; path=/medarbejder; max-age=31536000; samesite=lax`;
            window.location.reload();
          }}
          className={`inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full px-3 text-[13px] font-semibold transition-colors ${
            code === lang ? "bg-white text-ink-900 shadow-sm" : "text-ink-700 hover:text-ink-900"
          }`}
        >
          {STAFF_LANG_NAME[code]}
        </button>
      ))}
    </div>
  );
}
