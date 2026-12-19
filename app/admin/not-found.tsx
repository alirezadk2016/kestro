"use client";

import Link from "next/link";

import { useFrameT } from "@/components/admin/AdminFrame";

/*
 * A page in the panel that does not exist, or a message, a contact or an
 * employee that is gone (14 December 2026): said in the panel's own words
 * instead of the public site's 404. It shows nothing from the archive. In
 * the frame's language (19 December 2026): a deleted employee's page, opened
 * from an old notice, said «Findes ikke» inside the Persian staff section.
 */
export default function AdminNotFound() {
  const t = useFrameT();
  return (
    <div className="py-10">
      <h1 className="font-display text-2xl font-extrabold tracking-tight">{t("Findes ikke")}</h1>
      <p className="mt-2 max-w-xl text-sm leading-6 text-paper/75">
        {t("Siden findes ikke, eller det, den viste, er slettet. Brug søgningen, eller gå til oversigten.")}
      </p>
      <div className="mt-5 flex flex-wrap gap-3">
        <Link
          href="/admin/soeg"
          className="inline-flex min-h-11 items-center rounded-md border border-white/15 px-4 text-sm font-medium text-paper/90 hover:bg-white/5"
        >
          {t("Søg i panelet")}
        </Link>
        <Link
          href="/admin"
          className="inline-flex min-h-11 items-center px-2 text-sm font-medium text-brand-200 underline underline-offset-4"
        >
          {t("Oversigten")}
        </Link>
      </div>
    </div>
  );
}
