import { createHash, randomUUID, timingSafeEqual } from "node:crypto";

import { actorName, adminAuthed, currentAdmin } from "@/lib/admin-auth";
import { panelMailConfigured, sendPanelMail } from "@/lib/admin-mail";
import { company } from "@/lib/company";
import { ensureArchive, salesDatabase as sql, saveScheduledSearchConsoleReport } from "@/lib/db";
import { runAsSchedule } from "@/lib/schedule-context";
import { fetchSearchConsoleReport, searchConsoleSyncConfigured } from "@/lib/search-console-provider";
import { SITE_ORIGIN } from "@/lib/site";

/*
 * The panel's sales tools (14 December 2026): a stage and a value on each
 * enquiry, quotes with their own numbers and a PDF, reply templates the
 * panel can edit, the figures the overview shows, the jobs the schedule
 * runs every morning, and the owner's full backup.
 *
 * Every export opens with a gate as lib/db.ts's do: adminOnly() for the
 * panel, ownerOnly() for the backup, sweepOnly() for the schedule. A price
 * here is what the person writing the quote typed; the site has no prices
 * of its own, and none is invented here.
 */

class SalesDenied extends Error {}

async function adminOnly(what: string): Promise<void> {
  if (await adminAuthed()) return;
  throw new SalesDenied(`sales: refused ${what} without an admin session`);
}

async function ownerOnly(what: string): Promise<void> {
  const actor = await currentAdmin();
  if (actor?.role === "owner") return;
  throw new SalesDenied(`sales: ${what} needs an owner`);
}

const rowsOf = async <T>(query: unknown) => (await query) as T[];

export const STAGES = ["lead", "quoted", "won", "lost"] as const;
export type Stage = (typeof STAGES)[number];
export const STAGE_LABEL: Record<Stage, string> = {
  lead: "Ny henvendelse",
  quoted: "Tilbud sendt",
  won: "Vundet",
  lost: "Tabt",
};

const kroner = (ore: number) =>
  `${(ore / 100).toLocaleString("da-DK", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} kr.`;

/* -------------------------------------------------------------------------- */
/* Schema                                                                      */
/* -------------------------------------------------------------------------- */

let ready: Promise<void> | null = null;
function ensureSchema(): Promise<void> {
  if (!sql) return Promise.resolve();
  if (ready) return ready;
  const db = sql;
  const create = async () => {
    await ensureArchive();
    await db`CREATE TABLE IF NOT EXISTS reply_templates (
      id TEXT PRIMARY KEY,
      label TEXT NOT NULL,
      body_da TEXT NOT NULL,
      body_en TEXT NOT NULL DEFAULT '',
      position INT NOT NULL DEFAULT 0,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )`;
    await db`CREATE TABLE IF NOT EXISTS enquiry_quotes (
      id TEXT PRIMARY KEY,
      enquiry_id TEXT NOT NULL REFERENCES enquiries(id) ON DELETE CASCADE,
      number TEXT NOT NULL UNIQUE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      created_by TEXT NOT NULL DEFAULT '',
      lang TEXT NOT NULL DEFAULT 'da',
      lines JSONB NOT NULL,
      note TEXT NOT NULL DEFAULT '',
      valid_days INT NOT NULL DEFAULT 14,
      total_ore BIGINT NOT NULL,
      sent_at TIMESTAMPTZ
    )`;
    await db`CREATE INDEX IF NOT EXISTS enquiry_quotes_enquiry_idx ON enquiry_quotes (enquiry_id, created_at DESC)`;
    await db`CREATE TABLE IF NOT EXISTS admin_jobs (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      at TIMESTAMPTZ NOT NULL DEFAULT now()
    )`;
  };
  const duplicate = (error: unknown) =>
    ["23505", "42P07", "42701", "42710"].includes(
      String((error as { code?: unknown } | null)?.code ?? ""),
    );
  ready = create()
    .catch((error) => {
      if (!duplicate(error)) throw error;
      return create();
    })
    .catch((error) => {
      ready = null;
      throw error;
    });
  return ready;
}

/* -------------------------------------------------------------------------- */
/* Stage and value                                                             */
/* -------------------------------------------------------------------------- */

/**
 * An enquiry's sales stage and the deal's value (in øre, or null). A line
 * goes into its history only when something changed.
 */
export async function updateDeal(
  id: string,
  input: { stage: Stage; dealOre: number | null },
): Promise<boolean> {
  await adminOnly("sales stage changes");
  if (!sql || !STAGES.includes(input.stage)) return false;
  if (input.dealOre !== null && (!Number.isSafeInteger(input.dealOre) || input.dealOre < 0))
    return false;
  try {
    await ensureSchema();
    const detail = `Salgstrin: ${STAGE_LABEL[input.stage].toLowerCase()}. Værdi: ${input.dealOre === null ? "ingen" : kroner(input.dealOre)}.`;
    const rows = await rowsOf<{ matched: number }>(sql`
      WITH previous AS (SELECT id, stage, deal_ore FROM enquiries WHERE id = ${id} FOR UPDATE),
      changed AS (UPDATE enquiries e SET stage = ${input.stage}, deal_ore = ${input.dealOre}
        FROM previous p
        WHERE e.id = p.id AND (p.stage IS DISTINCT FROM ${input.stage} OR p.deal_ore IS DISTINCT FROM ${input.dealOre}::bigint)
        RETURNING e.id),
      logged AS (INSERT INTO enquiry_events (id, enquiry_id, kind, detail, actor)
        SELECT ${randomUUID()}, id, 'stage', ${detail}, ${await actorName()} FROM changed RETURNING id)
      SELECT (SELECT count(*)::int FROM previous) AS matched`);
    return Number(rows[0]?.matched) > 0;
  } catch {
    console.error("updateDeal failed");
    return false;
  }
}

/* -------------------------------------------------------------------------- */
/* Reply templates                                                             */
/* -------------------------------------------------------------------------- */

export type ReplyTemplate = {
  id: string;
  label: string;
  body_da: string;
  body_en: string;
  position: number;
};

const SEEDED: Omit<ReplyTemplate, "id" | "position">[] = [
  {
    label: "Bekræft modtagelse",
    body_da: "Hej {fornavn},\n\nTak for din henvendelse til Kestro.\n\nVenlig hilsen\nKestro",
    body_en: "Hi {fornavn},\n\nThank you for contacting Kestro.\n\nKind regards\nKestro",
  },
  {
    label: "Bed om flere oplysninger",
    body_da:
      "Hej {fornavn},\n\nTak for din henvendelse. Vil du sende modelnavn og en kort beskrivelse af dit behov, så vi kan vurdere det nærmere?\n\nVenlig hilsen\nKestro",
    body_en:
      "Hi {fornavn},\n\nThank you for your enquiry. Could you send us the model name and a short description of what you need, so we can look at it more closely?\n\nKind regards\nKestro",
  },
];

/** The templates, in their order. The two first ones are written once, the first time. */
export async function listTemplates(): Promise<ReplyTemplate[]> {
  await adminOnly("reply templates");
  if (!sql) return SEEDED.map((item, index) => ({ ...item, id: `seed-${index}`, position: index }));
  try {
    await ensureSchema();
    const seeded = await rowsOf<{ key: string }>(sql`
      INSERT INTO admin_jobs (key, value) VALUES ('templates_seeded', '1')
      ON CONFLICT (key) DO NOTHING RETURNING key`);
    if (seeded.length)
      for (const [index, item] of SEEDED.entries())
        await sql`INSERT INTO reply_templates (id, label, body_da, body_en, position)
                  VALUES (${randomUUID()}, ${item.label}, ${item.body_da}, ${item.body_en}, ${index})`;
    return await rowsOf<ReplyTemplate>(
      sql`SELECT id, label, body_da, body_en, position FROM reply_templates ORDER BY position, label`,
    );
  } catch {
    console.error("listTemplates failed");
    return [];
  }
}

export async function saveTemplate(input: {
  id: string | null;
  label: string;
  bodyDa: string;
  bodyEn: string;
}): Promise<string | null> {
  await adminOnly("saving a reply template");
  if (!sql) return "Panelet har ingen database.";
  const label = input.label.trim().slice(0, 60);
  const bodyDa = input.bodyDa.trim().slice(0, 4000);
  const bodyEn = input.bodyEn.trim().slice(0, 4000);
  if (!label) return "Skabelonen skal have et navn.";
  if (!bodyDa) return "Skriv den danske tekst.";
  await ensureSchema();
  if (input.id) {
    const rows = await rowsOf<{ id: string }>(sql`
      UPDATE reply_templates SET label = ${label}, body_da = ${bodyDa}, body_en = ${bodyEn}, updated_at = now()
       WHERE id = ${input.id} RETURNING id`);
    return rows.length ? null : "Skabelonen findes ikke længere.";
  }
  const count = await rowsOf<{ n: number }>(sql`SELECT count(*)::int AS n FROM reply_templates`);
  if (Number(count[0]?.n ?? 0) >= 20) return "Der kan højst være 20 skabeloner.";
  await sql`INSERT INTO reply_templates (id, label, body_da, body_en, position)
            VALUES (${randomUUID()}, ${label}, ${bodyDa}, ${bodyEn},
                    (SELECT coalesce(max(position), -1) + 1 FROM reply_templates))`;
  return null;
}

export async function deleteTemplate(id: string): Promise<boolean> {
  await adminOnly("deleting a reply template");
  if (!sql) return false;
  await ensureSchema();
  const rows = await rowsOf<{ id: string }>(
    sql`DELETE FROM reply_templates WHERE id = ${id} RETURNING id`,
  );
  return rows.length > 0;
}

export async function moveTemplate(id: string, direction: "up" | "down"): Promise<void> {
  await adminOnly("moving a reply template");
  if (!sql) return;
  await ensureSchema();
  const rows = await rowsOf<{ id: string }>(
    sql`SELECT id FROM reply_templates ORDER BY position, label`,
  );
  const order = rows.map((row) => row.id);
  const at = order.indexOf(id);
  const to = direction === "up" ? at - 1 : at + 1;
  if (at < 0 || to < 0 || to >= order.length) return;
  [order[at], order[to]] = [order[to], order[at]];
  for (const [position, item] of order.entries())
    await sql`UPDATE reply_templates SET position = ${position} WHERE id = ${item}`;
}

/** A template's text for one customer: {fornavn}, {navn} and {firma} filled in. */
export function fillTemplate(
  text: string,
  person: { name: string; company: string | null },
): string {
  const first = person.name.trim().split(/\s+/)[0] || person.name;
  return text
    .replaceAll("{fornavn}", first)
    .replaceAll("{navn}", person.name.trim())
    .replaceAll("{firma}", person.company?.trim() || "");
}

/* -------------------------------------------------------------------------- */
/* A reply being written                                                       */
/* -------------------------------------------------------------------------- */

export async function saveDraft(id: string, body: string): Promise<string | null> {
  await adminOnly("saving a reply draft");
  if (!sql) return null;
  try {
    await ensureSchema();
    const text = body.slice(0, 10_000);
    const rows = await rowsOf<{ at: string }>(sql`
      UPDATE enquiries
         SET reply_draft = ${text.trim() ? text : null},
             reply_draft_at = ${text.trim() ? new Date().toISOString() : null}
       WHERE id = ${id} RETURNING coalesce(reply_draft_at, now()) AS at`);
    return rows[0] ? new Date(rows[0].at).toISOString() : null;
  } catch {
    console.error("saveDraft failed");
    return null;
  }
}

/* -------------------------------------------------------------------------- */
/* Quotes                                                                      */
/* -------------------------------------------------------------------------- */

export type QuoteLine = { text: string; qty: number; unitOre: number };
export type Quote = {
  id: string;
  enquiryId: string;
  number: string;
  createdAt: string;
  createdBy: string;
  lang: "da" | "en";
  lines: QuoteLine[];
  note: string;
  validDays: number;
  totalOre: number;
  sentAt: string | null;
};

export const VAT_RATE = 0.25;
export const quoteTotals = (lines: QuoteLine[]) => {
  const net = lines.reduce((sum, line) => sum + Math.round(line.qty * line.unitOre), 0);
  const vat = Math.round(net * VAT_RATE);
  return { net, vat, gross: net + vat };
};

const quoteRow = (row: Record<string, unknown>): Quote => ({
  id: String(row.id),
  enquiryId: String(row.enquiry_id),
  number: String(row.number),
  createdAt: new Date(String(row.created_at)).toISOString(),
  createdBy: String(row.created_by ?? ""),
  lang: row.lang === "en" ? "en" : "da",
  lines: (typeof row.lines === "string" ? JSON.parse(row.lines) : row.lines) as QuoteLine[],
  note: String(row.note ?? ""),
  validDays: Number(row.valid_days ?? 14),
  totalOre: Number(row.total_ore ?? 0),
  sentAt: row.sent_at ? new Date(String(row.sent_at)).toISOString() : null,
});

/** Lines as typed into the quote form, checked: text, a quantity and a unit price in øre. */
export function cleanLines(raw: { text: string; qty: string; price: string }[]): QuoteLine[] | string {
  const lines: QuoteLine[] = [];
  for (const item of raw) {
    const text = item.text.trim().slice(0, 200);
    if (!text && !item.qty.trim() && !item.price.trim()) continue;
    const qty = Number(item.qty.replace(",", "."));
    const price = Number(item.price.replace(/\s/g, "").replace(/\.(?=\d{3}(\D|$))/g, "").replace(",", "."));
    if (!text) return "Hver linje skal have en tekst.";
    if (!Number.isFinite(qty) || qty <= 0 || qty > 10_000) return `Antallet på "${text}" er ikke et tal over nul.`;
    if (!Number.isFinite(price) || price < 0 || price > 10_000_000)
      return `Prisen på "${text}" er ikke et gyldigt beløb.`;
    lines.push({ text, qty: Math.round(qty * 100) / 100, unitOre: Math.round(price * 100) });
  }
  if (!lines.length) return "Tilbuddet skal have mindst én linje.";
  if (lines.length > 20) return "Et tilbud kan højst have 20 linjer.";
  return lines;
}

export async function createQuote(
  enquiryId: string,
  input: { lines: QuoteLine[]; note: string; validDays: number; lang: "da" | "en" },
): Promise<Quote | null> {
  await adminOnly("creating a quote");
  if (!sql) return null;
  await ensureSchema();
  const totals = quoteTotals(input.lines);
  const validDays = Math.max(1, Math.min(90, Math.round(input.validDays) || 14));
  const by = await actorName();
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const year = new Date().toLocaleDateString("da-DK", { year: "numeric", timeZone: "Europe/Copenhagen" });
    const counted = await rowsOf<{ n: number }>(
      sql`SELECT count(*)::int AS n FROM enquiry_quotes WHERE number LIKE ${`T-${year}-%`}`,
    );
    const number = `T-${year}-${String(Number(counted[0]?.n ?? 0) + 1 + attempt).padStart(4, "0")}`;
    try {
      const rows = await rowsOf<Record<string, unknown>>(sql`
        INSERT INTO enquiry_quotes (id, enquiry_id, number, created_by, lang, lines, note, valid_days, total_ore)
        SELECT ${randomUUID()}, id, ${number}, ${by}, ${input.lang}, ${JSON.stringify(input.lines)}::jsonb,
               ${input.note.trim().slice(0, 1500)}, ${validDays}, ${totals.gross}
          FROM enquiries WHERE id = ${enquiryId}
        RETURNING *`);
      if (!rows[0]) return null;
      await sql`INSERT INTO enquiry_events (id, enquiry_id, kind, detail, actor)
                VALUES (${randomUUID()}, ${enquiryId}, 'quote', ${`Tilbud ${number} oprettet: ${kroner(totals.gross)} med moms.`}, ${by})`;
      return quoteRow(rows[0]);
    } catch (error) {
      if (String((error as { code?: unknown })?.code) !== "23505") throw error;
    }
  }
  return null;
}

export async function listQuotes(enquiryId: string): Promise<Quote[]> {
  await adminOnly("an enquiry's quotes");
  if (!sql) return [];
  try {
    await ensureSchema();
    const rows = await rowsOf<Record<string, unknown>>(
      sql`SELECT * FROM enquiry_quotes WHERE enquiry_id = ${enquiryId} ORDER BY created_at DESC LIMIT 20`,
    );
    return rows.map(quoteRow);
  } catch {
    console.error("listQuotes failed");
    return [];
  }
}

export async function getQuote(id: string): Promise<Quote | null> {
  await adminOnly("a quote");
  if (!sql) return null;
  await ensureSchema();
  const rows = await rowsOf<Record<string, unknown>>(sql`SELECT * FROM enquiry_quotes WHERE id = ${id}`);
  return rows[0] ? quoteRow(rows[0]) : null;
}

/** A quote marked as sent; a new enquiry moves to "Tilbud sendt" with the quote's value. */
export async function markQuoteSent(id: string): Promise<boolean> {
  await adminOnly("sending a quote");
  if (!sql) return false;
  await ensureSchema();
  const by = await actorName();
  const rows = await rowsOf<{ enquiry_id: string; number: string; total_ore: string }>(sql`
    UPDATE enquiry_quotes SET sent_at = now() WHERE id = ${id}
    RETURNING enquiry_id, number, total_ore`);
  const quote = rows[0];
  if (!quote) return false;
  await sql`UPDATE enquiries SET stage = 'quoted', deal_ore = ${Number(quote.total_ore)}
             WHERE id = ${quote.enquiry_id} AND stage = 'lead'`;
  await sql`INSERT INTO enquiry_events (id, enquiry_id, kind, detail, actor)
            VALUES (${randomUUID()}, ${quote.enquiry_id}, 'quote', ${`Tilbud ${quote.number} sendt til kunden.`}, ${by})`;
  return true;
}

/* -------------------------------------------------------------------------- */
/* The overview's figures                                                      */
/* -------------------------------------------------------------------------- */

export type SalesStats = {
  available: boolean;
  thisWeek: number;
  lastWeek: number;
  thisMonth: number;
  lastMonth: number;
  /** Median hours from an enquiry to its first reply, over the last 30 days; null with none. */
  medianReplyHours: number | null;
  replied30: number;
  received30: number;
  waitingOver24h: number;
  pipeline: Record<Stage, { count: number; ore: number }>;
  lastBackupAt: string | null;
};

export async function salesStats(): Promise<SalesStats> {
  await adminOnly("the enquiry figures");
  const empty: SalesStats = {
    available: false,
    thisWeek: 0,
    lastWeek: 0,
    thisMonth: 0,
    lastMonth: 0,
    medianReplyHours: null,
    replied30: 0,
    received30: 0,
    waitingOver24h: 0,
    pipeline: {
      lead: { count: 0, ore: 0 },
      quoted: { count: 0, ore: 0 },
      won: { count: 0, ore: 0 },
      lost: { count: 0, ore: 0 },
    },
    lastBackupAt: null,
  };
  if (!sql) return empty;
  try {
    await ensureSchema();
    const [counts, replies, stages, backup] = await Promise.all([
      rowsOf<Record<string, number>>(sql`
        WITH bounds AS (
          SELECT date_trunc('week', now() AT TIME ZONE 'Europe/Copenhagen') AS week,
                 date_trunc('month', now() AT TIME ZONE 'Europe/Copenhagen') AS month)
        SELECT
          count(*) FILTER (WHERE (e.created_at AT TIME ZONE 'Europe/Copenhagen') >= b.week)::int AS this_week,
          count(*) FILTER (WHERE (e.created_at AT TIME ZONE 'Europe/Copenhagen') >= b.week - interval '7 days'
                             AND (e.created_at AT TIME ZONE 'Europe/Copenhagen') < b.week)::int AS last_week,
          count(*) FILTER (WHERE (e.created_at AT TIME ZONE 'Europe/Copenhagen') >= b.month)::int AS this_month,
          count(*) FILTER (WHERE (e.created_at AT TIME ZONE 'Europe/Copenhagen') >= b.month - interval '1 month'
                             AND (e.created_at AT TIME ZONE 'Europe/Copenhagen') < b.month)::int AS last_month,
          count(*) FILTER (WHERE e.status IN ('new', 'read') AND e.created_at < now() - interval '24 hours')::int AS waiting
        FROM enquiries e CROSS JOIN bounds b`),
      rowsOf<{ median: number | null; replied: number; received: number }>(sql`
        WITH firsts AS (
          SELECT e.id, e.created_at,
                 (SELECT min(v.created_at) FROM enquiry_events v
                   WHERE v.enquiry_id = e.id AND v.kind = 'reply') AS first_reply
            FROM enquiries e WHERE e.created_at > now() - interval '30 days')
        SELECT percentile_cont(0.5) WITHIN GROUP (
                 ORDER BY extract(epoch FROM first_reply - created_at) / 3600.0)
                 FILTER (WHERE first_reply IS NOT NULL) AS median,
               count(*) FILTER (WHERE first_reply IS NOT NULL)::int AS replied,
               count(*)::int AS received
          FROM firsts`),
      rowsOf<{ stage: Stage; n: number; ore: string | null }>(sql`
        SELECT stage, count(*)::int AS n, sum(deal_ore) AS ore FROM enquiries
         WHERE status <> 'archived' OR stage IN ('won', 'lost') GROUP BY stage`),
      rowsOf<{ value: string }>(sql`SELECT value FROM admin_jobs WHERE key = 'backup_at'`),
    ]);
    const row = counts[0] ?? {};
    const pipeline = structuredClone(empty.pipeline);
    for (const item of stages)
      if (item.stage in pipeline)
        pipeline[item.stage] = { count: Number(item.n), ore: Number(item.ore ?? 0) };
    const median = replies[0]?.median;
    return {
      available: true,
      thisWeek: Number(row.this_week ?? 0),
      lastWeek: Number(row.last_week ?? 0),
      thisMonth: Number(row.this_month ?? 0),
      lastMonth: Number(row.last_month ?? 0),
      medianReplyHours: median === null || median === undefined ? null : Number(median),
      replied30: Number(replies[0]?.replied ?? 0),
      received30: Number(replies[0]?.received ?? 0),
      waitingOver24h: Number(row.waiting ?? 0),
      pipeline,
      lastBackupAt: backup[0]?.value ?? null,
    };
  } catch (error) {
    console.error("salesStats failed", error);
    return empty;
  }
}

/* -------------------------------------------------------------------------- */
/* The schedule's jobs                                                         */
/* -------------------------------------------------------------------------- */

/** How long an enquiry is kept after the last thing that happened to it. */
export const RETENTION_MONTHS = 24;

async function sweepOnly(token: string | null): Promise<void> {
  const secret = process.env.CRON_SECRET;
  const digest = (value: string) => createHash("sha256").update(value).digest();
  if (secret && !(token && timingSafeEqual(digest(token), digest(secret))))
    throw new SalesDenied("no sweep key");
  if (!sql) throw new SalesDenied("no database");
  await ensureSchema();
  const claimed = await rowsOf<{ key: string }>(sql`
    INSERT INTO admin_jobs (key, value) VALUES ('jobs_run', ${new Date().toISOString()})
    ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, at = now()
    WHERE admin_jobs.at < now() - interval '50 seconds'
    RETURNING key`);
  if (!claimed.length) throw new SalesDenied("ran a moment ago");
}

const copenhagen = (now: Date) => {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Copenhagen",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    hourCycle: "h23",
  }).formatToParts(now);
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? "";
  return { day: `${get("year")}-${get("month")}-${get("day")}`, hour: Number(get("hour")) };
};

/** Claims a job for today once; false when it already ran today. */
async function onceToday(key: string, day: string): Promise<boolean> {
  if (!sql) return false;
  const rows = await rowsOf<{ key: string }>(sql`
    INSERT INTO admin_jobs (key, value) VALUES (${key}, ${day})
    ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, at = now()
    WHERE admin_jobs.value <> ${day}
    RETURNING key`);
  return rows.length > 0;
}

/**
 * The morning's jobs, run by the same schedule as the time clock's
 * reminders (/api/cron/staff): from 07:00 Copenhagen time a mail about
 * the day's follow-ups, when there are any; from 06:00 a fresh Search
 * Console report, where the host has a key for it; from 05:00 the pages
 * whose words changed are sent to IndexNow; and once a day the enquiries
 * nothing has happened to for 24 months are deleted, as the privacy policy
 * says.
 */
export async function runAdminJobs(token: string | null, now = new Date()): Promise<void> {
  await sweepOnly(token);
  if (!sql) return;
  const db = sql;
  const { day, hour } = copenhagen(now);

  if (hour >= 3 && (await onceToday("retention_day", day))) {
    const removed = await rowsOf<{ id: string }>(sql`
      DELETE FROM enquiries e
       WHERE greatest(e.created_at, coalesce(e.replied_at, e.created_at),
                      coalesce((SELECT max(v.created_at) FROM enquiry_events v WHERE v.enquiry_id = e.id), e.created_at))
             < now() - interval '24 months'
      RETURNING e.id`).catch(async () => {
      /* Events first where the database refuses a parent with children. */
      await db`DELETE FROM enquiry_events v USING enquiries e
                 WHERE v.enquiry_id = e.id AND greatest(e.created_at, coalesce(e.replied_at, e.created_at)) < now() - interval '24 months'
                   AND NOT EXISTS (SELECT 1 FROM enquiry_events w WHERE w.enquiry_id = e.id AND w.created_at >= now() - interval '24 months')`;
      return rowsOf<{ id: string }>(db`
        DELETE FROM enquiries e
         WHERE greatest(e.created_at, coalesce(e.replied_at, e.created_at)) < now() - interval '24 months'
           AND NOT EXISTS (SELECT 1 FROM enquiry_events v WHERE v.enquiry_id = e.id)
        RETURNING e.id`);
    });
    await sql`INSERT INTO admin_jobs (key, value) VALUES ('retention_removed', ${String(removed.length)})
              ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, at = now()`;
  }

  if (hour >= 6 && searchConsoleSyncConfigured() && (await onceToday("search_sync_day", day))) {
    try {
      const to = new Date(now.getTime() - 3 * 86_400_000).toISOString().slice(0, 10);
      const from = new Date(now.getTime() - 30 * 86_400_000).toISOString().slice(0, 10);
      const report = await fetchSearchConsoleReport(from, to);
      const saved = await runAsSchedule(() => saveScheduledSearchConsoleReport(report));
      await sql`INSERT INTO admin_jobs (key, value) VALUES ('search_sync', ${saved ? "ok" : "save failed"})
                ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, at = now()`;
    } catch {
      await sql`INSERT INTO admin_jobs (key, value) VALUES ('search_sync', 'fetch failed')
                ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, at = now()`;
    }
  }

  /* Pages whose words changed go to IndexNow (Bing and the engines that
     share it) by themselves, once a day, from the live site only: a test
     server or a preview must never announce www.kestro.dk's pages. */
  if (hour >= 5 && process.env.VERCEL_ENV === "production" && (await onceToday("indexnow_day", day))) {
    const { indexNowBatch, submitIndexNow } = await import("@/lib/indexnow");
    const sent = await rowsOf<{ value: string }>(
      sql`SELECT value FROM admin_jobs WHERE key = 'indexnow_through'`,
    );
    const { urls, through } = indexNowBatch(sent[0]?.value ?? null, day);
    const result = urls.length ? await submitIndexNow(urls) : { status: 200, count: 0 };
    await sql`INSERT INTO admin_jobs (key, value) VALUES ('indexnow_auto', ${`${result.status} ${result.count}`})
              ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, at = now()`;
    if (result.status === 200 || result.status === 202) {
      await sql`INSERT INTO admin_jobs (key, value) VALUES ('indexnow_through', ${through})
                ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, at = now()`;
    }
  }

  if (hour >= 7 && panelMailConfigured() && (await onceToday("digest_day", day))) {
    const rows = await rowsOf<{ due: number; late: number }>(sql`
      SELECT count(*) FILTER (WHERE follow_up_on = ${day}::date)::int AS due,
             count(*) FILTER (WHERE follow_up_on < ${day}::date)::int AS late
        FROM enquiries WHERE status <> 'archived' AND follow_up_on IS NOT NULL`);
    const due = Number(rows[0]?.due ?? 0);
    const late = Number(rows[0]?.late ?? 0);
    if (due + late > 0) {
      const to = process.env.CONTACT_TO || company.email;
      const parts = [
        due ? `${due} ${due === 1 ? "opfølgning" : "opfølgninger"} i dag` : "",
        late ? `${late} ${late === 1 ? "forsinket" : "forsinkede"}` : "",
      ].filter(Boolean);
      await sendPanelMail(to, `Kestro: ${parts.join(" og ")}`, [
        `I panelet venter ${parts.join(" og ")}.`,
        "",
        `${SITE_ORIGIN}/admin/opfoelgning`,
        "",
        "Mailen siger kun, hvor mange der venter. Navne og beskeder står i panelet.",
      ]);
    }
  }
}

export async function jobStatus(): Promise<Record<string, { value: string; at: string }>> {
  await adminOnly("the schedule's status");
  if (!sql) return {};
  try {
    await ensureSchema();
    const rows = await rowsOf<{ key: string; value: string; at: string }>(
      sql`SELECT key, value, at FROM admin_jobs`,
    );
    return Object.fromEntries(
      rows.map((row) => [row.key, { value: row.value, at: new Date(row.at).toISOString() }]),
    );
  } catch {
    return {};
  }
}

export const isSalesDenied = (error: unknown) => error instanceof SalesDenied;

/** How many enquiries in the last 30 days were saved but their mail copy failed. */
export async function mailFailures30(): Promise<number | null> {
  await adminOnly("the mail failures");
  if (!sql) return null;
  try {
    await ensureSchema();
    const rows = await rowsOf<{ n: number }>(sql`
      SELECT count(*)::int AS n FROM enquiries
       WHERE mail_error IS NOT NULL AND created_at > now() - interval '30 days'`);
    return Number(rows[0]?.n ?? 0);
  } catch {
    return null;
  }
}

/* -------------------------------------------------------------------------- */
/* The owner's backup                                                          */
/* -------------------------------------------------------------------------- */

/* Tables that hold sign-in secrets, one-time codes or sessions: a backup
   that restores them would restore a way in. */
const NOT_BACKED_UP = new Set([
  "admin_sessions",
  "admin_tokens",
  "admin_attempts",
  "enquiry_attempts",
  "staff_pin_codes",
  "staff_push",
  "team_photos",
]);
const SECRET_COLUMN = /(hash|secret|token|salt|p256dh|password|^auth$|^pin$)/i;

/**
 * Everything the panel keeps, as one JSON file for the owner: every table
 * but the sign-in secrets and the photographs (their bytes are large and
 * the photo files are kept with the deployment's team cards). Columns that
 * hold a hash, a secret or a token are left out of every table.
 */
export async function fullBackup(): Promise<{ file: string; tables: number; rows: number }> {
  await ownerOnly("a full backup");
  if (!sql) return { file: JSON.stringify({ error: "no database" }), tables: 0, rows: 0 };
  await ensureSchema();
  const tables = await rowsOf<{ table_name: string }>(sql`
    SELECT table_name FROM information_schema.tables
     WHERE table_schema = 'public' AND table_type = 'BASE TABLE' ORDER BY table_name`);
  const out: Record<string, unknown[]> = {};
  let total = 0;
  for (const { table_name: name } of tables) {
    if (NOT_BACKED_UP.has(name) || !/^[a-z_][a-z0-9_]*$/.test(name)) continue;
    const columns = await rowsOf<{ column_name: string; data_type: string }>(sql`
      SELECT column_name, data_type FROM information_schema.columns
       WHERE table_schema = 'public' AND table_name = ${name} ORDER BY ordinal_position`);
    const kept = columns
      .filter((column) => !SECRET_COLUMN.test(column.column_name) && column.data_type !== "bytea")
      .map((column) => column.column_name)
      .filter((column) => /^[a-z_][a-z0-9_]*$/.test(column));
    if (!kept.length) continue;
    /* The names come from the catalogue and are checked above; a table or a
       column cannot be a query parameter. */
    const rows = await rowsOf<Record<string, unknown>>(
      sql.query(`SELECT ${kept.map((column) => `"${column}"`).join(", ")} FROM "${name}"`),
    );
    out[name] = rows;
    total += rows.length;
  }
  const at = new Date().toISOString();
  await sql`INSERT INTO admin_jobs (key, value) VALUES ('backup_at', ${at})
            ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, at = now()`;
  return {
    file: JSON.stringify({ kind: "kestro-backup", version: 1, created: at, tables: out }, null, 1),
    tables: Object.keys(out).length,
    rows: total,
  };
}
