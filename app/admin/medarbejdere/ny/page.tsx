import Link from "next/link";

import { ArrowLeftIcon } from "@/components/admin/icons";
import { CARD, PAGE_TITLE, PRIMARY_BUTTON } from "@/components/admin/tokens";
import { PROBLEM } from "@/components/staff/admin-notices";
import StaffFields from "@/components/staff/StaffFields";
import { requireAdmin } from "@/lib/admin-auth";
import { adminDepartments } from "@/lib/staff-db";
import { localDate } from "@/lib/staff-time";

export const dynamic = "force-dynamic";

/* A new employee (28 November 2026). requireAdmin() first. */
export default async function NewStaffPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireAdmin();
  const departments = await adminDepartments();
  const fejl = (await searchParams).fejl;
  const problem = typeof fejl === "string" ? PROBLEM[fejl] : undefined;
  return (
    <div className="space-y-6">
      <header>
        <Link
          href="/admin/medarbejdere"
          className="inline-flex min-h-[44px] items-center gap-2 text-sm text-paper/75 hover:text-paper"
        >
          <ArrowLeftIcon />
          Medarbejdere
        </Link>
        <h1 className={`${PAGE_TITLE} mt-1`}>Ny medarbejder</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-paper/75">
          Medarbejderen får et nummer, et brugernavn ud fra navnet og en PIN-kode på seks cifre.
          PIN-koden vises én gang, på næste side. Fast arbejdstid sætter du bagefter på
          medarbejderens side.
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
        <StaffFields today={localDate(new Date())} departments={departments} />
        <div className="sm:col-span-2">
          <button className={PRIMARY_BUTTON}>Opret medarbejder</button>
        </div>
      </form>
    </div>
  );
}
