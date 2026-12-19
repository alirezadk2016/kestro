/*
 * The panel's personal accounts and sales tools (14 December 2026), end to
 * end in a real browser against the time clock's real Postgres (PGlite
 * behind the Neon driver, scripts/verify/staff-fixture.cjs).
 *
 * It runs LAST on that server: once an owner has chosen a password the
 * shared password no longer opens the panel, and the checks before it sign
 * in with the shared password's cookie.
 *
 *   - the shared password creates the first owner, whose invitation link
 *     sets a password and an authenticator, and then the shared password is
 *     shut;
 *   - an owner invites a reader, who can read the panel and change nothing,
 *     and cannot reach the accounts or a backup;
 *   - signing in takes the password and then a code; a wrong code is refused
 *     and a used code cannot be used again;
 *   - a quote is made on an enquiry and comes out as a PDF, a reply template
 *     is made and offered, a draft survives a reload, and the case's stage
 *     and value are kept;
 *   - the owner's backup holds the archive and no secret;
 *   - signing out ends the session for every copy of its cookie, and a
 *     deactivated account is out at once.
 */
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { existsSync } from "node:fs";
import { join } from "node:path";
import process from "node:process";
import { pathToFileURL } from "node:url";

/* Found the way staff.mjs finds it: the project's own, else the machine's. */
let playwright;
try {
  playwright = await import("playwright");
} catch {
  const home = process.env.USERPROFILE || process.env.HOME || "";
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
const { chromium } = playwright;

const base = process.env.VERIFY_BASE;
const secret = process.env.VERIFY_ADMIN_SECRET;
if (!base || !secret || process.env.VERIFY_STAFF_FIXTURE !== "local-only")
  throw new Error("accounts.mjs runs only against the verification fixture");

const OWNER = { name: "Ejer Testkonto", email: "owner@example.invalid", password: "Kestro-ejer-adgang-1" };
const READER = { name: "Læser Testkonto", email: "reader@example.invalid", password: "Kestro-laeser-adgang-1" };

/* RFC 6238 with SHA-1, 30 seconds, six digits: what an authenticator shows. */
const BASE32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
function fromBase32(text) {
  let bits = 0;
  let value = 0;
  const out = [];
  for (const char of text.replace(/[\s=]/g, "").toUpperCase()) {
    value = (value << 5) | BASE32.indexOf(char);
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return Buffer.from(out);
}
function totp(key, step) {
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(step));
  const digest = createHmac("sha1", fromBase32(key)).update(counter).digest();
  const offset = digest[digest.length - 1] & 15;
  return String((digest.readUInt32BE(offset) & 0x7fffffff) % 1_000_000).padStart(6, "0");
}
const stepNow = () => Math.floor(Date.now() / 30_000);
/* A code the server has not seen yet: the server takes one step either side
   and refuses a step it already used. */
async function freshCode(key, used) {
  for (;;) {
    const step = Math.max(stepNow(), used + 1);
    if (step <= stepNow() + 1) return { code: totp(key, step), step };
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
}

const local = (link) => {
  const url = new URL(link);
  return `${base}${url.pathname}${url.search}`;
};

let failures = 0;
async function step(name, run) {
  try {
    await run();
    console.log(`  ok  ${name}`);
  } catch (error) {
    failures += 1;
    console.error(`  FAILED  ${name}\n${error.stack ?? error}`);
  }
}

const executablePath = [process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE, "/opt/pw-browsers/chromium"].find(
  (path) => path && existsSync(path),
);
const browser = await chromium.launch(executablePath ? { executablePath } : {});
const open = async () => {
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  /* This server is plain HTTP, and the site's policy upgrades a page's own
     requests to HTTPS, so a fetch that follows a relative 303 would aim at
     TLS on a port without it. As admin-fixture-checks.mjs does, only the
     panel documents lose that one directive here; production is HTTPS. */
  await context.route(/\/admin(?:\/|\?|$)/, async (route) => {
    const request = route.request();
    if (request.method() !== "GET" || !request.isNavigationRequest()) return route.continue();
    const response = await route.fetch({ maxRedirects: 0, headers: await request.allHeaders() });
    const headers = response.headers();
    if (headers["content-security-policy"])
      headers["content-security-policy"] = headers["content-security-policy"].replace(
        /(^|;)\s*upgrade-insecure-requests\s*(?=;|$)/g,
        "$1",
      );
    return route.fulfill({ response, headers });
  });
  const page = await context.newPage();
  page.setDefaultTimeout(15_000);
  return { context, page };
};

/* Accepts an invitation in a fresh browser: the link, a password, the
   authenticator. Returns the browser, the key and the step it used. */
async function accept(link, person) {
  const { context, page } = await open();
  await page.goto(local(link));
  await page.getByLabel("Ny adgangskode", { exact: true }).fill(person.password);
  await page.getByLabel("Gentag adgangskoden", { exact: true }).fill(person.password);
  await page.locator('form[action="/api/admin/login/link"] button[type="submit"]').click();
  const key = (await page.locator("[data-totp-key]").innerText()).replace(/\s/g, "");
  assert.match(key, /^[A-Z2-7]{16,}$/, "the authenticator's key is shown");
  const { code, step: used } = await freshCode(key, 0);
  await page.locator("#setup-code").fill(code);
  await page.locator('form[action="/api/admin/login/kode"] button[type="submit"]').click();
  await page.waitForURL(`${base}/admin`);
  await page.locator("a[href=\"/admin/konti\"]", { hasText: person.name }).first().waitFor();
  return { context, page, key, used };
}

let owner;
let reader;
let ownerKey;
let ownerStep;

await step("the shared password creates the first owner, and is shut by it", async () => {
  const { context, page } = await open();
  await page.goto(`${base}/admin`);
  await page.getByLabel("Adgangskode", { exact: true }).fill(secret);
  await page.getByRole("button", { name: "Log ind", exact: true }).click();
  await page.waitForURL(`${base}/admin`);
  await page.goto(`${base}/admin/konti`);
  const first = page.locator("[data-first-owner]");
  await first.locator("#first-name").fill(OWNER.name);
  await first.locator("#first-email").fill(OWNER.email);
  await first.getByRole("button", { name: "Opret ejerkontoen", exact: true }).click();
  const link = (await page.locator("[data-invite-link]").innerText()).trim();
  assert.match(link, /\/api\/admin\/login\/link\?/, "the invitation is a link");

  owner = await accept(link, OWNER);
  ownerKey = owner.key;
  ownerStep = owner.used;

  /* The shared password's session is over, and its form is gone. */
  await page.goto(`${base}/admin`);
  await page.locator("#login-email").waitFor();
  assert.equal(
    await page.getByText("Log ind med den fælles adgangskode").count(),
    0,
    "the shared password is no longer offered",
  );
  await context.close();
});

await step("a wrong code is refused, the right one opens, and a used one is spent", async () => {
  const { context, page } = await open();
  const signIn = async () => {
    await page.goto(`${base}/admin`);
    await page.locator("#login-email").fill(OWNER.email);
    await page.getByLabel("Adgangskode", { exact: true }).fill(OWNER.password);
    await page.getByRole("button", { name: "Fortsæt", exact: true }).click();
    await page.locator("#login-code").waitFor();
  };
  await signIn();
  const wrong = String((Number(totp(ownerKey, stepNow())) + 1) % 1_000_000).padStart(6, "0");
  await page.locator("#login-code").fill(wrong);
  await page.locator('form[action="/api/admin/login/kode"] button[type="submit"]').click();
  await page.locator("[data-login-notice]").waitFor();
  assert.equal(await page.locator("a[href=\"/admin/konti\"]", { hasText: OWNER.name }).count(), 0, "not let in");

  const { code, step: used } = await freshCode(ownerKey, ownerStep);
  ownerStep = used;
  /* Typed on a Persian keyboard (19 December 2026: the sign-in speaks
     Persian, and ۴۸۲۹۱۷ read as no code at all until then). */
  await page.locator("#login-code").fill(code.replace(/[0-9]/g, (digit) => "۰۱۲۳۴۵۶۷۸۹"[digit]));
  await page.locator('form[action="/api/admin/login/kode"] button[type="submit"]').click();
  await page.waitForURL(`${base}/admin`);
  await page.locator("a[href=\"/admin/konti\"]", { hasText: OWNER.name }).first().waitFor();

  /* The same code again, in another browser, within its half minute. */
  const other = await open();
  await other.page.goto(`${base}/admin`);
  await other.page.locator("#login-email").fill(OWNER.email);
  await other.page.getByLabel("Adgangskode", { exact: true }).fill(OWNER.password);
  await other.page.getByRole("button", { name: "Fortsæt", exact: true }).click();
  await other.page.locator("#login-code").fill(code);
  await other.page.locator('form[action="/api/admin/login/kode"] button[type="submit"]').click();
  await other.page.locator("[data-login-notice]").waitFor();
  assert.equal(await other.page.locator("a[href=\"/admin/konti\"]", { hasText: OWNER.name }).count(), 0, "a code works once");
  await other.context.close();
  await context.close();
});

await step("an owner invites a reader, who reads and changes nothing", async () => {
  const page = owner.page;
  await page.goto(`${base}/admin/konti`);
  const form = page.locator("[data-new-account]");
  await form.locator("#new-name").fill(READER.name);
  await form.locator("#new-email").fill(READER.email);
  await form.locator('input[name="role"][value="reader"]').check();
  await form.getByRole("button", { name: "Opret og send invitation", exact: true }).click();
  const link = (await page.locator("[data-invite-link]").innerText()).trim();
  reader = await accept(link, READER);

  const r = reader.page;
  await r.goto(`${base}/admin/beskeder`);
  await r.getByRole("heading", { level: 1 }).first().waitFor();
  const headers = { origin: base, "sec-fetch-site": "same-origin" };
  const change = await r.request.post(`${base}/api/admin/status`, {
    headers,
    form: { id: "00000000-0000-4000-8000-000000000001", status: "read" },
    maxRedirects: 0,
  });
  assert.equal(change.status(), 403, "a reader's change is refused");
  const backup = await r.request.get(`${base}/api/admin/backup`, { maxRedirects: 0 });
  assert.equal(backup.status(), 403, "a reader gets no backup");
  await r.goto(`${base}/admin/konti`);
  assert.equal(await r.locator("[data-accounts]").count(), 0, "a reader sees no other accounts");
  assert.equal(await r.locator("[data-new-account]").count(), 0, "a reader creates none");
  assert.equal(await r.locator("[data-admin-log]").count(), 0, "a reader reads no log");
});

let enquiryId;
await step("a quote is made on an enquiry and comes out as a PDF", async () => {
  const sent = await owner.page.request.post(`${base}/api/kontakt`, {
    headers: { "content-type": "application/json", origin: base, "sec-fetch-site": "same-origin" },
    data: {
      name: "Konto Testkunde",
      company: "Testfirma ApS",
      email: "quote-customer@example.invalid",
      phone: "",
      message: "Vi vil gerne have et tilbud på ti bærbare computere til kontoret.",
      subject: "Tilbud",
      page: "/tilbud",
      kind: "quote",
      elapsed: 12_000,
    },
  });
  assert.equal(sent.status(), 200, "the enquiry is saved");
  const page = owner.page;
  await page.goto(`${base}/admin/beskeder?status=all&q=Konto%20Testkunde`);
  const row = page.locator('a[href^="/admin/beskeder/"]', { hasText: "Konto Testkunde" }).first();
  enquiryId = (await row.getAttribute("href")).split("/").pop();
  await page.goto(`${base}/admin/beskeder/${enquiryId}#tilbud`);
  const quote = page.locator("#tilbud");
  await quote.locator("summary", { hasText: "Nyt tilbud" }).click();
  await quote.locator('input[name="text"]').first().fill("ThinkPad T480, i5, 16 GB, 256 GB");
  await quote.locator('input[name="qty"]').first().fill("10");
  await quote.locator('input[name="price"]').first().fill("2.500");
  await quote.getByRole("button", { name: "Opret tilbuddet", exact: true }).click();
  await page.locator("#tilbud").getByText(/T-\d{4}-0001/).first().waitFor();
  const pdfLink = page.locator('#tilbud a[href^="/api/admin/tilbud/pdf"]').first();
  const pdf = await page.request.get(`${base}${await pdfLink.getAttribute("href")}`);
  assert.equal(pdf.status(), 200);
  assert.equal(pdf.headers()["content-type"], "application/pdf");
  const bytes = await pdf.body();
  assert.equal(bytes.subarray(0, 5).toString(), "%PDF-", "a PDF document");
  assert.match(bytes.toString("latin1"), /31\.250,00/, "25 000 kr. plus 25 % VAT is on it");
  const shut = await page.request.get(`${base}${await pdfLink.getAttribute("href")}`, {
    headers: { cookie: "" },
  });
  assert.equal(shut.status(), 403, "no session, no quote");
});

await step("a reply template is made and offered; a draft survives a reload", async () => {
  const page = owner.page;
  await page.goto(`${base}/admin/beskeder/skabeloner`);
  const form = page.locator('section[aria-labelledby="new-template"] form');
  await form.locator('input[name="label"]').fill("Prisoverslag");
  await form.locator('textarea[name="body_da"]').fill("Hej {fornavn}\n\nHer er et prisoverslag til {firma}.");
  await form.locator('textarea[name="body_en"]').fill("Hi {fornavn}\n\nHere is an estimate for {firma}.");
  await form.getByRole("button", { name: "Tilføj skabelonen", exact: true }).click();
  await page.locator('input[name="label"][value="Prisoverslag"]').first().waitFor();

  await page.goto(`${base}/admin/beskeder/${enquiryId}`);
  await page.locator("[data-reply-template]", { hasText: "Prisoverslag" }).click();
  assert.match(await page.locator("#reply-body").inputValue(), /Hej Konto\n\nHer er et prisoverslag til Testfirma ApS\./);
  await page.locator("#reply-body").fill("Et udkast, der ikke må forsvinde.");
  await page.getByText(/Kladden er gemt/).waitFor({ timeout: 20_000 });
  await page.reload();
  assert.equal(await page.locator("#reply-body").inputValue(), "Et udkast, der ikke må forsvinde.");
});

await step("the case's stage and value are kept and logged with a name", async () => {
  const page = owner.page;
  await page.goto(`${base}/admin/beskeder/${enquiryId}`);
  await page.locator("#followup-stage").selectOption("won");
  await page.locator("#followup-deal").fill("31250");
  await page.getByRole("button", { name: "Gem sagen", exact: true }).click();
  await page.getByText("Sagen er gemt.").waitFor();
  await page.reload();
  assert.equal(await page.locator("#followup-stage").inputValue(), "won");
  assert.match(await page.locator("[data-stage]").innerText(), /Vundet, 31\.250,00 kr\./);
  const history = page.getByRole("region", { name: "Historik", exact: true });
  assert.match(await history.innerText(), new RegExp(OWNER.name), "the history names who did it");
});

await step("the owner's backup holds the archive and no secret", async () => {
  const response = await owner.page.request.get(`${base}/api/admin/backup`);
  assert.equal(response.status(), 200);
  assert.match(response.headers()["content-disposition"] ?? "", /attachment/);
  const text = await response.text();
  const data = JSON.parse(text);
  assert.ok(JSON.stringify(data).includes("Konto Testkunde"), "the enquiry is in it");
  for (const word of ["password_hash", "totp_secret", "admin_sessions", "admin_tokens", "pin_hash"])
    assert.ok(!text.includes(word), `${word} is not in the backup`);
  await owner.page.goto(`${base}/admin/konti`);
  assert.match(await owner.page.locator("[data-admin-log]").innerText(), /hentede en fuld backup/i);
});

await step("signing out ends every copy of the session; a deactivated account is out", async () => {
  const cookies = await reader.context.cookies();
  const copy = await browser.newContext();
  await copy.addCookies(cookies);
  await reader.page.getByRole("button", { name: "Log ud", exact: true }).first().click();
  await reader.page.locator("#login-email").waitFor();
  const copyPage = await copy.newPage();
  await copyPage.goto(`${base}/admin/beskeder`);
  await copyPage.locator("#login-email").waitFor();
  await copy.close();

  /* The reader signs in again, and the owner switches the account off. */
  const again = await open();
  await again.page.goto(`${base}/admin`);
  await again.page.locator("#login-email").fill(READER.email);
  await again.page.getByLabel("Adgangskode", { exact: true }).fill(READER.password);
  await again.page.getByRole("button", { name: "Fortsæt", exact: true }).click();
  const { code } = await freshCode(reader.key, reader.used);
  await again.page.locator("#login-code").fill(code);
  await again.page.locator('form[action="/api/admin/login/kode"] button[type="submit"]').click();
  await again.page.locator("a[href=\"/admin/konti\"]", { hasText: READER.name }).first().waitFor();

  const page = owner.page;
  await page.goto(`${base}/admin/konti`);
  const row = page.locator(`[data-account="${READER.email}"]`);
  await row.locator('input[name="active"]').uncheck();
  await row.getByRole("button", { name: "Gem", exact: true }).click();
  await page.locator("[data-account-note]").waitFor();
  await again.page.goto(`${base}/admin/beskeder`);
  await again.page.locator("#login-email").waitFor();
  await again.context.close();

  const log = await page.locator("[data-admin-log]").innerText();
  for (const line of ["Oprettede en konto", "Tog imod invitationen", "Loggede ind", "Loggede ud", "Ændrede en konto"])
    assert.ok(log.toLowerCase().includes(line.toLowerCase()), `the log says "${line}"`);
});

await browser.close();
if (failures) {
  console.error(`accounts: ${failures} failed`);
  process.exit(1);
}
console.log("accounts: all checks passed");
