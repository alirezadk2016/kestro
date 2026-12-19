/*
 * A skeleton while a panel page reads (14 December 2026: no sentence about
 * what is being fetched, since that depends on the page). A missing message
 * still answers 200, not 404: the page renders inside the layout's
 * <Suspense> (see the layout for why that boundary must stay), so its
 * notFound() comes after the status is sent. The panel's own "Findes ikke"
 * page is what the reader sees.
 */
"use client";

import { useFrameT } from "@/components/admin/AdminFrame";

export default function Loading() {
  /* Read aloud in the frame's language (19 December 2026). */
  const t = useFrameT();
  return (
    <div role="status" aria-live="polite" className="py-8">
      <p className="sr-only">{t("Henter siden…")}</p>
      <div aria-hidden="true" className="space-y-3">
        <div className="h-7 w-48 rounded bg-white/10" />
        <div className="h-3 w-72 max-w-full rounded bg-white/[0.07]" />
        <div className="h-28 rounded-xl border border-white/10 bg-white/[0.025]" />
      </div>
    </div>
  );
}
