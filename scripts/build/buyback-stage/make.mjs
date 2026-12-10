#!/usr/bin/env node
/*
 * The sell page's four step pictures (10 December 2026), from the owner's own
 * ThinkPad T480 photographs: `node scripts/build/buyback-stage/make.mjs`.
 *
 * 1. screen.cjs puts Kestro's screen (navy, two soft blue lights, the K mark,
 *    a glass sheen) into the photographed screen, perspective-correct, from
 *    the four corners read off each photograph by eye at 6x zoom.
 * 2. sliver.cjs recolours the closing photograph's edge-on strip of screen
 *    to the same blues.
 * 3. stage.cjs cuts each machine out of its white studio and stands it on one
 *    lit turntable at one scale, with a blue back light and a contact
 *    shadow, ending in the section's navy (#080f1d) inside a 1448x1086 frame.
 *
 * The machine itself is not retouched. Writes public/buyback-photographs/.
 */
import { execFileSync } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "../../..");
const sharp = createRequire(join(root, "package.json")).resolve("sharp");
const work = mkdtempSync(join(tmpdir(), "buyback-stage-"));
const run = (script, ...args) =>
  execFileSync("node", [join(here, script), sharp, ...args], { stdio: "inherit" });
const photo = (n) => join(root, `public/thinkpad-t480-${n}.jpg`);
const out = (name) => join(root, `public/buyback-photographs/t480-${name}-stage.webp`);

run(
  "screen.cjs",
  photo(6),
  join(work, "front.png"),
  "[[227.5,214.5],[951.5,214],[949,623],[230,622.5]]",
  "2",
);
run(
  "screen.cjs",
  photo(4),
  join(work, "angle.png"),
  "[[536.7,227],[1094.5,239.2],[1013,687.6],[478.8,569.2]]",
  "2",
);
run("sliver.cjs", photo(1), join(work, "closing.png"));
run("stage.cjs", join(work, "front.png"), out("front"), "0.84");
run("stage.cjs", join(work, "angle.png"), out("angle"), "0.84");
run("stage.cjs", join(work, "closing.png"), out("closing"), "0.86");
run("stage.cjs", photo(2), out("rear"), "0.84");
