"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { createContext, useContext, useEffect, type ReactNode } from "react";

import styles from "@/components/admin/admin-shell.module.css";
import { makeT, type PanelLang } from "@/lib/panel-i18n";
import { CHROME } from "@/lib/panel-i18n/chrome";

/*
 * The panel's frame in the staff section's language (18 December 2026, the
 * owner: in Persian the section must read as if the whole site were
 * Persian, not a Persian page inside a Danish one). While a page under
 * /admin/medarbejdere is open, the sidebar, the phone's bar and menu, the
 * account box, the search and the notices take the chosen language, and in
 * Persian the whole shell turns right to left: the sidebar moves to the
 * right, the reading starts there. The accounts page follows too, since the
 * section's notice leads there. Everywhere else the panel is Danish.
 *
 * The choice is the cookie the section's switch sets; the layout reads it
 * once (the switch reloads the page), and the path decides here, so moving
 * between the inbox and the staff section on the client turns the frame
 * without a request.
 */
/* The accounts page and the search joined on 19 December 2026: the
   Persian notice's "create your own account" and the frame's own search
   box opened them in Danish. */
const SECTIONS = ["/admin/medarbejdere", "/admin/konti", "/admin/soeg"];
const inSection = (pathname: string) =>
  SECTIONS.some((section) => pathname === section || pathname.startsWith(`${section}/`));

const FrameLang = createContext<PanelLang>("da");

/** The frame's translator: the chosen language in the staff section, else Danish. */
export const useFrameT = () => makeT(useContext(FrameLang), CHROME);

export default function AdminFrame({
  lang,
  fontClass,
  children,
}: {
  lang: PanelLang;
  /** Vazirmatn's variable, declared once on the server (panel-font.ts). */
  fontClass: string;
  children: ReactNode;
}) {
  const pathname = usePathname() ?? "";
  const effective: PanelLang = inSection(pathname) ? lang : "da";
  const t = makeT(effective, CHROME);

  /* The document itself says which language is on the screen, so the
     browser's own parts (the scrollbar's side, a translation offer, the
     voice a screen reader picks first) agree with the page. */
  useEffect(() => {
    const root = document.documentElement;
    root.lang = effective;
    root.dir = effective === "fa" ? "rtl" : "ltr";
  }, [effective]);

  return (
    <FrameLang.Provider value={effective}>
      <div
        lang={effective}
        dir={t.dir}
        data-frame-lang={effective}
        className={`${styles.shell} ${effective === "fa" ? `${fontClass} font-sans` : ""}`}
      >
        <a href="#admin-main" className={styles.skip}>
          {t("Gå til indhold")}
        </a>
        {children}
      </div>
    </FrameLang.Provider>
  );
}

/** The shared-password notice above the work, in the frame's language. */
export function SharedNotice() {
  const t = useFrameT();
  return (
    <p
      data-shared-notice
      className="mb-6 flex flex-wrap items-center gap-x-4 gap-y-1 rounded-lg border border-amber-300/30 bg-amber-300/[0.06] px-4 py-2 text-sm leading-6 text-amber-100"
    >
      <span>
        {t("Du er logget ind med den fælles adgangskode, og handlinger bærer intet navn.")}
      </span>
      <Link
        href="/admin/konti"
        className="inline-flex min-h-11 items-center font-semibold text-amber-50 underline underline-offset-4"
      >
        {t("Opret din egen konto")}
      </Link>
    </p>
  );
}
