"use client";

import { useRouter } from "next/navigation";

import { STAFF_LANG_COOKIE, type StaffLang } from "@/lib/staff-copy";
import { quietButton } from "./ui";

/* Sets the clock's language for this device and redraws the page in it. */
export default function LanguageSwitch({ lang, label }: { lang: StaffLang; label: string }) {
  const router = useRouter();
  return (
    <button
      type="button"
      lang={lang === "da" ? "en" : "da"}
      className={quietButton}
      onClick={() => {
        const next = lang === "da" ? "en" : "da";
        document.cookie = `${STAFF_LANG_COOKIE}=${next}; path=/medarbejder; max-age=31536000; samesite=strict`;
        router.refresh();
      }}
    >
      {label}
    </button>
  );
}
