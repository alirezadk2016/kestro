#!/usr/bin/env node
/*
 * Atelier: the tells of a generated page, read from the rendered page.
 *
 *   node .claude/skills/atelier/scripts/tells.mjs <base> [--pages a,b] [--vp 390,1440] [--lang en] [--json out.json]
 *
 * Two lists, both from skills installed beside this one (9 December 2026):
 *
 * frontend-design (Anthropic's, .claude/skills/frontend-design):
 *   measure      a paragraph over 80 characters a line (the skill's default)
 *   accent       one word in a heading coloured, italic or bolder than the rest
 *   caps         a label set in capitals
 *   arrow        an arrow appended to link or button text (CLAUDE.md allows
 *                one on the primary forward action and ↗ on an external link)
 *   dots         words joined with middle dots (a spec string may keep them)
 *   mono         a monospace face for small data labels
 *   numbers      01 / 02 / 03 markers (right only on a real sequence)
 *   entrance     elements that animate in on load
 *   palette      distinct text and surface colours on the page
 *   shadow       one shadow under everything
 *
 * copywriting (Corey Haines', .claude/skills/copywriting, references/ai-tells.md):
 *   contrast     "ikke X, men Y" / "not X, it's Y"
 *   negation     "Ingen X. Ingen Y." / "No X, no Y"
 *   reveal       "Resultatet? ..." / "Det bedste: ..." (a question or colon
 *                that labels the page's own claim)
 *   dash         an em dash in a heading, a button or a lead
 *   bang         an exclamation mark
 *   words        the skill's banned and capped vocabulary, and the Danish
 *                stock phrases that do the same job
 *
 * A finding is a question for a person, not a verdict: the skills say most
 * of these are fine once and chosen on purpose. Read each in place.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

let chromium;
try {
  ({ chromium } = await import("playwright"));
} catch {
  ({ chromium } = await import("/opt/node22/lib/node_modules/playwright/index.mjs"));
}
const here = dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const base = (args[0] || "http://127.0.0.1:4411").replace(/\/$/, "");
const opt = (name) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : undefined;
};
const all = JSON.parse(readFileSync(join(here, "templates.json"), "utf8")).pages;
const wanted = opt("pages")?.split(",") ?? Object.keys(all);
const viewports = (opt("vp") ?? "390,1440").split(",").map(Number);
const en = opt("lang") === "en";

const browser = await chromium.launch();
const report = [];

for (const name of wanted) {
  const path = all[name];
  if (!path) continue;
  for (const width of viewports) {
    const page = await browser.newPage({ viewport: { width, height: 900 } });
    await page.addInitScript(() => {
      try {
        localStorage.setItem("kestro-lang-hint", "dismissed");
      } catch {}
    });
    const url = en ? `${base}/en${path === "/" ? "" : path}` : base + path;
    const response = await page.goto(url, { waitUntil: "load" });
    if (!response || response.status() >= 500) {
      report.push({ page: name, width, lens: "load", what: `status ${response?.status()}` });
      await page.close();
      continue;
    }
    /* Entrances first, before anything settles. */
    const moving = await page.evaluate(() =>
      [...document.querySelectorAll("main *")].filter((el) => {
        const s = getComputedStyle(el);
        return s.animationName !== "none" && s.animationIterationCount !== "infinite";
      }).length,
    );
    await page.waitForTimeout(400);
    const found = await page.evaluate(() => {
      const out = [];
      const shown = (el) => {
        const r = el.getBoundingClientRect();
        if (r.width < 2 || r.height < 2) return false;
        const s = getComputedStyle(el);
        if (s.visibility === "hidden" || s.display === "none") return false;
        if (s.clip === "rect(0px, 0px, 0px, 0px)" || s.clipPath === "inset(50%)") return false;
        return !el.closest("[aria-hidden=true], .sr-only, header [hidden], svg");
      };
      const text = (el) => (el.innerText || "").replace(/\s+/g, " ").trim();
      const add = (lens, el, what) =>
        out.push({ lens, what, tag: el.tagName.toLowerCase(), sample: text(el).slice(0, 90) });
      const main = document.querySelector("main") || document.body;

      /* measure */
      for (const el of main.querySelectorAll("p, li, dd")) {
        if (!shown(el) || el.querySelector("p, li, ul, ol")) continue;
        const s = getComputedStyle(el);
        const line = parseFloat(s.lineHeight) || parseFloat(s.fontSize) * 1.5;
        const lines = Math.round(el.getBoundingClientRect().height / line);
        const chars = text(el).length;
        if (lines >= 2 && chars / lines > 80)
          add("measure", el, `${Math.round(chars / lines)} characters a line`);
      }
      /* accent */
      for (const h of main.querySelectorAll("h1, h2, h3")) {
        if (!shown(h)) continue;
        const hs = getComputedStyle(h);
        const whole = text(h).length;
        for (const c of h.querySelectorAll("span, em, strong, b, i, mark")) {
          if (!shown(c) || c.closest("svg")) continue;
          const cs = getComputedStyle(c);
          const part = text(c).length;
          const differs =
            cs.color !== hs.color ||
            cs.fontStyle !== hs.fontStyle ||
            Math.abs(parseInt(cs.fontWeight) - parseInt(hs.fontWeight)) >= 200;
          if (differs && part > 0 && part < whole * 0.6 && !c.classList.contains("sr-only"))
            add("accent", h, `"${text(c).slice(0, 30)}" set apart in the heading`);
        }
      }
      /* caps, arrow, dots, mono, numbers */
      for (const el of document.querySelectorAll("main *, header *, footer *")) {
        if (!shown(el) || el.children.length > 0) continue;
        const t = text(el);
        if (!t) continue;
        const s = getComputedStyle(el);
        if (s.textTransform === "uppercase" && /[a-zæøå]{3}/i.test(t))
          add("caps", el, "text-transform: uppercase");
        else if (/^[A-ZÆØÅ][A-ZÆØÅ ]{5,}$/.test(t) && !/^[A-Z0-9 ]{2,5}$/.test(t))
          add("caps", el, "typed in capitals");
        if (/(→|->)\s*$/.test(t) && el.closest("a, button")) add("arrow", el, "arrow after the label");
        if (/ · /.test(t) && !/\d/.test(t)) add("dots", el, "words joined with middle dots");
        if (/mono/i.test(s.fontFamily) && t.length < 40) add("mono", el, s.fontFamily.split(",")[0]);
        if (/^0\d$/.test(t)) add("numbers", el, `marker "${t}"`);
      }
      /* palette and shadow */
      const colours = new Set();
      const surfaces = new Set();
      const shadows = new Map();
      for (const el of main.querySelectorAll("*")) {
        if (!shown(el)) continue;
        const s = getComputedStyle(el);
        if (el.childNodes.length && [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()))
          colours.add(s.color);
        if (s.backgroundColor !== "rgba(0, 0, 0, 0)") surfaces.add(s.backgroundColor);
        if (s.boxShadow !== "none") shadows.set(s.boxShadow, (shadows.get(s.boxShadow) || 0) + 1);
      }
      const [topShadow, topCount] = [...shadows].sort((a, b) => b[1] - a[1])[0] || ["", 0];
      const shadowTotal = [...shadows.values()].reduce((a, b) => a + b, 0);
      out.push({
        lens: "palette",
        what: `${colours.size} text colours, ${surfaces.size} surfaces, ${shadows.size} shadows`,
      });
      if (shadowTotal >= 8 && topCount / shadowTotal > 0.7)
        out.push({ lens: "shadow", what: `${topCount} of ${shadowTotal} shadows are one: ${topShadow.slice(0, 60)}` });

      /* copy tells, on headings, buttons, leads and paragraphs */
      const copy = main.querySelectorAll("h1, h2, h3, h4, p, li, a, button, summary, figcaption");
      const banned = [
        // English, from references/ai-tells.md
        /\b(seamless(ly)?|robust|streamline[ds]?|empower(s|ing)?|elevate[ds]?|unlock(s|ing)?|unleash|harness|leverage[ds]?|cutting-edge|innovative|revolutionary|transformative|holistic|game-changer|best-in-class|world-class|next level|effortless(ly)?|delve|tapestry|realm|myriad|plethora|in today's)\b/i,
        // Danish stock phrases doing the same job
        /\b(problemfri(t)?|gnidningsfri(t)?|skræddersy(et|ede)|banebrydende|innovativ(e)?|revolutionerende|næste niveau|i en verden hvor|uanset om du|sig farvel til|forestil dig|helhedsorienteret|state of the art|verdensklasse)\b/i,
      ];
      for (const el of copy) {
        if (!shown(el) || el.querySelector("p, li, h1, h2, h3, h4")) continue;
        const t = text(el);
        if (!t) continue;
        const short = /^(H1|H2|H3|H4|A|BUTTON|SUMMARY)$/.test(el.tagName) || t.length < 120;
        if (/\bikke (bare |kun )?[^.,;]{1,40}, men\b|\bikke\b[^.]{1,40}\. (Men|Det er)\b|\bnot (just |only )?[^.,;]{1,40}, (but|it's)\b|\bisn't [^.,]{1,30}[.,] it's\b|\bnot because\b/i.test(t))
          add("contrast", el, "a contrast reveal");
        if ((t.match(/(^|[.!?] )(Ingen|Intet|No|Zero) /g) || []).length >= 2 || /\b(ingen|no) [^,.]{1,25}, (ingen|no) [^,.]{1,25}, (ingen|no)\b/i.test(t))
          add("negation", el, "a negation list");
        if (/(^|[.] )[A-ZÆØÅ][a-zæøå]{2,14}\? [A-ZÆØÅ]/.test(t) && short)
          add("reveal", el, "a one-word question answered at once");
        if (/^(Det bedste|Hemmeligheden|Pointen|The best part|Here's the|The secret|One word)\b[^:]{0,20}:/i.test(t))
          add("reveal", el, "a colon reveal");
        if (short && /—/.test(t) && /^(H1|H2|H3|H4|A|BUTTON|SUMMARY)$/.test(el.tagName))
          add("dash", el, "an em dash in short copy");
        if (/!(\s|$)/.test(t) && !/^!/.test(t)) add("bang", el, "an exclamation mark");
        for (const re of banned) {
          const m = t.match(re);
          if (m) add("words", el, `"${m[0]}"`);
        }
      }
      return out;
    });
    if (moving > 0) found.push({ lens: "entrance", what: `${moving} elements animate on load` });
    for (const f of found) report.push({ page: name, width, ...f });
    await page.close();
  }
}
await browser.close();

/* One line per finding; the palette as a summary at the end. */
const seen = new Set();
const lines = [];
for (const f of report) {
  if (f.lens === "palette") continue;
  const key = `${f.page}|${f.lens}|${f.sample ?? f.what}`;
  if (seen.has(key)) continue;
  seen.add(key);
  lines.push(`${f.page.padEnd(17)} ${String(f.width).padEnd(5)} ${f.lens.padEnd(9)} ${f.what}${f.sample ? `  «${f.sample}»` : ""}`);
}
console.log(lines.join("\n") || "no tells found");
console.log("\npalette:");
for (const f of report.filter((r) => r.lens === "palette"))
  console.log(`  ${f.page.padEnd(17)} ${String(f.width).padEnd(5)} ${f.what}`);
const json = opt("json");
if (json) writeFileSync(json, JSON.stringify(report, null, 2));
