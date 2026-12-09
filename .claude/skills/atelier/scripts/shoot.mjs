#!/usr/bin/env node
/*
 * Atelier: photograph every template the way a reader meets it.
 *
 *   node .claude/skills/atelier/scripts/shoot.mjs <base> <outDir> [options]
 *
 *   --pages home,guide      only these templates (names from templates.json)
 *   --vp 390,1440           viewport widths (default 390 and 1440; add 1920)
 *   --lang en               the English mirror (/en + the Danish path)
 *   --urls name=/path,...   other pages, e.g. the panel (not in templates.json)
 *   --cookie name=value     a session cookie, e.g. the panel's, for --urls
 *
 * For each template and width it writes, under <outDir>/<template>/:
 *   <w>-full.png   the whole page, settled (motion reduced, lazy images in)
 *   <w>-NN.png     the page cut into screens of the viewport's height
 * and one <outDir>/<template>/sheet.png: desktop beside phone, scaled to fit,
 * for reading the page's rhythm at a glance. Read the sheet first; open a
 * screen only where the sheet shows something worth a closer look.
 */
import { mkdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const require = createRequire(join(process.cwd(), "package.json"));
const sharp = require("sharp");
let chromium;
try {
  ({ chromium } = await import("playwright"));
} catch {
  ({ chromium } = await import("/opt/node22/lib/node_modules/playwright/index.mjs"));
}

const args = process.argv.slice(2);
const base = (args[0] || "http://127.0.0.1:4411").replace(/\/$/, "");
const out = args[1];
if (!out) {
  console.error("usage: shoot.mjs <base> <outDir> [--pages a,b] [--vp 390,1440] [--lang en]");
  process.exit(2);
}
const opt = (name) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : undefined;
};
const { pages: templates } = JSON.parse(readFileSync(join(here, "templates.json"), "utf8"));
/* --urls replaces the template list: the panel and the staff app are pages
   too, behind a session, so they are shot by name and path. */
const all = opt("urls")
  ? Object.fromEntries(opt("urls").split(",").map((pair) => pair.split("=")))
  : templates;
const cookieArg = opt("cookie");
const only = opt("pages")?.split(",");
const widths = (opt("vp") || "390,1440").split(",").map(Number);
const lang = opt("lang") || "da";
const heights = { 390: 844, 768: 1024, 1280: 800, 1440: 900, 1920: 1080 };

const browser = await chromium.launch();
for (const [name, path] of Object.entries(all)) {
  if (only && !only.includes(name)) continue;
  const url = base + (lang === "en" ? `/en${path === "/" ? "" : path}` : path);
  const dir = join(out, name);
  mkdirSync(dir, { recursive: true });
  const fulls = {};
  for (const w of widths) {
    const h = heights[w] || 900;
    const ctx = await browser.newContext({
      viewport: { width: w, height: h },
      deviceScaleFactor: 1,
      reducedMotion: "reduce",
      isMobile: w < 768,
      hasTouch: w < 768,
    });
    await ctx.addInitScript(() => {
      try {
        localStorage.setItem("kestro-consent", "denied");
        localStorage.setItem("kestro-lang-hint", "dismissed");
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
      /* Walk down once so lazy images load and in-view reveals run, then back. */
      const total = await page.evaluate(() => document.documentElement.scrollHeight);
      for (let y = 0; y < total; y += h * 0.8) {
        await page.evaluate((top) => window.scrollTo(0, top), y);
        await page.waitForTimeout(60);
      }
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.waitForLoadState("networkidle").catch(() => {});
      await page.waitForTimeout(400);
      const file = join(dir, `${w}-full.png`);
      await page.screenshot({ path: file, fullPage: true });
      fulls[w] = file;
      const meta = await sharp(file).metadata();
      let n = 0;
      for (let top = 0; top < meta.height; top += h) {
        const tileH = Math.min(h, meta.height - top);
        if (tileH < 80) break;
        await sharp(file)
          .extract({ left: 0, top, width: meta.width, height: tileH })
          .toFile(join(dir, `${w}-${String(++n).padStart(2, "0")}.png`));
      }
      console.log(`${name} ${w}: ${meta.height}px, ${n} screens`);
    } catch (error) {
      console.log(`${name} ${w}: FAILED ${String(error).slice(0, 160)}`);
    }
    await ctx.close();
  }
  /* The sheet: the widest shot and the narrowest side by side, one height. */
  const ws = Object.keys(fulls).map(Number).sort((a, b) => b - a);
  if (ws.length >= 1) {
    const maxH = 2200;
    const parts = [];
    for (const w of [ws[0], ws[ws.length - 1]].filter((v, i, a) => a.indexOf(v) === i)) {
      const m = await sharp(fulls[w]).metadata();
      const targetW = w === ws[0] ? 760 : 250;
      let scale = targetW / m.width;
      if (m.height * scale > maxH) scale = maxH / m.height;
      const buf = await sharp(fulls[w])
        .resize(Math.round(m.width * scale), Math.round(m.height * scale))
        .png()
        .toBuffer();
      const mm = await sharp(buf).metadata();
      parts.push({ buf, w: mm.width, h: mm.height });
    }
    const gap = 24;
    const width = parts.reduce((s, p) => s + p.w, 0) + gap * (parts.length + 1);
    const height = Math.max(...parts.map((p) => p.h)) + gap * 2;
    let x = gap;
    const composites = parts.map((p) => {
      const c = { input: p.buf, left: x, top: gap };
      x += p.w + gap;
      return c;
    });
    await sharp({ create: { width, height, channels: 3, background: "#808080" } })
      .composite(composites)
      .png()
      .toFile(join(dir, "sheet.png"));
  }
}
await browser.close();
