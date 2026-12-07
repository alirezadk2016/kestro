import assert from "node:assert/strict";
import crypto from "node:crypto";
import { existsSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

/*
 * The panel's Team section against a real Postgres (7 December 2026).
 *
 * Runs on the time clock's server (run.mjs), whose database is PGlite in the
 * server's own process: the seed, the first-contact index, the transactions
 * and the photographs are Postgres's, not a pattern-matched fixture's. And
 * it runs in a real browser, because the part that most needed proving is
 * the cropper: a file chosen, a square placed, drawn and sent, and the
 * picture that comes back on the public page.
 *
 * Every step leaves the team as it found it, so the steps may run in any
 * order and the time clock's checks before them are untouched.
 */

const base = process.env.VERIFY_BASE;
const secret = process.env.VERIFY_ADMIN_SECRET;
assert.ok(new URL(base || "http://invalid.invalid").hostname === "localhost", "local only");
assert.ok(secret && process.env.VERIFY_STAFF_FIXTURE === "local-only", "staff fixture required");

const require = createRequire(new URL("../../package.json", import.meta.url));
const sharp = require("sharp");

const home = process.env.USERPROFILE || process.env.HOME || "";
let playwright;
try {
  playwright = await import("playwright");
} catch {
  const candidate = [
    process.env.PLAYWRIGHT_MODULE,
    "/opt/node22/lib/node_modules/playwright/index.mjs",
    join(
      home,
      ".cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs",
    ),
  ].find((path) => path && existsSync(path));
  assert.ok(candidate, "Playwright is available");
  playwright = await import(pathToFileURL(candidate).href);
}
const executablePath = [
  process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE,
  "/opt/pw-browsers/chromium",
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
].find((path) => path && existsSync(path));
const browser = await playwright.chromium.launch(executablePath ? { executablePath } : {});

const failures = [];
async function step(name, run) {
  try {
    await run();
    console.log(`verify: team passed: ${name}`);
  } catch (error) {
    failures.push(name);
    console.error(
      `verify: team FAILED: ${name}\n  ${error.message.split("\n").slice(0, 6).join("\n  ")}`,
    );
  }
}

const adminCookie = () => {
  const expires = String(Date.now() + 15 * 60_000);
  const signature = crypto.createHmac("sha256", secret).update(expires).digest("base64url");
  const url = new URL(base);
  url.protocol = "https:";
  return [
    {
      name: "__Host-kestro_admin",
      value: `${expires}.${signature}`,
      url: url.href,
      secure: true,
      httpOnly: true,
      sameSite: "Lax",
    },
  ];
};

async function panel(viewport = { width: 1440, height: 1000 }, javaScriptEnabled = true) {
  const ctx = await browser.newContext({ viewport, reducedMotion: "reduce", javaScriptEnabled });
  await ctx.addCookies(adminCookie());
  const page = await ctx.newPage();
  return { ctx, page };
}

/* A portrait-shaped photograph with a face-sized mark a third of the way
   down, and an EXIF block that must not survive. */
const portrait = await sharp({
  create: { width: 1200, height: 1600, channels: 3, background: "#4a6fa5" },
})
  .composite([
    {
      input: Buffer.from(
        '<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="1600"><circle cx="600" cy="560" r="260" fill="#f2c9a0"/></svg>',
      ),
    },
  ])
  .withExif({ IFD0: { Copyright: "kestro-verify-exif", Artist: "kestro-verify-exif" } })
  .jpeg({ quality: 90 })
  .toBuffer();
const tiny = await sharp({
  create: { width: 120, height: 120, channels: 3, background: "#888888" },
})
  .png()
  .toBuffer();

/** Reads a public page until it says what was saved, or gives up. */
async function publicPage(path, expected, tries = 6) {
  let html = "";
  for (let attempt = 0; attempt < tries; attempt++) {
    const response = await fetch(base + path, { headers: { "cache-control": "no-cache" } });
    html = await response.text();
    if (expected.test(html)) return html;
    await new Promise((resolve) => setTimeout(resolve, 400));
  }
  throw new Error(`${path} does not show ${expected}`);
}

const postPhoto = (page, body) =>
  page.request.post(`${base}/api/admin/team/photo`, {
    multipart: body,
    headers: { accept: "application/json" },
  });

await step("the section opens on the team the site already shows", async () => {
  const { ctx, page } = await panel();
  try {
    const response = await page.goto(base + "/admin/team", { waitUntil: "networkidle" });
    assert.equal(response.status(), 200);
    assert.equal(
      await page.getByRole("heading", { level: 1, name: "Team", exact: true }).count(),
      1,
    );
    const names = await page.locator("ol > li h3").allTextContents();
    assert.deepEqual(
      names.map((name) => name.trim()),
      ["Ismail Masoumabadi", "Mehdi", "Alireza Makvandi"],
      "seeded once, in the built-in order",
    );
    assert.ok(
      await page.getByText("Første kontakt, dansk site").count(),
      "Mehdi keeps the Danish market",
    );
  } finally {
    await ctx.close();
  }
});

await step("a changed presentation is on /om-os at the next visit", async () => {
  const { ctx, page } = await panel();
  const marker = `Verificeret præsentation ${Date.now()}`;
  try {
    await page.goto(base + "/admin/team/mehdi", { waitUntil: "networkidle" });
    const field = page.getByLabel("På dansk", { exact: true });
    const before = await field.inputValue();
    await field.fill(`${marker}. Han svarer på jeres henvendelser om leverancer.`);
    assert.ok(
      await page.getByText("Ændringer er ikke gemt endnu.").isVisible(),
      "an unsaved change is said",
    );
    assert.match(
      await page.getByRole("complementary", { name: "Forhåndsvisning" }).textContent(),
      new RegExp(marker),
      "the preview follows the typing",
    );
    await Promise.all([
      page.waitForURL((url) => url.searchParams.get("gemt") === "1"),
      page.getByRole("button", { name: "Gem ændringer" }).click(),
    ]);
    assert.ok(await page.getByText("Gemt. Siden viser ændringen ved næste besøg.").isVisible());
    await publicPage("/om-os", new RegExp(marker));
    /* Put it back. */
    await page.getByLabel("På dansk", { exact: true }).fill(before);
    await Promise.all([
      page.waitForURL((url) => url.searchParams.get("gemt") === "1"),
      page.getByRole("button", { name: "Gem ændringer" }).click(),
    ]);
  } finally {
    await ctx.close();
  }
});

let servedPhoto = "";
await step("a photograph is placed in the cropper, saved and served clean", async () => {
  const { ctx, page } = await panel();
  try {
    await page.goto(base + "/admin/team/mehdi", { waitUntil: "networkidle" });
    await page.locator('input[type="file"]').setInputFiles({
      name: "portraet.jpg",
      mimeType: "image/jpeg",
      buffer: portrait,
    });
    const cropper = page.getByRole("group", { name: "Beskær billedet" });
    await cropper.waitFor();
    /* Escape leaves the cropper without saving; the file is chosen again. */
    await cropper.getByRole("application").press("Escape");
    await cropper.waitFor({ state: "detached" });
    await page.locator('input[type="file"]').setInputFiles({
      name: "portraet.jpg",
      mimeType: "image/jpeg",
      buffer: portrait,
    });
    await cropper.waitFor();
    const box = cropper.getByRole("application");
    await box.focus();
    await box.press("ArrowDown");
    await box.press("+");
    const slider = cropper.getByRole("slider");
    assert.ok(Number(await slider.inputValue()) > 1, "the keys zoom");
    /* Drag with the mouse, as a person would. */
    const area = await box.boundingBox();
    await page.mouse.move(area.x + area.width / 2, area.y + area.height / 2);
    await page.mouse.down();
    await page.mouse.move(area.x + area.width / 2 + 30, area.y + area.height / 2 + 20, {
      steps: 4,
    });
    await page.mouse.up();
    assert.equal(
      await cropper.locator("figure").count(),
      2,
      "both sizes the site uses are previewed",
    );
    const sent = page.waitForResponse((response) =>
      response.url().endsWith("/api/admin/team/photo"),
    );
    await cropper.getByRole("button", { name: "Gem billede" }).click();
    const answer = await (await sent).json();
    assert.equal(answer.ok, true, JSON.stringify(answer));
    assert.match(answer.photo, /^\/team-foto\/mehdi\/[a-f0-9]{16}\.webp$/);
    servedPhoto = answer.photo;
    await page.getByText("Billedet er gemt.").first().waitFor();
    assert.ok(
      await page.evaluate(() => document.activeElement?.textContent?.includes("Billedet er gemt")),
      "the keyboard lands on the line that says it was saved",
    );
    await page.waitForFunction(
      (src) => [...document.images].some((image) => image.getAttribute("src") === src),
      answer.photo,
    );

    const image = await fetch(base + answer.photo);
    assert.equal(image.status, 200);
    assert.equal(image.headers.get("content-type"), "image/webp");
    assert.match(image.headers.get("cache-control") ?? "", /immutable/);
    assert.equal(image.headers.get("x-content-type-options"), "nosniff");
    const bytes = Buffer.from(await image.arrayBuffer());
    const meta = await sharp(bytes).metadata();
    assert.equal(meta.format, "webp");
    assert.equal(meta.width, 640);
    assert.equal(meta.height, 640);
    assert.equal(meta.exif, undefined, "no EXIF is served");
    assert.ok(!bytes.includes(Buffer.from("kestro-verify-exif")), "nothing of the file's EXIF");

    const encoded = encodeURIComponent(answer.photo);
    await publicPage("/om-os", new RegExp(encoded.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
    const optimised = await fetch(`${base}/_next/image?url=${encoded}&w=256&q=90`);
    assert.equal(optimised.status, 200, "the site's image optimiser serves it");
  } finally {
    await ctx.close();
  }
});

await step("what is not a usable photograph is refused, and says why", async () => {
  const { ctx, page } = await panel();
  try {
    const cases = [
      [
        "an SVG named .jpg",
        {
          name: "x.jpg",
          mimeType: "image/jpeg",
          buffer: Buffer.from(
            '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>',
          ),
        },
        415,
        "type",
      ],
      [
        "an HTML page",
        {
          name: "x.png",
          mimeType: "image/png",
          buffer: Buffer.from("<html><body>hi</body></html>"),
        },
        415,
        "type",
      ],
      [
        "a picture under 200px",
        { name: "x.png", mimeType: "image/png", buffer: tiny },
        422,
        "small",
      ],
      [
        "a JPEG that is only a header",
        {
          name: "x.jpg",
          mimeType: "image/jpeg",
          buffer: Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), crypto.randomBytes(2048)]),
        },
        422,
        "unreadable",
      ],
      [
        "a file over 4 MB",
        {
          name: "x.jpg",
          mimeType: "image/jpeg",
          buffer: Buffer.concat([
            Buffer.from([0xff, 0xd8, 0xff]),
            Buffer.alloc(4 * 1024 * 1024 + 10),
          ]),
        },
        413,
        "big",
      ],
    ];
    for (const [label, photo, status, outcome] of cases) {
      const response = await postPhoto(page, { id: "mehdi", photo });
      assert.equal(response.status(), status, label);
      assert.equal((await response.json()).outcome, outcome, label);
    }
    const nobody = await postPhoto(page, {
      id: "ingen-saadan",
      photo: { name: "x.jpg", mimeType: "image/jpeg", buffer: portrait },
    });
    assert.equal(nobody.status(), 404, "a photograph for nobody is not stored");
    const traversal = await postPhoto(page, {
      id: "../mehdi",
      photo: { name: "x.jpg", mimeType: "image/jpeg", buffer: portrait },
    });
    assert.equal(traversal.status(), 422);
    /* The photograph from the step before is still the one shown. */
    if (servedPhoto) {
      await page.goto(base + "/admin/team/mehdi", { waitUntil: "networkidle" });
      assert.ok(await page.locator(`img[src="${servedPhoto}"]`).count());
    }
  } finally {
    await ctx.close();
  }
});

/* The panel streams every page through a Suspense boundary, so it needs
   JavaScript to show anything at all; what is checked here is the route's
   own answer to a form post that does not ask for JSON. */
await step("a photograph posted as a plain form is answered with the page", async () => {
  const { ctx, page } = await panel();
  try {
    const saved = await page.request.post(`${base}/api/admin/team/photo`, {
      multipart: {
        id: "ismail-masoumabadi",
        photo: { name: "ismail.jpg", mimeType: "image/jpeg", buffer: portrait },
      },
      maxRedirects: 0,
    });
    assert.equal(saved.status(), 303);
    assert.equal(saved.headers().location, "/admin/team/ismail-masoumabadi?foto=gemt");
    /* Replaced at once by another: the first is still served, because a
       page cached a moment ago names it; it goes a day after it was
       replaced, not a day after it was uploaded. */
    const first = await page.request.get(`${base}/admin/team/ismail-masoumabadi`);
    const firstPhoto = (await first.text()).match(
      /\/team-foto\/ismail-masoumabadi\/[a-f0-9]{16}\.webp/,
    )?.[0];
    assert.ok(firstPhoto, "the first photograph is named on the page");
    const again = await page.request.post(`${base}/api/admin/team/photo`, {
      multipart: {
        id: "ismail-masoumabadi",
        photo: { name: "ismail.jpg", mimeType: "image/jpeg", buffer: portrait },
      },
      headers: { accept: "application/json" },
    });
    const replaced = await again.json();
    assert.notEqual(replaced.photo, firstPhoto, "a new version");
    assert.equal((await fetch(base + firstPhoto)).status, 200, "the replaced one is kept for now");
    assert.match(
      (await fetch(base + replaced.photo)).headers.get("cache-control") ?? "",
      /s-maxage=31536000/,
      "the CDN may keep it",
    );
    await page.goto(base + saved.headers().location, { waitUntil: "networkidle" });
    assert.ok(await page.getByText("Billedet er gemt.").first().isVisible());
    assert.match(
      await page.locator('img[alt^="Det nuværende billede"]').getAttribute("src"),
      /^\/team-foto\/ismail-masoumabadi\/[a-f0-9]{16}\.webp$/,
    );
    await Promise.all([
      page.waitForResponse((response) => response.url().endsWith("/api/admin/team/photo")),
      page.getByRole("button", { name: "Fjern billede" }).click(),
    ]);
    await page.getByText("Billedet er fjernet.").first().waitFor();
    await page.waitForFunction(() => !document.querySelector('img[alt^="Det nuværende billede"]'));
  } finally {
    await ctx.close();
  }
});

await step("a new person is added, takes a market, moves, hides and is deleted", async () => {
  const { ctx, page } = await panel({ width: 390, height: 844 });
  try {
    await page.goto(base + "/admin/team/ny", { waitUntil: "networkidle" });
    await page.getByLabel("Navn", { exact: true }).fill("Søren Ærø Test");
    await page.getByLabel("Rolle på dansk").fill("Indkøber");
    await page.getByLabel("Rolle på engelsk").fill("Buyer");
    await page
      .getByLabel("På dansk", { exact: true })
      .fill("Han finder partierne og kontrollerer dem, før de bliver tilbudt.");
    await page
      .getByLabel("På engelsk", { exact: true })
      .fill("He finds the batches and checks them before they are offered.");
    await page.getByLabel("Telefon").fill("+45 12 34 56 78");
    await page.getByLabel("Svarer på henvendelser").check();
    await page.getByLabel("Første kontakt").selectOption("da");
    await Promise.all([
      page.waitForURL((url) => url.pathname === "/admin/team/soeren-aeroe-test"),
      page.getByRole("button", { name: "Opret person" }).click(),
    ]);
    assert.ok(await page.getByText("Personen er oprettet.").isVisible());
    assert.equal(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
      true,
      "the person's page fits a phone",
    );

    const kontakt = await publicPage("/kontakt", /Søren Ærø Test/);
    assert.match(kontakt, /tel:\+4512345678/, "the phone number is a tap to call");
    await publicPage("/", /Søren Ærø Test/);

    await page.goto(base + "/admin/team", { waitUntil: "networkidle" });
    const chips = await page.locator("#person-mehdi").textContent();
    assert.ok(!/Første kontakt/.test(chips), "the market moved from Mehdi to the new person");
    await Promise.all([
      page.waitForURL((url) => url.searchParams.get("flyttet") === "soeren-aeroe-test"),
      page.getByRole("button", { name: "Flyt Søren Ærø Test op" }).click(),
    ]);
    const order = (await page.locator("ol > li h3").allTextContents()).map((name) => name.trim());
    assert.equal(order.indexOf("Søren Ærø Test"), order.length - 2, "one place up");

    await page.goto(base + "/admin/team/soeren-aeroe-test", { waitUntil: "networkidle" });
    await page.getByLabel("Vis på siden").uncheck();
    /* Hidden is nobody's first contact: the choice closes with it. */
    assert.ok(await page.getByLabel("Første kontakt").isDisabled());
    await Promise.all([
      page.waitForURL((url) => url.searchParams.get("gemt") === "1"),
      page.getByRole("button", { name: "Gem ændringer" }).click(),
    ]);
    /* Hidden: /om-os still shows the team, and not the new person. */
    await publicPage("/om-os", /^(?![\s\S]*Søren Ærø Test)[\s\S]*Mehdi/);

    await page.getByLabel(/Ja, slet Søren Ærø Test/).check();
    await Promise.all([
      page.waitForURL((url) => url.searchParams.get("slettet") === "1"),
      page.getByRole("button", { name: "Slet person" }).click(),
    ]);
    assert.equal(await page.locator("#person-soeren-aeroe-test").count(), 0);
  } finally {
    /* Mehdi has the Danish market again whatever happened above. */
    await page.goto(base + "/admin/team/mehdi", { waitUntil: "networkidle" }).catch(() => {});
    await page
      .getByLabel("Første kontakt")
      .selectOption("da")
      .catch(() => {});
    await Promise.all([
      page.waitForURL((url) => url.searchParams.get("gemt") === "1"),
      page.getByRole("button", { name: "Gem ændringer" }).click(),
    ]).catch(() => {});
    await ctx.close();
  }
});

await step("an article's author cannot be hidden or deleted", async () => {
  const { ctx, page } = await panel();
  try {
    await page.goto(base + "/admin/team/alireza", { waitUntil: "networkidle" });
    assert.ok(await page.getByLabel("Vis på siden").isDisabled());
    assert.equal(await page.getByRole("button", { name: "Slet person" }).count(), 0);
    const deleted = await page.request.post(`${base}/api/admin/team/delete`, {
      form: { id: "alireza", confirm: "on" },
      maxRedirects: 0,
    });
    assert.equal(deleted.status(), 303);
    assert.match(deleted.headers().location, /fejl=author/);
    const values = Object.fromEntries(
      await page
        .locator("#team-form")
        .evaluate((form) =>
          [...new FormData(form).entries()].map(([key, value]) => [key, String(value)]),
        ),
    );
    delete values.visible;
    const hidden = await page.request.post(`${base}/api/admin/team/save`, {
      form: values,
      maxRedirects: 0,
    });
    assert.match(hidden.headers().location, /fejl=author/);
  } finally {
    await ctx.close();
  }
});

await step("the routes refuse without a session and from another site", async () => {
  for (const path of ["save", "photo", "move", "delete"]) {
    const anonymous = await fetch(`${base}/api/admin/team/${path}`, {
      method: "POST",
      body: new URLSearchParams({ id: "mehdi", dir: "up", confirm: "on" }),
      redirect: "manual",
    });
    assert.ok(
      [401, 403, 404].includes(anonymous.status),
      `${path} without a session: ${anonymous.status}`,
    );
  }
  const { ctx, page } = await panel();
  try {
    const crossSite = await page.request.post(`${base}/api/admin/team/move`, {
      form: { id: "mehdi", dir: "up" },
      headers: { "sec-fetch-site": "cross-site", origin: "https://evil.example" },
      maxRedirects: 0,
    });
    assert.equal(crossSite.status(), 403);
  } finally {
    await ctx.close();
  }
  for (const path of [
    "/team-foto/mehdi/0000000000000000.webp",
    "/team-foto/mehdi/zz.webp",
    "/team-foto/..%2Flib/0000000000000000.webp",
    "/team-foto/mehdi/0000000000000000.svg",
  ]) {
    const response = await fetch(base + path, { redirect: "manual" });
    assert.equal(response.status, 404, path);
  }
});

await browser.close();
if (failures.length) {
  console.error(`verify: team: ${failures.length} failed`);
  process.exit(1);
}
console.log("verify: all team checks passed (local Postgres, a real browser)");
