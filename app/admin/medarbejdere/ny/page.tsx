import type { Metadata } from "next";
import Link from "next/link";

import { ArrowLeftIcon } from "@/components/admin/icons";
import PanelFrame from "@/components/admin/PanelFrame";
import PanelLanguageSwitch from "@/components/admin/PanelLanguageSwitch";
import { CARD, PAGE_TITLE, PRIMARY_BUTTON } from "@/components/admin/tokens";
import { PROBLEM } from "@/components/staff/admin-notices";
import StaffFields from "@/components/staff/StaffFields";
import { requireAdmin } from "@/lib/admin-auth";
import { COMMON } from "@/lib/panel-i18n/common";
import { FORMS } from "@/lib/panel-i18n/forms";
import { panelT } from "@/lib/panel-i18n/server";
import { adminDepartments } from "@/lib/staff-db";
import { staffEmailConfigured } from "@/lib/staff-notify";
import { localDate } from "@/lib/staff-time";

export async function generateMetadata(): Promise<Metadata> {
  const t = await panelT(COMMON, FORMS);
  return { title: t("Ny medarbejder") };
}
export const dynamic = "force-dynamic";

/* A new employee (28 November 2026). requireAdmin() first. */
export default async function NewStaffPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireAdmin();
  const t = await panelT(COMMON, FORMS);
  const departments = await adminDepartments();
  const fejl = (await searchParams).fejl;
  const problem = typeof fejl === "string" && PROBLEM[fejl] ? t(PROBLEM[fejl]) : undefined;
  return (
    <PanelFrame t={t}>
      <div className="space-y-6">
        <header>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Link
              href="/admin/medarbejdere"
              className="inline-flex min-h-[44px] items-center gap-2 text-sm text-paper/75 hover:text-paper"
            >
              <ArrowLeftIcon />
              {t("Medarbejdere")}
            </Link>
            <PanelLanguageSwitch current={t.lang} label={t("Sprog")} />
          </div>
          <h1 className={`${PAGE_TITLE} mt-1`}>{t("Ny medarbejder")}</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-paper/75">
            {t(
              "Medarbejderen får et nummer, et brugernavn ud fra navnet og en PIN-kode på seks cifre. PIN-koden vises én gang, på næste side. Fast arbejdstid sætter du bagefter på medarbejderens side.",
            )}
          </p>
        </header>
        {problem && (
          <p role="status" className={`${CARD} px-4 py-3 text-sm text-amber-200`}>
            {problem}
          </p>
        )}
        <form
          method="post"
          action="/api/admin/medarbejdere/staff"
          className={`${CARD} grid gap-4 p-5 sm:grid-cols-2`}
        >
          <input type="hidden" name="op" value="create" />
          <StaffFields t={t} today={localDate(new Date())} departments={departments} />
          {staffEmailConfigured() && (
            <label className="flex min-h-[44px] items-start gap-3 text-sm leading-6 sm:col-span-2">
              <input type="checkbox" name="invite" defaultChecked className="check mt-1" />
              <span>
                {t("Send en invitation på e-mail")}
                <span className="block text-[13px] text-paper/75">
                  {t(
                    "Med stempelurets adresse, nummeret og en kode, så medarbejderen selv vælger sin PIN-kode. Koden gælder i syv dage.",
                  )}
                </span>
              </span>
            </label>
          )}
          <div className="sm:col-span-2">
            <button className={PRIMARY_BUTTON}>{t("Opret medarbejder")}</button>
          </div>
        </form>
      </div>
    </PanelFrame>
  );
}
