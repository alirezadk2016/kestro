import { unstable_cache } from "next/cache";
import { cache } from "react";

import { defaultTeam, type TeamMember } from "@/lib/company";
import { databaseIdentity } from "@/lib/db";
import { publicTeam, teamPhotoPath, type PublicTeamRow } from "@/lib/team-db";
import { phoneHref } from "@/lib/team-input";

/*
 * The team as the pages see it (7 December 2026).
 *
 * Every page that names a person — /om-os, the front page's closing band,
 * /kontakt, the fleet page, every article's byline and Person schema, the
 * feed and llms.txt — reads it here. The pages are static, so the answer is
 * cached under one tag, and the panel's routes call revalidateTag(TEAM_TAG)
 * after every write: the pages that used it are rebuilt at their next visit.
 *
 * It never fails a page. No database, the section never opened, or the
 * database not answering: the built-in team from lib/company.ts.
 */

export const TEAM_TAG = "team";

export function teamMemberFromRow(row: PublicTeamRow): TeamMember {
  const photo = teamPhotoPath(row);
  return {
    id: row.id,
    name: row.name,
    role: { da: row.role_da, en: row.role_en },
    bio: { da: row.bio_da, en: row.bio_en },
    ...(row.email ? { email: row.email } : {}),
    ...(row.phone ? { phoneDisplay: row.phone, phoneHref: phoneHref(row.phone) } : {}),
    ...(photo ? { photo } : {}),
    ...(row.handles_enquiries ? { handlesEnquiries: true } : {}),
    ...(row.primary_for ? { primaryFor: row.primary_for } : {}),
  };
}

/* The key names the shape — change TeamMember, change the key, and an entry
   cached in the old shape is never read as the new one — and the database:
   the cache outlives a build, and a list read from another database (a
   preview's branch, the verification's Postgres) named photographs this one
   does not have. Found by verify on 7 December 2026: a build with no
   database showed a photograph cached by a local run against the fixture. */
const stored = unstable_cache(
  async (): Promise<TeamMember[] | null> => {
    /* Once more after a moment before giving up: a page built while the
       database woke up would otherwise keep the built-in team until the
       next save or deploy, since the pages are static. */
    const rows = await publicTeam().catch(async () => {
      await new Promise((resolve) => setTimeout(resolve, 400));
      return publicTeam();
    });
    return rows ? rows.map(teamMemberFromRow) : null;
  },
  ["team-v1", databaseIdentity],
  { tags: [TEAM_TAG] },
);

/** The visible team, in the panel's order. Never empty. */
export const getTeam = cache(async (): Promise<TeamMember[]> => {
  try {
    const team = await stored();
    return team?.length ? team : defaultTeam;
  } catch (error) {
    console.error("team: showing the built-in team; the database could not be read", error);
    return defaultTeam;
  }
});
