import type { Metadata } from "next";
import { cookies } from "next/headers";

import TerminalClock from "@/components/staff/TerminalClock";
import { STAFF_COPY, STAFF_LANG_COOKIE, staffLang } from "@/lib/staff-copy";
import { isStaffDenied, terminalRoster } from "@/lib/staff-db";

export const metadata: Metadata = {
  title: "Kestro stempelur",
  robots: { index: false, follow: false, nocache: true },
};
export const dynamic = "force-dynamic";

/*
 * The office tablet's page. terminalRoster() is the gate: without a terminal
 * cookie the panel issued, and has not revoked, there are no names to show
 * and the page says how a manager sets the device up.
 */
export default async function TerminalPage() {
  const roster = await terminalRoster().catch((error) => {
    if (isStaffDenied(error)) return null;
    throw error;
  });
  const lang = staffLang((await cookies()).get(STAFF_LANG_COOKIE)?.value);
  const t = STAFF_COPY[lang];
  if (!roster) {
    return (
      <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-4 text-center">
        <h1 className="font-display text-2xl font-extrabold tracking-tight">
          {t.terminalNotSetUp}
        </h1>
        {/* The tablet moved to the light look on 30 November 2026 and this line
            kept the dark one's white: 1.07:1 on the grey page, unreadable. */}
        <p className="mt-3 leading-7 text-ink-600">{t.terminalNotSetUpLead}</p>
      </main>
    );
  }
  return <TerminalClock lang={lang} roster={roster} serverNow={new Date().toISOString()} />;
}
