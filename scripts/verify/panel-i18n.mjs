/*
 * The staff section's three languages, checked before anything is built
 * (18 December 2026: the owner asked for Danish, English and Persian under
 * /admin/medarbejdere, Persian right to left).
 *
 * The Danish words are the keys (lib/panel-i18n). A key the source uses and a
 * page's tables lack would show Danish in the middle of an English or Persian
 * page, and nothing at run time says so; this finds it. It reads every t(),
 * t.n() and k() with a literal key in the section's files, knows which tables
 * each file's translator is made of, and checks the labels the pages look up
 * by value (the notices, the staff app's labels, the log, the holidays).
 *
 * It also holds the tables to what a reader needs: an English and a Persian
 * line for every key, the same {placeholders} in all three, Persian written
 * in Persian (no Latin word, Persian ی and ک rather than the Arabic letters),
 * and no Danish letter in either translation.
 *
 * TypeScript is imported as it is: Node strips the types, and these files
 * have no other imports.
 */
import { readFileSync } from "node:fs";
import { register } from "node:module";

/* lib/staff-copy.ts imports its Persian half as "./staff-copy-fa", as the
   app's bundler resolves it; Node wants the extension, so a relative import
   without one is tried again with ".ts". */
register(
  `data:text/javascript,${encodeURIComponent(
    "export async function resolve(specifier, context, next) {" +
      "try { return await next(specifier, context); } catch (error) {" +
      "if (specifier.startsWith('.') && !/\\.[cm]?[jt]s$/.test(specifier)) return next(specifier + '.ts', context);" +
      "throw error; } }",
  )}`,
);

const failures = [];
const fail = (message) => failures.push(message);
const load = async (path) => import(new URL(`../../${path}`, import.meta.url).href);

const { COMMON } = await load("lib/panel-i18n/common.ts");
const { OVERVIEW } = await load("lib/panel-i18n/overview.ts");
const { EMPLOYEE } = await load("lib/panel-i18n/employee.ts");
const { FORMS } = await load("lib/panel-i18n/forms.ts");
const { PLANNER } = await load("lib/panel-i18n/planner.ts");
const { CHROME } = await load("lib/panel-i18n/chrome.ts");
const { ACCOUNTS } = await load("lib/panel-i18n/accounts.ts");
const TABLES = { COMMON, OVERVIEW, EMPLOYEE, FORMS, PLANNER, CHROME, ACCOUNTS };

/* Which tables each file's translator is made of. A file not listed here is
   not checked, so a new file in the section is added the day it is made. */
const FILES = {
  "app/admin/medarbejdere/page.tsx": ["COMMON", "OVERVIEW"],
  "app/admin/medarbejdere/_parts/shared.tsx": ["COMMON", "OVERVIEW"],
  "app/admin/medarbejdere/_parts/Directory.tsx": ["COMMON", "OVERVIEW"],
  "app/admin/medarbejdere/_parts/ExportPreview.tsx": ["COMMON", "OVERVIEW"],
  "app/admin/medarbejdere/_parts/LeaderForm.tsx": ["COMMON", "OVERVIEW"],
  "app/admin/medarbejdere/_parts/RequestContext.tsx": ["COMMON", "OVERVIEW"],
  "app/admin/medarbejdere/[id]/page.tsx": ["COMMON", "EMPLOYEE", "FORMS"],
  "app/admin/medarbejdere/ny/page.tsx": ["COMMON", "FORMS"],
  /* Drawn on both the new-employee page and an employee's page. */
  "components/staff/StaffFields.tsx": ["COMMON", "FORMS"],
  "components/staff/EmploymentHint.tsx": ["FORMS"],
  "components/staff/LeaveConfirm.tsx": ["FORMS"],
  "components/staff/ShiftPlanner.tsx": ["PLANNER"],
  "components/admin/Decide.tsx": ["COMMON"],
  "lib/panel-i18n/labels.ts": ["COMMON"],
  /* The panel's frame, in the section's language while it is open. */
  "components/admin/AdminNav.tsx": ["CHROME"],
  "components/admin/AdminFrame.tsx": ["CHROME"],
  /* The panel's not-found, error and loading screens, in the frame's language. */
  "app/admin/not-found.tsx": ["CHROME"],
  "app/admin/error.tsx": ["CHROME"],
  "app/admin/loading.tsx": ["CHROME"],
  /* The accounts page and the sign-in, which the section's notice leads to. */
  "app/admin/konti/page.tsx": ["ACCOUNTS"],
  /* The search page, which the frame's search box opens. */
  "app/admin/soeg/page.tsx": ["CHROME", "COMMON"],
  "components/admin/LoginWall.tsx": ["ACCOUNTS"],
  "lib/panel-i18n/accounts.ts": ["ACCOUNTS"],
};

/* ---- The tables themselves --------------------------------------------- */
const placeholders = (text) => [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(",");
for (const [table, entries] of Object.entries(TABLES)) {
  for (const [key, value] of Object.entries(entries)) {
    const where = `${table} ${JSON.stringify(key)}`;
    if (!Array.isArray(value) || value.length !== 2) {
      fail(`${where}: not [English, Persian]`);
      continue;
    }
    const [en, fa] = value;
    const danish = key.split("|")[0];
    if (!en?.trim() || !fa?.trim()) fail(`${where}: an empty translation`);
    if (placeholders(danish) !== placeholders(en) || placeholders(danish) !== placeholders(fa))
      fail(`${where}: the {placeholders} differ between Danish, English and Persian`);
    if (/[æøåÆØÅ]/.test(en) || /[æøåÆØÅ]/.test(fa)) fail(`${where}: a Danish letter in a translation`);
    if (!/[\u0600-\u06FF]/.test(fa)) fail(`${where}: the Persian line has no Persian in it`);
    /* The brand keeps its own letters, as Persian sites write it. */
    const persian = fa.replace(/\{\w+\}/g, "").replace(/Kestro/g, "");
    if (/[A-Za-z]/.test(persian)) fail(`${where}: a Latin word in the Persian line`);
    /* Persian punctuation, as a Persian site writes it. */
    if (/[,;?]/.test(persian)) fail(`${where}: Latin , ; or ? where Persian writes ، ؛ ؟`);
    if (/["“”]/.test(persian)) fail(`${where}: straight or English quotes where Persian writes « »`);
    if (/(^|[\s«(])(ن?می) /.test(persian))
      fail(`${where}: «می» joined by a space where Persian writes a half-space (می‌)`);
    if (/\S (ها|های|هایی|تر|ترین)(?=[\s،.؛؟»)]|$)/.test(persian))
      fail(`${where}: a suffix joined by a space where Persian writes a half-space (‌ها, ‌تر)`);
    if (/[\u064A\u0643]/.test(fa)) fail(`${where}: Arabic ي or ك where Persian writes ی and ک`);
    if (/[\u0660-\u0669]/.test(fa)) fail(`${where}: Arabic-Indic digits where Persian writes ۰ to ۹`);
  }
}
/* A key in two tables that a page loads together must say the same. */
for (const tables of new Set(Object.values(FILES).map((list) => list.join("+")))) {
  const seen = new Map();
  for (const table of tables.split("+")) {
    for (const [key, value] of Object.entries(TABLES[table])) {
      const before = seen.get(key);
      if (before && (before[1][0] !== value[0] || before[1][1] !== value[1]))
        fail(`${JSON.stringify(key)} says one thing in ${before[0]} and another in ${table}`);
      seen.set(key, [table, value]);
    }
  }
}

/* ---- The keys the source uses ------------------------------------------ */
const has = (tables, key) => tables.some((table) => key in TABLES[table]);
const unescape = (literal) => JSON.parse(`"${literal.replace(/\\'/g, "'")}"`);
const LITERAL = String.raw`"((?:[^"\\]|\\.)*)"`;
const CALLS = [
  new RegExp(String.raw`\bt\(\s*${LITERAL}`, "g"),
  new RegExp(String.raw`\bk\(\s*${LITERAL}`, "g"),
  new RegExp(String.raw`\bt\.n\(\s*${LITERAL}\s*,\s*${LITERAL}`, "g"),
];
let used = 0;
for (const [file, tables] of Object.entries(FILES)) {
  const source = readFileSync(new URL(`../../${file}`, import.meta.url), "utf8");
  for (const pattern of CALLS) {
    for (const match of source.matchAll(pattern)) {
      for (const literal of match.slice(1).filter((part) => part !== undefined)) {
        const key = unescape(literal);
        used += 1;
        if (!has(tables, key)) fail(`${file}: ${JSON.stringify(key)} is in none of ${tables.join(", ")}`);
      }
    }
  }
  /* A key built at run time cannot be checked; it is the one way past this. */
  if (/\bt\(\s*`/.test(source)) fail(`${file}: t() with a template literal; use {placeholders}`);
}
if (used < 500) fail(`only ${used} keys found in the source — has the shape of t() changed?`);

/* ---- The accounts' sentences, looked up by value ------------------------ */
/* Every sentence the account functions return, every note the two account
   routes leave and every label the page shows from lib/admin-accounts.ts
   must be in ACCOUNTS, or it shows in Danish on a Persian page. */
{
  const accounts = readFileSync(new URL("../../lib/admin-accounts.ts", import.meta.url), "utf8");
  const wanted = new Set();
  /* Sentences, not the codes some functions answer with ("ok", "locked"). */
  for (const match of accounts.matchAll(/return "([A-ZÆØÅ][^"]+)";/g)) wanted.add(match[1]);
  for (const name of ["ROLE_LABEL", "ROLE_NOTE", "ACCOUNT_ACTION_LABEL"]) {
    const block = new RegExp(`export const ${name}[^=]*= \\{([\\s\\S]*?)\\n\\};`).exec(accounts)?.[1];
    if (!block) fail(`lib/admin-accounts.ts: ${name} not found`);
    else for (const match of block.matchAll(/: "([^"]+)",/g)) wanted.add(match[1]);
  }
  for (const file of ["app/api/admin/konti/route.ts", "app/api/admin/konto/route.ts"]) {
    const route = readFileSync(new URL(`../../${file}`, import.meta.url), "utf8");
    for (const match of route.matchAll(/(?:text: |bad\(|good\(|: |\? )"([A-ZÆØÅ][^"]+\.)"/g)) wanted.add(match[1]);
  }
  if (wanted.size < 40) fail(`only ${wanted.size} account sentences found — has their shape changed?`);
  for (const key of wanted)
    if (key.includes("${") || /^Adgangskoden skal have mindst/.test(key)) continue;
    else if (!(key in ACCOUNTS)) fail(`ACCOUNTS lacks ${JSON.stringify(key)}, which the accounts page or the sign-in shows`);
}

/* ---- Labels the pages look up by value --------------------------------- */
const copy = await load("lib/staff-copy.ts");
const { SAVED, PROBLEM } = await load("components/staff/admin-notices.ts");
const { RIGHT_COPY } = await load("lib/staff-rights.ts");
const audit = readFileSync(new URL("../../lib/staff-audit-labels.ts", import.meta.url), "utf8");
const time = await load("lib/staff-time.ts");
const byValue = [
  ...Object.values(SAVED),
  ...Object.values(PROBLEM),
  ...Object.values(copy.KIND_LABEL.da),
  ...Object.values(copy.SOURCE_LABEL.da),
  ...Object.values(copy.ABSENCE_LABEL.da),
  ...Object.values(copy.STATUS_LABEL.da),
  ...Object.values(copy.FLAG_LABEL.da),
  ...Object.values(copy.EMPLOYMENT_LABEL.da),
  ...Object.values(copy.REPORT_KIND_LABEL.da),
  ...Object.values(copy.REPORT_STATUS_LABEL.da),
  ...Object.values(copy.DEVIATION_LABEL.da),
  copy.REASON_OTHER.da.label,
  ...Object.values(copy.REASON_TEXT.da).flatMap((reason) => [reason.sorry, reason.agreed, reason.extra]),
  ...Object.values(RIGHT_COPY).flatMap((right) => [right.label, right.detail]),
  ...[...audit.matchAll(/^\s+"?[\w:]+"?: "([^"]+)",?$/gm)].map((m) => m[1]),
];
for (const year of [2026, 2027])
  for (const country of ["DK", "NO"])
    for (let day = 0; day < 366; day += 1) {
      const date = new Date(Date.UTC(year, 0, 1 + day)).toISOString().slice(0, 10);
      const name = time.holidayName(date, country);
      if (name) byValue.push(name);
    }
for (const key of new Set(byValue))
  if (!(key in COMMON)) fail(`COMMON lacks ${JSON.stringify(key)}, which a page looks up by value`);
/* The planner gets these already translated from the page, never as keys. */
for (const key of Object.values(copy.ABSENCE_LABEL.da))
  if (key in PLANNER && PLANNER[key][1] !== COMMON[key][1]) fail(`PLANNER and COMMON differ on ${key}`);

if (failures.length) {
  console.error(`panel-i18n: ${failures.length} failure(s):`);
  for (const message of failures) console.error(`  ${message}`);
  process.exit(1);
}
const total = Object.values(TABLES).reduce((sum, table) => sum + Object.keys(table).length, 0);
console.log(`panel-i18n: ${used} keys used, ${total} entries in ${Object.keys(TABLES).length} tables, all in three languages.`);
