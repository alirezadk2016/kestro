import Link from "next/link";

import TeamAvatar from "@/components/TeamAvatar";
import TeamNotice from "@/components/admin/team/TeamNotice";
import { AdminPageHeader, EmptyState } from "@/components/admin/parts";
import { TeamIcon } from "@/components/admin/icons";
import { BUTTON, CARD, PRIMARY_BUTTON } from "@/components/admin/tokens";
import { requireAdmin } from "@/lib/admin-auth";
import { defaultTeam, type TeamMember } from "@/lib/company";
import { scalarQuery } from "@/lib/admin-catalogue";
import { adminTeam, type AdminTeamMember } from "@/lib/team-db";
import { ownMessage, TEAM_ERRORS, TEAM_LIMITS } from "@/lib/team-input";

export const dynamic = "force-dynamic";

/*
 * The people on the site (7 December 2026): who is on /om-os, in what order,
 * with which photograph and words. The owner asked for it, for the three
 * there now and for whoever comes next.
 */

const asMember = (row: AdminTeamMember): TeamMember => ({
  id: row.id,
  name: row.name,
  role: { da: row.role_da, en: row.role_en },
  bio: { da: row.bio_da, en: row.bio_en },
  ...(row.photo ? { photo: row.photo } : {}),
});

const CHIP = "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium";

export default async function AdminTeam({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireAdmin();
  const [team, query] = await Promise.all([adminTeam(), searchParams]);
  const errorText = ownMessage(TEAM_ERRORS, scalarQuery(query.fejl));
  const moved = scalarQuery(query.flyttet);

  return (
    <div className="space-y-7">
      <AdminPageHeader
        compactMobile
        eyebrow="Websted · team"
        title="Team"
        description="Personerne på Om os, ved artiklerne og ved kontaktformularen. En ændring står på siden ved næste besøg."
        actions={
          <>
            {team.state === "ready" && team.members.length < TEAM_LIMITS.members && (
              <Link href="/admin/team/ny" className={PRIMARY_BUTTON}>
                Tilføj person
              </Link>
            )}
            <a href="/om-os" target="_blank" rel="noopener noreferrer" className={BUTTON}>
              Se Om os ↗
            </a>
          </>
        }
      />

      {scalarQuery(query.slettet) === "1" && (
        <TeamNotice tone="ok" text="Personen er slettet og står ikke længere på siden." />
      )}
      {errorText && <TeamNotice tone="error" text={errorText} />}

      {team.state === "none" && (
        <>
          <EmptyState
            Icon={TeamIcon}
            title="Der er ingen database"
            description="Siden viser det indbyggede team herunder. Forbind databasen i Vercel, så kan personerne, deres tekst og billeder ændres her."
          />
          <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {defaultTeam.map((member) => (
              <li key={member.id} className={`${CARD} flex items-center gap-4 p-4`}>
                <TeamAvatar
                  member={member}
                  lang="da"
                  size={56}
                  tone="quiet"
                  rounded="rounded-xl"
                  className="h-14 w-14"
                />
                <div className="min-w-0">
                  <h2 className="font-semibold text-paper">{member.name}</h2>
                  <p className="text-sm leading-6 text-paper/75">{member.role.da}</p>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}

      {team.state === "error" && (
        <TeamNotice
          tone="error"
          text="Teamet kunne ikke læses: databasen svarede ikke. Siden viser imens det indbyggede team. Prøv igen om lidt."
        />
      )}

      {team.state === "ready" && (
        <section aria-labelledby="team-order" className="space-y-3">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 id="team-order" className="font-display text-lg font-bold tracking-tight">
              Rækkefølgen på siden
            </h2>
            <p className="text-sm text-paper/75">
              {team.members.length} af højst {TEAM_LIMITS.members}. Markedets første kontakt står
              altid først.
            </p>
          </div>
          <ol className="space-y-3">
            {team.members.map((row, index) => {
              const member = asMember(row);
              return (
                <li
                  key={row.id}
                  id={`person-${row.id}`}
                  className={`${CARD} flex scroll-mt-24 flex-wrap items-center gap-4 p-4 sm:flex-nowrap sm:p-5 ${
                    moved === row.id ? "ring-2 ring-brand-300/60" : ""
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className="hidden w-6 flex-none text-center font-display text-sm font-bold tabular-nums text-paper/70 sm:block"
                  >
                    {index + 1}
                  </span>
                  <TeamAvatar
                    member={member}
                    lang="da"
                    size={56}
                    tone="quiet"
                    rounded="rounded-xl"
                    className={`h-14 w-14 ${row.visible ? "" : "opacity-60"}`}
                  />
                  <div className="min-w-0 flex-1">
                    <h3 className="break-words font-semibold text-paper">
                      <Link
                        href={`/admin/team/${row.id}`}
                        /* Inline padding widens the tap to 45px without moving the
                           line: the name alone was 21px tall on a phone (round 6). */
                        className="py-3 underline decoration-white/20 underline-offset-4 hover:decoration-brand-300"
                      >
                        {row.name}
                      </Link>
                    </h3>
                    <p className="text-sm leading-6 text-paper/75">{row.role_da}</p>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {!row.visible && (
                        <span className={`${CHIP} bg-white/[0.08] text-paper/80`}>Skjult</span>
                      )}
                      {row.primary_for && (
                        <span className={`${CHIP} bg-brand-500/20 text-brand-100`}>
                          Første kontakt, {row.primary_for === "da" ? "dansk" : "engelsk"} site
                        </span>
                      )}
                      {row.handles_enquiries && (
                        <span className={`${CHIP} bg-white/[0.08] text-paper/80`}>
                          Svarer på henvendelser
                        </span>
                      )}
                      {row.author && (
                        <span className={`${CHIP} bg-white/[0.08] text-paper/80`}>Forfatter</span>
                      )}
                      {!row.photo && (
                        <span className={`${CHIP} bg-amber-400/15 text-amber-100`}>
                          Intet billede
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="flex w-full flex-none items-center gap-2 sm:w-auto">
                    <Link
                      href={`/admin/team/${row.id}`}
                      className={`${BUTTON} flex-1 sm:flex-none`}
                    >
                      Redigér
                    </Link>
                    {(["up", "down"] as const).map((direction) => {
                      const edge =
                        direction === "up" ? index === 0 : index === team.members.length - 1;
                      return (
                        <form key={direction} action="/api/admin/team/move" method="post">
                          <input type="hidden" name="id" value={row.id} />
                          <input type="hidden" name="dir" value={direction} />
                          <button
                            type="submit"
                            disabled={edge}
                            aria-label={`Flyt ${row.name} ${direction === "up" ? "op" : "ned"}`}
                            className={`${BUTTON} w-11 px-0 disabled:opacity-40`}
                          >
                            <svg
                              aria-hidden="true"
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth={1.75}
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              className={`h-5 w-5 flex-none ${direction === "down" ? "rotate-180" : ""}`}
                            >
                              <path d="M12 19V5M6 11l6-6 6 6" />
                            </svg>
                          </button>
                        </form>
                      );
                    })}
                  </div>
                </li>
              );
            })}
          </ol>
        </section>
      )}
    </div>
  );
}
