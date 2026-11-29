import assert from "node:assert/strict";
import crypto from "node:crypto";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { verifyStaffRules } from "./staff-rules.mjs";

/*
 * The time clock, end to end, against a real Postgres (28 November 2026).
 *
 * Runs against the third server scripts/verify/run.mjs starts, the one with
 * scripts/verify/staff-fixture.cjs preloaded: PGlite behind the Neon driver,
 * empty at the start of every run. A manager creates two employees in the
 * panel, they clock in on phones and on the office tablet, ask for leave and
 * report sickness, and the manager approves, corrects, exports, resets and
 * deactivates. Alongside the flow, what the attack suite cannot check
 * without a database: one employee cannot read or change another's record,
 * a new PIN signs every other phone out, a deactivated employee cannot sign
 * in, five wrong PINs lock the employee, and a revoked tablet is no clock.
 */
const base = process.env.VERIFY_BASE;
const secret = process.env.VERIFY_ADMIN_SECRET;
assert.ok(new URL(base || "http://invalid.invalid").hostname === "localhost", "local only");
assert.ok(secret && process.env.VERIFY_STAFF_FIXTURE === "local-only", "staff fixture required");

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
  "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
  "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
].find((path) => path && existsSync(path));
const browser = await playwright.chromium.launch(executablePath ? { executablePath } : {});

const failures = [];
async function step(name, run) {
  try {
    await run();
    console.log(`verify: time clock passed: ${name}`);
  } catch (error) {
    failures.push(name);
    console.error(
      `verify: time clock FAILED: ${name}\n  ${error.message.split("\n").slice(0, 6).join("\n  ")}`,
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

async function context(viewport = { width: 390, height: 844 }, admin = false) {
  const ctx = await browser.newContext({ viewport, reducedMotion: "reduce" });
  ctx.setDefaultTimeout(15000);
  if (admin) await ctx.addCookies(adminCookie());
  const page = await ctx.newPage();
  page.on("pageerror", (error) => failures.push(`page error: ${error.message}`));
  return { ctx, page };
}

const postJson = (page, path, body) =>
  page.evaluate(
    async ([url, payload]) => {
      const response = await fetch(url, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
      });
      return { status: response.status, body: await response.json().catch(() => ({})) };
    },
    [path, body],
  );

const state = (page) => page.getAttribute("[data-staff-state]", "data-staff-state");
/* The employee's screen is four tabs; a section is read on its own tab. */
const openTab = async (page, id) => {
  await page.click(`#tab-${id}`);
  await page.waitForSelector(`#panel-${id}:not([hidden])`);
};
const noOverflow = async (page, label) => {
  const width = await page.evaluate(() => document.documentElement.scrollWidth);
  assert.ok(width <= page.viewportSize().width, `${label}: page is ${width}px wide`);
};

const manager = await context({ width: 1440, height: 1000 }, true);
const people = {};

async function createEmployee(name, hours) {
  await manager.page.goto(base + "/admin/medarbejdere/ny");
  await manager.page.fill("#staff-name", name);
  await manager.page.fill("#staff-hours", hours);
  await manager.page.fill("#staff-started", "2026-11-02");
  await manager.page.click("button:has-text('Opret medarbejder')");
  await manager.page.waitForURL(/\/admin\/medarbejdere\/[0-9a-f-]{36}\?ny=1/);
  const pin = (await manager.page.locator("[data-pin-value]").textContent()).trim();
  const number = (await manager.page.locator("header p").first().textContent()).match(
    /Nr\. (\d+)/,
  )[1];
  assert.match(pin, /^\d{6}$/, "a six-digit PIN is shown once");
  assert.ok(!manager.page.url().includes(pin), "the PIN is not in the address");
  return { name, pin, number, url: manager.page.url().split("?")[0] };
}

async function signIn(page, person) {
  await page.goto(base + "/medarbejder");
  await page.fill("#staff-number", person.number);
  await page.fill("#staff-pin", person.pin);
  await page.click("main button[type=submit]");
  await page.waitForSelector("[data-staff-state]");
}

await step("the working-time rules hold on known cases", verifyStaffRules);

await step("the clock installs as its own app", async () => {
  const response = await manager.page.request.get(base + "/medarbejder/manifest.webmanifest");
  assert.equal(response.status(), 200);
  const manifest = await response.json();
  assert.equal(manifest.start_url, "/medarbejder", "installing the clock opens the clock");
  await manager.page.goto(base + "/medarbejder");
  assert.equal(
    await manager.page.locator('link[rel="manifest"]').getAttribute("href"),
    "/medarbejder/manifest.webmanifest",
  );
  assert.equal(
    await manager.page.locator('link[rel="manifest"]').count(),
    1,
    "one manifest, the clock's",
  );
});

await step("a manager creates two employees", async () => {
  people.anna = await createEmployee("Anna Jensen", "37");
  people.bo = await createEmployee("Bo Nielsen", "30");
  assert.notEqual(people.anna.number, people.bo.number);
  await manager.page.goto(people.anna.url);
  assert.equal((await manager.page.locator("[data-username]").textContent()).trim(), "anna.jensen");
});

await step("departments group the directory and filter it", async () => {
  await manager.page.goto(base + "/admin/medarbejdere?vis=afdelinger");
  await manager.page.fill("#new-department", "Klargøring");
  await manager.page.click("button:has-text('Opret afdeling')");
  await manager.page.waitForURL(/gemt=afdeling/);
  await manager.page.fill("#new-department", "klargøring");
  await manager.page.click("button:has-text('Opret afdeling')");
  await manager.page.waitForURL(/fejl=department_taken/);
  await manager.page.goto(people.anna.url);
  await manager.page.selectOption("#staff-department", { label: "Klargøring" });
  await manager.page.click("button:has-text('Gem profil')");
  await manager.page.waitForURL(/gemt=profil/);
  await manager.page.goto(base + "/admin/medarbejdere");
  assert.equal(
    await manager.page.locator("h2", { hasText: "Klargøring" }).count(),
    1,
    "a group per department",
  );
  const id = await manager.page
    .locator("#staff-department-filter option", { hasText: "Klargøring" })
    .getAttribute("value");
  await manager.page.goto(base + `/admin/medarbejdere?vis=personale&afdeling=${id}`);
  assert.deepEqual(
    await manager.page
      .locator("[data-staff-row]")
      .evaluateAll((rows) => rows.map((row) => row.dataset.staffRow)),
    ["Anna Jensen"],
  );
  await manager.page.goto(base + "/admin/medarbejdere?vis=personale&q=bo");
  assert.deepEqual(
    await manager.page
      .locator("[data-staff-row]")
      .evaluateAll((rows) => rows.map((row) => row.dataset.staffRow)),
    ["Bo Nielsen"],
  );
  await manager.page.goto(base + "/admin/medarbejdere?vis=afdelinger");
  assert.ok(
    await manager.page.locator("[data-department='Klargøring'] button[value=delete]").isDisabled(),
    "a department with people cannot be deleted",
  );
});

await step("a fixed working week sets the norm", async () => {
  await manager.page.goto(people.bo.url);
  for (const key of ["1", "2", "3", "4"]) await manager.page.check(`input[name=d${key}]`);
  await manager.page.fill("input[name=d1_start]", "08:00");
  await manager.page.fill("input[name=d1_end]", "16:00");
  await manager.page.click("button:has-text('Gem arbejdstid')");
  await manager.page.waitForURL(/gemt=arbejdstid/);
  assert.match(
    await manager.page.locator("#arbejdstid").innerText(),
    /30:00 timer om ugen/,
    "four days of 7:30",
  );
  await manager.page.fill("input[name=d1_end]", "07:00");
  await manager.page.click("button:has-text('Gem arbejdstid')");
  await manager.page.waitForURL(/fejl=schedule/);
});

const anna = await context();
const bo = await context();

await step("an employee signs in on a phone and clocks a day", async () => {
  await anna.page.goto(base + "/medarbejder");
  await noOverflow(anna.page, "login at 390px");
  await anna.page.fill("#staff-number", people.anna.number);
  await anna.page.fill("#staff-pin", people.anna.pin === "135790" ? "246801" : "135790");
  await anna.page.click("main button[type=submit]");
  await anna.page.waitForSelector("main [role=alert]");
  await signIn(anna.page, people.anna);
  assert.equal(await state(anna.page), "out");
  for (const [kind, after] of [
    ["in", "in"],
    ["break_start", "break"],
    ["break_end", "in"],
    ["out", "out"],
  ]) {
    await anna.page.click(`[data-stamp=${kind}]`);
    await anna.page.waitForFunction(
      (expected) =>
        document.querySelector("[data-staff-state]")?.getAttribute("data-staff-state") === expected,
      after,
    );
    if (kind === "in") {
      assert.equal(
        await anna.page.getAttribute("[data-stamp]", "data-stamp"),
        "out",
        "once in, the big button clocks out, not a break by habit",
      );
    }
  }
  assert.match(
    await anna.page.locator("[data-stamp-message]").innerText(),
    /Stemplet ud kl\. \d\d:\d\d/,
    "what happened is said above the buttons",
  );
  assert.equal(
    await anna.page.locator("#today-title ~ div ol li").count(),
    4,
    "four entries today",
  );
  await noOverflow(anna.page, "clock at 390px");
});

await step("a double tap clocks in once", async () => {
  const statuses = await anna.page.evaluate(async () => {
    const send = () =>
      fetch("/api/medarbejder/stamp", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ kind: "in" }),
      }).then((response) => response.status);
    return Promise.all([send(), send(), send()]);
  });
  assert.equal(statuses.filter((status) => status === 200).length, 1, `statuses ${statuses}`);
  const refused = await postJson(anna.page, "/api/medarbejder/stamp", { kind: "break_end" });
  assert.equal(refused.status, 409, "an action the state does not allow is refused");
  const late = await postJson(anna.page, "/api/medarbejder/stamp", {
    kind: "out",
    at: "2020-01-01T00:00:00Z",
  });
  assert.equal(late.status, 200);
  assert.ok(
    Date.parse(late.body.at) > Date.now() - 60_000,
    "the time is the server's, not the request's",
  );
});

let vacationId = "";
await step("leave is asked for, sickness is reported, overlaps are refused", async () => {
  const ask = await postJson(anna.page, "/api/medarbejder/absence", {
    kind: "ferie",
    from: "2026-12-21",
    to: "2026-12-23",
  });
  assert.equal(ask.status, 200);
  const overlap = await postJson(anna.page, "/api/medarbejder/absence", {
    kind: "afspadsering",
    from: "2026-12-22",
    to: "2026-12-22",
  });
  assert.equal(overlap.body.reason, "overlap");
  const sick = await postJson(anna.page, "/api/medarbejder/absence", {
    kind: "syg",
    from: "2026-11-25",
    to: "2026-11-25",
  });
  assert.equal(sick.status, 200);
  await anna.page.reload();
  await openTab(anna.page, "anmod");
  const absence = await anna.page.locator("#absence-title").locator("xpath=..").innerText();
  assert.match(absence, /Afventer/);
  assert.match(absence, /Godkendt/, "sickness is recorded as approved");
});

await step("one employee cannot see or change another's record", async () => {
  await signIn(bo.page, people.bo);
  await openTab(bo.page, "timer");
  assert.equal(
    (await bo.page.locator("[data-staff-balance]").textContent()).trim(),
    "0:00",
    "a new employee starts at zero",
  );
  await openTab(bo.page, "vagter");
  assert.match(
    await bo.page.locator("#hours-title").locator("xpath=..").innerText(),
    /Mandag\s+08:00–16:00/,
  );
  const text = await bo.page.locator("main").innerText();
  assert.ok(!text.includes("Anna"), "Bo's page names nobody else");
  assert.equal(await bo.page.locator("#today-title ~ div ol li").count(), 0);
  await manager.page.goto(people.anna.url);
  vacationId = await manager.page
    .locator("#fravaer form input[name=absence]")
    .first()
    .getAttribute("value");
  const cancel = await postJson(bo.page, "/api/medarbejder/absence", { cancel: vacationId });
  assert.equal(cancel.status, 409, "Bo cannot withdraw Anna's leave");
  const admin = await bo.page.request.get(base + "/admin/medarbejdere", { maxRedirects: 0 });
  assert.equal(admin.status(), 404, "an employee cookie does not open the panel");
});

await step("the manager approves, corrects and voids, and the employee sees why", async () => {
  await manager.page.goto(base + "/admin/medarbejdere?vis=fravaer");
  assert.equal(await manager.page.locator("#pending-title").count(), 1);
  await manager.page.click("#fravaer button[value=approve]");
  await manager.page.waitForURL(/gemt=approve/);
  await manager.page.goto(people.anna.url);
  await manager.page.selectOption("#add-kind", "in");
  await manager.page.fill("#add-date", "2026-11-27");
  await manager.page.fill("#add-time", "08:00");
  await manager.page.fill("#add-reason", "Glemte at stemple ind");
  await manager.page.click("button:has-text('Tilføj registrering')");
  await manager.page.waitForURL(/gemt=registrering/);
  await manager.page.selectOption("#add-kind", "out");
  await manager.page.fill("#add-date", "2026-11-27");
  await manager.page.fill("#add-time", "16:00");
  await manager.page.fill("#add-reason", "Glemte at stemple ud");
  await manager.page.click("button:has-text('Tilføj registrering')");
  await manager.page.waitForURL(/gemt=registrering/);
  const row = manager.page.locator("[data-day='2026-11-27']");
  assert.match(await row.innerText(), /8:00/);
  await row.locator("details summary").first().click();
  await row.locator("input[name=reason]").first().fill("Forkert tidspunkt");
  await row.locator("form button").first().click();
  await manager.page.waitForURL(/gemt=annulleret/);
  assert.match(
    await manager.page.locator("[data-day='2026-11-27']").innerText(),
    /Annulleret: Forkert tidspunkt/,
  );
  const future = await manager.page.request.post(base + "/api/admin/medarbejdere/entry", {
    form: {
      op: "add",
      id: people.anna.url.split("/").pop(),
      kind: "in",
      date: "2099-01-01",
      time: "08:00",
      reason: "x",
    },
    maxRedirects: 0,
  });
  assert.match(
    future.headers().location ?? "",
    /fejl=(future|time)/,
    "a time in the future is refused",
  );
  const noReason = await manager.page.request.post(base + "/api/admin/medarbejdere/entry", {
    form: {
      op: "add",
      id: people.anna.url.split("/").pop(),
      kind: "in",
      date: "2026-11-26",
      time: "08:00",
      reason: "",
    },
    maxRedirects: 0,
  });
  assert.match(noReason.headers().location ?? "", /fejl=reason/, "a correction needs a reason");
  await anna.page.goto(base + "/medarbejder?maaned=2026-11");
  await openTab(anna.page, "timer");
  const history = await anna.page.locator("#history-title").locator("xpath=..").innerText();
  assert.match(history, /Glemte at stemple ud/, "a manager's correction shows with its reason");
  assert.match(
    history,
    /Annulleret: Stemplet ind 08:00 \(Forkert tidspunkt\)/,
    "a voided entry shows why",
  );
  await openTab(anna.page, "anmod");
  assert.match(
    await anna.page.locator("#absence-title").locator("xpath=..").innerText(),
    /Ferie.*\n?.*Godkendt/s,
  );
});

await step("the payroll export opens in a Danish spreadsheet", async () => {
  const summary = await manager.page.request.get(
    base + "/api/admin/medarbejdere/export?maaned=2026-11&type=summary",
  );
  assert.equal(summary.status(), 200);
  assert.match(summary.headers()["content-disposition"], /kestro-tid-2026-11-oversigt\.csv/);
  const text = await summary.text();
  assert.ok(text.startsWith("﻿"), "with a BOM for Excel");
  const lines = text.trim().split("\r\n");
  assert.equal(lines.length, 3, "a header and one line per employee");
  assert.match(lines[1], /"Anna Jensen";"Klargøring";"Fuldtid";"DK";"37,00"/);
  const days = await manager.page.request.get(
    base + "/api/admin/medarbejdere/export?maaned=2026-11&type=days",
  );
  assert.match(await days.text(), /"2026-11-25";"\d+";"Anna Jensen".*"Sygdom"/);
  const bad = await manager.page.request.get(
    base + "/api/admin/medarbejdere/export?maaned=2026-13",
  );
  assert.equal(bad.status(), 422);
});

await step("a new PIN signs every other phone out", async () => {
  const second = await context();
  await signIn(second.page, people.anna);
  const next = people.anna.pin === "246813" ? "357924" : "246813";
  const changed = await postJson(anna.page, "/api/medarbejder/pin", {
    current: people.anna.pin,
    next,
  });
  assert.equal(changed.status, 200);
  people.anna.pin = next;
  const stale = await postJson(second.page, "/api/medarbejder/stamp", { kind: "break_start" });
  assert.equal(stale.status, 401, "the other phone is signed out");
  const still = await postJson(anna.page, "/api/medarbejder/stamp", { kind: "in" });
  assert.equal(still.status, 200, "this phone keeps working with its new cookie");
  const weak = await postJson(anna.page, "/api/medarbejder/pin", { current: next, next: "111111" });
  assert.equal(weak.body.reason, "weak");
  await second.ctx.close();
});

await step("a manager's reset and a deactivation close the door", async () => {
  await manager.page.goto(people.bo.url);
  await manager.page.click("button:has-text('Lav ny PIN-kode')");
  await manager.page.waitForURL(/gemt=pin/);
  const fresh = (await manager.page.locator("[data-pin-value]").textContent()).trim();
  assert.notEqual(fresh, people.bo.pin);
  const stale = await postJson(bo.page, "/api/medarbejder/stamp", { kind: "in" });
  assert.equal(stale.status, 401, "the reset signs Bo out");
  people.bo.pin = fresh;
  await manager.page.uncheck("#profil input[name=active]");
  await manager.page.click("button:has-text('Gem profil')");
  await manager.page.waitForURL(/gemt=profil/);
  await bo.page.goto(base + "/medarbejder");
  const login = await postJson(bo.page, "/api/medarbejder/login", {
    number: Number(people.bo.number),
    pin: fresh,
  });
  assert.equal(login.status, 401, "a deactivated employee cannot sign in");
});

await step("the office tablet clocks with a PIN, and stops when revoked", async () => {
  const tablet = await context({ width: 1024, height: 768 }, true);
  await tablet.page.goto(base + "/admin/medarbejdere?vis=stempelure");
  await tablet.page.click("button:has-text('Brug denne enhed som stempelur')");
  await tablet.page.waitForURL(/\/medarbejder\/terminal$/);
  const panel = await tablet.page.request.get(base + "/admin/medarbejdere", { maxRedirects: 0 });
  assert.equal(
    panel.status(),
    404,
    "the tablet is signed out of the panel when it becomes a clock",
  );
  const names = await tablet.page.locator("[data-terminal-person]").allInnerTexts();
  assert.deepEqual(names, ["Anna J."], "active employees only, first name and initial");
  await tablet.page.click("[data-terminal-person]");
  for (const digit of "000000") await tablet.page.click(`[data-pin-digit='${digit}']`);
  await tablet.page.waitForSelector("main [role=alert]");
  assert.equal(
    await tablet.page.getAttribute("[data-pin-length]", "data-pin-length"),
    "0",
    "a wrong PIN is cleared",
  );
  for (const digit of people.anna.pin) await tablet.page.click(`[data-pin-digit='${digit}']`);
  await tablet.page.waitForSelector("[data-terminal-stamp]");
  assert.equal(
    await tablet.page.getAttribute("[data-terminal-stamp]", "data-terminal-stamp"),
    "out",
    "the tablet's big button clocks out too",
  );
  await tablet.page.click("[data-terminal-stamp=break_start]");
  await tablet.page.waitForSelector("[data-terminal-done]");
  assert.match(
    await tablet.page.locator("[data-terminal-done]").innerText(),
    /Pause startet kl\. \d\d:\d\d\s+Tak, Anna\./,
    "one line of what happened, and the name",
  );
  await noOverflow(tablet.page, "tablet");
  await manager.page.goto(base + "/admin/medarbejdere?vis=stempelure");
  await manager.page.click("#terminaler button:has-text('Fjern')");
  await manager.page.waitForURL(/gemt=terminal/);
  await tablet.page.reload();
  assert.equal(
    await tablet.page.locator("[data-terminal-person]").count(),
    0,
    "a revoked tablet shows no names",
  );
  await tablet.ctx.close();
});

await step("five wrong PINs lock the employee, even against the right one", async () => {
  const stranger = await context();
  await stranger.page.goto(base + "/medarbejder");
  const statuses = [];
  for (let i = 0; i < 5; i += 1) {
    statuses.push(
      (
        await postJson(stranger.page, "/api/medarbejder/login", {
          number: Number(people.anna.number),
          pin: "975310",
        })
      ).status,
    );
  }
  const right = await postJson(stranger.page, "/api/medarbejder/login", {
    number: Number(people.anna.number),
    pin: people.anna.pin,
  });
  assert.deepEqual(statuses, [401, 401, 401, 401, 401]);
  assert.equal(right.status, 429, "locked for fifteen minutes");
  await manager.page.goto(people.anna.url);
  assert.match(await manager.page.locator("header p").first().innerText(), /låst/);
  assert.equal(await manager.page.getAttribute("[data-access-lock]", "data-access-lock"), "locked");
  await manager.page.click("#adgang button:has-text('Ophæv lås')");
  await manager.page.waitForURL(/gemt=laast_op/);
  const byName = await postJson(stranger.page, "/api/medarbejder/login", {
    number: "Anna.Jensen",
    pin: people.anna.pin,
  });
  assert.equal(byName.status, 200, "unlocked, and the username signs in like the number");
  await stranger.ctx.close();
});

await step("a username is never digits only, and a new one signs in", async () => {
  await manager.page.goto(people.anna.url);
  /* The field's pattern stops this in the browser; the server must too. The
     real form is posted (a fetch here would follow the redirect onto https,
     which the local http server does not speak). */
  await manager.page.locator("#access-username").evaluate((input) => {
    input.removeAttribute("pattern");
  });
  await manager.page.fill("#access-username", "12345");
  await manager.page.click("#adgang button:has-text('Gem brugernavn')");
  await manager.page.waitForURL(/fejl=username/);
  assert.equal(
    (await manager.page.locator("[data-username]").textContent()).trim(),
    "anna.jensen",
    "digits only would read as an employee number",
  );
  await manager.page.fill("#access-username", "AJensen");
  await manager.page.click("#adgang button:has-text('Gem brugernavn')");
  await manager.page.waitForURL(/gemt=brugernavn/);
  assert.equal((await manager.page.locator("[data-username]").textContent()).trim(), "ajensen");
  /* Through the phone's own form: its field once took digits only. */
  const phone = await context();
  await signIn(phone.page, { number: "AJensen", pin: people.anna.pin });
  await phone.ctx.close();
});

await step("signing out everywhere ends every session", async () => {
  await manager.page.goto(people.anna.url);
  await manager.page.click("#adgang button:has-text('Log ud på alle enheder')");
  await manager.page.waitForURL(/gemt=logget_ud/);
  const stale = await postJson(anna.page, "/api/medarbejder/stamp", { kind: "out" });
  assert.equal(stale.status, 401, "the phone is signed out");
  assert.match(await manager.page.locator("#adgang").innerText(), /Sidste login/);
});

/* Copenhagen dates, as the clock reads them. */
const cphDate = (offsetDays = 0) =>
  new Date(Date.now() + offsetDays * 86_400_000).toLocaleDateString("sv-SE", {
    timeZone: "Europe/Copenhagen",
  });
const mondayOf = (date) => {
  const day = new Date(`${date}T12:00:00Z`).getUTCDay();
  const monday = new Date(`${date}T12:00:00Z`);
  monday.setUTCDate(monday.getUTCDate() - ((day + 6) % 7));
  return monday.toISOString().slice(0, 10);
};
const plusDays = (date, days) => {
  const next = new Date(`${date}T12:00:00Z`);
  next.setUTCDate(next.getUTCDate() + days);
  return next.toISOString().slice(0, 10);
};
let carl;

await step("a forgotten clock-out is said on the clock, and the next clock-in works", async () => {
  /* A new employee whose only event is yesterday's clock-in: the state a
     forgotten clock-out leaves behind. */
  carl = await createEmployee("Carl Berg", "37");
  const yesterday = new Date(Date.now() - 86_400_000).toLocaleDateString("sv-SE", {
    timeZone: "Europe/Copenhagen",
  });
  await manager.page.goto(carl.url);
  await manager.page.selectOption("#add-kind", "in");
  await manager.page.fill("#add-date", yesterday);
  await manager.page.fill("#add-time", "08:00");
  await manager.page.fill("#add-reason", "Prøve uden udstempling");
  await manager.page.click("button:has-text('Tilføj registrering')");
  await manager.page.waitForURL(/gemt=registrering/);
  const phone = await context();
  await signIn(phone.page, carl);
  assert.match(
    await phone.page.locator("[data-missing-end]").innerText(),
    /Du stemplede ikke ud den /,
    "the employee sees it on the clock, not a month down the history",
  );
  assert.equal(await state(phone.page), "out", "an open shift goes stale overnight");
  /* Yesterday's open clock-in is the last event; it once blocked today's. */
  await phone.page.click("[data-stamp=in]");
  await phone.page.waitForFunction(
    () => document.querySelector("[data-staff-state]")?.getAttribute("data-staff-state") === "in",
  );
  assert.match(await phone.page.locator("[data-stamp-message]").innerText(), /Stemplet ind kl\./);
  for (const id of ["vagter", "timer", "anmod", "beskeder", "stempl"]) {
    await openTab(phone.page, id);
    await noOverflow(phone.page, `the ${id} tab at 390px`);
  }
  await phone.page.click("[data-open-me]");
  await phone.page.waitForSelector("#panel-mig:not([hidden])");
  await noOverflow(phone.page, "the Mig page at 390px");
  await phone.ctx.close();
});

await step("the manager plans shifts and the employee sees the days and hours", async () => {
  const nextMonday = plusDays(mondayOf(cphDate()), 7);
  await manager.page.goto(`${base}/admin/medarbejdere?vis=vagtplan&uge=${nextMonday}`);
  const cell = manager.page.locator(
    `[data-plan-person='Carl Berg'] [data-plan-cell='${nextMonday}']`,
  );
  await cell.locator("summary").click();
  await cell.locator("input[name=start]").fill("07:00");
  await cell.locator("input[name=end]").fill("15:00");
  await cell.locator("input[name=break]").fill("30");
  await cell.locator("input[name=note]").fill("Lageret");
  await cell.locator("button[value=set]").click();
  await manager.page.waitForURL(/gemt=vagt/);
  assert.match(
    await manager.page
      .locator(`[data-plan-person='Carl Berg'] [data-plan-cell='${nextMonday}']`)
      .innerText(),
    /07:00–15:00/,
  );
  /* The week after: a copy of this one. */
  await manager.page.goto(`${base}/admin/medarbejdere?vis=vagtplan&uge=${plusDays(nextMonday, 7)}`);
  await manager.page.click("button:has-text('Kopiér forrige uge')");
  await manager.page.waitForURL(/gemt=uge_fyldt/);
  assert.match(
    await manager.page
      .locator(`[data-plan-person='Carl Berg'] [data-plan-cell='${plusDays(nextMonday, 7)}']`)
      .innerText(),
    /07:00–15:00/,
    "copying the week before",
  );

  const phone = await context();
  await signIn(phone.page, carl);
  await openTab(phone.page, "vagter");
  const day = await phone.page.locator(`[data-plan-day='${nextMonday}']`).innerText();
  assert.match(day, /07:00–15:00/);
  assert.match(day, /Lageret/);
  assert.match(
    await phone.page.locator(`[data-plan-day='${plusDays(nextMonday, 1)}']`).innerText(),
    /Fri/,
    "a planned week's other days are off",
  );
  assert.match(await phone.page.locator("[data-next-shift]").innerText(), /07:00–15:00/);
  await noOverflow(phone.page, "the shift plan at 390px");
  await phone.ctx.close();
});

await step("a correction is asked for, approved, and written into the timesheet", async () => {
  const phone = await context();
  await signIn(phone.page, carl);
  await openTab(phone.page, "anmod");
  await phone.page.fill("#correction-date", cphDate(-1));
  await phone.page.selectOption("#correction-kind", "out");
  await phone.page.fill("#correction-time", "16:30");
  await phone.page.fill("#correction-reason", "Glemte at stemple ud");
  await phone.page.click("button:has-text('Send anmodning')");
  await phone.page.waitForFunction(() =>
    document.querySelector("[data-correction-message]")?.textContent?.includes("sendt"),
  );
  await phone.page.waitForSelector("[data-request='requested']");

  await manager.page.goto(`${base}/admin/medarbejdere`);
  assert.match(
    await manager.page.locator("[data-staff-row='Carl Berg']").innerText(),
    /1 anmodning/,
    "the directory says what is waiting",
  );
  await manager.page.goto(`${base}/admin/medarbejdere?vis=fravaer`);
  await manager.page
    .locator("[data-correction-request='Carl Berg'] button[value=approve]")
    .click();
  await manager.page.waitForURL(/gemt=rettelse_godkendt/);
  await manager.page.goto(carl.url);
  assert.match(
    await manager.page.locator("#tidsregistrering").innerText(),
    /Anmodet af medarbejder: Glemte at stemple ud/,
  );

  await phone.page.reload();
  await openTab(phone.page, "anmod");
  await phone.page.waitForSelector("[data-request='approved']");
  await openTab(phone.page, "stempl");
  assert.equal(
    await phone.page.locator("[data-missing-end]").count(),
    0,
    "the forgotten clock-out is no longer missing",
  );
  await phone.ctx.close();
});

await step("an employee writes to the manager, and the answer comes back", async () => {
  const phone = await context();
  await signIn(phone.page, carl);
  await openTab(phone.page, "beskeder");
  await phone.page.fill("#message-body", "Kan jeg få fri fredag?");
  await phone.page.click("#panel-beskeder button[type=submit]");
  await phone.page.waitForSelector("[data-message='staff']");

  await manager.page.goto(`${base}/admin/medarbejdere`);
  assert.match(await manager.page.locator("[data-staff-row='Carl Berg']").innerText(), /1 ny besked/);
  await manager.page.goto(`${base}/admin/medarbejdere?vis=beskeder`);
  assert.match(await manager.page.locator("[data-thread-row='Carl Berg']").innerText(), /1 ny/);
  await manager.page.goto(carl.url);
  assert.match(await manager.page.locator("#beskeder").innerText(), /Kan jeg få fri fredag\?/);
  await manager.page.fill("#reply-body", "Ja, det er fint.");
  await manager.page.click("#beskeder button:has-text('Send')");
  await manager.page.waitForURL(/gemt=besked/);

  await phone.page.reload();
  assert.equal(
    await phone.page.getAttribute("[data-unread]", "data-unread"),
    "1",
    "the tab says there is an answer",
  );
  await openTab(phone.page, "beskeder");
  assert.match(await phone.page.locator("[data-thread]").innerText(), /Ja, det er fint\./);
  await phone.page.waitForTimeout(500);
  await phone.page.reload();
  assert.equal(await phone.page.locator("[data-unread]").count(), 0, "read once opened");
  await noOverflow(phone.page, "messages at 390px");
  await phone.ctx.close();
});

await step("sick today is one tap and a confirmation", async () => {
  const dora = await createEmployee("Dora Lund", "37");
  const phone = await context();
  await signIn(phone.page, dora);
  await phone.page.click("[data-sick-today]");
  await phone.page.click("[data-sick-confirm]");
  await phone.page.waitForSelector("[data-sick-registered]");
  assert.match(await phone.page.locator("[data-stamp-message]").innerText(), /meldt syg/);
  await manager.page.goto(`${base}/admin/medarbejdere`);
  assert.ok(
    Number(await manager.page.getAttribute("[data-today-off]", "data-today-off")) >= 1,
    "the manager's today shows the absence",
  );
  await phone.ctx.close();
});

await step("the holiday balance shows, and the manager can carry days over", async () => {
  await manager.page.goto(carl.url);
  await manager.page.fill("#holiday-days", "2,5");
  await manager.page.click("#ferie button:has-text('Gem')");
  await manager.page.waitForURL(/gemt=ferie/);
  assert.equal(await manager.page.getAttribute("[data-holiday-left]", "data-holiday-left"), "2.5");
  const phone = await context();
  await signIn(phone.page, carl);
  await openTab(phone.page, "timer");
  assert.match(await phone.page.locator("#ferie-title").locator("xpath=..").innerText(), /2,5\s+dage tilbage/);
  await phone.ctx.close();
});

await step("an approved month is locked until it is opened with a reason", async () => {
  const previousMonth = plusDays(`${cphDate().slice(0, 7)}-01`, -1).slice(0, 7);
  await manager.page.goto(`${base}/admin/medarbejdere?vis=eksport`);
  await manager.page.click(`[data-lock-month='${previousMonth}'] button[value=lock]`);
  await manager.page.waitForURL(/gemt=laast/);
  const refused = await manager.page.request.post(`${base}/api/admin/medarbejdere/entry`, {
    form: {
      op: "add",
      id: carl.url.split("/").pop(),
      kind: "in",
      date: `${previousMonth}-15`,
      time: "08:00",
      reason: "Efter godkendelse",
    },
    maxRedirects: 0,
  });
  assert.match(refused.headers().location ?? "", /fejl=locked/, "a locked month refuses a correction");
  await manager.page.goto(`${base}/admin/medarbejdere?vis=eksport`);
  const row = manager.page.locator(`[data-lock-month='${previousMonth}']`);
  await row.locator("summary").click();
  await row.locator("input[name=reason]").fill("Rettelse efter aftale");
  await row.locator("button[value=unlock]").click();
  await manager.page.waitForURL(/gemt=aabnet/);
  assert.equal(
    await manager.page.getAttribute(`[data-lock-month='${previousMonth}']`, "data-locked"),
    "no",
  );
});

await step("an employee downloads everything the clock holds about them", async () => {
  const phone = await context();
  await signIn(phone.page, carl);
  const response = await phone.page.request.get(`${base}/api/medarbejder/data`);
  assert.equal(response.status(), 200);
  assert.match(response.headers()["content-disposition"] ?? "", /attachment/);
  const text = await response.text();
  const data = JSON.parse(text);
  assert.equal(data.profile.name, "Carl Berg");
  assert.ok(!text.includes("pin_hash") && !text.includes("scrypt$"), "no PIN, not even hashed");
  assert.ok(data.messages.length >= 2 && data.shifts.length >= 2);
  await phone.ctx.close();
});

await step("the panel's pages hold together at 390px", async () => {
  const phone = await context({ width: 390, height: 844 }, true);
  for (const path of [
    "/admin/medarbejdere",
    "/admin/medarbejdere/ny",
    "/admin/medarbejdere?vis=afdelinger",
    "/admin/medarbejdere?vis=vagtplan",
    "/admin/medarbejdere?vis=fravaer",
    "/admin/medarbejdere?vis=beskeder",
    "/admin/medarbejdere?vis=eksport",
    people.anna.url.replace(base, ""),
  ]) {
    await phone.page.goto(base + path);
    await noOverflow(phone.page, path);
  }
  await phone.ctx.close();
});

await browser.close();
if (failures.length) {
  console.error(`verify: time clock: ${failures.length} failed`);
  process.exit(1);
}
console.log("verify: all time clock checks passed (local Postgres, no real data)");
