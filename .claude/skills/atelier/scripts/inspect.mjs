#!/usr/bin/env node
/*
 * Atelier: measure what the eye notices before it can say why.
 *
 *   node .claude/skills/atelier/scripts/inspect.mjs <base> [--pages a,b] [--vp 390,1440,1920] [--json out.json]
 *     [--urls name=/path,...] [--cookie name=value]   the panel, as shoot.mjs takes it
 *
 * Each finding names a lens from references/lens.md. The checks are the
 * ones a screenshot hides or a tired eye forgives:
 *
 *   overflow     the page is wider than the screen
 *   edge         two blocks that should share a left edge miss it by 1-6 px
 *   orphan       a heading or card title ends on one short word
 *   measure      a paragraph runs past ~85 characters a line
 *   small-text   running text under 15 px on a phone, under 14 anywhere
 *   type-census  more distinct text sizes than a type scale should have
 *   radius       more distinct corner radii than a surface system needs
 *   rhythm       sections of one surface with different vertical padding
 *   lonely       a grid whose last row holds one card of three or more
 *   empty-half   at 1920, a section whose content stops before 60% of the row
 *   image        a picture upscaled (blurred) or squashed
 *   tap          a control under 44 px on a phone
 *   tight        a heading closer to the text above it than to its own text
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
const { pages: templates } = JSON.parse(readFileSync(join(here, "templates.json"), "utf8"));
/* --urls and --cookie as in shoot.mjs: the panel and the staff app are
   measured by name and path, behind their session (round 6). */
const all = opt("urls")
  ? Object.fromEntries(opt("urls").split(",").map((pair) => pair.split("=")))
  : templates;
const cookieArg = opt("cookie");
const only = opt("pages")?.split(",");
const widths = (opt("vp") || "390,1440,1920").split(",").map(Number);
const lang = opt("lang") || "da";

function measure() {
  const out = [];
  const add = (lens, what, el) => {
    let where = "";
    if (el) {
      const r = el.getBoundingClientRect();
      const id = el.closest("section[id],[id]")?.id;
      where = ` @y=${Math.round(r.top + scrollY)}${id ? " #" + id : ""}`;
    }
    out.push({ lens, what: what + where });
  };
  const de = document.documentElement;
  const vw = de.clientWidth;
  const visible = (el) => {
    const s = getComputedStyle(el);
    if (s.display === "none" || s.visibility === "hidden" || Number(s.opacity) === 0) return false;
    const r = el.getBoundingClientRect();
    /* A 1x1 clipped box is text for screen readers (sr-only), not for the eye. */
    if (r.width <= 2 || r.height <= 2 || s.clip === "rect(0px, 0px, 0px, 0px)" || s.clipPath === "inset(50%)") return false;
    return !el.closest("[aria-hidden=true],dialog:not([open]),[hidden],.sr-only");
  };
  const text = (el) => (el.innerText || "").trim().replace(/\s+/g, " ").slice(0, 48);

  /* overflow */
  const over = Math.max(de.scrollWidth, document.body.scrollWidth) - vw;
  if (over > 1) add("overflow", `page is ${over}px wider than the screen`);

  const main = document.querySelector("main") || document.body;

  /* orphan: last line of a heading holds a single word of <= 9 letters */
  for (const el of main.querySelectorAll("h1,h2,h3,h4,[data-card-title]")) {
    if (!visible(el)) continue;
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    const words = [];
    while (walker.nextNode()) {
      const node = walker.currentNode;
      const re = /\S+/g;
      let m;
      while ((m = re.exec(node.data))) {
        const range = document.createRange();
        range.setStart(node, m.index);
        range.setEnd(node, m.index + m[0].length);
        const rect = range.getClientRects()[0];
        if (rect && rect.width > 2 && visible(node.parentElement)) words.push({ w: m[0], top: Math.round(rect.top) });
      }
    }
    const lines = [...new Set(words.map((w) => w.top))];
    if (lines.length < 2) continue;
    const last = words.filter((w) => w.top === lines[lines.length - 1]);
    /* Two words on two lines is a wrap, not an orphan. */
    if (words.length >= 3 && last.length === 1 && last[0].w.replace(/[^\p{L}\p{N}]/gu, "").length <= 9)
      add("orphan", `"${text(el)}" ends on "${last[0].w}" alone`, el);
  }

  /* measure, small text, type census */
  const sizes = new Map();
  for (const el of main.querySelectorAll("p,li,dd,dt,td,th,span,a,h1,h2,h3,h4,summary,label,figcaption,small,strong")) {
    if (!visible(el)) continue;
    const own = [...el.childNodes].some((n) => n.nodeType === 3 && n.data.trim().length > 1);
    if (!own) continue;
    const s = getComputedStyle(el);
    const fs = parseFloat(s.fontSize);
    sizes.set(fs, (sizes.get(fs) || 0) + 1);
    if (el.tagName === "P") {
      /* Characters a line, counted: the text's length over its lines. An
         estimate from the box width overcounts in a wide face. */
      const r = el.getBoundingClientRect();
      const lineH = parseFloat(s.lineHeight) || fs * 1.5;
      const lines = Math.max(1, Math.round(r.height / lineH));
      const chars = (el.innerText || "").length / lines;
      if (lines > 1 && chars > 85 && (el.innerText || "").length > 160) add("measure", `~${Math.round(chars)} chars a line: "${text(el)}"`, el);
      const lh = parseFloat(s.lineHeight) / fs;
      if (lh && lh < 1.35 && (el.innerText || "").length > 120) add("measure", `paragraph leading ${lh.toFixed(2)}: "${text(el)}"`, el);
    }
    const running = ["P", "LI", "DD", "TD", "SUMMARY", "FIGCAPTION"].includes(el.tagName) && (el.innerText || "").length > 40;
    const long = (el.innerText || "").length > 140;
    /* 13 px is the floor for a caption; 14 for a long paragraph on a phone. */
    if (running && (fs < 13 || (vw < 500 && fs < 14 && long))) add("small-text", `${fs}px running text: "${text(el)}"`, el);
  }
  const census = [...sizes.entries()].sort((a, b) => a[0] - b[0]);
  if (census.length > 9) add("type-census", `${census.length} text sizes: ${census.map(([f, n]) => `${f}×${n}`).join(" ")}`);

  /* radius census on surfaces */
  const radii = new Map();
  for (const el of main.querySelectorAll("*")) {
    const s = getComputedStyle(el);
    const r = s.borderTopLeftRadius;
    if (r === "0px" || r.includes("%") || parseFloat(r) > 200) continue;
    const surface = s.backgroundColor !== "rgba(0, 0, 0, 0)" || s.borderTopWidth !== "0px" || s.boxShadow !== "none";
    if (surface && visible(el)) radii.set(r, (radii.get(r) || 0) + 1);
  }
  if (radii.size > 6) add("radius", `${radii.size} corner radii: ${[...radii.entries()].map(([r, n]) => `${r}×${n}`).join(" ")}`);

  /* rhythm: sections of the same background with different padding */
  const bgOf = (el) => {
    let e = el;
    while (e && e !== document.documentElement) {
      const c = getComputedStyle(e).backgroundColor;
      if (c !== "rgba(0, 0, 0, 0)") return c;
      e = e.parentElement;
    }
    return "page";
  };
  let blocks = [...main.children];
  if (blocks.length === 1) blocks = [...blocks[0].children];
  const bySurface = new Map();
  for (const el of blocks) {
    if (!visible(el) || el.getBoundingClientRect().height < 160) continue;
    const s = getComputedStyle(el);
    const key = bgOf(el);
    const pad = `${parseFloat(s.paddingTop)}/${parseFloat(s.paddingBottom)}`;
    if (!bySurface.has(key)) bySurface.set(key, new Map());
    const m = bySurface.get(key);
    m.set(pad, (m.get(pad) || 0) + 1);
  }
  for (const [bg, pads] of bySurface)
    if (pads.size > 2) add("rhythm", `${pads.size} different section paddings on ${bg}: ${[...pads.keys()].join(", ")}`);

  /* edge: headings and paragraphs inside one section that nearly share a left edge */
  for (const sec of blocks) {
    const lefts = [];
    for (const el of sec.querySelectorAll("h1,h2,h3,p,ol,ul,dl,.btn,a[class*=btn]")) {
      if (!visible(el) || el.closest("[class*=grid],[class*=flex] [class*=flex]")) continue;
      lefts.push({ x: Math.round(el.getBoundingClientRect().left), el });
    }
    const xs = [...new Set(lefts.map((l) => l.x))].sort((a, b) => a - b);
    for (let i = 1; i < xs.length; i++) {
      const d = xs[i] - xs[i - 1];
      if (d >= 1 && d <= 6) {
        const a = lefts.find((l) => l.x === xs[i - 1]).el;
        const b = lefts.find((l) => l.x === xs[i]).el;
        add("edge", `"${text(a)}" at x=${xs[i - 1]} and "${text(b)}" at x=${xs[i]} miss by ${d}px`, b);
      }
    }
  }

  /* lonely: grids whose last row has one item of three or more columns */
  for (const g of main.querySelectorAll("*")) {
    const s = getComputedStyle(g);
    if (s.display !== "grid" && s.display !== "inline-grid") continue;
    const kids = [...g.children].filter(visible);
    if (kids.length < 4) continue;
    const tops = new Map();
    for (const k of kids) {
      const t = Math.round(k.getBoundingClientRect().top);
      tops.set(t, (tops.get(t) || 0) + 1);
    }
    const rows = [...tops.entries()].sort((a, b) => a[0] - b[0]);
    const cols = Math.max(...rows.map((r) => r[1]));
    const lastRow = rows[rows.length - 1];
    const lastKid = kids[kids.length - 1];
    const full = lastKid.getBoundingClientRect().width > g.getBoundingClientRect().width * 0.6;
    if (cols >= 3 && lastRow[1] === 1 && !full) add("lonely", `grid of ${kids.length} in ${cols} columns leaves one alone: "${text(lastKid)}"`, lastKid);
  }

  /* empty-half: at 1920 a block whose content stops short of the row */
  if (vw >= 1800) {
    for (const sec of blocks) {
      if (!visible(sec)) continue;
      const box = sec.getBoundingClientRect();
      if (box.height < 240) continue;
      let right = 0;
      let left = Infinity;
      for (const el of sec.querySelectorAll("h1,h2,h3,p,li,img,a,button,figure,dl,table")) {
        if (!visible(el)) continue;
        const r = el.getBoundingClientRect();
        right = Math.max(right, r.right);
        left = Math.min(left, r.left);
      }
      const used = (right - left) / Math.min(box.width, 1600);
      if (right > 0 && used < 0.6) add("empty-half", `content spans ${Math.round(used * 100)}% of the row: "${text(sec.querySelector("h2,h1,h3") || sec)}"`, sec);
    }
  }

  /* image: upscaled or squashed */
  for (const img of main.querySelectorAll("img")) {
    if (!visible(img) || !img.naturalWidth) continue;
    const r = img.getBoundingClientRect();
    const fit = getComputedStyle(img).objectFit;
    const up = r.width / img.naturalWidth;
    if (up > 1.15) add("image", `${img.getAttribute("src")?.slice(0, 60)} shown at ${up.toFixed(2)}× its pixels`, img);
    const ar = r.width / r.height;
    const nar = img.naturalWidth / img.naturalHeight;
    if (fit === "fill" && Math.abs(ar / nar - 1) > 0.03) add("image", `${img.getAttribute("src")?.slice(0, 60)} squashed ${ar.toFixed(2)} vs ${nar.toFixed(2)}`, img);
  }

  /* tap */
  if (vw < 500) {
    for (const el of document.querySelectorAll("a,button,summary,input,select,[role=button]")) {
      if (!visible(el) || el.closest("p,li p,dd")) continue;
      /* A control inside a label is hit through the label. */
      const hit = (el.tagName === "INPUT" && el.closest("label")) || el;
      const r = hit.getBoundingClientRect();
      if (r.height < 43.5 && r.width > 0) add("tap", `${Math.round(r.width)}×${Math.round(r.height)} "${text(el)}"`, el);
    }
  }

  /* tight: a heading nearer the block above it than its own text below */
  for (const h of main.querySelectorAll("h2,h3")) {
    if (!visible(h)) continue;
    const prev = h.previousElementSibling;
    const next = h.nextElementSibling;
    if (!prev || !next || !visible(prev) || !visible(next)) continue;
    const above = h.getBoundingClientRect().top - prev.getBoundingClientRect().bottom;
    const below = next.getBoundingClientRect().top - h.getBoundingClientRect().bottom;
    if (above >= 0 && below > 0 && above < below) add("tight", `"${text(h)}" sits ${Math.round(above)}px under the block above and ${Math.round(below)}px over its own`, h);
  }
  return out;
}

const browser = await chromium.launch();
const report = {};
for (const [name, path] of Object.entries(all)) {
  if (only && !only.includes(name)) continue;
  const url = base + (lang === "en" ? `/en${path === "/" ? "" : path}` : path);
  for (const w of widths) {
    const ctx = await browser.newContext({
      viewport: { width: w, height: w < 768 ? 844 : 900 },
      deviceScaleFactor: 1,
      reducedMotion: "reduce",
      isMobile: w < 768,
      hasTouch: w < 768,
    });
    await ctx.addInitScript(() => {
      try {
        localStorage.setItem("kestro-consent", "denied");
      } catch {}
    });
    if (cookieArg) {
      const [cname, ...rest] = cookieArg.split("=");
      const secureUrl = new URL(base);
      secureUrl.protocol = "https:";
      await ctx.addCookies([
        { name: cname, value: rest.join("="), url: secureUrl.href, secure: true, httpOnly: true, sameSite: "Lax" },
      ]);
    }
    const page = await ctx.newPage();
    try {
      await page.goto(url, { waitUntil: "networkidle", timeout: 45000 });
      await page.waitForTimeout(250);
      const found = await page.evaluate(measure);
      report[`${name} ${w}`] = found;
    } catch (error) {
      report[`${name} ${w}`] = [{ lens: "load", what: String(error).slice(0, 160) }];
    }
    await ctx.close();
  }
}
await browser.close();

const counts = {};
for (const [key, list] of Object.entries(report)) {
  if (!list.length) continue;
  console.log(`\n== ${key}`);
  const seen = new Set();
  for (const f of list) {
    const line = `  ${f.lens.padEnd(11)} ${f.what}`;
    if (seen.has(line)) continue;
    seen.add(line);
    console.log(line);
    counts[f.lens] = (counts[f.lens] || 0) + 1;
  }
}
console.log("\nfindings by lens:", JSON.stringify(counts));
const jsonOut = opt("json");
if (jsonOut) writeFileSync(jsonOut, JSON.stringify(report, null, 1));
