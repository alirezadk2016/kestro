/* Local test-process preload. Never imported by application code or deployed
 * as a route. It exercises UI and API behaviour, not PostgreSQL correctness.
 * Unknown outbound requests fail closed, including all real mail providers.
 */
if (process.env.VERIFY_ADMIN_FIXTURE !== "local-only") {
  throw new Error("The admin fixture preload is local-verification only");
}
const database = new URL(process.env.DATABASE_URL || "");
if (database.hostname !== "ep-test.kestro-fixture.invalid" || database.username !== "fixture") {
  throw new Error("The admin fixture refuses a real database connection");
}

const today = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Europe/Copenhagen",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
}).format(new Date());
const relativeDay = (offset) =>
  new Date(new Date(`${today}T12:00:00.000Z`).getTime() + offset * 86_400_000)
    .toISOString()
    .slice(0, 10);
const enquiries = Array.from({ length: 80 }, (_, offset) => {
  const index = offset + 1;
  const status = ["new", "read", "replied", "archived"][offset % 4];
  return {
    id: `00000000-0000-4000-8000-${String(index).padStart(12, "0")}`,
    created_at: new Date(Date.UTC(2026, 9, 18, 12) - offset * 3_600_000).toISOString(),
    name: `Testkunde ${String(index).padStart(2, "0")}`,
    company: "Kestro lokal testfixture",
    email: [1, 5, 9].includes(index)
      ? index === 5
        ? " Fixture1@EXAMPLE.invalid "
        : "fixture1@example.invalid"
      : index >= 41 && index <= 70
        ? index % 2
          ? "repeat@example.invalid"
          : " Repeat@EXAMPLE.invalid "
        : `fixture${index}@example.invalid`,
    phone: null,
    subject: index === 1 ? "Bærbar 50%_test" : `Fixture henvendelse ${index}`,
    message: `Dette er en syntetisk testhenvendelse ${index}. Ingen rigtige kundeoplysninger.\nAnden linje bevares i beskeden.`,
    page: index === 15 ? "/en/get-a-quote" : "/tilbud",
    source: ["contact", "quote", "instagram"][offset % 3],
    status,
    replied_at: status === "replied" ? "2026-10-18T12:00:00.000Z" : null,
    reply_body: status === "replied" ? "Et syntetisk tidligere svar." : null,
    mail_error: null,
    internal_note: null,
    priority: index % 7 === 0 ? "high" : "normal",
    stage: "lead",
    deal_ore: null,
    reply_draft: null,
    reply_draft_at: null,
    follow_up_on:
      offset % 5 === 0
        ? today
        : offset % 5 === 1
          ? relativeDay(-2)
          : offset % 5 === 2
            ? relativeDay(3)
            : null,
  };
});
let mailCalls = 0;
const events = [];
/* The sales tools and accounts (14 December 2026). The fixture has no
   accounts, so the shared password opens the panel; a session the login
   form opens gets a row, as it would in Postgres. */
const sessions = new Set();
const jobs = new Map();
const templates = [];
const quotes = [];
let searchReport = null;
let searchImportedAt = null;
// Deliberately synthetic acquisition visits. They never leave this isolated
// verification process and have no relationship to the enquiry identities.
// Each sits at 10:00 UTC on a Copenhagen day, as the panel counts its days:
// counted from the UTC date, the oldest day fell outside the window when
// the gate ran between 23:00 and midnight UTC (16 December 2026).
const copenhagenToday = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Europe/Copenhagen",
}).format(new Date());
const traffic = Array.from({ length: 300 }, (_, index) => {
  const current = index < 240;
  const bucket = current ? index : index - 240;
  const source =
    bucket % 10 < 4
      ? "Google"
      : bucket % 10 < 6
        ? "Instagram"
        : bucket % 10 < 9
          ? "Direkte / ukendt"
          : "newsletter";
  const date = new Date(`${copenhagenToday}T10:00:00Z`);
  date.setUTCDate(date.getUTCDate() - (current ? bucket % 30 : 30 + (bucket % 30)));
  const tagged = source === "Instagram" || source === "newsletter";
  const legacy = source === "Google" && bucket % 4 === 0;
  return {
    started_at: date.toISOString(),
    source,
    channel:
      source === "Google"
        ? "search"
        : source === "Instagram"
          ? "social"
          : source === "newsletter"
            ? "email"
            : "direct_unknown",
    medium: tagged ? (source === "newsletter" ? "email" : "social") : null,
    campaign: tagged ? "fixture-guide" : null,
    content: tagged ? "bio" : null,
    method: legacy ? "legacy" : tagged ? "utm" : source === "Google" ? "referrer" : "unknown",
    path: bucket % 3 ? "/vejledninger" : "/reparation",
  };
});

function acquisition(text, params) {
  const kind = text.match(/acquisition:(\w+)/)[1];
  const dates = [
    ...new Set(
      params.filter((value) => typeof value === "string" && /^\d{4}-\d\d-\d\dT/.test(value)),
    ),
  ].sort();
  const end = dates.at(-1),
    start = dates.at(-2),
    previousStart = kind === "totals" ? dates[0] : start;
  const selected = (name) => {
    const pattern =
      name === "channel"
        ? /AND \(\$(\d+) = '' OR coalesce\(channel, 'other'\)/
        : new RegExp(`AND \\(\\$(\\d+) = '' OR ${name} =`);
    const match = text.match(pattern);
    return match ? params[Number(match[1]) - 1] : "";
  };
  const filters = {
    source: selected("source"),
    channel: selected("channel"),
    campaign: selected("campaign"),
  };
  const all = traffic.filter((row) => row.started_at >= start && row.started_at < end);
  const matches = (row) =>
    Object.entries(filters).every(([key, value]) => !value || row[key] === value);
  const current = all.filter(matches);
  const group = (rows, keys, counts = false) => {
    const groups = new Map();
    for (const row of rows) {
      const values = Object.fromEntries(keys.map((key) => [key, row[key]]));
      const key = JSON.stringify(values);
      if (!groups.has(key))
        groups.set(key, {
          ...values,
          visits: 0,
          ...(counts ? { tagged: 0, referred: 0, legacy: 0 } : {}),
        });
      const entry = groups.get(key);
      entry.visits++;
      if (counts) {
        entry.tagged += Number(row.method === "utm");
        entry.referred += Number(row.method === "referrer");
        entry.legacy += Number(row.method === "legacy");
      }
    }
    return [...groups.values()].sort((a, b) => b.visits - a.visits);
  };
  if (kind === "totals")
    return [
      {
        all_visits: all.length,
        visits: current.length,
        attributed: current.filter((row) => row.method !== "unknown").length,
        unknown: current.filter((row) => row.method === "unknown").length,
        tagged: current.filter((row) => row.method === "utm").length,
        legacy: current.filter((row) => row.method === "legacy").length,
        previous: traffic.filter(
          (row) => row.started_at >= previousStart && row.started_at < start && matches(row),
        ).length,
      },
    ];
  if (kind === "daily")
    return group(
      current.map((row) => ({ day: row.started_at.slice(0, 10) })),
      ["day"],
    );
  if (kind === "channels") return group(current, ["channel"]);
  if (kind === "sources") return group(current, ["source", "channel", "medium"], true);
  if (kind === "campaigns")
    return group(
      current.filter((row) => row.campaign),
      ["source", "medium", "campaign", "content"],
    );
  if (kind === "landing") return group(current, ["path"]);
  if (kind === "options")
    return ["source", "channel", "campaign"].flatMap((key) =>
      [...new Set(all.map((row) => row[key]).filter(Boolean))]
        .sort()
        .map((value) => ({ kind: key, value })),
    );
  throw new Error("Unknown acquisition fixture query");
}

function event(row, kind, detail, id, actor = "Fælles adgangskode") {
  events.unshift({
    id: id || require("node:crypto").randomUUID(),
    enquiry_id: row.id,
    kind,
    detail,
    actor,
    created_at: new Date().toISOString(),
  });
}

function salesAndAccounts(text, params) {
  if (/FROM admin_users/.test(text) && text.startsWith("SELECT count")) return [{ n: 0 }];
  if (text.startsWith("INSERT INTO admin_sessions")) {
    sessions.add(params[0]);
    return [];
  }
  if (text.startsWith("DELETE FROM admin_sessions WHERE id =")) {
    sessions.delete(params[0]);
    return [];
  }
  if (/^(DELETE FROM|UPDATE) admin_sessions/.test(text)) return [];
  if (text.includes("FROM admin_sessions s LEFT JOIN admin_users"))
    return sessions.has(params[0])
      ? [{ user_id: null, name: null, email: null, role: null, active: null, stale: 0 }]
      : [];
  if (/^(INSERT INTO|DELETE FROM) admin_(log|tokens)/.test(text)) return [];
  if (/^UPDATE admin_(users|tokens)/.test(text)) return [];
  if (/FROM admin_(users|log|tokens)/.test(text)) return [];

  if (text.startsWith("INSERT INTO admin_jobs")) {
    const key = text.match(/VALUES \('([a-z_]+)'/)?.[1];
    if (!key) return [];
    const fresh = !jobs.has(key);
    if (text.includes("DO NOTHING")) {
      if (!fresh) return [];
      jobs.set(key, { value: "1", at: new Date().toISOString() });
      return [{ key }];
    }
    jobs.set(key, { value: String(params[0] ?? ""), at: new Date().toISOString() });
    return [{ key }];
  }
  if (text.startsWith("SELECT value FROM admin_jobs WHERE key =")) {
    const key = text.match(/key = '([a-z_]+)'/)?.[1];
    return jobs.has(key) ? [{ value: jobs.get(key).value }] : [];
  }
  if (text.startsWith("SELECT key, value, at FROM admin_jobs"))
    return [...jobs].map(([key, item]) => ({ key, value: item.value, at: item.at }));

  const ordered = () =>
    [...templates].sort(
      (left, right) => left.position - right.position || left.label.localeCompare(right.label),
    );
  if (text.startsWith("INSERT INTO reply_templates")) {
    const position =
      params.length > 4
        ? Number(params[4])
        : templates.reduce((top, item) => Math.max(top, item.position), -1) + 1;
    templates.push({
      id: params[0],
      label: params[1],
      body_da: params[2],
      body_en: params[3],
      position,
    });
    return [];
  }
  if (text.startsWith("SELECT id, label, body_da, body_en, position FROM reply_templates"))
    return ordered();
  if (text.startsWith("SELECT id FROM reply_templates"))
    return ordered().map(({ id }) => ({ id }));
  if (text.startsWith("SELECT count(*)::int AS n FROM reply_templates"))
    return [{ n: templates.length }];
  if (text.startsWith("UPDATE reply_templates SET position =")) {
    const item = templates.find((one) => one.id === params[1]);
    if (item) item.position = Number(params[0]);
    return [];
  }
  if (text.startsWith("UPDATE reply_templates SET label =")) {
    const item = templates.find((one) => one.id === params[3]);
    if (!item) return [];
    Object.assign(item, { label: params[0], body_da: params[1], body_en: params[2] });
    return [{ id: item.id }];
  }
  if (text.startsWith("DELETE FROM reply_templates WHERE id =")) {
    const at = templates.findIndex((one) => one.id === params[0]);
    if (at < 0) return [];
    templates.splice(at, 1);
    return [{ id: params[0] }];
  }

  if (text.startsWith("SELECT count(*)::int AS n FROM enquiry_quotes"))
    return [{ n: quotes.filter((one) => like(String(params[0])).test(one.number)).length }];
  if (text.startsWith("INSERT INTO enquiry_quotes")) {
    const [id, number, by, lang, lines, note, validDays, total, enquiryId] = params;
    if (!enquiries.some((row) => row.id === enquiryId)) return [];
    const row = {
      id,
      enquiry_id: enquiryId,
      number,
      created_by: by,
      lang,
      lines: JSON.parse(lines),
      note,
      valid_days: Number(validDays),
      total_ore: Number(total),
      created_at: new Date().toISOString(),
      sent_at: null,
    };
    quotes.unshift(row);
    return [row];
  }
  if (text.startsWith("SELECT * FROM enquiry_quotes WHERE enquiry_id ="))
    return quotes.filter((one) => one.enquiry_id === params[0]);
  if (text.startsWith("SELECT * FROM enquiry_quotes WHERE id ="))
    return quotes.filter((one) => one.id === params[0]);
  if (text.startsWith("UPDATE enquiry_quotes SET sent_at")) {
    const quote = quotes.find((one) => one.id === params[0]);
    if (!quote) return [];
    quote.sent_at = new Date().toISOString();
    return [{ enquiry_id: quote.enquiry_id, number: quote.number, total_ore: quote.total_ore }];
  }
  if (text.startsWith("INSERT INTO enquiry_events (id, enquiry_id, kind, detail, actor) VALUES")) {
    const row = enquiries.find((item) => item.id === params[1]);
    if (row) event(row, String(text.match(/'(quote|stage)'/)?.[1] ?? "quote"), params[2], params[0], params[3]);
    return [];
  }
  if (text.startsWith("WITH previous AS (SELECT id, stage, deal_ore FROM enquiries")) {
    const [id, stage, deal, , , eventId, detail, actor] = params;
    const row = enquiries.find((item) => item.id === id);
    if (!row) return [{ matched: 0 }];
    const value = deal === null || deal === undefined ? null : Number(deal);
    if (row.stage !== stage || row.deal_ore !== value) {
      row.stage = stage;
      row.deal_ore = value;
      event(row, "stage", detail, eventId, actor);
    }
    return [{ matched: 1 }];
  }
  if (text.startsWith("WITH bounds AS")) {
    const day = Date.now() - 86_400_000;
    return [
      {
        this_week: 0,
        last_week: 0,
        this_month: 0,
        last_month: 0,
        waiting: enquiries.filter(
          (row) => ["new", "read"].includes(row.status) && Date.parse(row.created_at) < day,
        ).length,
      },
    ];
  }
  if (text.startsWith("WITH firsts AS")) return [{ median: null, replied: 0, received: 0 }];
  if (text.startsWith("SELECT stage, count(*)::int AS n, sum(deal_ore) AS ore FROM enquiries")) {
    const groups = new Map();
    for (const row of enquiries) {
      if (row.status === "archived" && !["won", "lost"].includes(row.stage)) continue;
      const group = groups.get(row.stage) ?? { stage: row.stage, n: 0, ore: 0 };
      group.n += 1;
      group.ore += Number(row.deal_ore ?? 0);
      groups.set(row.stage, group);
    }
    return [...groups.values()];
  }
  if (text.includes("FROM enquiries") && text.includes("mail_error IS NOT NULL")) return [{ n: 0 }];
  return null;
}

function like(pattern) {
  let expression = "^";
  for (let index = 0; index < pattern.length; index++) {
    let character = pattern[index];
    if (character === "\\") {
      character = pattern[++index] || "\\";
      expression += character.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    } else if (character === "%") expression += "[\\s\\S]*";
    else if (character === "_") expression += "[\\s\\S]";
    else expression += character.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  }
  return new RegExp(expression + "$", "iu");
}

/* What the inbox and the follow-up queue search (11 December 2026): the
   phone also as bare digits, and the internal note. */
const digits = (phone) => String(phone || "").replace(/[^0-9]/g, "");
const searchable = (row) =>
  [
    row.name,
    row.company,
    row.email,
    row.phone,
    digits(row.phone),
    row.subject,
    row.message,
    row.internal_note,
  ].join(" ");

function contactGroups(term = "", pattern = "%%") {
  const matches = like(pattern);
  const groups = new Map();
  for (const row of enquiries) {
    const key = row.email.trim().toLowerCase();
    if (!key) continue;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(row);
  }
  return [...groups.values()]
    .filter(
      (rows) =>
        !term ||
        rows.some((row) =>
          [row.name, row.company, row.email, row.phone, digits(row.phone)].join(" ").match(matches),
        ),
    )
    .map((rows) => {
      const latest = [...rows].sort(
        (left, right) =>
          right.created_at.localeCompare(left.created_at) || right.id.localeCompare(left.id),
      );
      const supplied = (field) =>
        latest.find((row) => typeof row[field] === "string" && row[field].trim())?.[field] || null;
      return {
        id: latest.at(-1).id,
        name: supplied("name") || supplied("email"),
        email: latest[0].email.trim().toLowerCase(),
        company: supplied("company"),
        phone: supplied("phone"),
        enquiryCount: rows.length,
        pendingCount: rows.filter((row) => ["new", "read"].includes(row.status)).length,
        lastSeen: latest[0].created_at,
      };
    })
    .sort(
      (left, right) =>
        right.lastSeen.localeCompare(left.lastSeen) || left.email.localeCompare(right.email),
    );
}

function followUps(params) {
  const priority = params[0],
    scope = params[1],
    current = params[3],
    term = String(params[9] || "").toLowerCase();
  const matches = like(String(params[10]));
  return enquiries
    .filter(
      (row) =>
        row.status !== "archived" &&
        (priority !== "high" || row.priority === "high") &&
        (scope === "all" ||
          (scope === "due" && row.follow_up_on && row.follow_up_on <= current) ||
          (scope === "overdue" && row.follow_up_on && row.follow_up_on < current) ||
          (scope === "upcoming" && row.follow_up_on && row.follow_up_on > current) ||
          (scope === "unscheduled" && !row.follow_up_on)) &&
        (!term || searchable(row).match(matches)),
    )
    .sort(
      (left, right) =>
        (left.follow_up_on || "9999").localeCompare(right.follow_up_on || "9999") ||
        Number(right.priority === "high") - Number(left.priority === "high") ||
        right.created_at.localeCompare(left.created_at),
    );
}

function result(rows) {
  const names = rows.length ? Object.keys(rows[0]) : [];
  const fields = names.map((name) => ({
    name,
    dataTypeID:
      typeof rows[0][name] === "number"
        ? 23
        : typeof rows[0][name] === "object" && rows[0][name] !== null
          ? 3802
          : 25,
  }));
  return {
    fields,
    rows: rows.map((row) =>
      names.map((name) =>
        row[name] === null
          ? null
          : typeof row[name] === "object"
            ? JSON.stringify(row[name])
            : String(row[name]),
      ),
    ),
    rowCount: rows.length,
    command: "SELECT",
  };
}

function search(params) {
  const status = params[0];
  const source = params[3];
  const term = String(params[5] || "");
  // ILIKE's wildcard/escape behaviour matters: treating the user's raw term
  // as a literal here would hide a real missing-escape bug in the SQL layer.
  const matches = like(String(params[6]));
  return enquiries.filter(
    (row) =>
      (status === "all" ||
        (status === "active" && row.status !== "archived") ||
        row.status === status) &&
      (!source || row.source === source) &&
      (!term || searchable(row).match(matches)),
  );
}

function sql({ query, params: given = [] }) {
  let params = [...given];
  const text = query.replace(/\s+/g, " ").trim();
  if (/^(CREATE|ALTER|DO) /.test(text)) return result([]);
  const answered = salesAndAccounts(text, params);
  if (answered) return result(answered);
  if (text.startsWith("UPDATE visits SET channel = CASE") && text.endsWith("WHERE channel IS NULL"))
    return result([]);
  if (text.includes("acquisition:")) return result(acquisition(text, params));
  if (text.startsWith("INSERT INTO search_console_reports")) {
    searchReport = JSON.parse(
      params.find((value) => typeof value === "string" && value.startsWith('{"schemaVersion"')),
    );
    searchImportedAt = new Date().toISOString();
    return result([{ property: searchReport.property }]);
  }
  if (text.includes("FROM search_console_reports"))
    return result(searchReport ? [{ report: searchReport, importedAt: searchImportedAt }] : []);
  /* Everything from one address, with its history (11 December 2026). */
  if (text.includes("json_agg") && text.includes("FROM enquiries e, enquiries one")) {
    const one = enquiries.find((row) => row.id === params[0]);
    if (!one) return result([]);
    const address = one.email.trim().toLowerCase();
    return result(
      enquiries
        .filter((row) => row.email.trim().toLowerCase() === address)
        .sort((left, right) => left.created_at.localeCompare(right.created_at))
        .map((row) => ({
          ...row,
          events: events
            .filter((entry) => entry.enquiry_id === row.id)
            .map(({ kind, detail, created_at }) => ({ kind, detail, created_at }))
            .reverse(),
        })),
    );
  }
  /* A corrected name, company, email or phone (11 December 2026). */
  if (
    text.startsWith(
      "WITH previous AS ( SELECT id, name, company, email, phone FROM enquiries WHERE id =",
    )
  ) {
    const row = enquiries.find((item) => item.id === params[0]);
    if (!row) return result([{ matched: 0, changed: 0 }]);
    const next = { name: params[1], company: params[2], email: params[3], phone: params[4] };
    const changed = Object.keys(next).some((key) => row[key] !== next[key]);
    if (changed) {
      Object.assign(row, next);
      event(row, "contact", "Kontaktoplysningerne er rettet.", params[9]);
    }
    return result([{ matched: 1, changed: changed ? 1 : 0 }]);
  }
  /* Deleted for good (11 December 2026): one enquiry, or every one from its
     address, with their history. */
  if (text.startsWith("WITH target AS") && text.includes("DELETE FROM enquiries")) {
    const one = enquiries.find((row) => row.id === params[0]);
    if (!one) return result([{ n: 0, events: 0 }]);
    const whole = params[1] === true || params[1] === "true";
    const address = one.email.trim().toLowerCase();
    const gone = enquiries.filter(
      (row) => row.id === one.id || (whole && row.email.trim().toLowerCase() === address),
    );
    const ids = new Set(gone.map((row) => row.id));
    const before = events.length;
    for (let index = events.length - 1; index >= 0; index--)
      if (ids.has(events[index].enquiry_id)) events.splice(index, 1);
    for (let index = enquiries.length - 1; index >= 0; index--)
      if (ids.has(enquiries[index].id)) enquiries.splice(index, 1);
    return result([{ n: gone.length, events: before - events.length }]);
  }
  if (text.startsWith("WITH") && text.includes("INSERT INTO enquiry_events")) {
    /* Since 14 December 2026 the event carries who acted, as the last value;
       the sentence is the one before it. */
    if (text.includes("kind, detail, actor)")) {
      const actor = params.at(-1);
      params = params.slice(0, -1);
      params.actor = actor;
    }
    if (text.startsWith("WITH requested")) {
      const ids = String(params[0]).match(/[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}/gi) || [];
      const eventIds =
        String(params[1]).match(/[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}/gi) || [];
      let changed = 0;
      for (const [index, id] of ids.entries()) {
        const row = enquiries.find((item) => item.id === id);
        if (row && row.status !== params[2]) {
          row.status = params[2];
          changed++;
          event(row, "status", params.at(-1), eventIds[index], params.actor);
        }
      }
      return result([{ changed, events: changed }]);
    }
    const row = enquiries.find((item) => params.includes(item.id));
    if (!row) return result([{ matched: 0, events: 0 }]);
    let changed = false,
      kind;
    if (text.includes("SET priority =")) {
      kind = "follow_up";
      changed = row.priority !== params[1] || row.follow_up_on !== params[2];
      row.priority = params[1];
      row.follow_up_on = params[2];
    } else if (text.includes("SET internal_note =")) {
      kind = "note";
      changed = row.internal_note !== params[1];
      row.internal_note = params[1];
    } else if (text.includes("SET status = 'replied'")) {
      kind = "reply";
      changed = true;
      row.status = "replied";
      row.reply_body = params[0];
      row.replied_at = new Date().toISOString();
    } else {
      kind = "status";
      changed = row.status !== params[1];
      row.status = params[1];
    }
    if (changed)
      event(
        row,
        kind,
        kind === "reply" ? "Et svar er sendt som e-mail." : params.at(-1),
        params.find(
          (value) =>
            typeof value === "string" &&
            /^[0-9a-f-]{36}$/i.test(value) &&
            !enquiries.some((item) => item.id === value),
        ),
        params.actor,
      );
    return result([{ matched: 1, events: changed ? 1 : 0 }]);
  }
  if (text.includes("FROM enquiry_events"))
    return result(events.filter((entry) => entry.enquiry_id === params[0]).slice(0, 20));
  if (text.includes('AS "all"') && text.includes("AS unscheduled")) {
    const active = enquiries.filter((row) => row.status !== "archived"),
      current = params[0];
    return result([
      {
        all: active.length,
        high: active.filter((row) => row.priority === "high").length,
        due: active.filter((row) => row.follow_up_on && row.follow_up_on <= current).length,
        overdue: active.filter((row) => row.follow_up_on && row.follow_up_on < current).length,
        upcoming: active.filter((row) => row.follow_up_on && row.follow_up_on > current).length,
        unscheduled: active.filter((row) => !row.follow_up_on).length,
      },
    ]);
  }
  if (text.includes("follow_up_on <=") && text.includes("concat_ws")) {
    const rows = followUps(params);
    return text.startsWith("SELECT count")
      ? result([{ n: rows.length }])
      : result(rows.slice(Number(params[12]), Number(params[12]) + Number(params[11])));
  }
  if (text.includes("bool_or") && text.startsWith("SELECT count"))
    return result([{ n: contactGroups(String(params[0] || ""), String(params[1])).length }]);
  if (text.includes("array_agg") && text.includes('AS "enquiryCount"')) {
    if (text.includes("HAVING"))
      return result(
        contactGroups(String(params[0] || ""), String(params[1])).slice(
          Number(params[3]),
          Number(params[3]) + Number(params[2]),
        ),
      );
    return result(
      contactGroups().filter((contact) => contact.email.trim().toLowerCase() === params[0]),
    );
  }
  if (text.startsWith("SELECT email FROM enquiries WHERE id ="))
    return result(
      enquiries.filter((row) => row.id === params[0]).map((row) => ({ email: row.email })),
    );
  if (text.includes("FROM enquiries WHERE lower(btrim(email)) ="))
    return result(
      enquiries
        .filter((row) => row.email.trim().toLowerCase() === params[0])
        .sort((left, right) => right.created_at.localeCompare(left.created_at))
        .slice(Number(params[2]), Number(params[2]) + Number(params[1])),
    );
  if (/^UPDATE enquiries SET/.test(text)) {
    const row = enquiries.find((item) => item.id === params.at(-1));
    if (!row) return result([]);
    if (text.includes("reply_draft =")) {
      row.reply_draft = params[0];
      row.reply_draft_at = params[1];
      return result([{ at: params[1] || new Date().toISOString() }]);
    }
    if (text.includes("stage = 'quoted'")) {
      if (row.stage === "lead") {
        row.stage = "quoted";
        row.deal_ore = Number(params[0]);
      }
      return result([]);
    }
    if (text.includes("internal_note =")) row.internal_note = params[0];
    else if (text.includes("reply_body =")) {
      row.status = "replied";
      row.replied_at = "2026-10-18T12:00:00.000Z";
      row.reply_body = params[0];
    } else if (text.includes("status =")) row.status = params[0];
    else throw new Error("Unexpected fixture enquiry update");
    if (process.env.VERIFY_ADMIN_FIXTURE_DEBUG === "1")
      console.error("fixture update", row.id, row.status);
    return result([{ id: row.id }]);
  }
  if (text === "SELECT id FROM enquiries LIMIT 1") return result([{ id: enquiries[0].id }]);
  if (text.includes("FROM enquiries GROUP BY status")) {
    return result(
      ["new", "read", "replied", "archived"].map((status) => ({
        status,
        n: enquiries.filter((row) => row.status === status).length,
      })),
    );
  }
  if (text.includes("FROM enquiries") && text.includes("concat_ws")) {
    const matches = search(params);
    if (text.startsWith("SELECT count")) return result([{ n: matches.length }]);
    const ascending = params[7] === true || params[7] === "true";
    const ordered = [...matches].sort((left, right) =>
      ascending
        ? left.created_at.localeCompare(right.created_at)
        : right.created_at.localeCompare(left.created_at),
    );
    const limit = Number(params[9]);
    const offset = Number(params[10]);
    return result(ordered.slice(offset, offset + limit));
  }
  if (
    text.startsWith("SELECT") &&
    text.includes("FROM enquiries WHERE id =") &&
    params[0] === "00000000-0000-4000-8000-000000000080"
  ) {
    throw new Error("Local fixture: enquiry read unavailable");
  }
  if (text.startsWith("SELECT") && text.includes("FROM enquiries WHERE id ="))
    return result(enquiries.filter((row) => row.id === params[0]));
  if (text.startsWith("SELECT *") && text.includes("FROM enquiries")) {
    const rows = params.length
      ? enquiries.filter((row) => row.status === params[0])
      : enquiries.filter((row) => row.status !== "archived");
    return result(rows.slice(0, 200));
  }
  if (text.startsWith("SELECT count(*)::int AS n FROM enquiries")) {
    const count = enquiries.filter((row) => row.status === "new").length;
    if (process.env.VERIFY_ADMIN_FIXTURE_DEBUG === "1") console.error("fixture countNew", count);
    return result([{ n: count }]);
  }
  if (text.includes("FROM visits")) {
    if (text.startsWith("SELECT count")) return result([{ n: 0 }]);
    if (text.includes("AS avg_seconds"))
      return result([{ today: 0, last30: 0, measured: 0, avg_seconds: 0, single: 0 }]);
    return result([]);
  }
  if (text.includes("FROM page_views")) {
    if (text.includes("AS total")) return result([{ total: 0, today: 0, last30: 0 }]);
    return result([]);
  }
  throw new Error(`Unsupported admin fixture query: ${text}`);
}

const originalFetch = globalThis.fetch;
globalThis.fetch = async (input, init) => {
  const url = new URL(typeof input === "string" || input instanceof URL ? input : input.url);
  if (
    url.hostname === "ep-test.kestro-fixture.invalid" ||
    url.hostname === "api.kestro-fixture.invalid"
  ) {
    const request = new Request(input, init);
    const body = JSON.parse(await request.text());
    return Response.json(body.queries ? { results: body.queries.map(sql) } : sql(body));
  }
  if (url.hostname === "mail.kestro-fixture.invalid") {
    const request = new Request(input, init);
    const body = JSON.parse(await request.text());
    if (!Array.isArray(body.to) || body.to.some((address) => !address.endsWith("@example.invalid")))
      throw new Error("Fixture mail must target synthetic addresses");
    mailCalls++;
    if (mailCalls === 3) throw new Error("Local fixture: uncertain provider delivery");
    return mailCalls === 1
      ? Response.json({ message: "Lokal test: mailudbyderen svarede ikke." }, { status: 503 })
      : Response.json({ id: "synthetic-mail-no-delivery" });
  }
  if (["127.0.0.1", "localhost", "[::1]"].includes(url.hostname)) return originalFetch(input, init);
  throw new Error(`Admin fixture blocked outbound network to ${url.hostname}`);
};
