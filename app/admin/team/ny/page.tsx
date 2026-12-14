import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeftIcon } from "@/components/admin/icons";

import TeamMemberEditor from "@/components/admin/team/TeamMemberEditor";
import TeamNotice from "@/components/admin/team/TeamNotice";
import { AdminPageHeader } from "@/components/admin/parts";
import { requireAdmin } from "@/lib/admin-auth";
import { scalarQuery } from "@/lib/admin-query";
import { adminTeam } from "@/lib/team-db";
import { ownMessage, TEAM_ERRORS, TEAM_LIMITS } from "@/lib/team-input";

export const metadata: Metadata = { title: "Ny person" };
export const dynamic = "force-dynamic";

/* A new person on the site (7 December 2026). The photograph comes next,
   on the person's own page, which opens as soon as this is saved. */
export default async function AdminTeamNew({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireAdmin();
  const [team, query] = await Promise.all([adminTeam(), searchParams]);
  const errorText = ownMessage(TEAM_ERRORS, scalarQuery(query.fejl));
  const members = team.state === "ready" ? team.members : [];
  const holder = (market: "da" | "en") =>
    members.find((member) => member.primary_for === market)?.name ?? null;

  return (
    <div className="space-y-6">
      <nav aria-label="Brødkrumme" className="text-sm">
        <Link
          href="/admin/team"
          className="inline-flex min-h-[44px] items-center gap-2 text-sm text-paper/75 hover:text-paper"
        >
          <ArrowLeftIcon />
          Team
        </Link>
      </nav>
      <AdminPageHeader
        eyebrow="Websted · team"
        title="Ny person"
        description="Navn, rolle og en kort præsentation på dansk og engelsk. Billedet tilføjes bagefter."
      />
      {errorText && <TeamNotice tone="error" text={errorText} />}
      {team.state !== "ready" ? (
        <TeamNotice
          tone="error"
          text={
            team.state === "none"
              ? "Der er ingen database, så en ny person kan ikke gemmes her."
              : "Databasen svarede ikke. Prøv igen om lidt."
          }
        />
      ) : members.length >= TEAM_LIMITS.members ? (
        <TeamNotice tone="error" text={TEAM_ERRORS.full} />
      ) : (
        <TeamMemberEditor
          member={null}
          photo={null}
          primaries={{ da: holder("da"), en: holder("en") }}
        />
      )}
    </div>
  );
}
