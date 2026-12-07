import { randomBytes } from "node:crypto";

import { adminAuthed } from "@/lib/admin-auth";
import { defaultTeam } from "@/lib/company";
import { teamDatabase as sql } from "@/lib/db";
import { guides } from "@/lib/guides";
import { PHOTO_VERSION, TEAM_ID, TEAM_LIMITS, teamIdFrom, type TeamInput } from "@/lib/team-input";

/*
 * The team, kept in the database (7 December 2026).
 *
 * The owner asked for a place in the panel to keep the people on the site —
 * the three there now and whoever comes next — with a photograph and a short
 * presentation each. Until then they lived in lib/company.ts and a photo was
 * a file in the repository, so a new face or a corrected sentence was a
 * deploy.
 *
 * Every exported function opens with adminOnly(), except the two public
 * reads, which return what a page already shows: the visible people's names,
 * roles, presentations and contact lines, and a photograph by the address a
 * page printed. attack.mjs checks both from the source.
 *
 * The pages read through getTeam() in lib/team.ts, which caches the answer
 * under one tag; every write here is followed by revalidateTag() in its route,
 * so a saved change is on the site at the next visit, not the next deploy.
 */

/** A row as a page needs it. */
export type PublicTeamRow = {
  id: string;
  name: string;
  role_da: string;
  role_en: string;
  bio_da: string;
  bio_en: string;
  email: string | null;
  phone: string | null;
  handles_enquiries: boolean;
  primary_for: "da" | "en" | null;
  photo_static: string | null;
  photo_version: string | null;
};

/** A row as the panel needs it. */
export type AdminTeamMember = PublicTeamRow & {
  visible: boolean;
  position: number;
  updated_at: string;
  /** Credited on an article: cannot be hidden or deleted. */
  author: boolean;
  /** Where the photograph is served, if there is one. */
  photo: string | null;
};

export type TeamState =
  { state: "ready"; members: AdminTeamMember[] } | { state: "none" } | { state: "error" };

export type TeamWrite<T = string> =
  { ok: true; value: T } | { ok: false; error: "db" | "missing" | "author" | "full" };

/* The people an article names as its author. Hiding or deleting one would
   leave a byline pointing at a card that is not there. */
const AUTHORS = new Set(guides.map((guide) => guide.author));

/** Where a photograph is served from: the stored one, or the one in the repository. */
export const teamPhotoPath = (row: Pick<PublicTeamRow, "id" | "photo_static" | "photo_version">) =>
  row.photo_version && TEAM_ID.test(row.id) && PHOTO_VERSION.test(row.photo_version)
    ? `/team-foto/${row.id}/${row.photo_version}.webp`
    : row.photo_static;

async function adminOnly(what: string): Promise<void> {
  if (await adminAuthed()) return;
  throw new Error(`team: refused to ${what} without an admin session`);
}

/* The relation does not exist yet: the section has never been opened, so
   the site shows the built-in team. Not an error. */
const missingTable = (error: unknown) =>
  String((error as { code?: unknown } | null)?.code ?? "") === "42P01";

/* Another instance created the same object at the same moment; see the note
   on CONCURRENT_DDL in lib/db.ts. */
const concurrentDdl = (error: unknown) =>
  ["23505", "42P07", "42701", "42710"].includes(
    String((error as { code?: unknown } | null)?.code ?? ""),
  );

let ready: Promise<void> | null = null;

function ensureTeamSchema(): Promise<void> {
  if (!sql) return Promise.resolve();
  if (ready) return ready;
  ready = createTeamSchema()
    .catch((error) => {
      if (!concurrentDdl(error)) throw error;
      return createTeamSchema();
    })
    .catch((error) => {
      ready = null;
      throw error;
    });
  return ready;
}

async function createTeamSchema(): Promise<void> {
  const db = sql;
  if (!db) return;
  await db`
    CREATE TABLE IF NOT EXISTS team_members (
      id                TEXT PRIMARY KEY,
      name              TEXT NOT NULL,
      role_da           TEXT NOT NULL,
      role_en           TEXT NOT NULL,
      bio_da            TEXT NOT NULL,
      bio_en            TEXT NOT NULL,
      email             TEXT,
      phone             TEXT,
      handles_enquiries BOOLEAN NOT NULL DEFAULT false,
      primary_for       TEXT CHECK (primary_for IN ('da', 'en')),
      visible           BOOLEAN NOT NULL DEFAULT true,
      position          INTEGER NOT NULL DEFAULT 0,
      photo_static      TEXT,
      photo_version     TEXT,
      updated_at        TIMESTAMPTZ NOT NULL DEFAULT now()
    )`;
  /* One first contact per market, held by the database and not only by the
     route that sets it. */
  await db`CREATE UNIQUE INDEX IF NOT EXISTS team_members_primary_idx ON team_members (primary_for) WHERE primary_for IS NOT NULL`;
  /*
   * The photographs, as base64 text: a 640px WebP is 30 to 60 kB, a team is
   * a handful of people, and text travels through the HTTP driver (and the
   * verification's Postgres) without a type of its own. A replaced one is
   * kept for a day, because a page cached before the change still names it.
   */
  await db`
    CREATE TABLE IF NOT EXISTS team_photos (
      member_id  TEXT NOT NULL REFERENCES team_members(id) ON DELETE CASCADE,
      version    TEXT NOT NULL,
      data       TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      PRIMARY KEY (member_id, version)
    )`;
  /* When a photograph stopped being the one shown: its day of grace runs
     from here, not from its upload. Counted from the upload, a photograph
     two days old was deleted the moment it was replaced, under pages that
     still named it. */
  await db`ALTER TABLE team_photos ADD COLUMN IF NOT EXISTS replaced_at TIMESTAMPTZ`;
  await db`CREATE TABLE IF NOT EXISTS team_meta (key TEXT PRIMARY KEY, at TIMESTAMPTZ NOT NULL DEFAULT now())`;

  /*
   * The first time the section opens, it starts from the team the site
   * already shows. Once, marked in team_meta, so deleting people never
   * brings them back. One transaction, so a seed is whole or not at all;
   * ON CONFLICT without a target covers the id and the first-contact index,
   * which is what two instances seeding at the same moment would meet.
   */
  const seed = defaultTeam.map(
    (member, index) => db`
      INSERT INTO team_members (id, name, role_da, role_en, bio_da, bio_en, email, phone,
        handles_enquiries, primary_for, visible, position, photo_static)
      SELECT ${member.id}, ${member.name}, ${member.role.da}, ${member.role.en},
        ${member.bio.da}, ${member.bio.en}, ${member.email ?? null}, ${member.phoneDisplay ?? null},
        ${Boolean(member.handlesEnquiries)}, ${member.primaryFor ?? null}, true, ${index},
        ${member.photo ?? null}
      WHERE NOT EXISTS (SELECT 1 FROM team_meta WHERE key = 'seeded')
      ON CONFLICT DO NOTHING`,
  );
  await db.transaction([
    ...seed,
    db`INSERT INTO team_meta (key) VALUES ('seeded') ON CONFLICT DO NOTHING`,
  ]);
}

const PUBLIC_COLUMNS = `id, name, role_da, role_en, bio_da, bio_en, email, phone,
  handles_enquiries, primary_for, photo_static, photo_version`;

/**
 * The visible team, for the pages. No gate: it is what /om-os prints.
 *
 * Null when there is nothing stored to read — no database, the section never
 * opened, or nobody visible — so the caller shows the built-in team. Any
 * other failure is thrown, so the cache in lib/team.ts does not keep it.
 */
export async function publicTeam(): Promise<PublicTeamRow[] | null> {
  if (!sql) return null;
  try {
    const rows = (await sql.query(
      `SELECT ${PUBLIC_COLUMNS} FROM team_members WHERE visible ORDER BY position, name`,
    )) as PublicTeamRow[];
    return rows.length ? rows : null;
  } catch (error) {
    if (missingTable(error)) return null;
    throw error;
  }
}

/**
 * A photograph, by the address a page printed. No gate: it is an image on a
 * public page. The address carries a random version, so it is not a list.
 */
export async function publicTeamPhoto(id: string, version: string): Promise<Buffer | null> {
  if (!sql || !TEAM_ID.test(id) || !PHOTO_VERSION.test(version)) return null;
  try {
    const rows = (await sql`
      SELECT data FROM team_photos WHERE member_id = ${id} AND version = ${version}`) as {
      data: string;
    }[];
    return rows[0] ? Buffer.from(rows[0].data, "base64") : null;
  } catch (error) {
    if (missingTable(error)) return null;
    throw error;
  }
}

const adminRow = (row: Omit<AdminTeamMember, "author" | "photo">): AdminTeamMember => ({
  ...row,
  position: Number(row.position),
  author: AUTHORS.has(row.id),
  photo: teamPhotoPath(row),
});

/** Everyone, hidden included, in the order the pages use. */
export async function adminTeam(): Promise<TeamState> {
  await adminOnly("read the team");
  if (!sql) return { state: "none" };
  try {
    await ensureTeamSchema();
    const rows = (await sql.query(
      `SELECT ${PUBLIC_COLUMNS}, visible, position, to_char(updated_at AT TIME ZONE 'Europe/Copenhagen', 'YYYY-MM-DD') AS updated_at
         FROM team_members ORDER BY position, name`,
    )) as Omit<AdminTeamMember, "author" | "photo">[];
    return { state: "ready", members: rows.map(adminRow) };
  } catch (error) {
    console.error("team: could not read the team", error);
    return { state: "error" };
  }
}

/** One person, for the edit page. */
export async function adminTeamMember(id: string): Promise<AdminTeamMember | null | "error"> {
  await adminOnly("read a team member");
  if (!sql || !TEAM_ID.test(id)) return null;
  try {
    await ensureTeamSchema();
    const rows = (await sql.query(
      `SELECT ${PUBLIC_COLUMNS}, visible, position, to_char(updated_at AT TIME ZONE 'Europe/Copenhagen', 'YYYY-MM-DD') AS updated_at
         FROM team_members WHERE id = $1`,
      [id],
    )) as Omit<AdminTeamMember, "author" | "photo">[];
    return rows[0] ? adminRow(rows[0]) : null;
  } catch (error) {
    console.error("team: could not read a member", error);
    return "error";
  }
}

/* Setting a first contact takes it from whoever had it, in the same
   transaction as the write that gives it. */
const releasePrimary = (market: "da" | "en" | null, id: string) =>
  sql!`UPDATE team_members SET primary_for = NULL WHERE primary_for = ${market} AND id <> ${id}`;

/** A new person. Returns the id the pages will know them by. */
export async function createTeamMember(input: TeamInput): Promise<TeamWrite> {
  await adminOnly("add a team member");
  if (!sql) return { ok: false, error: "db" };
  try {
    await ensureTeamSchema();
    const existing = (await sql`SELECT id, position FROM team_members`) as {
      id: string;
      position: number;
    }[];
    if (existing.length >= TEAM_LIMITS.members) return { ok: false, error: "full" };
    const taken = new Set(existing.map((row) => row.id));
    const base = teamIdFrom(input.name);
    const position = existing.reduce((max, row) => Math.max(max, Number(row.position)), -1) + 1;
    /* The free id is looked for outside the transaction, so a second
       request for the same name at the same moment can take it first; the
       insert then meets the key, and the next number is tried. */
    for (let n = 1, attempt = 0; attempt < 5; attempt++) {
      let id = n === 1 ? base : `${base}-${n}`;
      while (taken.has(id)) id = `${base}-${++n}`;
      try {
        await sql.transaction([
          releasePrimary(input.primaryFor, id),
          sql`
            INSERT INTO team_members (id, name, role_da, role_en, bio_da, bio_en, email, phone,
              handles_enquiries, primary_for, visible, position)
            VALUES (${id}, ${input.name}, ${input.roleDa}, ${input.roleEn}, ${input.bioDa},
              ${input.bioEn}, ${input.email}, ${input.phone}, ${input.handlesEnquiries},
              ${input.primaryFor}, ${input.visible}, ${position})`,
        ]);
        return { ok: true, value: id };
      } catch (error) {
        if (String((error as { code?: unknown } | null)?.code ?? "") !== "23505") throw error;
        taken.add(id);
      }
    }
    return { ok: false, error: "db" };
  } catch (error) {
    console.error("team: could not add a member", error);
    return { ok: false, error: "db" };
  }
}

/** A person's words and settings. The id never changes. */
export async function updateTeamMember(id: string, input: TeamInput): Promise<TeamWrite> {
  await adminOnly("change a team member");
  if (!sql || !TEAM_ID.test(id)) return { ok: false, error: sql ? "missing" : "db" };
  if (AUTHORS.has(id) && !input.visible) return { ok: false, error: "author" };
  try {
    await ensureTeamSchema();
    const results = (await sql.transaction([
      releasePrimary(input.primaryFor, id),
      sql`
        UPDATE team_members SET
          name = ${input.name}, role_da = ${input.roleDa}, role_en = ${input.roleEn},
          bio_da = ${input.bioDa}, bio_en = ${input.bioEn}, email = ${input.email},
          phone = ${input.phone}, handles_enquiries = ${input.handlesEnquiries},
          primary_for = ${input.primaryFor}, visible = ${input.visible}, updated_at = now()
        WHERE id = ${id}
        RETURNING id`,
    ])) as unknown[][];
    return results[1]?.length ? { ok: true, value: id } : { ok: false, error: "missing" };
  } catch (error) {
    console.error("team: could not change a member", error);
    return { ok: false, error: "db" };
  }
}

/**
 * A new photograph, already squared and re-encoded by lib/team-photo.ts.
 * Returns the address it is served at.
 */
export async function setTeamPhoto(id: string, webp: Buffer): Promise<TeamWrite> {
  await adminOnly("change a team photo");
  if (!sql || !TEAM_ID.test(id)) return { ok: false, error: sql ? "missing" : "db" };
  const version = randomBytes(8).toString("hex");
  try {
    await ensureTeamSchema();
    const results = (await sql.transaction([
      sql`
        INSERT INTO team_photos (member_id, version, data)
        SELECT id, ${version}, ${webp.toString("base64")} FROM team_members WHERE id = ${id}`,
      sql`
        UPDATE team_photos SET replaced_at = now()
        WHERE member_id = ${id} AND version <> ${version} AND replaced_at IS NULL`,
      sql`
        UPDATE team_members SET photo_version = ${version}, photo_static = NULL, updated_at = now()
        WHERE id = ${id}
        RETURNING id`,
      /* A replaced photograph goes a day after it was replaced, when no
         cached page names it any more. */
      sql`DELETE FROM team_photos WHERE replaced_at < now() - interval '1 day'`,
    ])) as unknown[][];
    if (!results[2]?.length) return { ok: false, error: "missing" };
    return { ok: true, value: `/team-foto/${id}/${version}.webp` };
  } catch (error) {
    console.error("team: could not store a photo", error);
    return { ok: false, error: "db" };
  }
}

/** Back to the monogram. */
export async function removeTeamPhoto(id: string): Promise<TeamWrite> {
  await adminOnly("remove a team photo");
  if (!sql || !TEAM_ID.test(id)) return { ok: false, error: sql ? "missing" : "db" };
  try {
    await ensureTeamSchema();
    const results = (await sql.transaction([
      sql`
        UPDATE team_photos SET replaced_at = now()
        WHERE member_id = ${id} AND replaced_at IS NULL`,
      sql`
        UPDATE team_members SET photo_version = NULL, photo_static = NULL, updated_at = now()
        WHERE id = ${id}
        RETURNING id`,
    ])) as unknown[][];
    return results[1]?.length ? { ok: true, value: id } : { ok: false, error: "missing" };
  } catch (error) {
    console.error("team: could not remove a photo", error);
    return { ok: false, error: "db" };
  }
}

/** One place up or down. The whole order is written again, so it stays 0..n. */
export async function moveTeamMember(id: string, direction: "up" | "down"): Promise<TeamWrite> {
  await adminOnly("reorder the team");
  if (!sql || !TEAM_ID.test(id)) return { ok: false, error: sql ? "missing" : "db" };
  try {
    await ensureTeamSchema();
    const order = (
      (await sql`SELECT id FROM team_members ORDER BY position, name`) as { id: string }[]
    ).map((row) => row.id);
    const at = order.indexOf(id);
    if (at < 0) return { ok: false, error: "missing" };
    const to = direction === "up" ? at - 1 : at + 1;
    if (to < 0 || to >= order.length) return { ok: true, value: id };
    [order[at], order[to]] = [order[to], order[at]];
    const db = sql;
    await db.transaction(
      order.map(
        (member, position) =>
          db`UPDATE team_members SET position = ${position} WHERE id = ${member}`,
      ),
    );
    return { ok: true, value: id };
  } catch (error) {
    console.error("team: could not reorder", error);
    return { ok: false, error: "db" };
  }
}

/** Gone for good, photographs with them. Not an author. */
export async function deleteTeamMember(id: string): Promise<TeamWrite> {
  await adminOnly("delete a team member");
  if (!sql || !TEAM_ID.test(id)) return { ok: false, error: sql ? "missing" : "db" };
  if (AUTHORS.has(id)) return { ok: false, error: "author" };
  try {
    await ensureTeamSchema();
    const rows = (await sql`DELETE FROM team_members WHERE id = ${id} RETURNING id`) as {
      id: string;
    }[];
    return rows.length ? { ok: true, value: id } : { ok: false, error: "missing" };
  } catch (error) {
    console.error("team: could not delete a member", error);
    return { ok: false, error: "db" };
  }
}
