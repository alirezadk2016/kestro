import type { Metadata } from "next";
import Link from "next/link";
import { Plus_Jakarta_Sans } from "next/font/google";
import { cookies } from "next/headers";
import { Suspense } from "react";

import "../globals.css";
import AdminNav from "@/components/admin/AdminNav";
import SubmitOnce from "@/components/admin/SubmitOnce";
import AdminHistoryRefresh from "@/components/admin/AdminHistoryRefresh";
import { InboxCountProvider } from "@/components/admin/InboxCount";
import LoginWall, { type WallState } from "@/components/admin/LoginWall";
import styles from "@/components/admin/admin-shell.module.css";
import {
  accountsExist,
  ROLE_LABEL,
  sharedPasswordOpen,
  startCodeSetup,
  tokenAccount,
} from "@/lib/admin-accounts";
import {
  adminConfigured,
  currentAdmin,
  FAILED_COOKIE,
  readStep,
  STEP_COOKIE,
} from "@/lib/admin-auth";
import { panelMailConfigured } from "@/lib/admin-mail";
import { countNew, dbConfigured } from "@/lib/db";
import { SITE_ORIGIN } from "@/lib/site";

/**
 * The panel's own shell.
 *
 * Deliberately not inside app/[lang]. The panel has no language, no header, no
 * footer, no consent banner and no analytics — it is a tool, not a page of the
 * site — and putting it under the language segment would have given it all of
 * those and a URL that says /da/admin.
 */
export const metadata: Metadata = {
  metadataBase: new URL(SITE_ORIGIN),
  /* Each page names itself in the tab: "Beskeder – Kestro admin". */
  title: { default: "Kestro admin", template: "%s – Kestro admin" },
  /* Belt and braces with the header set in next.config.mjs. Neither is the
     access control — the session below is. */
  robots: { index: false, follow: false, nocache: true },
};

/*
 * The same face as the site.
 *
 * The panel had no font at all, and it did not fall back to a sans — it fell
 * back to Times. Tailwind's sans stack starts with var(--font-sans), the
 * variable is set by the class next/font generates, and this layout never
 * applied it. A var() pointing at a property that does not exist makes the
 * whole font-family declaration invalid rather than skipping to the next name
 * in the list, so the browser used its own default and the panel rendered in
 * a serif.
 */
const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-sans",
  adjustFontFallback: false,
});

/* Session state is per request, so nothing here may be cached or prerendered. */
export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  /*
   * The wall, which is not the gate.
   *
   * This used to say it was the gate, and gave a reason: middleware runs on the
   * edge runtime, node:crypto's timing-safe compare does not exist there, and
   * writing the signature check a second time against another crypto API is one
   * implementation more than is safe to have.
   *
   * The reasoning was sound and the conclusion was wrong, because a layout does
   * not run on every request — ask for the page segment alone and Next skips it.
   * So the check is now in three places (see middleware.ts), the second
   * implementation does exist, in lib/admin-session.ts against Web Crypto, and
   * the thing that was actually worth worrying about — the two drifting apart —
   * is handled by testing them against each other rather than by not writing
   * the second one.
   *
   * What is left here is the wall: the login form in place of the children,
   * which is what an admin with an expired session should see. It is a screen,
   * not a control.
   */
  const jar = await cookies();
  const actor = await currentAdmin();
  const authed = actor !== null;
  const unread = authed ? await countNew() : 0;
  /* Set by the login route on a wrong password, and given a ten-second life so
     it clears itself. A layout cannot read the query string — it wraps every
     page under /admin, and ?fejl=1 would follow the reader onto all of them —
     so the one bit of state the login screen needs travels as a cookie that
     expires before it can go stale. */
  const failed = jar.get(FAILED_COOKIE)?.value ?? "";
  const wall = authed ? null : await wallState(jar.get(STEP_COOKIE)?.value);

  return (
    <html lang="da">
      <body
        className={`${jakarta.variable} min-h-dvh bg-brand-950 font-sans text-paper antialiased`}
      >
        {authed ? (
          <>
            <a href="#admin-main" className={styles.skip}>
              Gå til indhold
            </a>
            <div className={styles.shell}>
              <InboxCountProvider initialCount={unread}>
                <AdminHistoryRefresh />
                <SubmitOnce />
                <AdminNav
                  person={{
                    name: actor.name,
                    role: actor.shared ? "Fælles adgang" : ROLE_LABEL[actor.role],
                  }}
                />
                <main id="admin-main" tabIndex={-1} className={styles.main}>
                  {actor.shared && dbConfigured && (
                    <p
                      data-shared-notice
                      className="mb-6 flex flex-wrap items-center gap-x-4 gap-y-1 rounded-lg border border-amber-300/30 bg-amber-300/[0.06] px-4 py-2 text-sm leading-6 text-amber-100"
                    >
                      <span>
                        Du er logget ind med den fælles adgangskode, og handlinger bærer intet navn.
                      </span>
                      <Link
                        href="/admin/konti"
                        className="inline-flex min-h-11 items-center font-semibold text-amber-50 underline underline-offset-4"
                      >
                        Opret din egen konto
                      </Link>
                    </p>
                  )}
                  {/*
                   * A boundary between <main> and the page, for hydration.
                   *
                   * The panel streams, so the page arrives as its own row of
                   * the Flight payload, after this layout's. When React reaches
                   * <main> before that row, it suspends while reconciling
                   * <main>'s children and later replays <main>. The React that
                   * Next 15.5.28 bundles (19.2 canary) does not rewind the
                   * hydration cursor on that replay: it tries to claim <main>
                   * again from inside it, throws #418, and renders the whole
                   * document again on the client. Measured with the mismatch
                   * instrumented: fiber <main>, cursor on its first child,
                   * about one admin run in three. Inside a boundary the same
                   * wait suspends the boundary instead, and nothing is claimed
                   * twice.
                   */}
                  <Suspense>{children}</Suspense>
                </main>
              </InboxCountProvider>
            </div>
          </>
        ) : (
          <LoginWall state={wall ?? { kind: "unconfigured" }} failed={failed} />
        )}
      </body>
    </html>
  );
}

/** Which screen of the sign-in this request is on. */
async function wallState(stepValue: string | undefined): Promise<WallState> {
  if (!adminConfigured) return { kind: "unconfigured" };
  const step = readStep(stepValue);
  if (step?.kind === "code") return { kind: "code" };
  if (step?.kind === "setup") {
    const setup = await startCodeSetup(step.userId);
    if (setup) return { kind: "setup", ...setup };
  }
  if (step?.kind === "invite" || step?.kind === "reset") {
    const account = await tokenAccount(step.token, step.kind);
    if (account)
      return {
        kind: "password",
        name: account.name,
        email: account.email,
        reset: step.kind === "reset",
      };
  }
  const [accounts, shared] = dbConfigured
    ? await Promise.all([accountsExist(), sharedPasswordOpen()])
    : [false, true];
  return { kind: "signin", accounts, shared, mail: panelMailConfigured() };
}
