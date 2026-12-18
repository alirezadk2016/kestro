/*
 * The time clock's words in three languages (18 December 2026).
 *
 * The employee's screens speak Danish, English and Persian from one object
 * (STAFF_COPY in lib/staff-copy.ts, Persian in lib/staff-copy-fa.ts) and a
 * few label maps beside it. This fails the gate on a key the Danish has and
 * another language lacks, a list of another length, a {placeholder} lost,
 * and Persian written as a Persian screen would not write it: a Latin word
 * (the brand excepted), Latin , ; or ?, straight quotes, «می» or a plural
 * joined by a space instead of a half-space, Arabic ي or ك, or no Persian at
 * all. The same rules as scripts/verify/panel-i18n.mjs for the panel.
 */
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
const load = async (path) => import(new URL(`../../${path}`, import.meta.url).href);
const copy = await load("lib/staff-copy.ts");

const failures = [];
const fail = (message) => failures.push(message);
const placeholders = (text) =>
  [...text.matchAll(/\{(\w+)\}/g)]
    .map((m) => m[1])
    .sort()
    .join(",");

function persian(where, text) {
  if (typeof text !== "string" || !/[\p{L}]/u.test(text)) return;
  const bare = text.replace(/\{\w+\}/g, "").replace(/Kestro/g, "");
  if (!/[\u0600-\u06FF]/.test(bare)) fail(`${where}: no Persian in ${JSON.stringify(text)}`);
  if (/[A-Za-z]/.test(bare)) fail(`${where}: a Latin word in ${JSON.stringify(text)}`);
  if (/[,;?]/.test(bare)) fail(`${where}: Latin , ; or ? in ${JSON.stringify(text)}`);
  if (/["“”]/.test(bare)) fail(`${where}: straight or English quotes in ${JSON.stringify(text)}`);
  if (/(^|[\s«(])(ن?می) /.test(bare))
    fail(`${where}: «می» joined by a space in ${JSON.stringify(text)}`);
  if (/\S (ها|های|هایی|تر|ترین)(?=[\s،.؛؟»)]|$)/.test(bare))
    fail(`${where}: a suffix joined by a space in ${JSON.stringify(text)}`);
  if (/[\u064A\u0643]/.test(bare)) fail(`${where}: Arabic ي or ك in ${JSON.stringify(text)}`);
  if (/[\u0660-\u0669]/.test(bare))
    fail(`${where}: Arabic-Indic digits in ${JSON.stringify(text)}`);
}

/* Walks the Danish shape and holds English and Persian to it. */
function compare(path, da, other, lang) {
  if (typeof da === "function") {
    if (typeof other !== "function") return fail(`${lang} ${path}: not a function`);
    if (da.length !== other.length)
      fail(`${lang} ${path}: takes ${other.length} arguments, Danish ${da.length}`);
    if (lang === "fa") persian(`fa ${path}()`, other("۱ دسامبر"));
    return;
  }
  if (Array.isArray(da)) {
    if (!Array.isArray(other) || other.length !== da.length)
      return fail(`${lang} ${path}: a list of ${other?.length}, Danish ${da.length}`);
    da.forEach((item, index) => compare(`${path}[${index}]`, item, other[index], lang));
    return;
  }
  if (da && typeof da === "object") {
    if (!other || typeof other !== "object") return fail(`${lang} ${path}: missing`);
    for (const key of Object.keys(da))
      compare(path ? `${path}.${key}` : key, da[key], other[key], lang);
    for (const key of Object.keys(other))
      if (!(key in da)) fail(`${lang} ${path ? `${path}.${key}` : key}: not in the Danish`);
    return;
  }
  if (typeof other !== "string" || !other.trim()) return fail(`${lang} ${path}: missing or empty`);
  if (placeholders(da) !== placeholders(other))
    fail(`${lang} ${path}: {placeholders} differ from the Danish`);
  if (lang === "fa") persian(`fa ${path}`, other);
}

let checked = 0;
for (const lang of ["en", "fa"]) compare("", copy.STAFF_COPY.da, copy.STAFF_COPY[lang], lang);
for (const name of [
  "KIND_LABEL",
  "ACTION_LABEL",
  "SOURCE_LABEL",
  "ABSENCE_LABEL",
  "REASON_TEXT",
  "REASON_OTHER",
  "DEVIATION_LABEL",
  "STATUS_LABEL",
  "FLAG_LABEL",
  "EMPLOYMENT_LABEL",
  "REPORT_KIND_LABEL",
  "REPORT_STATUS_LABEL",
]) {
  const map = copy[name];
  if (!map) {
    fail(`${name}: not exported`);
    continue;
  }
  for (const lang of ["en", "fa"]) compare(name, map.da, map[lang], lang);
  checked++;
}
const count = (value) =>
  typeof value === "string"
    ? 1
    : value && typeof value === "object"
      ? Object.values(value).reduce((n, v) => n + count(v), 0)
      : 0;

if (failures.length) {
  console.error(`staff-copy: ${failures.length} problem(s):\n  ${failures.join("\n  ")}`);
  process.exit(1);
}
console.log(
  `staff-copy: ${count(copy.STAFF_COPY.fa)} Persian lines and ${checked} label maps hold the Danish shape, in three languages.`,
);
