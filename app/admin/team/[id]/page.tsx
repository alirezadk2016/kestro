import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeftIcon } from "@/components/admin/icons";
import { notFound } from "next/navigation";

import TeamMemberEditor from "@/components/admin/team/TeamMemberEditor";
import TeamNotice from "@/components/admin/team/TeamNotice";
import { AdminPageHeader } from "@/components/admin/parts";
import { BUTTON, CARD } from "@/components/admin/tokens";
import { requireAdmin } from "@/lib/admin-auth";
import { scalarQuery } from "@/lib/admin-query";
import { formatDate } from "@/lib/i18n";
import { adminTeam } from "@/lib/team-db";
import { ownMessage, PHOTO_OUTCOMES, TEAM_ERRORS } from "@/lib/team-input";

export const metadata: Metadata = { title: "Ret person" };
export const dynamic = "force-dynamic";

/* One person: the photograph, the words, where they stand on the site, and
   the way off it (7 December 2026). */
export default async function AdminTeamMember({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireAdmin();
  const [team, { id }, query] = await Promise.all([adminTeam(), params, searchParams]);
  if (team.state !== "ready") {
    return (
      <div className="space-y-6">
        <AdminPageHeader eyebrow="Websted · team" title="Team" />
        <TeamNotice
          tone="error"
          text={
            team.state === "none"
              ? "Der er ingen database, så teamet kan ikke ændres her."
              : "Databasen svarede ikke. Prøv igen om lidt."
          }
        />
      </div>
    );
  }
  const member = team.members.find((row) => row.id === id);
  if (!member) notFound();

  const holder = (market: "da" | "en") =>
    team.members.find((row) => row.primary_for === market && row.id !== member.id)?.name ?? null;
  const errorText = ownMessage(TEAM_ERRORS, scalarQuery(query.fejl));
  const saved = scalarQuery(query.gemt);
  const photoOutcome = ownMessage(PHOTO_OUTCOMES, scalarQuery(query.foto));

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
        title={member.name}
        description={`${member.role_da}. Sidst ændret ${formatDate(member.updated_at, "da")}.`}
        actions={
          member.visible ? (
            <a
              href={`/om-os#${member.id}`}
              target="_blank"
              rel="noopener noreferrer"
              className={BUTTON}
            >
              Se på siden ↗
            </a>
          ) : undefined
        }
      />

      {saved === "ny" && (
        <TeamNotice
          tone="ok"
          text="Personen er oprettet. Tilføj et billede herunder, så kortet får et ansigt."
        />
      )}
      {saved === "1" && (
        <TeamNotice tone="ok" text="Gemt. Siden viser ændringen ved næste besøg." />
      )}
      {photoOutcome && <TeamNotice tone={photoOutcome.tone} text={photoOutcome.text} />}
      {errorText && <TeamNotice tone="error" text={errorText} />}

      <TeamMemberEditor
        member={member}
        photo={member.photo}
        primaries={{ da: holder("da"), en: holder("en") }}
        after={
          <section
            id="slet"
            aria-labelledby="team-delete-title"
            className={`${CARD} scroll-mt-24 p-5 sm:p-6`}
          >
            <h2 id="team-delete-title" className="font-display text-lg font-bold tracking-tight">
              Slet person
            </h2>
            {member.author ? (
              <p className="mt-2 text-sm leading-6 text-paper/75">
                {member.name} står som forfatter på artikler, så kortet kan ikke slettes eller
                skjules: artiklernes byline og deres Person-data peger på det. Teksten og billedet
                kan ændres.
              </p>
            ) : (
              <form action="/api/admin/team/delete" method="post" className="mt-2 space-y-4">
                <p className="text-sm leading-6 text-paper/75">
                  Personen, teksten og billederne fjernes for altid. Vil du kun tage kortet af
                  siden, så fjern fluebenet ved &quot;Vis på siden&quot; i stedet.
                </p>
                <input type="hidden" name="id" value={member.id} />
                <label className="flex min-h-11 items-start gap-3 text-sm leading-6 text-paper/85">
                  <input
                    type="checkbox"
                    name="confirm"
                    required
                    className="check check-danger mt-[3px]"
                  />
                  Ja, slet {member.name} fra siden
                </label>
                <button
                  type="submit"
                  className="inline-flex min-h-11 items-center justify-center rounded-md border border-red-400/60 bg-red-500/10 px-4 py-2 text-sm font-semibold text-red-100 transition-colors hover:bg-red-500/20 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-300"
                >
                  Slet person
                </button>
              </form>
            )}
          </section>
        }
      />
    </div>
  );
}
