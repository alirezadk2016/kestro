import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import { cookies } from "next/headers";

import "../globals.css";
import { installCaptureScript } from "@/components/InstallApp";
import { vazirmatn } from "@/lib/fonts/persian";
import { STAFF_COPY, STAFF_LANG_COOKIE, staffLang } from "@/lib/staff-copy";
import { SITE_ORIGIN } from "@/lib/site";

/*
 * The time clock's frame (28 November 2026).
 *
 * Its own root layout, like the panel's: no site header, footer, analytics or
 * consent banner, because this is a tool for the people who work here, not a
 * page of the website. Out of every index (the metadata here, and an
 * X-Robots-Tag header in next.config.mjs for the API beside it), never in the
 * sitemap, and never copied by the installed app's worker.
 *
 * Nothing is gated here, on purpose: a layout is not a boundary (CLAUDE.md).
 * Each page asks lib/staff-db.ts itself, and the functions there ask again.
 */
/* The tab's name and the name an iPhone gives the installed clock, in the
   clock's language (19 December 2026: Persian read "Kestro stempelur"). */
export async function generateMetadata(): Promise<Metadata> {
  const t = STAFF_COPY[staffLang((await cookies()).get(STAFF_LANG_COOKIE)?.value)];
  return {
    metadataBase: new URL(SITE_ORIGIN),
    title: t.pageTitle,
    robots: { index: false, follow: false, nocache: true },
    /* Its own manifest, so installing from here installs the clock. */
    manifest: "/medarbejder/manifest.webmanifest",
    appleWebApp: { capable: true, title: t.homeTitle, statusBarStyle: "default" },
  };
}

export const viewport: Viewport = {
  /* The clock is light since 30 November 2026: a white header under a white bar. */
  themeColor: "#FFFFFF",
};

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-sans",
  adjustFontFallback: false,
});

export const dynamic = "force-dynamic";

export default async function StaffLayout({ children }: { children: React.ReactNode }) {
  const lang = staffLang((await cookies()).get(STAFF_LANG_COOKIE)?.value);
  /* Persian reads right to left in Vazirmatn with Persian digits (18
     December 2026); letter-spacing would pull its joined letters apart. */
  const persian = lang === "fa";
  return (
    <html lang={lang} dir={persian ? "rtl" : "ltr"}>
      <body
        className={`${persian ? `${vazirmatn.variable} [&_*]:!tracking-normal` : jakarta.variable} min-h-dvh bg-paper-dim font-sans text-ink-900 antialiased`}
      >
        {/* The browser's install offer can come before React; caught here
            for the "Mig" tab's install button, as the site layout does. */}
        <script dangerouslySetInnerHTML={{ __html: installCaptureScript }} />
        {children}
      </body>
    </html>
  );
}
