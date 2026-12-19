import assert from "node:assert/strict";
import crypto from "node:crypto";
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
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

/* The mailbox (30 November 2026): run.mjs points the server's email at this
   port, so every email the clock sends lands here and nowhere else. */
const mails = [];
const mailPort = Number(process.env.VERIFY_MAIL_PORT || 0);
const { createServer: createMailServer } = await import("node:http");
const mailServer = createMailServer((request, response) => {
  let body = "";
  request.on("data", (chunk) => (body += chunk));
  request.on("end", () => {
    try {
      const mail = JSON.parse(body);
      mails.push({ to: mail.to?.[0], subject: String(mail.subject), text: String(mail.text) });
    } catch {}
    response.writeHead(200, { "content-type": "application/json" });
    response.end('{"id":"fixture"}');
  });
});
if (mailPort) await new Promise((resolve) => mailServer.listen(mailPort, "127.0.0.1", resolve));
const mailTo = async (address, after) => {
  for (let i = 0; i < 50; i++) {
    const found = mails.slice(after).find((mail) => mail.to === address);
    if (found) return found;
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  throw new Error(`no email to ${address}`);
};

const failures = [];
async function step(name, run) {
  /* VERIFY_STEP runs the steps whose name holds it, for working on one;
     the gate never sets it. */
  if (process.env.VERIFY_STEP && !name.includes(process.env.VERIFY_STEP)) return;
  try {
    await run();
    console.log(`verify: time clock passed: ${name}`);
  } catch (error) {
    failures.push(name);
    /* The line in this file the step stopped at: a timeout names no selector. */
    const at = (error.stack ?? "").split("\n").find((line) => line.includes("staff.mjs:")) ?? "";
    console.error(
      `verify: time clock FAILED: ${name}\n  ${error.message.split("\n").slice(0, 6).join("\n  ")}\n  ${at.trim()}`,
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
/* The employee's screen: four tabs in the bar and, since 30 November 2026,
   the rest (Timer among them) behind the round menu button in its middle. */
const openTab = async (page, id) => {
  if (id === "timer") {
    await page.click("[data-menu-open]");
    await page.click("[data-menu-item=timer]");
  } else {
    await page.click(`#tab-${id}`);
  }
  await page.waitForSelector(`#panel-${id}:not([hidden])`);
};
const noOverflow = async (page, label) => {
  const width = await page.evaluate(() => document.documentElement.scrollWidth);
  /* A failure names what sticks out, so it can be found without a rerun. */
  const culprits =
    width > page.viewportSize().width
      ? await page.evaluate((limit) => {
          const out = [];
          for (const element of document.querySelectorAll("body *")) {
            const box = element.getBoundingClientRect();
            if (box.right <= limit + 1 || box.width === 0) continue;
            let clipped = false;
            for (let up = element.parentElement; up; up = up.parentElement) {
              const style = getComputedStyle(up);
              if (/(auto|scroll|hidden|clip)/.test(style.overflowX)) {
                clipped = up !== document.body && up !== document.documentElement;
                if (clipped) break;
              }
            }
            if (clipped) continue;
            out.push(
              `${element.tagName.toLowerCase()}.${String(element.className).slice(0, 80)} ${Math.round(box.right)}px "${(element.textContent ?? "").trim().slice(0, 40)}"`,
            );
            if (out.length > 4) break;
          }
          return out;
        }, page.viewportSize().width)
      : [];
  assert.ok(
    width <= page.viewportSize().width,
    `${label}: page is ${width}px wide${culprits.length ? `\n    ${culprits.join("\n    ")}` : ""}`,
  );
};
/* Optional visual QA from these synthetic records, using the browser already
   running the checks. No captures are written unless the runner asks for them. */
const captureStaffState = async (page, name) => {
  const directory = process.env.VERIFY_ARTIFACT_DIR;
  if (!directory) return;
  mkdirSync(directory, { recursive: true });
  const viewport = page.viewportSize();
  await page.screenshot({ path: join(directory, `staff-${name}-desktop.png`), fullPage: true });
  try {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.screenshot({ path: join(directory, `staff-${name}-mobile.png`), fullPage: true });
  } finally {
    await page.setViewportSize(viewport);
  }
};

const manager = await context({ width: 1440, height: 1000 }, true);
const people = {};
const adminStaffPost = (endpoint, form) =>
  manager.page.request.post(`${base}/api/admin/medarbejdere/${endpoint}`, {
    form,
    maxRedirects: 0,
  });

async function createEmployee(name, hours, startedOn = "2026-11-02") {
  await manager.page.goto(base + "/admin/medarbejdere/ny");
  await manager.page.fill("#staff-name", name);
  await manager.page.fill("#staff-hours", hours);
  await manager.page.fill("#staff-started", startedOn);
  /* Required since 30 November 2026: the only address a forgotten-PIN code goes to. */
  /* The browser's email field requires an ASCII local part; keep the person's
     actual name while transliterating only this synthetic mailbox. */
  const emailName = name
    .toLowerCase()
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .replace(/æ/g, "ae")
    .replace(/ø/g, "o")
    .replace(/[^\x00-\x7f]/g, "")
    .replace(/\s+/g, ".");
  await manager.page.fill("#staff-email", `${emailName || "staff"}@example.invalid`);
  /* The invitation is ticked by default (11 December 2026); these steps hand
     the PIN over in person, and the invitation has a step of its own. */
  if (await manager.page.locator("input[name=invite]").count())
    await manager.page.uncheck("input[name=invite]");
  await manager.page.click("button:has-text('Opret medarbejder')");
  await manager.page.waitForURL(/\/admin\/medarbejdere\/[0-9a-f-]{36}\?ny=1/);
  const pin = (await manager.page.locator("[data-pin-value]").textContent()).trim();
  const number = (await manager.page.locator("header").first().innerText()).match(/Nr\. (\d+)/)[1];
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

/* The employee page's forgotten-stamp form is folded (13 December 2026). */
async function openAddEntry(page) {
  const fold = page.locator("[data-add-entry]");
  if (!(await fold.evaluate((node) => node.open))) await fold.locator("summary").click();
}

/* An action behind Confirm (components/admin/Confirm.tsx, 13 December
   2026): open it, tick it, send it. */
async function confirmAction(page, label, scope = "") {
  const box = page.locator(`${scope} [data-confirm='${label}']`.trim()).first();
  await box.locator("summary").click();
  const tick = box.locator("input[name=confirm]");
  if (await tick.count()) await tick.check();
  await box.locator("[data-confirm-submit]").click();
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
  /* The views in two parts (11 December 2026): the days, then the set-up. */
  const views = manager.page.getByRole("navigation", { name: "Visninger", exact: true });
  for (const [part, names] of [
    ["Daglig drift", ["Personale", "Vagtplan", "Anmodninger", "Beskeder"]],
    ["Administration", ["Ledere", "Afdelinger", "Påmindelser og ure", "Løn-eksport"]],
  ])
    assert.deepEqual(
      await views
        .getByRole("group", { name: part, exact: true })
        .getByRole("link")
        .evaluateAll((links) => links.map((link) => link.firstChild.textContent.trim())),
      names,
      `${part} holds its views`,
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
  /* Since 14 December 2026 the row offers no dead button: a department with
     people in it shows no delete at all. */
  await manager.page.locator("[data-department='Klargøring']").first().waitFor();
  assert.equal(
    await manager.page
      .locator("[data-department='Klargøring'] input[name=op][value=delete]")
      .count(),
    0,
    "a department with people cannot be deleted",
  );
});

await step("a fixed working week sets the norm", async () => {
  await manager.page.goto(people.bo.url);
  for (const key of ["1", "2", "3", "4"]) await manager.page.check(`input[name=d${key}]`);
  /* A ticked day is offered a fifth of the week (13 December 2026); four
     days of 7:30 are typed. */
  for (const key of ["1", "2", "3", "4"]) {
    await manager.page.fill(`input[name=d${key}_start]`, "08:00");
    await manager.page.fill(`input[name=d${key}_end]`, "16:00");
  }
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

  /* The month calendar: two taps fill the form, and the asked days show as pending. */
  const [y, m] = new Date()
    .toLocaleDateString("sv-SE", { timeZone: "Europe/Copenhagen" })
    .split("-")
    .map(Number);
  const nextMonth = new Date(Date.UTC(y, m, 1)).toISOString().slice(0, 7);
  await anna.page.click("[data-calendar-next]");
  await anna.page.click(`[data-cal-day='${nextMonth}-10']`);
  await anna.page.click(`[data-cal-day='${nextMonth}-12']`);
  assert.equal(await anna.page.inputValue("#absence-from"), `${nextMonth}-10`);
  assert.equal(await anna.page.inputValue("#absence-to"), `${nextMonth}-12`);
  assert.equal(
    await anna.page.getAttribute(`[data-cal-day='${nextMonth}-11']`, "aria-pressed"),
    "true",
    "the days between are chosen too",
  );
  await anna.page.selectOption("#absence-kind", "fri");
  await anna.page.click("#absence-title >> xpath=.. >> button[type=submit]");
  await anna.page.waitForSelector(`[data-cal-day='${nextMonth}-11'][data-absence=requested]`);
  await noOverflow(anna.page, "the leave calendar at 390px");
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
  /* What waits comes first; a kind with nothing waiting comes after it,
     without its lead, and the day's overview stays on the first view. */
  assert.equal(
    await manager.page.locator("main section[aria-labelledby]").first().getAttribute("id"),
    "fravaer",
  );
  assert.equal(
    await manager.page.locator("#swaps-title ~ p").count(),
    1,
    "an empty kind is one line",
  );
  assert.equal(await manager.page.locator("[data-today-overview]").count(), 0);
  /* The employee's page says how much of her leave waits, and where. */
  const annaWaiting = await manager.page.locator("#fravaer li", { hasText: "Anna Jensen" }).count();
  assert.ok(annaWaiting >= 1);
  await manager.page.goto(people.anna.url);
  /* The panel streams through a Suspense boundary, and React can reveal it
     a moment after the load event; read before that and the link is still
     in the hidden container, where innerText is the bare text ("Fravær2",
     9 December 2026). Wait until it is shown. */
  await manager.page.locator("[data-jump=fravaer]").waitFor({ state: "visible" });
  assert.match(
    await manager.page.innerText("[data-jump=fravaer]"),
    new RegExp(`^Fravær\\s+${annaWaiting}\\s+venter på dig$`),
  );
  await manager.page.goto(base + "/admin/medarbejdere?vis=fravaer");
  await manager.page.click("#fravaer button[value=approve]");
  await manager.page.waitForURL(/gemt=approve/);
  await manager.page.goto(people.anna.url);
  await openAddEntry(manager.page);
  await manager.page.selectOption("#add-kind", "in");
  await manager.page.fill("#add-date", "2026-11-27");
  await manager.page.fill("#add-time", "08:00");
  await manager.page.fill("#add-reason", "Glemte at stemple ind");
  await manager.page.click("button:has-text('Tilføj registrering')");
  await manager.page.waitForURL(/gemt=registrering/);
  assert.equal(new URL(manager.page.url()).searchParams.get("maaned"), "2026-11");
  await openAddEntry(manager.page);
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
  assert.equal(new URL(manager.page.url()).searchParams.get("maaned"), "2026-11");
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
  await confirmAction(manager.page, "Lav ny PIN-kode");
  await manager.page.waitForURL(/gemt=pin/);
  const fresh = (await manager.page.locator("[data-pin-value]").textContent()).trim();
  assert.notEqual(fresh, people.bo.pin);
  const stale = await postJson(bo.page, "/api/medarbejder/stamp", { kind: "in" });
  assert.equal(stale.status, 401, "the reset signs Bo out");
  people.bo.pin = fresh;
  /* A leaving asks for its own tick: without it nothing is saved. */
  await manager.page.uncheck("#profil input[name=active]");
  await manager.page.locator("[data-leave-confirm]").evaluate((box) => {
    box.removeAttribute("required");
  });
  await manager.page.click("button:has-text('Gem profil')");
  await manager.page.waitForURL(/fejl=confirm_leave/);
  assert.equal(await manager.page.isChecked("#profil input[name=active]"), true, "not saved");
  await manager.page.uncheck("#profil input[name=active]");
  await manager.page.check("[data-leave-confirm]");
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
  const names = await tablet.page
    .locator("[data-terminal-person] [data-terminal-name]")
    .allInnerTexts();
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
  assert.match(await manager.page.locator("header").first().innerText(), /låst/i);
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

await step(
  "a two-letter name is its own username, and a name typed at the login is explained",
  async () => {
    const mk = await createEmployee("mk", "37");
    assert.equal(
      (await manager.page.locator("[data-login-username]").textContent()).trim(),
      "mk",
      "the login box shows the username beside the number",
    );
    const phone = await context();
    await phone.page.goto(base + "/medarbejder");
    await phone.page.fill("#staff-number", "Mehdi Karimi");
    await phone.page.fill("#staff-pin", mk.pin);
    await phone.page.click("main button[type=submit]");
    assert.match(
      await phone.page.locator("main [role=alert]").innerText(),
      /Dit navn virker ikke her/,
    );
    await phone.page.fill("#staff-number", "mk");
    await phone.page.click("main button[type=submit]");
    await phone.page.waitForSelector("[data-staff-state]");
    await phone.ctx.close();
  },
);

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
  await confirmAction(manager.page, "Log ud på alle enheder", "#adgang");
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
  await openAddEntry(manager.page);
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
  /* The notice's button opens the correction with that day filled in. */
  await phone.page.click("[data-missing-fix]");
  await phone.page.waitForSelector("#panel-anmod:not([hidden])");
  assert.equal(await phone.page.inputValue("#correction-date"), yesterday);
  assert.equal(await phone.page.inputValue("#correction-kind"), "out");
  await openTab(phone.page, "stempl");
  /* Yesterday's open clock-in is the last event; it once blocked today's. */
  await phone.page.click("[data-stamp=in]");
  await phone.page.waitForFunction(
    () => document.querySelector("[data-staff-state]")?.getAttribute("data-staff-state") === "in",
  );
  assert.match(await phone.page.locator("[data-stamp-message]").innerText(), /Stemplet ind kl\./);

  /* Under Timer the day says what was stamped, and "Ret" opens the correction filled in. */
  await phone.page.goto(`${base}/medarbejder?maaned=${yesterday.slice(0, 7)}#timer`);
  await phone.page.waitForSelector("#panel-timer:not([hidden])");
  const fix = phone.page.locator(`[data-fix-day='${yesterday}']`);
  assert.match(await fix.innerText(), /mangler stempel ud/);
  await fix.click();
  await phone.page.waitForSelector("#panel-anmod:not([hidden])");
  assert.equal(await phone.page.inputValue("#correction-date"), yesterday);
  assert.equal(await phone.page.inputValue("#correction-kind"), "out");

  /* The month as a spreadsheet, the employee's own. */
  const sheet = await phone.page.request.get(
    `${base}/api/medarbejder/timeseddel?maaned=${yesterday.slice(0, 7)}`,
  );
  assert.equal(sheet.status(), 200);
  assert.match(sheet.headers()["content-type"] ?? "", /text\/csv/);
  const sheetText = await sheet.text();
  assert.match(sheetText, /"Dato";"Planlagt";"Ind";"Ud"/);
  assert.match(sheetText, new RegExp(`"${yesterday}";[^\\n]*"08:00"`));
  assert.match(sheetText, /"I alt"/);
  const future = await phone.page.request.get(`${base}/api/medarbejder/timeseddel?maaned=2099-01`);
  assert.equal(future.status(), 422, "a month that has not come is refused");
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
  /* A day opens one dialog; a time of its own is one step in. */
  await cell.locator("[data-plan-open]").click();
  const dialog = manager.page.locator("[data-shift-dialog]");
  await dialog.locator("[data-own-time] summary").click();
  const own = dialog.locator("[data-own-time] form");
  await own.locator("input[name=start]").fill("07:00");
  await own.locator("input[name=end]").fill("15:00");
  await own.locator("input[name=break]").fill("30");
  await own.locator("input[name=note]").fill("Lageret");
  await own.locator("button:has-text('Gem vagt')").click();
  await manager.page.waitForURL(/gemt=vagt/);
  assert.match(
    await manager.page
      .locator(`[data-plan-person='Carl Berg'] [data-plan-cell='${nextMonday}']`)
      .innerText(),
    /07:00–15:00/,
  );
  /* The week after: a copy of this one. */
  await manager.page.goto(`${base}/admin/medarbejdere?vis=vagtplan&uge=${plusDays(nextMonday, 7)}`);
  assert.doesNotMatch(
    await manager.page.innerText("#plan-title + p"),
    /\.\./,
    "one dot ends both the date and the sentence",
  );
  /* The week's tools are one disclosure, closed until asked for. */
  assert.equal(await manager.page.isVisible("button:has-text('Kopiér forrige uge')"), false);
  await manager.page.click("[data-week-tools] > summary");
  await manager.page.click("button:has-text('Kopiér forrige uge')");
  await manager.page.waitForURL(/gemt=uge_fyldt/);
  assert.match(
    await manager.page
      .locator(`[data-plan-person='Carl Berg'] [data-plan-cell='${plusDays(nextMonday, 7)}']`)
      .innerText(),
    /07:00–15:00/,
    "copying the week before",
  );
  assert.match(
    await manager.page.locator("[data-plan-person='Carl Berg'] th").innerText(),
    /7:30 af 37:00 t\./,
    "planned hours beside the contracted",
  );
  assert.equal(await manager.page.locator("[data-plan-print]").count(), 1);
  assert.ok(
    Number(await manager.page.getAttribute("[data-plan-pending]", "data-plan-pending")) >= 2,
    "the changes wait to be sent",
  );

  /* Not sent, not seen: the employee has the plan as it was. */
  const phone = await context();
  await signIn(phone.page, carl);
  await openTab(phone.page, "vagter");
  await phone.page.click("[data-plan-step=next]");
  assert.doesNotMatch(
    await phone.page.locator(`[data-plan-day='${nextMonday}']`).innerText(),
    /07:00–15:00/,
    "a draft is the manager's until it is sent",
  );
  await manager.page.click("[data-publish]");
  await manager.page.waitForURL(/gemt=sendt/);
  assert.equal(await manager.page.locator("[data-plan-pending]").count(), 0);

  /* The clock's front tab: the Vagter tab carries the mark until it is opened. */
  await phone.page.goto(base + "/medarbejder");
  await phone.page.waitForSelector("[data-plan-badge]");
  await openTab(phone.page, "vagter");
  assert.match(await phone.page.locator("[data-plan-changed]").innerText(), /opdateret/);
  await phone.page.click("[data-plan-step=next]");
  assert.equal(
    await phone.page.locator(`[data-plan-day='${nextMonday}'] [data-plan-new]`).count(),
    1,
    "a day sent since the employee last looked is marked new",
  );
  await phone.page.click("[data-plan-step=previous]");
  /* One week at a time: this week first, next week one step on. */
  assert.equal(await phone.page.locator(`[data-plan-day='${nextMonday}']`).count(), 0);
  await phone.page.click("[data-plan-step=next]");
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

await step("one tap plans a shift, a whole week, and repeats it", async () => {
  const emil = await createEmployee("Emil Holm", "37");
  people.emil = emil;
  const monday = plusDays(mondayOf(cphDate()), 14);
  const plan = (week) => `${base}/admin/medarbejdere?vis=vagtplan&uge=${week}`;
  const cellOf = (date) =>
    manager.page.locator(`[data-plan-person='Emil Holm'] [data-plan-cell='${date}']`);
  await manager.page.goto(plan(monday));
  const dialog = manager.page.locator("[data-shift-dialog]");
  /* A shift type is one tap in the day's dialog. */
  await cellOf(monday).locator("[data-plan-open]").click();
  await dialog.locator("button[data-shift-type='Dag']").click();
  await manager.page.waitForURL(/gemt=vagt/);
  assert.match(await cellOf(monday).innerText(), /08:00–16:00/);
  await cellOf(monday).locator("[data-plan-open]").click();
  await dialog.locator("[data-remove-shift]").click();
  await manager.page.waitForURL(/gemt=vagt_fjernet/);
  assert.doesNotMatch(await cellOf(monday).innerText(), /08:00–16:00/);
  /* Monday to Friday in one go, holidays left out. */
  await cellOf(monday).locator("[data-plan-open]").click();
  await dialog.locator("[data-whole-week]").check();
  await dialog.locator("button[data-shift-type='Sen']").click();
  await manager.page.waitForURL(/gemt=vagt/);
  const filled = async (week) => {
    let count = 0;
    for (let d = 0; d < 7; d += 1) {
      if (/14:00–22:00/.test(await cellOf(plusDays(week, d)).innerText())) count += 1;
    }
    return count;
  };
  const weekdays = await filled(monday);
  assert.ok(weekdays >= 3 && weekdays <= 5, `Monday to Friday, ${weekdays} days`);
  /* The week repeated forward. */
  await manager.page.click("[data-week-tools] > summary");
  await manager.page.selectOption("#repeat-weeks", "1");
  await manager.page.click("button:has-text('Gentag ugen')");
  await manager.page.waitForURL(/gemt=gentaget/);
  await manager.page.goto(plan(plusDays(monday, 7)));
  assert.ok((await filled(plusDays(monday, 7))) >= 3, "the next week has the same shifts");
  /* A shift type of the manager's own, and gone again. */
  await manager.page.locator("[data-shift-types] summary").click();
  await manager.page.fill("#type-name", "Lager");
  await manager.page.fill("#type-start", "07:00");
  await manager.page.fill("#type-end", "15:00");
  await manager.page.click("button:has-text('Tilføj vagttype')");
  await manager.page.waitForURL(/gemt=vagttype/);
  await cellOf(plusDays(monday, 7)).locator("[data-plan-open]").click();
  assert.ok((await dialog.locator("button[data-shift-type='Lager']").count()) > 0);
  await dialog.locator("button:has-text('Luk')").click();
  await manager.page.locator("[data-shift-types] summary").click();
  await manager.page
    .locator("[data-shift-types] li", { hasText: "Lager" })
    .locator("button:has-text('Slet')")
    .click();
  await manager.page.waitForURL(/gemt=vagttype_slettet/);
  assert.doesNotMatch(await manager.page.locator("[data-shift-types]").innerText(), /Lager/);
  /* Undo drops what was not sent. */
  await manager.page.locator("details:has(button[value=discard]) summary").click();
  await manager.page.click("button[value=discard]");
  await manager.page.waitForURL(/gemt=fortrudt/);
  assert.equal(await manager.page.locator("[data-plan-pending]").count(), 0);
  assert.equal(await filled(plusDays(monday, 7)), 0, "the repeated week is gone with it");
  await noOverflow(manager.page, "the one-tap plan");
});

await step("late or early asks for a reason, and the manager reads it with the pay", async () => {
  const emil = people.emil;
  const id = emil.url.split("/").pop();
  /* The rate is the manager's to set; the employee only sees it. */
  await manager.page.goto(emil.url);
  await manager.page.fill("#staff-rate", "165");
  await manager.page.click("button:has-text('Gem profil')");
  await manager.page.waitForURL(/gemt=profil/);
  const now = new Date().toLocaleTimeString("sv-SE", {
    timeZone: "Europe/Copenhagen",
    hour: "2-digit",
    minute: "2-digit",
  });
  const minute = Number(now.slice(0, 2)) * 60 + Number(now.slice(3, 5));
  const hhmm = (m) =>
    `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
  if (minute < 70 || minute > 22 * 60 + 50) {
    console.log(
      "verify: time clock: the reason step needs Copenhagen time between 01:10 and 22:50; skipped",
    );
    return;
  }
  /* Today's shift began an hour ago and ends in an hour. */
  const planned = await manager.page.request.post(`${base}/api/admin/medarbejdere/shift`, {
    form: {
      op: "set",
      id,
      date: cphDate(),
      start: hhmm(minute - 60),
      end: hhmm(minute + 60),
      break: "0",
    },
    maxRedirects: 0,
  });
  assert.match(planned.headers().location ?? "", /gemt=vagt/);
  await manager.page.request.post(`${base}/api/admin/medarbejdere/shift`, {
    form: { op: "publish" },
    maxRedirects: 0,
  });

  const phone = await context();
  await signIn(phone.page, emil);
  const bare = await postJson(phone.page, "/api/medarbejder/stamp", { kind: "in" });
  assert.equal(bare.status, 422);
  assert.equal(bare.body.reason, "reason_required", "a late clock-in needs a reason");
  assert.equal(bare.body.deviation, "late");
  const empty = await postJson(phone.page, "/api/medarbejder/stamp", {
    kind: "in",
    reason: { code: "other", text: " " },
  });
  assert.equal(empty.body.reason, "reason_text", "another reason has to be written");
  assert.equal(await state(phone.page), "out", "nothing was recorded");

  await phone.page.click("[data-stamp=in]");
  await phone.page.waitForSelector("[data-reason-sheet=late]");
  assert.match(await phone.page.locator("[data-reason-sheet]").innerText(), /for sent/);
  await noOverflow(phone.page, "the reason sheet at 390px");
  await phone.page.click("[data-reason=agreed]");
  await phone.page.waitForFunction(
    () => document.querySelector("[data-staff-state]")?.getAttribute("data-staff-state") === "in",
  );
  await phone.page.click("[data-stamp=out]");
  await phone.page.waitForSelector("[data-reason-sheet=early]");
  await phone.page.click("[data-reason-other]");
  await phone.page.fill("#reason-other", "Tandlæge");
  await phone.page.click("[data-reason=other]");
  await phone.page.waitForFunction(
    () => document.querySelector("[data-staff-state]")?.getAttribute("data-staff-state") === "out",
  );
  await openTab(phone.page, "timer");
  assert.match(await phone.page.locator("[data-pay-rate]").innerText(), /165,00/);
  assert.equal(await phone.page.locator("[data-pay-month]").count(), 1);
  /* The employee reads the rate; only the manager sets it. */
  const raise = await phone.page.request.post(`${base}/api/admin/medarbejdere/staff`, {
    form: { op: "update", id, rate: "999" },
    maxRedirects: 0,
  });
  assert.equal(raise.status(), 403, "an employee's session opens nothing in the panel");
  await phone.ctx.close();

  /* The office tablet asks the same: a second employee, late on the tablet. */
  const freja = await createEmployee("Freja Dahl", "37");
  const frejaId = freja.url.split("/").pop();
  await manager.page.request.post(`${base}/api/admin/medarbejdere/shift`, {
    form: {
      op: "set",
      id: frejaId,
      date: cphDate(),
      start: hhmm(minute - 45),
      end: hhmm(minute + 60),
      break: "0",
    },
    maxRedirects: 0,
  });
  await manager.page.request.post(`${base}/api/admin/medarbejdere/shift`, {
    form: { op: "publish" },
    maxRedirects: 0,
  });
  const tablet = await context({ width: 1024, height: 768 }, true);
  await tablet.page.goto(base + "/admin/medarbejdere?vis=stempelure");
  await tablet.page.click("button:has-text('Brug denne enhed som stempelur')");
  await tablet.page.waitForURL(/\/medarbejder\/terminal$/);
  await tablet.page.click("[data-terminal-person]:has-text('Freja D.')");
  for (const digit of freja.pin) await tablet.page.click(`[data-pin-digit='${digit}']`);
  await tablet.page.click("[data-terminal-stamp=in]");
  await tablet.page.waitForSelector("[data-reason-sheet=late]");
  await tablet.page.click("[data-reason=sorry]");
  await tablet.page.waitForSelector("[data-terminal-done]");
  assert.match(await tablet.page.locator("[data-terminal-done]").innerText(), /Stemplet ind/);
  await tablet.ctx.close();
  await manager.page.goto(freja.url);
  assert.ok(
    (await manager.page.locator("[data-event-reason]").allInnerTexts()).includes(
      "For sent: Undskyld, jeg kom for sent",
    ),
  );

  await manager.page.goto(emil.url);
  /* Every line of the log in words, never the action's own name. */
  assert.doesNotMatch(
    await manager.page.locator("#log").innerText(),
    /\b[a-z-]+:[a-z_]+\b/,
    "the log shows no raw action",
  );
  const reasons = await manager.page.locator("[data-event-reason]").allInnerTexts();
  assert.ok(reasons.includes("For sent: Aftalt med min leder"), reasons.join(" | "));
  assert.ok(reasons.includes("Gik før tid: Tandlæge"), reasons.join(" | "));
  assert.match(await manager.page.locator("[data-pay-month]").innerText(), /165,00\skr\. i timen/);
  await manager.page.goto(`${base}/admin/medarbejdere`);
  assert.match(await manager.page.locator("[data-today-reasons]").innerText(), /Emil Holm/);
  const month = cphDate().slice(0, 7);
  const summary = await (
    await manager.page.request.get(
      `${base}/api/admin/medarbejdere/export?maaned=${month}&type=summary`,
    )
  ).text();
  assert.match(summary, /"Timeløn \(kr\.\)";"Bruttoløn \(kr\.\)"/);
  assert.match(summary, /"Emil Holm".*"165,00";"\d+,\d\d"/);
  const days = await (
    await manager.page.request.get(
      `${base}/api/admin/medarbejdere/export?maaned=${month}&type=days`,
    )
  ).text();
  assert.match(days, /"Emil Holm".*For sent: Aftalt med min leder, Gik før tid: Tandlæge/);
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
  await manager.page.locator("[data-correction-request='Carl Berg'] button[value=approve]").click();
  await manager.page.waitForURL(/gemt=rettelse_godkendt/);
  /* Yesterday's month: on the first of a month that is the one before. */
  await manager.page.goto(`${carl.url}?maaned=${cphDate(-1).slice(0, 7)}`);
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
  assert.match(
    await manager.page.locator("[data-staff-row='Carl Berg']").innerText(),
    /1 ny besked/,
  );
  await manager.page.goto(`${base}/admin/medarbejdere?vis=beskeder`);
  assert.match(await manager.page.locator("[data-thread-row='Carl Berg']").innerText(), /1 ny/);
  await manager.page.goto(carl.url);
  assert.match(await manager.page.locator("#beskeder").innerText(), /Kan jeg få fri fredag\?/);
  const firstMessage = await manager.page
    .locator("[data-mark-messages-read] input[name=message]")
    .first()
    .inputValue();
  const threads = await manager.ctx.newPage();
  try {
    await threads.goto(`${base}/admin/medarbejdere?vis=beskeder`);
    assert.match(
      await threads.locator("[data-thread-row='Carl Berg']").innerText(),
      /1 ny/,
      "opening the profile does not mark its messages read",
    );
    await adminStaffPost("message", {
      op: "read",
      id: people.bo.url.split("/").pop(),
      message: firstMessage,
    });
    await threads.reload();
    assert.match(
      await threads.locator("[data-thread-row='Carl Berg']").innerText(),
      /1 ny/,
      "marking read is scoped to the named employee",
    );
    assert.equal(
      (
        await postJson(phone.page, "/api/medarbejder/message", {
          body: "Et ekstra spørgsmål efter siden blev åbnet",
        })
      ).status,
      200,
    );
    await manager.page.locator("[data-mark-messages-read] button").click();
    await manager.page.waitForURL(/gemt=laest/);
    await threads.reload();
    assert.match(
      await threads.locator("[data-thread-row='Carl Berg']").innerText(),
      /1 ny/,
      "a message arriving after the form was displayed remains unread",
    );
    await manager.page.locator("[data-mark-messages-read] button").click();
    await manager.page.waitForURL(/gemt=laest/);
    await manager.page.waitForSelector("[data-mark-messages-read]", { state: "detached" });
    await threads.reload();
    assert.doesNotMatch(
      await threads.locator("[data-thread-row='Carl Berg']").innerText(),
      /\d+ ny/,
      "the displayed messages are marked read explicitly",
    );
  } finally {
    await threads.close();
  }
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
  people.dora = dora;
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

await step("a swap needs the colleague's yes and the manager's approval", async () => {
  const nextMonday = plusDays(mondayOf(cphDate()), 7);
  const giveDay = plusDays(nextMonday, 16);
  const takeDay = plusDays(nextMonday, 17);
  const freeDay = plusDays(nextMonday, 18);
  const dora = people.dora;
  const idOf = (person) => person.url.split("/").pop();
  for (const [person, date] of [
    [carl, giveDay],
    [dora, takeDay],
    [people.emil, takeDay],
  ]) {
    await manager.page.request.post(`${base}/api/admin/medarbejdere/shift`, {
      form: { op: "set", id: idOf(person), date, start: "08:00", end: "16:00", break: "30" },
      maxRedirects: 0,
    });
  }
  await manager.page.request.post(`${base}/api/admin/medarbejdere/shift`, {
    form: { op: "publish" },
    maxRedirects: 0,
  });

  /* Carl offers his shift and asks for Dora's in return. */
  const carlPhone = await context();
  await signIn(carlPhone.page, carl);
  await openTab(carlPhone.page, "vagter");
  while ((await carlPhone.page.locator(`[data-plan-day='${giveDay}']`).count()) === 0) {
    await carlPhone.page.click("[data-plan-step=next]");
  }
  const refused = await postJson(carlPhone.page, "/api/medarbejder/plan", {
    op: "offer",
    fromDate: freeDay,
    toStaff: idOf(dora),
    toDate: null,
    note: "",
  });
  assert.equal(refused.body.reason, "shift", "only a shift one has can be offered");
  const flips = await postJson(carlPhone.page, "/api/medarbejder/plan", {
    op: "offer",
    fromDate: giveDay,
    toStaff: idOf(people.emil),
    toDate: null,
    note: "",
  });
  assert.equal(
    flips.body.reason,
    "week",
    "giving away a week's one shift would flip both weeks' hours, so it is the manager's",
  );
  /* A shift is one tap: its details, then what can be done with it. */
  await carlPhone.page.click(`[data-shift-open='${giveDay}']`);
  const sheet = carlPhone.page.locator(`[data-plan-day='${giveDay}'] [data-shift-sheet]`);
  assert.match(await sheet.innerText(), /Detaljer[\s\S]*08:00–16:00[\s\S]*7:30 timer/);
  await carlPhone.page.click(`[data-swap-open='${giveDay}']`);
  const form = carlPhone.page.locator(`[data-plan-day='${giveDay}'] [data-swap-form]`);
  await form.locator("select").first().selectOption({ label: "Dora L." });
  await form.locator("select").nth(1).selectOption(takeDay);
  await form.locator("input").fill("Tandlæge om morgenen");
  await form.locator("button[type=submit]").click();
  await carlPhone.page.waitForSelector(`[data-plan-day='${giveDay}'] [data-swap-pending]`);
  await noOverflow(carlPhone.page, "the swap form at 390px");

  /* Dora says yes; a yes goes to the manager, it moves nothing. */
  const doraPhone = await context();
  await signIn(doraPhone.page, dora);
  assert.ok(Number(await doraPhone.page.getAttribute("[data-plan-badge]", "data-plan-badge")) >= 1);
  await openTab(doraPhone.page, "vagter");
  assert.match(await doraPhone.page.locator("[data-swap-offers]").innerText(), /Carl B\./);
  await doraPhone.page.click("[data-swap-yes]");
  await doraPhone.page.waitForSelector("[data-my-swap=accepted]");
  const doraData = async () =>
    (await (await doraPhone.page.request.get(`${base}/api/medarbejder/data`)).json()).shifts.map(
      (shift) => shift.date,
    );
  assert.ok((await doraData()).includes(takeDay), "nothing moves before the manager approves");

  /* The manager approves, and the shifts change hands. */
  await manager.page.goto(`${base}/admin/medarbejdere?vis=fravaer`);
  await manager.page.click("[data-swap-request='Carl Berg'] button[value=approve]");
  await manager.page.waitForURL(/gemt=bytte_godkendt/);
  const after = await doraData();
  assert.ok(after.includes(giveDay) && !after.includes(takeDay), `Dora now ${after.join(", ")}`);
  await carlPhone.page.reload();
  await openTab(carlPhone.page, "vagter");
  assert.match(await carlPhone.page.locator("[data-my-swaps]").innerText(), /Godkendt/);
  while ((await carlPhone.page.locator(`[data-plan-day='${takeDay}']`).count()) === 0) {
    await carlPhone.page.click("[data-plan-step=next]");
  }
  assert.match(
    await carlPhone.page.locator(`[data-plan-day='${takeDay}'] [data-coworkers]`).innerText(),
    /Emil H\./,
    "who else is on shift that day",
  );

  /* A time Dora cannot work, seen by the manager while planning: the first
     free working day from Friday on (a public holiday shows no marks; when
     the run falls in Christmas week, Friday is one). */
  let markDay = null;
  for (const candidate of [0, 1, 2, 3, 4].map((step) => plusDays(freeDay, step))) {
    while ((await doraPhone.page.locator(`[data-plan-day='${candidate}']`).count()) === 0) {
      await doraPhone.page.click("[data-plan-step=next]");
    }
    if (
      await doraPhone.page.locator(`[data-plan-day='${candidate}'] [data-unavailable=no]`).count()
    ) {
      markDay = candidate;
      break;
    }
  }
  assert.ok(markDay, "a free day to mark");
  await doraPhone.page.click(`[data-plan-day='${markDay}'] [data-unavailable=no]`);
  const picker = doraPhone.page.locator(`[data-plan-day='${markDay}'] [data-unavailable-picker]`);
  await picker.locator("[data-unavailable-start]").fill("15:00");
  await picker.locator("[data-unavailable-end]").fill("20:00");
  await picker.locator("[data-unavailable-part]").click();
  await doraPhone.page.waitForSelector(`[data-plan-day='${markDay}'] [data-unavailable=yes]`);
  assert.match(
    await doraPhone.page
      .locator(`[data-plan-day='${markDay}'] [data-unavailable-time]`)
      .innerText(),
    /15:00–20:00/,
  );
  assert.match(await doraPhone.page.locator("[data-unavailable-days]").innerText(), /15:00–20:00/);
  const doraFile = await (await doraPhone.page.request.get(`${base}/api/medarbejder/data`)).json();
  assert.ok(
    doraFile.days_cannot_work.some((day) => day.date === markDay && day.from === "15:00") &&
      doraFile.shift_swaps.some((swap) => swap.status === "approved"),
    "the data download holds the days with their times, and the swaps",
  );
  await manager.page.goto(`${base}/admin/medarbejdere?vis=vagtplan&uge=${mondayOf(markDay)}`);
  const cell = manager.page.locator(`[data-plan-person='Dora Lund'] [data-plan-cell='${markDay}']`);
  assert.match(await cell.innerText(), /Kan ikke 15:00–20:00/);
  await cell.locator("[data-plan-open]").click();
  await manager.page.locator("[data-shift-dialog] button[data-shift-type='Dag']").click();
  await manager.page.waitForURL(/gemt=vagt/);
  assert.match(
    await manager.page
      .locator(`[data-plan-person='Dora Lund'] [data-plan-cell='${markDay}'] [data-plan-warning]`)
      .innerText(),
    /tid, der ikke passer/,
    "a shift running into a time that does not suit is flagged",
  );
  await manager.page.locator("details:has(button[value=discard]) summary").click();
  await manager.page.click("button[value=discard]");
  await manager.page.waitForURL(/gemt=fortrudt/);

  /* A fixed time in the weeks of one parity: on the next such day, not the week after.
     The day is a free working day ahead (a public holiday shows no marks). */
  let ruleDay = null;
  for (const candidate of [plusDays(markDay, 7), plusDays(markDay, 14), plusDays(markDay, 21)]) {
    while ((await doraPhone.page.locator(`[data-plan-day='${candidate}']`).count()) === 0) {
      await doraPhone.page.click("[data-plan-step=next]");
    }
    if (
      await doraPhone.page.locator(`[data-plan-day='${candidate}'] [data-unavailable=no]`).count()
    ) {
      ruleDay = candidate;
      break;
    }
  }
  assert.ok(ruleDay, "a free working day for the fixed time");
  const isoWeekOf = (date) => {
    const day = new Date(`${date}T12:00:00Z`);
    const thursday = new Date(day);
    thursday.setUTCDate(day.getUTCDate() + 3 - ((day.getUTCDay() + 6) % 7));
    const first = Date.UTC(thursday.getUTCFullYear(), 0, 1);
    return Math.floor((thursday.getTime() - first) / 86_400_000 / 7) + 1;
  };
  const parity = isoWeekOf(ruleDay) % 2 === 0 ? "even" : "odd";
  await doraPhone.page.click("[data-availability-add]");
  const ruleForm = doraPhone.page.locator("[data-availability-form]");
  await ruleForm
    .locator("[data-availability-weekday]")
    .selectOption(String(((new Date(`${ruleDay}T12:00:00Z`).getUTCDay() + 6) % 7) + 1));
  await ruleForm.locator("[data-availability-weeks]").selectOption(parity);
  await ruleForm.locator("[data-availability-save]").click();
  await doraPhone.page.waitForSelector("[data-availability-rule]");
  assert.match(
    await doraPhone.page.locator("[data-availability-rule]").innerText(),
    parity === "even" ? /i lige uger, hele dagen/ : /i ulige uger, hele dagen/,
  );
  await noOverflow(doraPhone.page, "the fixed times at 390px");
  while ((await doraPhone.page.locator(`[data-plan-day='${ruleDay}']`).count()) === 0) {
    await doraPhone.page.click("[data-plan-step=next]");
  }
  assert.match(
    await doraPhone.page
      .locator(`[data-plan-day='${ruleDay}'] [data-unavailable-fixed]`)
      .innerText(),
    /Fast: kan ikke hele dagen/,
  );
  await manager.page.goto(`${base}/admin/medarbejdere?vis=vagtplan&uge=${mondayOf(ruleDay)}`);
  assert.match(
    await manager.page
      .locator(`[data-plan-person='Dora Lund'] [data-plan-cell='${ruleDay}']`)
      .innerText(),
    /Kan ikke \(fast\)/,
  );
  /* The next week of the other parity: usually the week after, but week 53
     is followed by week 1, two odd weeks in a row, as Danish calendars count. */
  const otherDay = [7, 14]
    .map((days) => plusDays(ruleDay, days))
    .find((date) => isoWeekOf(date) % 2 !== isoWeekOf(ruleDay) % 2);
  await manager.page.goto(`${base}/admin/medarbejdere?vis=vagtplan&uge=${mondayOf(otherDay)}`);
  assert.doesNotMatch(
    await manager.page
      .locator(`[data-plan-person='Dora Lund'] [data-plan-cell='${otherDay}']`)
      .innerText(),
    /fast/,
    "the other parity's week is free",
  );
  assert.equal(
    (await (await doraPhone.page.request.get(`${base}/api/medarbejder/data`)).json())
      .cannot_work_repeating[0].weeks,
    parity,
  );
  /* A shift planned into that time anyway: the employee is told on the shift itself. */
  const planShift = (form) =>
    manager.page.request.post(`${base}/api/admin/medarbejdere/shift`, { form, maxRedirects: 0 });
  await planShift({
    op: "set",
    id: idOf(dora),
    date: ruleDay,
    start: "08:00",
    end: "16:00",
    break: "30",
  });
  await planShift({ op: "publish" });
  await doraPhone.page.reload();
  await openTab(doraPhone.page, "vagter");
  while ((await doraPhone.page.locator(`[data-plan-day='${ruleDay}']`).count()) === 0) {
    await doraPhone.page.click("[data-plan-step=next]");
  }
  assert.match(
    await doraPhone.page.locator(`[data-plan-day='${ruleDay}'] [data-shift-clash]`).innerText(),
    /Du har meldt: kan ikke hele dagen/,
  );
  await planShift({ op: "remove", id: idOf(dora), date: ruleDay });
  await planShift({ op: "publish" });
  await doraPhone.page.reload();
  await openTab(doraPhone.page, "vagter");

  await doraPhone.page.click("[data-availability-remove]");
  await doraPhone.page.waitForFunction(() => !document.querySelector("[data-availability-rule]"));

  /* The shifts as a calendar file, the employee's own only. */
  const calendar = await carlPhone.page.request.get(`${base}/api/medarbejder/kalender`);
  assert.equal(calendar.status(), 200);
  assert.match(calendar.headers()["content-type"] ?? "", /text\/calendar/);
  const ics = await calendar.text();
  assert.match(
    ics,
    new RegExp(`DTSTART;TZID=Europe/Copenhagen:${takeDay.replace(/-/g, "")}T080000`),
  );
  assert.doesNotMatch(ics, new RegExp(giveDay.replace(/-/g, "")), "the shift given away is gone");
  await carlPhone.ctx.close();
  await doraPhone.ctx.close();
});

await step(
  "the phone's calendar follows the plan by itself, and only while its link holds",
  async () => {
    const nextMonday = plusDays(mondayOf(cphDate()), 7);
    const addDay = plusDays(nextMonday, 23);
    const idOf = (person) => person.url.split("/").pop();
    const planShift = (form) =>
      manager.page.request.post(`${base}/api/admin/medarbejdere/shift`, { form, maxRedirects: 0 });
    const starts = (date) => `DTSTART;TZID=Europe/Copenhagen:${date.replace(/-/g, "")}T`;
    /* A calendar app fetches with no cookie at all. */
    const fetchFeed = async (path) => {
      const response = await fetch(base + path);
      return {
        status: response.status,
        type: response.headers.get("content-type") ?? "",
        text: await response.text(),
      };
    };
    const linkOf = async (page) =>
      new URL(await page.getAttribute("[data-cal-sync-copy]", "data-cal-sync-url")).pathname;

    const phone = await context();
    await signIn(phone.page, carl);
    await openTab(phone.page, "vagter");
    assert.equal(await phone.page.getAttribute("[data-cal-sync]", "data-cal-sync"), "off");
    await phone.page.click("[data-cal-sync-connect]");
    await phone.page.waitForSelector("[data-cal-sync='on']");
    assert.equal(
      await phone.page.getAttribute("[data-cal-sync-status]", "data-cal-sync-status"),
      "waiting",
    );
    await noOverflow(phone.page, "the calendar section at 390px");
    const first = await linkOf(phone.page);
    assert.match(first, /^\/api\/medarbejder\/kalender\/[0-9a-f]{32}[A-Za-z0-9_-]{43}\.ics$/);
    assert.match(await phone.page.getAttribute("[data-cal-sync-apple]", "href"), /^webcal:\/\//);
    assert.match(
      await phone.page.getAttribute("[data-cal-sync-google]", "href"),
      /^https:\/\/calendar\.google\.com\/calendar\/r\?cid=webcal%3A%2F%2F/,
    );

    /* The link gives Carl's own shifts and nobody else's, asking for an hourly fetch. */
    let feed = await fetchFeed(first);
    assert.equal(feed.status, 200);
    assert.match(feed.type, /text\/calendar/);
    assert.match(feed.text, /\r\nREFRESH-INTERVAL;VALUE=DURATION:PT1H\r\n/);
    const uids = [...feed.text.matchAll(/^UID:(.+?)\r?$/gm)].map((match) => match[1]);
    assert.ok(uids.length > 0, "Carl's shifts are in it");
    assert.ok(
      uids.every((uid) => uid.endsWith(`.${carl.number}@kestro.dk`)),
      `only Carl's shifts: ${uids.join(", ")}`,
    );
    assert.ok(!feed.text.includes(starts(addDay)), "not the day before it is planned");

    /* A shift added appears once it is sent, not while it is a draft; removed, it disappears. */
    await planShift({
      op: "set",
      id: idOf(carl),
      date: addDay,
      start: "09:00",
      end: "15:00",
      break: "0",
    });
    feed = await fetchFeed(first);
    assert.ok(!feed.text.includes(starts(addDay)), "a draft is not in the calendar");
    await planShift({ op: "publish" });
    feed = await fetchFeed(first);
    assert.ok(feed.text.includes(`${starts(addDay)}090000`), "the sent shift is in the calendar");
    await planShift({ op: "remove", id: idOf(carl), date: addDay });
    await planShift({ op: "publish" });
    feed = await fetchFeed(first);
    assert.ok(!feed.text.includes(starts(addDay)), "the removed shift is gone from the calendar");

    /* The screen says the calendar has fetched: that is how Carl sees it works. */
    await phone.page.reload();
    await openTab(phone.page, "vagter");
    assert.equal(
      await phone.page.getAttribute("[data-cal-sync-status]", "data-cal-sync-status"),
      "read",
    );

    /* A new link kills the old one; stopping kills the new one. */
    await phone.page.click("[data-cal-sync-new]");
    await phone.page.waitForFunction(
      (old) =>
        new URL(
          document.querySelector("[data-cal-sync-copy]")?.getAttribute("data-cal-sync-url") ??
            "http://x/",
        ).pathname !== old,
      first,
    );
    const second = await linkOf(phone.page);
    assert.equal((await fetchFeed(first)).status, 404, "the replaced link is dead");
    assert.equal((await fetchFeed(second)).status, 200, "the new link works");
    await phone.page.click("[data-cal-sync-off]");
    await phone.page.waitForSelector("[data-cal-sync='off']");
    const stopped = await fetchFeed(second);
    assert.equal(stopped.status, 404, "the stopped link is dead");
    assert.ok(!stopped.text.includes("BEGIN:VCALENDAR"));

    /* "Log ud på alle enheder" closes the link too, and the screen says why. */
    await phone.page.click("[data-cal-sync-connect]");
    await phone.page.waitForSelector("[data-cal-sync='on']");
    const third = await linkOf(phone.page);
    assert.equal((await fetchFeed(third)).status, 200);
    const revoke = await manager.page.request.post(`${base}/api/admin/medarbejdere/staff`, {
      form: { op: "signout", id: idOf(carl), confirm: "on" },
      maxRedirects: 0,
    });
    assert.ok(revoke.status() < 400, `sign out everywhere: ${revoke.status()}`);
    assert.equal((await fetchFeed(third)).status, 404, "signed out everywhere, the link is dead");
    await signIn(phone.page, carl);
    await openTab(phone.page, "vagter");
    assert.equal(await phone.page.getAttribute("[data-cal-sync]", "data-cal-sync"), "lapsed");
    const mine = await (await phone.page.request.get(`${base}/api/medarbejder/data`)).json();
    assert.equal(mine.calendar_link.on, false, "the data download says the link is off");
    await phone.ctx.close();
  },
);

await step(
  "open shifts are posted, taken, released, and the team and the news are seen",
  async () => {
    const nextMonday = plusDays(mondayOf(cphDate()), 7);
    const week = plusDays(nextMonday, 14);
    const tuesday = plusDays(week, 1);
    const wednesday = plusDays(week, 2);
    const thursday = plusDays(week, 3);
    const dora = people.dora;
    const emil = people.emil;
    const shiftsOf = async (page) =>
      (await (await page.request.get(`${base}/api/medarbejder/data`)).json()).shifts.map(
        (shift) => shift.date,
      );

    /* The manager posts an open shift in the plan's first row. */
    await manager.page.goto(`${base}/admin/medarbejdere?vis=vagtplan&uge=${week}`);
    await manager.page.click(`[data-open-cell='${tuesday}'] [data-open-day]`);
    await manager.page
      .locator("[data-open-editor] select[name=type]")
      .selectOption({ label: "Dag 08:00–16:00" });
    await manager.page.click("[data-open-add]");
    await manager.page.waitForURL(/gemt=ledig/);
    assert.match(
      await manager.page.locator(`[data-open-cell='${tuesday}']`).innerText(),
      /08:00–16:00[\s\S]*Ledig/,
    );

    /* Dora asks for it; nothing moves until the manager says yes. */
    const doraPhone = await context();
    await signIn(doraPhone.page, dora);
    await openTab(doraPhone.page, "vagter");
    await doraPhone.page.click("[data-segment=open]");
    assert.ok(
      !(await doraPhone.page.isVisible("[data-next-shift]")),
      "a segment shows only itself",
    );
    await noOverflow(doraPhone.page, "the open shifts at 390px");
    await doraPhone.page
      .locator("[data-open-shift]", { hasText: "08:00–16:00" })
      .locator("[data-open-take]")
      .click();
    await doraPhone.page.waitForSelector("[data-open-asked]");
    assert.ok(!(await shiftsOf(doraPhone.page)).includes(tuesday), "asked is not given");
    await manager.page.goto(`${base}/admin/medarbejdere?vis=fravaer`);
    await manager.page.click("[data-open-request='Dora Lund'] button[value=approve]");
    await manager.page.waitForURL(/gemt=ledig_godkendt/);
    assert.ok((await shiftsOf(doraPhone.page)).includes(tuesday), "approved is in her plan");

    /* Dora releases Wednesday; it stays hers until Emil takes it and it is approved. */
    await doraPhone.page.reload();
    await openTab(doraPhone.page, "vagter");
    while ((await doraPhone.page.locator(`[data-plan-day='${wednesday}']`).count()) === 0) {
      await doraPhone.page.click("[data-plan-step=next]");
    }
    await doraPhone.page.click(`[data-shift-open='${wednesday}']`);
    await doraPhone.page.click(`[data-release-open='${wednesday}']`);
    await doraPhone.page.fill(`#release-note-${wednesday}`, "Eksamen");
    await doraPhone.page.click(`[data-plan-day='${wednesday}'] [data-release-confirm]`);
    await doraPhone.page.waitForSelector(`[data-plan-day='${wednesday}'] [data-released=open]`);
    const emilPhone = await context();
    await signIn(emilPhone.page, emil);
    await openTab(emilPhone.page, "vagter");
    await emilPhone.page.click("[data-segment=open]");
    const released = emilPhone.page.locator("[data-open-shift]", {
      hasText: "Frigivet af Dora L.",
    });
    assert.match(await released.innerText(), /Eksamen/);
    await released.locator("[data-open-take]").click();
    await emilPhone.page.waitForSelector("[data-open-asked]");
    assert.ok((await shiftsOf(doraPhone.page)).includes(wednesday), "still Dora's while asked");
    await manager.page.goto(`${base}/admin/medarbejdere?vis=fravaer`);
    await manager.page.click("[data-open-request='Emil Holm'] button[value=approve]");
    await manager.page.waitForURL(/gemt=ledig_godkendt/);
    assert.ok(!(await shiftsOf(doraPhone.page)).includes(wednesday), "gone from Dora");
    assert.ok((await shiftsOf(emilPhone.page)).includes(wednesday), "given to Emil");
    const dataFile = (
      await (await doraPhone.page.request.get(`${base}/api/medarbejder/data`)).json()
    ).open_shifts;
    assert.ok(
      dataFile.some(
        (item) => item.released_by_me && item.shift.date === wednesday && item.status === "filled",
      ),
      "her data file keeps the release",
    );

    /* The department's week: who works when. */
    await emilPhone.page.reload();
    await openTab(emilPhone.page, "vagter");
    await emilPhone.page.click("[data-segment=team]");
    while ((await emilPhone.page.locator(`[data-team-day='${thursday}']`).count()) === 0) {
      await emilPhone.page.click("[data-team-next]");
    }
    assert.match(
      await emilPhone.page.locator(`[data-team-day='${thursday}']`).innerText(),
      /Carl B\.[\s\S]*Dig|Dig[\s\S]*Carl B\./,
    );
    await noOverflow(emilPhone.page, "the team plan at 390px");

    /* Company news: posted once, marked until it is read. */
    await manager.page.goto(`${base}/admin/medarbejdere?vis=beskeder`);
    await manager.page.fill("#news-heading", "Julefrokost fredag");
    await manager.page.fill("#news-body", "Vi mødes kl. 17 i kantinen.");
    await manager.page.click("button:has-text('Læg nyheden op')");
    await manager.page.waitForURL(/gemt=nyt/);
    await emilPhone.page.goto(base + "/medarbejder");
    await emilPhone.page.waitForSelector("[data-unread]");
    await openTab(emilPhone.page, "beskeder");
    await emilPhone.page.click("[data-segment=news]");
    assert.match(
      await emilPhone.page.locator("[data-news-item]").first().innerText(),
      /Julefrokost fredag[\s\S]*kantinen/,
    );
    await emilPhone.page.waitForFunction(() => !document.querySelector("[data-unread]"));
    await doraPhone.ctx.close();
    await emilPhone.ctx.close();
  },
);

await step("the holiday balance shows, and the manager can carry days over", async () => {
  await manager.page.goto(carl.url);
  /* What is earned depends on the day this runs (2.08 days a month from the
     day Carl started, so none on 30 November and 2.01 on 1 December); the
     days carried over come on top of it. */
  const left = async () =>
    Number(await manager.page.getAttribute("[data-holiday-left]", "data-holiday-left"));
  const carried = Number((await manager.page.inputValue("#holiday-days")).replace(",", "."));
  const earned = (await left()) - carried;
  await manager.page.fill("#holiday-days", "2,5");
  await manager.page.click("#ferie button:has-text('Gem')");
  await manager.page.waitForURL(/gemt=ferie/);
  const expected = Math.round((earned + 2.5) * 100) / 100;
  assert.equal(await left(), expected);
  const phone = await context();
  await signIn(phone.page, carl);
  await openTab(phone.page, "timer");
  assert.match(
    await phone.page.locator("#ferie-title").locator("xpath=..").innerText(),
    new RegExp(`${String(expected).replace(".", ",")}\\s+dage tilbage`),
  );
  await phone.ctx.close();
});

await step("an approved month is locked until it is opened with a reason", async () => {
  const previousMonth = plusDays(`${cphDate().slice(0, 7)}-01`, -1).slice(0, 7);
  await manager.page.goto(`${base}/admin/medarbejdere?vis=eksport`);
  /* Locking takes a tick that the hours were checked (13 December 2026). */
  await confirmAction(manager.page, "Godkend og lås", `[data-lock-month='${previousMonth}']`);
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
  assert.match(
    refused.headers().location ?? "",
    /fejl=locked/,
    "a locked month refuses a correction",
  );
  await manager.page.goto(`${carl.url}?maaned=${previousMonth}`);
  assert.equal(await manager.page.locator("[data-timesheet-locked]").count(), 1);
  assert.equal(
    await manager.page
      .locator("#tidsregistrering form[action='/api/admin/medarbejdere/entry']")
      .count(),
    0,
    "a locked timesheet offers no add or void form",
  );
  await captureStaffState(manager.page, "profile-locked");
  /* The employee sees the lock on the month, and no "Ret" in it. The
     month must be one the employee can open: Carl started 2 November 2026. */
  if (previousMonth >= "2026-11") {
    const phone = await context();
    await signIn(phone.page, carl);
    await phone.page.goto(`${base}/medarbejder?maaned=${previousMonth}#timer`);
    await phone.page.waitForSelector("#panel-timer:not([hidden]) [data-month-locked]");
    assert.equal(await phone.page.locator("[data-fix-day]").count(), 0, "nothing to Ret");
    await phone.ctx.close();
  }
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

await step("a notice reaches the phone as an encrypted push, and only that phone's", async () => {
  const publicKey = process.env.VERIFY_PUSH_PUBLIC_KEY;
  assert.ok(publicKey, "the run gives the clock a push key");
  const { createServer } = await import("node:http");
  /* A push service of our own on localhost: it keeps what arrives and says
     "gone" for one address, as a browser's service does for a dropped phone. */
  const received = [];
  const receiver = createServer((request, response) => {
    const chunks = [];
    request.on("data", (chunk) => chunks.push(chunk));
    request.on("end", () => {
      received.push({ path: request.url, headers: request.headers, body: Buffer.concat(chunks) });
      response.statusCode = request.url === "/gone" ? 410 : 201;
      response.end();
    });
  });
  await new Promise((resolve) => receiver.listen(0, "127.0.0.1", resolve));
  const port = receiver.address().port;
  const phoneKey = crypto.createECDH("prime256v1");
  phoneKey.generateKeys();
  const authSecret = crypto.randomBytes(16);
  const subscription = (path) => ({
    endpoint: `http://localhost:${port}${path}`,
    keys: {
      p256dh: phoneKey.getPublicKey().toString("base64url"),
      auth: authSecret.toString("base64url"),
    },
  });
  /* The phone's side of RFC 8291, written from the RFC, not from lib/web-push.ts. */
  const hkdf = (salt, ikm, info, length) => {
    const prk = crypto.createHmac("sha256", salt).update(ikm).digest();
    return crypto
      .createHmac("sha256", prk)
      .update(Buffer.concat([info, Buffer.from([1])]))
      .digest()
      .subarray(0, length);
  };
  const open = (body) => {
    const salt = body.subarray(0, 16);
    const keyLength = body[20];
    const serverKey = body.subarray(21, 21 + keyLength);
    const sealed = body.subarray(21 + keyLength);
    const ikm = hkdf(
      authSecret,
      phoneKey.computeSecret(serverKey),
      Buffer.concat([Buffer.from("WebPush: info\0"), phoneKey.getPublicKey(), serverKey]),
      32,
    );
    const decipher = crypto.createDecipheriv(
      "aes-128-gcm",
      hkdf(salt, ikm, Buffer.from("Content-Encoding: aes128gcm\0"), 16),
      hkdf(salt, ikm, Buffer.from("Content-Encoding: nonce\0"), 12),
    );
    decipher.setAuthTag(sealed.subarray(sealed.length - 16));
    const plain = Buffer.concat([
      decipher.update(sealed.subarray(0, sealed.length - 16)),
      decipher.final(),
    ]);
    let end = plain.length - 1;
    while (end > 0 && plain[end] === 0) end -= 1;
    assert.equal(plain[end], 2, "one record, closed with 0x02");
    return JSON.parse(plain.subarray(0, end).toString());
  };
  const arrivals = async (path, count) => {
    for (let tries = 0; tries < 40; tries += 1) {
      const found = received.filter((item) => item.path === path);
      if (found.length >= count) return found;
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
    return received.filter((item) => item.path === path);
  };

  const emil = people.emil;
  const phone = await context();
  await signIn(phone.page, emil);
  /* An address of the employee's choosing is not one the server will post to. */
  for (const endpoint of [
    "http://169.254.169.254/latest/meta-data",
    "https://example.com/push",
    "https://fcm.googleapis.com.evil.example/x",
  ]) {
    const refused = await postJson(phone.page, "/api/medarbejder/push", {
      op: "subscribe",
      subscription: { ...subscription("/x"), endpoint },
    });
    assert.equal(refused.body.reason, "endpoint", endpoint);
  }
  for (const path of ["/emil", "/gone"]) {
    const kept = await postJson(phone.page, "/api/medarbejder/push", {
      op: "subscribe",
      subscription: subscription(path),
    });
    assert.equal(kept.status, 200, path);
  }
  await phone.page.click("[data-open-me]");
  await phone.page.waitForSelector("#panel-mig:not([hidden]) [data-push-state]");

  /* The test notice: encrypted for this phone, signed by the clock's key. */
  assert.equal((await postJson(phone.page, "/api/medarbejder/push", { op: "test" })).status, 200);
  const [first] = await arrivals("/emil", 1);
  assert.ok(first, "the test notice arrived");
  assert.equal(open(first.body).kind, "test");
  assert.equal(first.headers["content-encoding"], "aes128gcm");
  assert.ok(Number(first.headers.ttl) > 0);
  const [, token, key] = first.headers.authorization.match(/^vapid t=([^,]+), k=(.+)$/);
  assert.equal(key, publicKey, "signed with the clock's key");
  const [head, claims, signature] = token.split(".");
  const verifier = crypto.createPublicKey({
    key: {
      kty: "EC",
      crv: "P-256",
      x: Buffer.from(publicKey, "base64url").subarray(1, 33).toString("base64url"),
      y: Buffer.from(publicKey, "base64url").subarray(33, 65).toString("base64url"),
    },
    format: "jwk",
  });
  assert.ok(
    crypto.verify(
      "sha256",
      Buffer.from(`${head}.${claims}`),
      { key: verifier, dsaEncoding: "ieee-p1363" },
      Buffer.from(signature, "base64url"),
    ),
    "the VAPID signature holds",
  );
  const claim = JSON.parse(Buffer.from(claims, "base64url").toString());
  assert.equal(claim.aud, `http://localhost:${port}`);
  assert.ok(claim.exp > Date.now() / 1000 && /^(https:|mailto:)/.test(claim.sub));
  const devices = (await (await phone.page.request.get(`${base}/api/medarbejder/data`)).json())
    .notice_devices;
  assert.equal(devices.length, 1, "a phone its service dropped is forgotten");

  /* The panel says who a reminder can reach (11 December 2026). */
  await manager.page.goto(emil.url);
  assert.equal(await manager.page.getAttribute("[data-access-push]", "data-access-push"), "1");
  assert.match(await manager.page.innerText("[data-access-push]"), /én telefon/);
  await manager.page.goto(`${base}/admin/medarbejdere?vis=stempelure`);
  assert.ok(
    Number(await manager.page.getAttribute("[data-push-reach]", "data-push-reach")) >= 1,
    "the reminders card counts the phones with notices on",
  );

  /* The employee switches the clock to English: the notices follow
     (11 December 2026; they were Danish whatever the screen said). */
  await phone.ctx.addCookies([
    { name: "kestro_staff_lang", value: "en", domain: new URL(base).hostname, path: "/" },
  ]);
  await phone.page.goto(`${base}/medarbejder`);
  await phone.page.waitForSelector("[data-staff-state]");

  /* A message from the manager: the notice says that there is one, not what. */
  await manager.page.goto(emil.url);
  await manager.page.fill("#reply-body", "Hemmeligt indhold om din løn");
  await manager.page.click("form[action='/api/admin/medarbejdere/message'] button");
  await manager.page.waitForLoadState("networkidle");
  const notices = await arrivals("/emil", 2);
  const notice = open(notices[1].body);
  assert.equal(notice.kind, "beskeder");
  assert.equal(notice.url, "/medarbejder#beskeder");
  assert.ok(!JSON.stringify(notice).includes("Hemmeligt"), "no words of the message");
  assert.equal(
    notice.body,
    "You have a new message from your manager",
    "in the employee's language",
  );
  assert.equal(notice.title, "Kestro time clock");

  /* "Log ud på alle enheder" silences the phone it signed out. */
  const before = received.length;
  const revoke = await manager.page.request.post(`${base}/api/admin/medarbejdere/staff`, {
    form: { op: "signout", id: emil.url.split("/").pop(), confirm: "on" },
    maxRedirects: 0,
  });
  assert.ok(revoke.status() < 400, `sign out everywhere: ${revoke.status()}`);
  await manager.page.goto(emil.url);
  assert.equal(
    await manager.page.getAttribute("[data-access-push]", "data-access-push"),
    "0",
    "a phone signed out everywhere no longer counts",
  );
  await manager.page.fill("#reply-body", "Endnu en besked");
  await manager.page.click("form[action='/api/admin/medarbejdere/message'] button");
  await manager.page.waitForLoadState("networkidle");
  await new Promise((resolve) => setTimeout(resolve, 1500));
  assert.equal(received.length, before, "no notice to a phone signed out everywhere");
  await phone.ctx.close();
  await new Promise((resolve) => receiver.close(resolve));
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

await step(
  "a forgotten PIN comes back with a code by email, and tells a stranger nothing",
  async () => {
    if (!mailPort) return;
    await manager.page.goto(base + "/admin/medarbejdere/ny");
    await manager.page.fill("#staff-name", "Gry Holm");
    await manager.page.fill("#staff-hours", "37");
    await manager.page.fill("#staff-started", "2026-11-02");
    await manager.page.fill("#staff-email", "gry@example.invalid");
    await manager.page.click("button:has-text('Opret medarbejder')");
    await manager.page.waitForURL(/\/admin\/medarbejdere\/[0-9a-f-]{36}\?ny=1/);
    const gry = {
      url: manager.page.url().split("?")[0],
      pin: (await manager.page.locator("[data-pin-value]").textContent()).trim(),
      number: (await manager.page.locator("header").first().innerText()).match(/Nr\. (\d+)/)[1],
    };
    const oldPhone = await context();
    await signIn(oldPhone.page, gry);

    /* The link, the number carried over, and the code in the email. */
    const phone = await context();
    await phone.page.goto(base + "/medarbejder");
    await phone.page.fill("#staff-number", gry.number);
    await phone.page.click("[data-pin-forgot]");
    await phone.page.waitForSelector("[data-pin-forgot-step='ask']");
    assert.equal(await phone.page.inputValue("#forgot-number"), gry.number);
    await noOverflow(phone.page, "the forgotten-PIN form at 390px");
    let before = mails.length;
    await phone.page.click("[data-pin-forgot-send]");
    await phone.page.waitForSelector("[data-pin-forgot-step='code']");
    const mail = await mailTo("gry@example.invalid", before);
    const code = mail.text.match(/Din kode er (\d{6})\./)?.[1];
    assert.ok(code, "the email carries a six-digit code");
    assert.ok(!mail.subject.includes(code), "the code is not in the subject");

    /* Nobody by that number, or somebody no longer employed: the same answer, and no email. */
    const ask = (identifier) =>
      postJson(phone.page, "/api/medarbejder/glemt-pin", { op: "request", identifier });
    before = mails.length;
    const nobody = await ask("9999");
    const former = await ask(people.bo.number);
    assert.deepEqual(nobody, { status: 200, body: { ok: true } });
    assert.deepEqual(former, nobody, "a deactivated employee looks like nobody");
    await new Promise((resolve) => setTimeout(resolve, 500));
    assert.equal(mails.length, before, "no email for either");

    /* The panel refuses an employee without an address, and says where the code goes. */
    const bare = await manager.page.request.post(`${base}/api/admin/medarbejdere/staff`, {
      form: { op: "create", name: "Uden Adresse", hours: "37", started: "2026-11-02" },
      maxRedirects: 0,
    });
    assert.match(bare.headers().location ?? "", /fejl=email/, "no employee without an email");
    await manager.page.goto(gry.url);
    assert.match(
      await manager.page.innerText("[data-access-email]"),
      /Koden sendes kun til\s+gry@example\.invalid/,
    );

    /* A wrong code is refused; a weak PIN is refused before the code is spent. */
    const fill = async (value, pin) => {
      await phone.page.fill("#forgot-code", value);
      await phone.page.fill("#forgot-pin", pin);
      await phone.page.fill("#forgot-repeat", pin);
      await phone.page.click("[data-pin-forgot-save]");
    };
    await fill(code === "000000" ? "111111" : "000000", "482915");
    await phone.page.waitForSelector("[data-pin-forgot-step='code'] [role=alert]");
    assert.match(
      await phone.page.innerText("[data-pin-forgot-step='code'] [role=alert]"),
      /Koden passer ikke/,
    );
    await fill(code, "123456");
    await phone.page.waitForFunction(() =>
      /sværere at gætte/.test(
        document.querySelector("[data-pin-forgot-step='code'] [role=alert]")?.textContent ?? "",
      ),
    );

    /* The right code and a good PIN sign Gry in, and only once. */
    await fill(code, "482915");
    await phone.page.waitForSelector("[data-staff-state]");
    const spent = await postJson(phone.page, "/api/medarbejder/glemt-pin", {
      op: "reset",
      identifier: gry.number,
      code,
      pin: "593817",
    });
    assert.equal(spent.status, 401, "a used code is spent");

    /* The phone signed in with the old PIN is out; the old PIN opens nothing. */
    await oldPhone.page.reload();
    await oldPhone.page.waitForSelector("#staff-pin");
    const fresh = await context();
    await fresh.page.goto(base + "/medarbejder");
    const oldLogin = await postJson(fresh.page, "/api/medarbejder/login", {
      identifier: gry.number,
      pin: gry.pin,
    });
    assert.equal(oldLogin.status, 401, "the old PIN no longer signs in");
    const newLogin = await postJson(fresh.page, "/api/medarbejder/login", {
      identifier: gry.number,
      pin: "482915",
    });
    assert.equal(newLogin.status, 200, "the new PIN does");

    /* Five wrong tries spend a code, the right one included. */
    before = mails.length;
    await ask(gry.number);
    const second = (await mailTo("gry@example.invalid", before)).text.match(
      /Din kode er (\d{6})\./,
    )[1];
    const wrong = second === "000000" ? "111111" : "000000";
    for (let i = 0; i < 5; i++) {
      const response = await postJson(fresh.page, "/api/medarbejder/glemt-pin", {
        op: "reset",
        identifier: gry.number,
        code: wrong,
        pin: "593817",
      });
      assert.equal(response.status, 401);
    }
    const late = await postJson(fresh.page, "/api/medarbejder/glemt-pin", {
      op: "reset",
      identifier: gry.number,
      code: second,
      pin: "593817",
    });
    assert.equal(late.status, 401, "five wrong tries spend the code");

    /* Three codes an hour: the fourth is answered the same and not sent. */
    before = mails.length;
    await ask(gry.number);
    await mailTo("gry@example.invalid", before);
    before = mails.length;
    assert.deepEqual(await ask(gry.number), { status: 200, body: { ok: true } });
    await new Promise((resolve) => setTimeout(resolve, 500));
    assert.equal(mails.length, before, "no fourth code in an hour");

    /* The data download lists the codes asked for, never a hash. */
    const mine = await (await phone.page.request.get(`${base}/api/medarbejder/data`)).json();
    assert.ok(mine.pin_codes_by_email.length >= 3);
    assert.ok(!JSON.stringify(mine).includes("scrypt$"), "no hash in the download");
    await oldPhone.ctx.close();
    await phone.ctx.close();
    await fresh.ctx.close();
  },
);

await step("the round menu reaches every part of the clock and closes again", async () => {
  const ida = await createEmployee("Ida Krog", "37");
  const phone = await context();
  await signIn(phone.page, ida);
  /* Four tabs in the bar, the menu button in the middle. */
  assert.equal(await phone.page.locator("[role=tablist] [role=tab]").count(), 4);
  await phone.page.click("[data-menu-open]");
  await phone.page.waitForSelector("[data-staff-menu]");
  await noOverflow(phone.page, "the menu at 390px");
  /* The browser's own modal: the page behind it is inert, and the focus
     stays where the keyboard put it while the clock ticks every second. */
  assert.ok(
    await phone.page.evaluate(() => document.querySelector("#staff-menu")?.matches(":modal")),
    "the menu is a modal dialog",
  );
  const focusedItem = () =>
    phone.page.evaluate(() => document.activeElement?.getAttribute("data-menu-item"));
  assert.equal(await focusedItem(), "stempl");
  await phone.page.keyboard.press("Tab");
  assert.equal(await focusedItem(), "vagter");
  await phone.page.waitForTimeout(1300);
  assert.equal(await focusedItem(), "vagter", "the clock's tick does not move the focus");
  await phone.page.keyboard.press("Escape");
  await phone.page.waitForSelector("[data-staff-menu]", { state: "detached" });
  await phone.page.waitForFunction(() => document.activeElement?.hasAttribute("data-menu-open"));
  /* A part of Vagter: the tab, the segment and the title in the header follow. */
  await phone.page.click("[data-menu-open]");
  await phone.page.click("[data-menu-part=open]");
  await phone.page.waitForSelector("#panel-vagter:not([hidden])");
  assert.equal(await phone.page.getAttribute("[data-segment=open]", "aria-pressed"), "true");
  assert.equal((await phone.page.innerText("[data-screen-title]")).trim(), "Ledige");
  /* Help: the questions as headings, each opening its answer. */
  await phone.page.click("[data-menu-open]");
  await phone.page.click("[data-menu-item=hjaelp]");
  await phone.page.waitForSelector("#panel-hjaelp:not([hidden])");
  assert.ok((await phone.page.locator("[data-help] summary h3").count()) >= 8);
  await phone.page.locator("[data-help] summary").first().click();
  assert.match(
    await phone.page.locator("[data-help] details[open] p").first().innerText(),
    /Stempl/,
  );
  /* What waits for an answer, in one place: nothing, then the leave asked for. */
  await openTab(phone.page, "anmod");
  assert.equal(await phone.page.locator("#pending-title ~ div [data-empty]").count(), 1);
  const leave = await postJson(phone.page, "/api/medarbejder/absence", {
    kind: "ferie",
    from: "2027-02-15",
    to: "2027-02-16",
  });
  assert.equal(leave.status, 200);
  await phone.page.reload();
  await openTab(phone.page, "anmod");
  assert.match(
    await phone.page.locator("[data-pending-item=other]").first().innerText(),
    /Venter på din leder/,
  );
  /* Timer counts the year's absence and says what still waits. */
  await openTab(phone.page, "timer");
  assert.equal(await phone.page.locator("[data-absence-year-none]").count(), 1);
  assert.match(
    await phone.page.locator("[data-absence-year-waiting]").innerText(),
    /1 venter på svar/,
  );
  /* Colleagues: everyone else, searchable, with when they work, no contact. */
  await phone.page.click("[data-menu-open]");
  await phone.page.click("[data-menu-item=kolleger]");
  await phone.page.waitForSelector("#panel-kolleger:not([hidden])");
  assert.ok((await phone.page.locator("[data-colleague]").count()) > 1);
  assert.equal(await phone.page.locator("[data-colleague='Ida K.']").count(), 0, "not oneself");
  await phone.page.fill("[data-colleague-search]", "anna");
  assert.deepEqual(
    await phone.page
      .locator("[data-colleague]")
      .evaluateAll((items) => items.map((item) => item.getAttribute("data-colleague"))),
    ["Anna J."],
  );
  assert.doesNotMatch(
    await phone.page.locator("#panel-kolleger").innerText(),
    /@/,
    "no email (a number shows only for a colleague who has one: nobody here yet)",
  );
  await phone.page.fill("[data-colleague-search]", "zzzz");
  await phone.page.waitForSelector("#panel-kolleger [data-empty]");
  await noOverflow(phone.page, "colleagues at 390px");
  /* Mig: what the panel holds, read only, and the way to have it put right. */
  await phone.page.click("[data-menu-open]");
  await phone.page.click("[data-menu-item=mig]");
  await phone.page.waitForSelector("#panel-mig:not([hidden])");
  await phone.page.waitForFunction(() => document.activeElement?.hasAttribute("data-screen-title"));
  assert.equal(await phone.page.innerText("[data-profile-row=employment] dd"), "Fuldtid");
  assert.equal(
    await phone.page.innerText("[data-profile-row=email] dd"),
    "ida.krog@example.invalid",
  );
  assert.match(await phone.page.innerText("[data-profile-row=started] dd"), /2\. nov\.? 2026/);
  assert.equal(
    await phone.page.locator("[aria-labelledby=me-title] :is(input, select, textarea)").count(),
    0,
    "the profile is read only",
  );
  await noOverflow(phone.page, "Mig at 390px");
  await phone.page.click("[data-profile-write]");
  await phone.page.waitForSelector("#panel-beskeder:not([hidden])");
  assert.equal(await phone.page.getAttribute("[data-segment=leader]", "aria-pressed"), "true");
  /* Signing out from the menu. */
  await phone.page.click("[data-menu-open]");
  await phone.page.click("[data-menu-logout]");
  await phone.page.waitForSelector("#staff-pin");
  await phone.ctx.close();
});

await step(
  "a department's leader answers for it, and shortages and faults reach them",
  async () => {
    /* The panel makes a department with two people in it, one its leader. */
    await manager.page.goto(base + "/admin/medarbejdere?vis=afdelinger");
    await manager.page.fill("#new-department", "Lager");
    await manager.page.click("button:has-text('Opret afdeling')");
    await manager.page.waitForURL(/gemt=afdeling/);
    const mette = await createEmployee("Mette Lund", "37");
    const jonas = await createEmployee("Jonas Bak", "37");
    for (const [person, phone] of [
      [mette, "+45 20 30 40 50"],
      [jonas, "+45 61 62 63 64"],
    ]) {
      await manager.page.goto(person.url);
      await manager.page.selectOption("#staff-department", { label: "Lager" });
      await manager.page.fill("#staff-phone", phone);
      await manager.page.click("button:has-text('Gem profil')");
      await manager.page.waitForURL(/gemt=profil/);
    }
    /* Leaders are named in one place, under Ledere (13 December 2026);
       Afdelinger shows them, crowned, and links there. */
    await manager.page.goto(base + "/admin/medarbejdere?vis=afdelinger");
    const lager = manager.page.locator("[data-department='Lager']");
    /* The link is followed by its address: a click on it while the page
       was still starting was sometimes not a navigation at all. */
    const toLeaders = await lager.locator("a", { hasText: "Vælg en leder" }).getAttribute("href");
    assert.match(toLeaders ?? "", /vis=ledere#ny-leder$/);
    await manager.page.goto(base + toLeaders);
    const leaderForm = manager.page.locator("#ny-leder form");
    await leaderForm.locator("select[name=staff]").selectOption({ label: "Mette Lund" });
    await leaderForm.locator("label", { hasText: "Lager" }).locator("input").check();
    await leaderForm.locator("button", { hasText: "Gør til leder" }).click();
    await manager.page.waitForURL(/gemt=leder/);
    await manager.page.goto(base + "/admin/medarbejdere?vis=afdelinger");
    assert.equal(
      await manager.page.locator("[data-department='Lager'] [data-leader-crown]").count(),
      1,
      "the department shows its leader with a crown",
    );

    /* Jonas reports a broken chair and asks for leave. He leads nothing:
     no leader part on his screen, and the leader's door answers as to nobody. */
    const j = await context();
    await signIn(j.page, jonas);
    await j.page.click("[data-menu-open]");
    await j.page.click("[data-menu-item=mangler]");
    await j.page.click("[data-report-kind=defekt] + span");
    await j.page.fill("[data-report-body]", "Stolen ved pakkebordet er gået i stykker.");
    await j.page.click("[data-report-send]");
    await j.page.waitForSelector("[data-report='new']");
    /* It waits for an answer, so it is under Afventer svar too. */
    await j.page.reload();
    await openTab(j.page, "anmod");
    assert.match(
      await j.page
        .locator("[data-pending-item=other]", { hasText: "Noget er i stykker" })
        .innerText(),
      /Venter på din leder/,
    );
    /* Sick today: his leader will see that he is away, never why. */
    const sick = await postJson(j.page, "/api/medarbejder/absence", {
      kind: "syg",
      from: cphDate(),
      to: cphDate(),
    });
    assert.equal(sick.status, 200);
    const leave = await postJson(j.page, "/api/medarbejder/absence", {
      kind: "ferie",
      from: "2027-03-08",
      to: "2027-03-09",
    });
    assert.equal(leave.status, 200);
    assert.equal(await j.page.locator("#panel-leder").count(), 0);
    const notLeader = await postJson(j.page, "/api/medarbejder/leder", {
      op: "report",
      id: "00000000-0000-0000-0000-000000000000",
      status: "done",
    });
    assert.equal(notLeader.status, 401, "an employee who leads nothing is refused");

    /* Mette: a count on the menu button, Jonas's leave and report, his number. */
    const m = await context();
    await signIn(m.page, mette);
    assert.match(await m.page.getAttribute("[data-menu-open]", "aria-label"), /2 venter/);
    await m.page.click("[data-menu-open]");
    await m.page.click("[data-menu-item=leder]");
    await m.page.waitForSelector("#panel-leder:not([hidden])");
    assert.match(await m.page.locator("[data-leader-waiting=absence]").innerText(), /Jonas Bak/);
    const away = await m.page
      .locator("[data-leader-person=off]", { hasText: "Jonas Bak" })
      .innerText();
    assert.match(away, /Fravær i dag/);
    assert.doesNotMatch(away, /[Ss]yg/, "a leader sees that he is away, not why");
    assert.equal(
      await m.page.getAttribute("#panel-leder [data-call='Jonas Bak']", "href"),
      "tel:+4561626364",
    );

    /* Not hers: leave in another department, and her own. */
    const a = await context();
    await signIn(a.page, people.anna);
    const annaLeave = await postJson(a.page, "/api/medarbejder/absence", {
      kind: "ferie",
      from: "2027-04-05",
      to: "2027-04-06",
    });
    assert.equal(annaLeave.status, 200);
    const ownLeave = await postJson(m.page, "/api/medarbejder/absence", {
      kind: "ferie",
      from: "2027-05-03",
      to: "2027-05-04",
    });
    assert.equal(ownLeave.status, 200);
    const absenceOf = async (name) => {
      await manager.page.goto(`${base}/admin/medarbejdere?vis=fravaer`);
      return manager.page
        .locator(`[data-absence-of='${name}']`)
        .first()
        .getAttribute("data-pending-absence");
    };
    for (const [name, why] of [
      ["Anna Jensen", "another department's leave"],
      ["Mette Lund", "her own leave"],
    ]) {
      const refused = await postJson(m.page, "/api/medarbejder/leder", {
        op: "absence",
        id: await absenceOf(name),
        approve: true,
      });
      assert.equal(refused.status, 403, `a leader may not decide ${why}`);
    }

    /* She approves Jonas's leave and closes the report with a word back. */
    await m.page.reload();
    await m.page.click("[data-menu-open]");
    await m.page.click("[data-menu-item=leder]");
    await m.page.click("[data-leader-waiting=absence] [data-leader-approve]");
    await m.page.waitForFunction(() => !document.querySelector("[data-leader-waiting=absence]"));
    await m.page.fill("[data-leader-report] input", "Ny stol er bestilt.");
    await m.page.click("[data-leader-report] [data-leader-done]");
    await m.page.waitForFunction(() => !document.querySelector("[data-leader-report]"));

    /* Jonas sees the answer; the panel's log says a leader did it. */
    await j.page.reload();
    await j.page.click("[data-menu-open]");
    await j.page.click("[data-menu-item=mangler]");
    const answered = await j.page.locator("[data-report]").first().innerText();
    assert.match(answered, /Klaret/);
    assert.match(answered, /Ny stol er bestilt\./);
    await manager.page.goto(jonas.url);
    const log = await manager.page.locator("#log").innerText();
    assert.match(log, /Fravær godkendt\s+af afdelingsleder/);
    assert.match(log, /Indmelding opdateret\s+af afdelingsleder/);

    /* Colleagues reach each other: Anna sees Jonas's number until he hides it;
     his leader still sees it. */
    await a.page.click("[data-menu-open]");
    await a.page.click("[data-menu-item=kolleger]");
    assert.equal(await a.page.getAttribute("[data-call='Jonas B.']", "href"), "tel:+4561626364");
    await j.page.click("[data-menu-open]");
    await j.page.click("[data-menu-item=mig]");
    await j.page.locator("[data-phone-share] label").click();
    await j.page.waitForSelector("[data-phone-share='off']");
    await a.page.reload();
    assert.equal(await a.page.locator("[data-call='Jonas B.']").count(), 0, "a hidden number");
    await m.page.reload();
    assert.equal(await m.page.locator("#panel-leder [data-call='Jonas Bak']").count(), 1);

    /* No longer a leader: the part goes, and the door shuts. */
    const annaAbsence = await absenceOf("Anna Jensen");
    /* Leaders are taken off where they are named, under Ledere. */
    await manager.page.goto(base + "/admin/medarbejdere?vis=ledere");
    await confirmAction(manager.page, "Fjern som leder", "[data-leader='Mette Lund']");
    await manager.page.waitForURL(/gemt=leder_ingen/);
    await m.page.reload();
    assert.equal(await m.page.locator("#panel-leder").count(), 0);
    const after = await postJson(m.page, "/api/medarbejder/leder", {
      op: "absence",
      id: annaAbsence,
      approve: true,
    });
    assert.equal(after.status, 401);
    await Promise.all([j.ctx.close(), m.ctx.close(), a.ctx.close()]);
  },
);

/*
 * A leader's rights (11 December 2026, the owner: a leader is added beside
 * the employees, and the panel gives each one the rights they should have).
 * Each power is the panel's to give and to take back, and none reaches past
 * the leader's departments, their own shifts or a day that is over.
 */
await step(
  "a leader gets the rights the panel gives: plan, news and hours, and nothing more",
  async () => {
    await manager.page.goto(base + "/admin/medarbejdere?vis=afdelinger");
    await manager.page.fill("#new-department", "Butik");
    await manager.page.click("button:has-text('Opret afdeling')");
    await manager.page.waitForURL(/gemt=afdeling/);
    const ida = await createEmployee("Ida Krogh", "37");
    const otto = await createEmployee("Otto Friis", "37");
    for (const person of [ida, otto]) {
      await manager.page.goto(person.url);
      await manager.page.selectOption("#staff-department", { label: "Butik" });
      await manager.page.click("button:has-text('Gem profil')");
      await manager.page.waitForURL(/gemt=profil/);
    }
    const idOf = (person) => person.url.split("/").pop();

    /* "Ny leder" stands beside "Ny medarbejder" and opens the leaders' form. */
    await manager.page.goto(base + "/admin/medarbejdere");
    const newLeader = await manager.page
      .locator("header a", { hasText: "Ny leder" })
      .getAttribute("href");
    assert.equal(newLeader, "/admin/medarbejdere?vis=ledere#ny-leder");
    await manager.page.goto(base + newLeader);
    const form = manager.page.locator("#ny-leder form");
    await form.locator("select[name=staff]").selectOption({ label: "Ida Krogh" });
    await form.locator("label", { hasText: "Butik" }).locator("input").check();
    assert.equal(await form.locator("input[name=right_absence]").isChecked(), true);
    assert.equal(await form.locator("input[name=right_plan]").isChecked(), false);
    for (const right of ["plan", "news", "hours"])
      await form.locator(`input[name=right_${right}]`).check();
    await form.locator("input[name=right_reports]").uncheck();
    await form.locator("button", { hasText: "Gør til leder" }).click();
    await manager.page.waitForURL(/gemt=leder_gemt/);
    const card = manager.page.locator("[data-leader='Ida Krogh']");
    assert.match(await card.innerText(), /Leder af Butik/);
    assert.match(await card.innerText(), /Lægge vagter/);
    assert.doesNotMatch(await card.innerText(), /Svare på mangler og fejl/);

    /* Ida plans a shift for Otto next Monday, with its task. */
    const i = await context();
    await signIn(i.page, ida);
    await i.page.click("[data-menu-open]");
    await i.page.click("[data-menu-item=leder]");
    await i.page.waitForSelector("#panel-leder:not([hidden])");
    assert.equal(
      await i.page.locator("#leader-reports-title").count(),
      0,
      "no reports without that right",
    );
    await i.page.waitForSelector("[data-leader-week]");
    const monday = plusDays(mondayOf(cphDate()), 7);
    await i.page.click("[data-leader-next-week]");
    await i.page.waitForSelector(`[data-leader-week='${monday}']`);
    const cell = i.page.locator(`[data-leader-cell='Otto Friis:${monday}']`);
    await cell.click();
    const sheet = i.page.locator("[data-leader-sheet]");
    await sheet.locator("#leader-task").fill("Kasse");
    await sheet.locator("[data-leader-type='Dag']").click();
    await cell.locator("[data-leader-unsent]").waitFor();
    assert.match(await cell.innerText(), /08:00–16:00, Kasse/);
    await noOverflow(i.page, "the leader's plan at 390px");

    /* Never her own shift, never another department's, never a day that is over. */
    const shift = (staff, date) =>
      postJson(i.page, "/api/medarbejder/leder", {
        op: "shift",
        staff,
        date,
        start: "08:00",
        end: "16:00",
        break: 30,
      });
    assert.equal((await shift(idOf(ida), monday)).status, 403, "not her own shift");
    assert.equal((await shift(idOf(people.anna), monday)).status, 403, "not another department");
    assert.equal((await shift(idOf(otto), cphDate(-1))).status, 409, "not a day that is over");

    /* Sent: Otto has the shift; nothing is left unsent. */
    await i.page.click("[data-leader-send]");
    await i.page.waitForSelector("[data-leader-pending='0']");
    const o = await context();
    await signIn(o.page, otto);
    await openTab(o.page, "vagter");
    /* The plan shows one week at a time, and next Monday is in the next one. */
    while ((await o.page.locator(`[data-plan-day='${monday}']`).count()) === 0) {
      await o.page.click("[data-plan-step=next]");
    }
    await o.page.waitForSelector(`[data-shift-open='${monday}']`);

    /* A notice to Butik: Otto reads it with Ida's name; Anna, elsewhere, does not. */
    await i.page.fill("#leader-news-headline", "Kassen tælles kl. 17");
    await i.page.fill("#leader-news-body", "Fra mandag tæller vi kassen kl. 17 hver dag.");
    await i.page.click("[data-leader-news-form] button[type=submit]");
    await i.page.waitForSelector("[data-leader-news-item]");
    await o.page.reload();
    await openTab(o.page, "beskeder");
    await o.page.click("[data-segment=news]");
    assert.match(
      await o.page.locator("[data-news-item]", { hasText: "Kassen tælles" }).innerText(),
      /Fra Ida Krogh/,
    );
    const a = await context();
    await signIn(a.page, people.anna);
    await openTab(a.page, "beskeder");
    await a.page.click("[data-segment=news]");
    assert.equal(await a.page.locator("[data-news-item]", { hasText: "Kassen tælles" }).count(), 0);

    /* Hours, never pay. */
    await i.page.reload();
    await i.page.click("[data-menu-open]");
    await i.page.click("[data-menu-item=leder]");
    const hours = await i.page.locator("[data-leader-hours='Otto Friis']").innerText();
    assert.match(hours, /Ugen/);
    assert.doesNotMatch(hours, /kr\.|DKK/, "a leader sees hours, never pay");

    /* The panel takes the plan back: the part goes, and the door shuts. */
    await manager.page.goto(base + "/admin/medarbejdere?vis=ledere");
    await card.locator("summary", { hasText: "Ret leder og rettigheder" }).click();
    await card.locator("input[name=right_plan]").uncheck();
    await card.locator("button", { hasText: "Gem ændringerne" }).click();
    await manager.page.waitForURL(/gemt=leder_gemt/);
    await i.page.reload();
    assert.equal(await i.page.locator("#leader-plan-title").count(), 0);
    assert.equal((await shift(idOf(otto), monday)).status, 401, "the plan's door shuts");
    const log = await (async () => {
      await manager.page.goto(ida.url);
      return manager.page.locator("#log").innerText();
    })();
    assert.match(log, /Leder og rettigheder gemt/);

    /* Removed as a leader: Din afdeling goes. */
    await manager.page.goto(base + "/admin/medarbejdere?vis=ledere");
    await confirmAction(manager.page, "Fjern som leder", "[data-leader='Ida Krogh']");
    await manager.page.waitForURL(/gemt=leder_ingen/);
    await i.page.reload();
    assert.equal(await i.page.locator("#panel-leder").count(), 0);
    await Promise.all([i.ctx.close(), o.ctx.close(), a.ctx.close()]);
  },
);

/*
 * Today's shift given away (13 December 2026, the owner: an employee who
 * cannot go that day puts it in the app and a colleague takes it). Until it
 * starts it can be released from the first screen; colleagues free that day
 * see it under Ledige; a leader with the plan right gives it on; leaders
 * wear a crown wherever names stand; the panel marks who works today.
 */
await step(
  "today's shift is given away before it starts, and a planning leader gives it on",
  async () => {
    const now = new Date().toLocaleTimeString("sv-SE", {
      timeZone: "Europe/Copenhagen",
      hour: "2-digit",
      minute: "2-digit",
    });
    const today = cphDate();
    const minutes = (time) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));
    const hhmm = (total) =>
      `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
    await manager.page.goto(base + "/admin/medarbejdere?vis=afdelinger");
    await manager.page.fill("#new-department", "Café");
    await manager.page.click("button:has-text('Opret afdeling')");
    await manager.page.waitForURL(/gemt=afdeling/);
    const signe = await createEmployee("Signe Dahl", "37");
    const rasmus = await createEmployee("Rasmus Kjær", "37");
    const nanna = await createEmployee("Nanna Bech", "37");
    for (const person of [signe, rasmus, nanna]) {
      await manager.page.goto(person.url);
      await manager.page.selectOption("#staff-department", { label: "Café" });
      await manager.page.click("button:has-text('Gem profil')");
      await manager.page.waitForURL(/gemt=profil/);
    }
    const idOf = (person) => person.url.split("/").pop();
    await manager.page.goto(base + "/admin/medarbejdere?vis=ledere#ny-leder");
    const form = manager.page.locator("#ny-leder form");
    await form.locator("select[name=staff]").selectOption({ label: "Signe Dahl" });
    await form.locator("label", { hasText: "Café" }).locator("input").check();
    await form.locator("input[name=right_plan]").check();
    await form.locator("button", { hasText: "Gør til leder" }).click();
    await manager.page.waitForURL(/gemt=leder_gemt/);

    /* Colleagues see the crown; nobody else wears one. */
    const n = await context();
    await signIn(n.page, nanna);
    await n.page.click("[data-menu-open]");
    await n.page.click("[data-menu-item=kolleger]");
    assert.equal(
      await n.page.locator("[data-colleague='Signe D.'] [data-leader-crown]").count(),
      1,
    );
    assert.equal(
      await n.page.locator("[data-colleague='Rasmus K.'] [data-leader-crown]").count(),
      0,
    );

    /* The day must leave an hour before a shift can start: late at night
       the giving away is checked on a shift that has already begun only. */
    const start = Math.ceil((minutes(now) + 60) / 15) * 15;
    const planShift = (form) =>
      manager.page.request.post(`${base}/api/admin/medarbejdere/shift`, { form, maxRedirects: 0 });
    const r = await context();
    await signIn(r.page, rasmus);
    if (start + 60 <= 23 * 60 + 45) {
      await planShift({
        op: "set",
        id: idOf(rasmus),
        date: today,
        start: hhmm(start),
        end: hhmm(start + 60),
        break: "0",
      });
      /* Both have another shift that week, as a planned week has: giving
         away a week's only shift, or taking one into a week with none,
         would swap the fixed week for the plan, and the clock refuses that
         (weekStaysPlanned). The step passed only when it ran late at night,
         when this part is skipped (14 December 2026). */
      const other = today === mondayOf(today) ? plusDays(today, 1) : mondayOf(today);
      for (const person of [rasmus, nanna])
        await planShift({
          op: "set",
          id: idOf(person),
          date: other,
          start: "08:00",
          end: "09:00",
          break: "0",
        });
      await planShift({ op: "publish" });

      /* The panel marks who works today, and filters on it. */
      await manager.page.goto(base + "/admin/medarbejdere?vis=personale&status=vagt");
      assert.match(
        await manager.page.locator("[data-shift-today='Rasmus Kjær']").innerText(),
        new RegExp(`Vagt i dag ${hhmm(start)}–${hhmm(start + 60)}`),
      );
      assert.equal(await manager.page.locator("[data-staff-row='Nanna Bech']").count(), 0);

      /* Rasmus cannot come: one tap under today's shift opens its release. */
      await r.page.reload();
      await r.page.click("[data-today-release]");
      await r.page.locator(`#release-note-${today}`).fill("Sygt barn");
      await r.page.click(`[data-plan-day='${today}'] [data-release-confirm]`);
      await r.page.waitForSelector(`[data-plan-day='${today}'] [data-released=open]`);

      /* Nanna, free today and in Café, asks for it. */
      await n.page.goto(base + "/medarbejder");
      await openTab(n.page, "vagter");
      await n.page.click("[data-segment=open]");
      const offered = n.page.locator("[data-open-shift]", { hasText: "Frigivet af Rasmus K." });
      assert.match(await offered.innerText(), /Sygt barn/);
      await offered.locator("[data-open-take]").click();
      await n.page.waitForSelector("[data-open-asked]");

      /* Signe answers it in Din afdeling; the shift moves. */
      const g = await context();
      await signIn(g.page, signe);
      await g.page.click("[data-menu-open]");
      await g.page.click("[data-menu-item=leder]");
      const request = g.page.locator("[data-leader-waiting=open]", { hasText: "Nanna Bech" });
      assert.match(await request.innerText(), /Vil tage en vagt/);
      await request.locator("[data-leader-approve]").click();
      await request.waitFor({ state: "detached" });
      const shiftsOf = async (page) =>
        (await (await page.request.get(`${base}/api/medarbejder/data`)).json()).shifts.map(
          (shift) => shift.date,
        );
      assert.ok((await shiftsOf(n.page)).includes(today), "given to Nanna");
      assert.ok(!(await shiftsOf(r.page)).includes(today), "gone from Rasmus");
      await manager.page.goto(nanna.url);
      assert.match(await manager.page.locator("#log").innerText(), /afdelingsleder|Signe/i);
      await g.ctx.close();
    }

    /* A shift that has begun is not given away: the leader is called. */
    if (minutes(now) >= 30) {
      await planShift({
        op: "set",
        id: idOf(rasmus),
        date: today,
        start: "00:00",
        end: hhmm(Math.min(minutes(now) + 120, 23 * 60 + 45)),
        break: "0",
      });
      await planShift({ op: "publish" });
      const late = await postJson(r.page, "/api/medarbejder/plan", {
        op: "release",
        date: today,
        note: "",
      });
      assert.equal(late.status, 422);
      assert.equal(late.body.reason, "started");
    }
    /* A leader's answer to a shift that is not there, or not theirs, is refused. */
    const g2 = await context();
    await signIn(g2.page, signe);
    const none = await postJson(g2.page, "/api/medarbejder/leder", {
      op: "open",
      id: "00000000-0000-4000-8000-000000000000",
      approve: true,
    });
    assert.equal(none.status, 409);
    await Promise.all([n.ctx.close(), r.ctx.close(), g2.ctx.close()]);
  },
);

/*
 * Answers go back where they were given, and a file for one department
 * says so in its name (13 December 2026).
 */
await step(
  "a refusal returns to the employee's page, and a department's file is named",
  async () => {
    const id = people.anna.url.split("/").pop();
    for (const [endpoint, form, hash] of [
      [
        "request",
        { request: id, op: "reject", from: "staff", staff: id, note: "" },
        "#anmodninger",
      ],
      ["absence", { absence: id, op: "reject", back: "staff", staff: id, note: "" }, "#fravaer"],
    ]) {
      const response = await adminStaffPost(endpoint, form);
      assert.equal(
        response.headers().location,
        `/admin/medarbejdere/${id}?fejl=reject_reason${hash}`,
        `a ${endpoint} turned down without a reason stays on the employee's page`,
      );
    }
    await manager.page.goto(`${base}/admin/medarbejdere?vis=eksport`);
    const department = await manager.page
      .locator("#export-department option", { hasText: "Klargøring" })
      .getAttribute("value");
    const month = cphDate().slice(0, 7);
    const file = await manager.page.request.get(
      `${base}/api/admin/medarbejdere/export?maaned=${month}&type=summary&afdeling=${department}`,
    );
    assert.match(file.headers()["content-disposition"] ?? "", /oversigt-klargoering\.csv/);
    assert.match(
      await manager.page.locator("[data-export-locked]").innerText(),
      /godkendt/,
      "the form says whether last month is approved",
    );
  },
);

await step("the day after the last working day the clock is closed by itself", async () => {
  const leaver = await createEmployee("Lone Afgang", "37");
  /* A shift planned for her after the last day: it becomes an open shift. */
  const ahead = cphDate(2);
  const planned = (form) =>
    manager.page.request.post(`${base}/api/admin/medarbejdere/shift`, { form, maxRedirects: 0 });
  await planned({
    op: "set",
    id: leaver.url.split("/").pop(),
    date: ahead,
    start: "09:15",
    end: "13:45",
    break: "0",
  });
  await planned({ op: "publish" });
  const phone = await context();
  await signIn(phone.page, leaver);
  /* The manager saves yesterday as the last day and forgets "Aktiv". */
  await manager.page.goto(`${leaver.url}#profil`);
  await manager.page.fill("#staff-ended", cphDate(-1));
  await manager.page.click("button:has-text('Gem profil')");
  await manager.page.waitForURL(/gemt=profil/);
  assert.equal(
    await manager.page.isChecked("input[name=active]"),
    false,
    "a last day in the past ends the employment at once",
  );
  /* The phone that was signed in is signed out, and the PIN no longer opens. */
  await phone.page.goto(`${base}/medarbejder`);
  await phone.page.waitForSelector("#staff-number");
  assert.equal(await phone.page.locator("[data-staff-state]").count(), 0);
  await phone.page.fill("#staff-number", leaver.number);
  await phone.page.fill("#staff-pin", leaver.pin);
  await phone.page.click("main button[type=submit]");
  await phone.page.locator("main [role=alert]").first().waitFor();
  assert.equal(await phone.page.locator("[data-staff-state]").count(), 0, "the PIN is refused");
  await phone.ctx.close();
  await manager.page.goto(`${base}/admin/medarbejdere?vis=vagtplan&uge=${mondayOf(ahead)}`);
  assert.match(
    await manager.page.locator(`[data-open-cell='${ahead}']`).innerText(),
    /09:15–13:45/,
    "her coming shift is open for the others",
  );
  await manager.page.goto(leaver.url);
  assert.match(await manager.page.locator("#log").innerText(), /Kommende vagter gjort ledige/);
});

await step(
  "the day's task: planned with the shift, and seen by the employee and the team today",
  async () => {
    await createEmployee("Freja Holt", "37").then((person) => (people.freja = person));
    await createEmployee("Gustav Lind", "37");
    const today = cphDate();
    const plan = `${base}/admin/medarbejdere?vis=vagtplan&uge=${mondayOf(today)}`;
    const dialog = manager.page.locator("[data-shift-dialog]");
    const cellOf = (name) =>
      manager.page.locator(`[data-plan-person='${name}'] [data-plan-cell='${today}']`);
    for (const [name, task, type] of [
      ["Freja Holt", "Kasse", "Dag"],
      ["Gustav Lind", "Lager", "Tidlig"],
    ]) {
      await manager.page.goto(plan);
      await cellOf(name).locator("[data-plan-open]").click();
      await dialog.locator("[data-plan-task-input]").fill(task);
      await dialog.locator(`button[data-shift-type='${type}']`).click();
      await manager.page.waitForURL(/gemt=vagt/);
      assert.match(await cellOf(name).innerText(), new RegExp(task));
    }
    await manager.page.click("[data-publish]");
    await manager.page.waitForURL(/gemt=sendt/);

    /* Freja's first screen: her own task, and Gustav with his. */
    const phone = await context();
    await signIn(phone.page, people.freja);
    assert.match(await phone.page.innerText("[data-today-mine]"), /Kasse/);
    assert.match(await phone.page.innerText("[data-today-person='Gustav L.']"), /Lager/);
    await noOverflow(phone.page, "today's team at 390px");

    /* The task alone changed: the time stays, and the team sees the new one. */
    await manager.page.goto(plan);
    await cellOf("Freja Holt").locator("[data-plan-open]").click();
    await dialog.locator("[data-plan-task-input]").fill("Salg");
    await dialog.locator("[data-plan-task-save]").click();
    await manager.page.waitForURL(/gemt=vagt/);
    assert.match(await cellOf("Freja Holt").innerText(), /08:00–16:00/);
    assert.match(await cellOf("Freja Holt").innerText(), /Salg/);
    await manager.page.click("[data-publish]");
    await manager.page.waitForURL(/gemt=sendt/);
    await phone.page.reload();
    assert.match(await phone.page.innerText("[data-today-mine]"), /Salg/);
    await phone.ctx.close();
  },
);

/*
 * Contrast on the clock's own screens (8 December 2026). The clock moved to a
 * light look on 30 November and two lines kept the dark one's colours: the
 * tablet's setup sentence in white on the grey page (1.07:1), and a past day
 * faded to 70% (3.6:1), as was a past day in the panel's plan at 60%. The
 * site's gate measured every public template and none of these, so axe now
 * reads each screen an employee and the manager reach, as it finds them.
 */
await step("the clock's screens keep their contrast", async () => {
  const axeSource = readFileSync(createRequire(import.meta.url).resolve("axe-core"), "utf8");
  const scan = async (page, label) => {
    /* The title is streamed after the body (Next 15's metadata streaming):
       measured before it lands, axe reported a page with none (19 December
       2026, once in four runs). It has a title; wait for it, not around it. */
    await page.waitForFunction(() => document.title.length > 0);
    /* Measured at rest: a segment's colour fading in after a tap is a
       transition, not the colour it settles on. */
    await page.waitForFunction(() =>
      document
        .getAnimations()
        .every(
          (animation) =>
            animation.playState !== "running" ||
            animation.effect?.getTiming().iterations === Infinity,
        ),
    );
    await page.addScriptTag({ content: axeSource });
    const found = await page.evaluate(async () =>
      (
        await window.axe.run(document, {
          runOnly: ["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"],
        })
      ).violations.flatMap((violation) =>
        violation.nodes.map((node) => `${violation.id}: ${node.html.slice(0, 120)}`),
      ),
    );
    assert.deepEqual(found, [], `${label}: ${found.join(" | ")}`);
  };
  const eva = await createEmployee("Eva Lys", "37");
  const stranger = await context();
  try {
    await stranger.page.goto(base + "/medarbejder");
    await scan(stranger.page, "the sign-in screen");
    await stranger.page.goto(base + "/medarbejder/terminal");
    await scan(stranger.page, "a tablet that is not set up");
  } finally {
    await stranger.ctx.close();
  }
  const phone = await context();
  try {
    await signIn(phone.page, eva);
    await scan(phone.page, "Stempl");
    for (const tab of ["vagter", "anmod", "beskeder"]) {
      await openTab(phone.page, tab);
      await scan(phone.page, tab);
      if (tab !== "vagter") continue;
      for (const segment of ["open", "team"]) {
        await phone.page.click(`[data-segment=${segment}]`);
        await scan(phone.page, `vagter, ${segment}`);
      }
    }
    for (const item of ["timer", "mig", "kolleger", "hjaelp"]) {
      await phone.page.click("[data-menu-open]");
      await phone.page.waitForSelector("[data-staff-menu]");
      if (item === "timer") await scan(phone.page, "the menu");
      await phone.page.click(`[data-menu-item=${item}]`);
      await phone.page.waitForSelector(`#panel-${item}:not([hidden])`);
      await scan(phone.page, item);
    }
  } finally {
    await phone.ctx.close();
  }
  await manager.page.goto(base + "/admin/medarbejdere?vis=vagtplan");
  await scan(manager.page, "the panel's shift plan");
});

await step("an overnight shift is exported once across the payroll month boundary", async () => {
  const secondMonth = plusDays(`${cphDate().slice(0, 7)}-01`, -1).slice(0, 7);
  const lastDay = plusDays(`${secondMonth}-01`, -1);
  const firstMonth = lastDay.slice(0, 7);
  const person = await createEmployee("Nanna Nat", "0", lastDay);
  const id = person.url.split("/").pop();
  for (const [kind, date, time] of [
    ["in", lastDay, "22:00"],
    ["out", `${secondMonth}-01`, "06:00"],
  ]) {
    const response = await adminStaffPost("entry", {
      op: "add",
      id,
      kind,
      date,
      time,
      reason: "Nattevagt ved månedsskiftet",
    });
    assert.match(response.headers().location ?? "", /gemt=registrering/);
  }
  const cells = (line) => [...line.matchAll(/"((?:[^"]|"")*)"/g)].map((match) => match[1]);
  for (const [month, hours] of [
    [firstMonth, "8,00"],
    [secondMonth, "0,00"],
  ]) {
    const response = await manager.page.request.get(
      `${base}/api/admin/medarbejdere/export?maaned=${month}&type=summary`,
    );
    assert.equal(response.status(), 200);
    const lines = (await response.text()).split("\r\n");
    const line = lines.find((row) => row.includes('"Nanna Nat"'));
    assert.ok(line, `the employee is present in ${month}`);
    /* By the column's name, not its place: four kinds of leave joined the
       export on 11 December 2026 and moved every column after them. */
    const header = cells(lines.find((row) => row.includes('"Rettede registreringer"')) ?? "");
    const column = (name) => {
      const index = header.indexOf(name);
      assert.ok(index >= 0, `the export has a column "${name}"`);
      return index;
    };
    const row = cells(line);
    assert.equal(
      row[column("Arbejdet (timer)")],
      hours,
      `${month}: the shift belongs to its clock-in month`,
    );
    assert.equal(
      row[column("Rettede registreringer")],
      "1",
      `${month}: corrections from adjacent months are not counted`,
    );
  }
  const days = await manager.page.request.get(
    `${base}/api/admin/medarbejdere/export?maaned=${firstMonth}&type=days`,
  );
  const row = (await days.text()).split("\r\n").find((line) => line.includes('"Nanna Nat"'));
  assert.ok(row, "the night shift is in the day export");
  assert.deepEqual(cells(row).slice(0, 8), [
    lastDay,
    person.number,
    "Nanna Nat",
    "",
    "22:00",
    "06:00",
    "0",
    "8,00",
  ]);
  await manager.page.goto(person.url);
  await manager.page.locator("[data-month-jump] input[name=maaned]").fill(firstMonth);
  await manager.page.locator("[data-month-jump] button").click();
  await manager.page.waitForURL((url) => url.searchParams.get("maaned") === firstMonth);
  assert.match(await manager.page.locator(`[data-day='${lastDay}']`).innerText(), /8:00/);
});

await step(
  "old leave stays in the queue, and concurrent decisions record one correction",
  async () => {
    const oldDay = cphDate(-25);
    const person = await createEmployee("Ole Overlap", "37", plusDays(oldDay, -7));
    const id = person.url.split("/").pop();
    const phone = await context();
    try {
      await signIn(phone.page, person);
      assert.equal(
        (
          await postJson(phone.page, "/api/medarbejder/absence", {
            kind: "fri",
            from: oldDay,
            to: oldDay,
          })
        ).status,
        200,
      );
      await manager.page.goto(`${base}/admin/medarbejdere?vis=fravaer`);
      assert.equal(
        await manager.page.locator("#fravaer li", { hasText: person.name }).count(),
        1,
        "an unanswered absence remains visible beyond the overview's recent-day window",
      );
      const absenceDate = manager.page
        .locator("[data-pending-absence]", { hasText: person.name })
        .locator("time");
      assert.equal(await absenceDate.getAttribute("datetime"), oldDay);
      assert.match(
        await absenceDate.innerText(),
        new RegExp(`\\b${oldDay.slice(0, 4)}\\b`),
        "an old unanswered absence states its year beside its day and month",
      );
      await captureStaffState(manager.page, "requests");
      await manager.page.goto(`${base}/admin/medarbejdere`);
      await manager.page.selectOption("#staff-status-filter", "handling");
      await manager.page.locator("form[role=search] button").click();
      await manager.page.waitForURL(/status=handling/);
      assert.equal(await manager.page.locator(`[data-staff-row='${person.name}']`).count(), 1);
      await captureStaffState(manager.page, "directory");

      let data = await (await phone.page.request.get(`${base}/api/medarbejder/data`)).json();
      const oldAbsence = data.absence.find((item) => item.from_date === oldDay);
      assert.ok(oldAbsence, "the old request is in the employee's own record");
      const approval = await adminStaffPost("absence", { op: "approve", absence: oldAbsence.id });
      const approvalLocation = new URL(approval.headers().location, base);
      assert.equal(
        approvalLocation.searchParams.get("vis"),
        "fravaer",
        "answering a queue item returns to the queue",
      );

      const future = cphDate(10);
      const simultaneous = await Promise.all([
        postJson(phone.page, "/api/medarbejder/absence", {
          kind: "ferie",
          from: future,
          to: future,
        }),
        postJson(phone.page, "/api/medarbejder/absence", { kind: "fri", from: future, to: future }),
      ]);
      assert.deepEqual(simultaneous.map((response) => response.status).sort(), [200, 422]);
      assert.equal(simultaneous.find((response) => response.status === 422).body.reason, "overlap");

      const reason = "Samtidig godkendelse af glemt udstempling";
      assert.equal(
        (
          await postJson(phone.page, "/api/medarbejder/request", {
            date: cphDate(-2),
            kind: "out",
            time: "16:00",
            reason,
          })
        ).status,
        200,
      );
      data = await (await phone.page.request.get(`${base}/api/medarbejder/data`)).json();
      const requested = data.correction_requests.find((item) => item.reason === reason);
      assert.ok(requested, "the correction is waiting");
      const decisions = await Promise.all([
        adminStaffPost("request", { op: "approve", request: requested.id }),
        adminStaffPost("request", { op: "approve", request: requested.id }),
      ]);
      assert.equal(
        decisions.filter((response) =>
          /gemt=rettelse_godkendt/.test(response.headers().location ?? ""),
        ).length,
        1,
      );
      data = await (await phone.page.request.get(`${base}/api/medarbejder/data`)).json();
      assert.equal(
        data.clock_events.filter((event) => event.note?.includes(reason)).length,
        1,
        "two managers approving together add one clock event",
      );
      assert.equal(
        data.absence.filter((item) => item.from_date === future).length,
        1,
        "two requests for the same day store one absence",
      );
      assert.equal(data.absence.find((item) => item.id === oldAbsence.id).status, "approved");
    } finally {
      await phone.ctx.close();
    }
  },
);

await step(
  "copying and repeating keep existing shifts and stop at the last employment day",
  async () => {
    const person = await createEmployee("Pia Plan", "37");
    const id = person.url.split("/").pop();
    const source = plusDays(mondayOf(cphDate()), 42);
    const target = plusDays(source, 7);
    await manager.page.fill("#staff-phone", "forkert nummer");
    await manager.page.click("button:has-text('Gem profil')");
    await manager.page.waitForURL(/fejl=phone/);
    assert.equal(await manager.page.locator("[data-new-pin]").count(), 1);
    assert.match(
      await manager.page.locator("main [role=status]").innerText(),
      /Tjek telefonnummeret/,
      "a newly shown PIN does not hide a later profile error",
    );
    await manager.page.fill("#staff-phone", "");
    await manager.page.fill("#staff-ended", plusDays(target, 2));
    await manager.page.click("button:has-text('Gem profil')");
    await manager.page.waitForURL(/gemt=profil/);
    for (const date of [source, plusDays(source, 1), plusDays(source, 3)]) {
      assert.match(
        (
          await adminStaffPost("shift", {
            op: "set",
            id,
            date,
            start: "08:00",
            end: "16:00",
            break: "30",
          })
        ).headers().location ?? "",
        /gemt=vagt/,
      );
    }
    await adminStaffPost("shift", {
      op: "set",
      id,
      date: target,
      start: "12:00",
      end: "16:00",
      break: "0",
    });
    const copied = await adminStaffPost("shift", { op: "fill", date: target, from: "previous" });
    assert.match(copied.headers().location ?? "", /gemt=uge_fyldt/);
    const plan = `${base}/admin/medarbejdere?vis=vagtplan&uge=${target}`;
    const cell = (date) =>
      manager.page.locator(`[data-plan-person='${person.name}'] [data-plan-cell='${date}']`);
    await manager.page.goto(plan);
    assert.match(await cell(target).innerText(), /12:00–16:00/, "an existing shift is kept");
    assert.match(await cell(plusDays(target, 1)).innerText(), /08:00–16:00/);
    assert.doesNotMatch(
      await cell(plusDays(target, 3)).innerText(),
      /08:00–16:00/,
      "copying does not plan after the final employment day",
    );
    await adminStaffPost("shift", { op: "remove", id, date: plusDays(target, 1) });
    const repeated = await adminStaffPost("shift", { op: "repeat", date: source, weeks: "1" });
    assert.match(repeated.headers().location ?? "", /gemt=gentaget/);
    await manager.page.goto(plan);
    assert.match(await cell(target).innerText(), /12:00–16:00/);
    assert.match(await cell(plusDays(target, 1)).innerText(), /08:00–16:00/);
    assert.doesNotMatch(
      await cell(plusDays(target, 3)).innerText(),
      /08:00–16:00/,
      "repeating respects the same employment boundary",
    );
    const review = manager.page.locator("[data-draft-review]");
    await review.locator("summary").click();
    assert.match(await review.innerText(), /Pia Plan/);
    assert.equal(
      await review.locator(`[data-draft-date='${source}']`).count(),
      1,
      "the review includes changes outside the selected week",
    );
    const draftDate = review.locator(`[data-draft-date='${source}'] time`);
    assert.equal(await draftDate.getAttribute("datetime"), source);
    assert.match(
      await draftDate.innerText(),
      new RegExp(`\\b${source.slice(0, 4)}\\b`),
      "a draft outside the selected week states which year it belongs to",
    );
    await captureStaffState(manager.page, "planner");
    await adminStaffPost("shift", { op: "publish", date: target });
  },
);

await step(
  "an empty department can post an open shift and keep its filter when jumping weeks",
  async () => {
    await manager.page.goto(`${base}/admin/medarbejdere?vis=afdelinger`);
    await manager.page.fill("#new-department", "Tom afdeling");
    await manager.page.click("button:has-text('Opret afdeling')");
    await manager.page.waitForURL(/gemt=afdeling/);
    const department = await manager.page
      .locator("[data-department='Tom afdeling'] input[name=department]")
      .first()
      .inputValue();
    const week = plusDays(mondayOf(cphDate()), 49);
    await manager.page.goto(
      `${base}/admin/medarbejdere?vis=vagtplan&uge=${week}&afdeling=${department}`,
    );
    assert.equal(await manager.page.locator("[data-plan-person]").count(), 0);
    assert.equal(
      await manager.page.locator("[data-open-row]").count(),
      1,
      "open shifts remain available when the filtered department has no employees",
    );
    await manager.page.locator("[data-week-jump] input[name=uge]").fill(plusDays(week, 2));
    await manager.page.locator("[data-week-jump] button").click();
    await manager.page.waitForURL((url) => url.searchParams.get("uge") === plusDays(week, 2));
    assert.equal(new URL(manager.page.url()).searchParams.get("afdeling"), department);
    await manager.page.click(`[data-open-cell='${week}'] [data-open-day]`);
    await manager.page
      .locator("[data-open-editor] select[name=type]")
      .selectOption({ label: "Dag 08:00–16:00" });
    await manager.page.locator("[data-open-editor] select[name=for]").selectOption(department);
    await manager.page.click("[data-open-add]");
    await manager.page.waitForURL(/gemt=ledig/);
    assert.match(
      await manager.page.locator(`[data-open-cell='${week}']`).innerText(),
      /08:00–16:00/,
    );
  },
);

await step("a payroll lock older than six months stays available to reopen", async () => {
  const month = `${Number(cphDate().slice(0, 4)) - 1}-01`;
  const response = await adminStaffPost("lock", { op: "lock", month, confirm: "on" });
  assert.match(response.headers().location ?? "", /gemt=laast/);
  await manager.page.goto(`${base}/admin/medarbejdere?vis=eksport`);
  const row = manager.page.locator(`[data-lock-month='${month}']`);
  assert.equal(await row.getAttribute("data-locked"), "yes");
  await row.locator("summary").click();
  await row.locator("input[name=reason]").fill("Historisk rettelse efter aftale");
  await row.locator("button[value=unlock]").click();
  await manager.page.waitForURL(/gemt=aabnet/);
  assert.equal(new URL(manager.page.url()).searchParams.get("maaned"), month);
  assert.equal(
    await manager.page.locator(`[data-lock-month='${month}'][data-locked=yes]`).count(),
    0,
  );
});

await step(
  "sending an open month keeps locked drafts and the locked live plan intact",
  async () => {
    const month = plusDays(`${cphDate().slice(0, 7)}-01`, -1).slice(0, 7);
    const lockedDay = `${month}-15`;
    const openDay = plusDays(mondayOf(cphDate()), 21);
    const person = await createEmployee("Lars Lås", "37", `${month}-01`);
    const id = person.url.split("/").pop();
    const shift = (date, start, end) =>
      adminStaffPost("shift", {
        op: "set",
        id,
        date,
        start,
        end,
        break: "0",
      });
    await shift(lockedDay, "08:00", "12:00");
    await adminStaffPost("shift", { op: "publish", date: lockedDay });
    await shift(lockedDay, "10:00", "14:00");
    await shift(openDay, "09:00", "13:00");
    const lockedResponse = await adminStaffPost("lock", { op: "lock", month, confirm: "on" });
    assert.match(lockedResponse.headers().location ?? "", /gemt=laast/, "the month locks");
    const published = await adminStaffPost("shift", { op: "publish", date: openDay });
    assert.equal(new URL(published.headers().location, base).searchParams.get("antal"), "1");
    const phone = await context();
    try {
      await signIn(phone.page, person);
      const data = async () =>
        (await phone.page.request.get(`${base}/api/medarbejder/data`)).json();
      let own = await data();
      assert.equal(own.shifts.find((item) => item.date === lockedDay).start, "08:00");
      assert.equal(own.shifts.find((item) => item.date === openDay).start, "09:00");
      await manager.page.goto(`${base}/admin/medarbejdere?vis=vagtplan&uge=${mondayOf(openDay)}`);
      assert.equal(
        await manager.page.getAttribute("[data-plan-pending]", "data-plan-pending"),
        "1",
      );
      assert.equal(
        await manager.page.locator("[data-publish]").isDisabled(),
        true,
        "the only remaining draft is blocked by payroll approval",
      );
      const blocked = manager.page.locator(`[data-draft-date='${lockedDay}']`);
      assert.equal(await blocked.getAttribute("data-draft-locked"), "yes");
      await adminStaffPost("lock", { op: "unlock", month, reason: "Ret den ventende vagt" });
      await adminStaffPost("shift", { op: "publish", date: openDay });
      own = await data();
      assert.equal(
        own.shifts.find((item) => item.date === lockedDay).start,
        "10:00",
        "reopening the month lets the retained draft be sent",
      );
    } finally {
      await phone.ctx.close();
    }
  },
);

await step("two managers sending the same plan claim each draft once", async () => {
  const person = await createEmployee("Rasmus Ravn", "37");
  const id = person.url.split("/").pop();
  const date = plusDays(mondayOf(cphDate()), 28);
  await adminStaffPost("shift", {
    op: "set",
    id,
    date,
    start: "09:00",
    end: "13:00",
    break: "0",
  });
  const responses = await Promise.all([
    adminStaffPost("shift", { op: "publish", date }),
    adminStaffPost("shift", { op: "publish", date }),
  ]);
  const notified = responses.map((response) => {
    const location = new URL(response.headers().location, base);
    assert.equal(location.searchParams.get("gemt"), "sendt");
    return Number(location.searchParams.get("antal"));
  });
  assert.deepEqual(notified.sort(), [0, 1], "one send claims the change and one finds no change");
  const phone = await context();
  try {
    await signIn(phone.page, person);
    const data = await (await phone.page.request.get(`${base}/api/medarbejder/data`)).json();
    assert.equal(data.shifts.filter((shift) => shift.date === date).length, 1);
  } finally {
    await phone.ctx.close();
  }
});

await step(
  "what staff apps have: an invitation, an emergency contact, Danish leave, who read the news, staffing, notice and reminders",
  async () => {
    /* The invitation (11 December 2026): ticked by default, the email says
       where the clock is, the number and a code, and the code lets the new
       employee choose their own PIN on the login screen. */
    if (!mailPort) return;
    const before = mails.length;
    await manager.page.goto(base + "/admin/medarbejdere/ny");
    await manager.page.fill("#staff-name", "Vera Lind");
    await manager.page.fill("#staff-hours", "30");
    await manager.page.fill("#staff-started", "2026-11-02");
    await manager.page.fill("#staff-email", "vera.lind@example.invalid");
    await manager.page.fill("#staff-emergency-name", "Bo Lind");
    await manager.page.fill("#staff-emergency-phone", "20 30 40 50");
    assert.equal(await manager.page.isChecked("input[name=invite]"), true, "ticked by default");
    await manager.page.click("button:has-text('Opret medarbejder')");
    await manager.page.waitForURL(/gemt=invitation/);
    const veraId = manager.page.url().split("?")[0].split("/").pop();
    const number = (await manager.page.locator("header").first().innerText()).match(
      /Nr\. (\d+)/,
    )[1];
    const mail = await mailTo("vera.lind@example.invalid", before);
    assert.match(mail.subject, /Velkommen/);
    assert.match(mail.text, new RegExp(`dit nummer ${number}`));
    assert.match(mail.text, /gælder i 7 dage/);
    const code = mail.text.match(/koden (\d{6})/)?.[1];
    assert.ok(code, "the invitation carries a code");
    assert.ok(!mail.subject.includes(code), "the code is not in the subject");

    const vera = await context();
    await vera.page.goto(base + "/medarbejder");
    await vera.page.click("[data-pin-invite]");
    await vera.page.waitForSelector("#invite-number");
    await noOverflow(vera.page, "the invitation's code screen at 390px");
    await vera.page.fill("#invite-number", number);
    await vera.page.fill("#forgot-code", code);
    await vera.page.fill("#forgot-pin", "731946");
    await vera.page.fill("#forgot-repeat", "731946");
    await vera.page.click("[data-pin-forgot-save]");
    await vera.page.waitForSelector("[data-staff-state]");

    /* The emergency contact is hers to read under Mig, the manager's to set. */
    await vera.page.click("[data-menu-open]");
    await vera.page.click("[data-menu-item=mig]");
    assert.match(
      await vera.page.locator("[data-profile-row=emergency]").innerText(),
      /Bo Lind, 20 30 40 50/,
    );
    await vera.page.keyboard.press("Escape").catch(() => {});

    /* A Danish kind of leave: a care day is asked for like any other. */
    /* Five weeks ahead, never in the week three weeks ahead that the
       staffing check below plans for: both were 21 days ahead, and on a
       Monday they were the same day (14 December 2026). */
    const careDay = cphDate(35);
    const care = await postJson(vera.page, "/api/medarbejder/absence", {
      kind: "omsorgsdag",
      from: careDay,
      to: careDay,
    });
    assert.equal(care.status, 200, "a care day is a kind the clock takes");

    /* Who has read the news: one more once Vera opens it. */
    const title = `Påmindelser fra i dag ${Date.now()}`;
    await manager.page.request.post(`${base}/api/admin/medarbejdere/news`, {
      form: { op: "post", title, body: "Stempeluret minder nu selv om vagter og udstempling." },
      maxRedirects: 0,
    });
    const readers = async () => {
      await manager.page.goto(`${base}/admin/medarbejdere?vis=beskeder`);
      const text = await manager.page
        .locator("[data-news-item]", { hasText: title })
        .locator("[data-news-readers]")
        .innerText();
      /* "Ikke læst endnu af nogen" when nobody has (14 December 2026). */
      const match = text.match(/Læst af (\d+) af/);
      return match ? Number(match[1]) : 0;
    };
    const unreadBefore = await readers();
    await vera.page.reload();
    await openTab(vera.page, "beskeder");
    await vera.page.click("[data-segment=news]");
    await vera.page.locator("[data-news-item]", { hasText: title }).waitFor();
    await vera.page.waitForTimeout(500);
    assert.equal(await readers(), unreadBefore + 1, "Vera is counted once she has read it");

    /* Staffing: a department that needs more than it has says so under the day. */
    await manager.page.goto(`${base}/admin/medarbejdere?vis=afdelinger`);
    /* On a phone each of the seven boxes is about 40px wide: the number
       has to fit in it (it did not, under the panel's 12px padding). */
    await manager.page.setViewportSize({ width: 390, height: 844 });
    const room = await manager.page
      .locator('[data-department-staffing] input[name$="_1"]')
      .first()
      .evaluate((input) => {
        const style = getComputedStyle(input);
        return input.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
      });
    assert.ok(room >= 18, `a staffing box leaves ${room}px for its number on a phone`);
    await manager.page.setViewportSize({ width: 1440, height: 1000 });
    const staffing = manager.page.locator("[data-department-staffing]").first();
    const department = await staffing.getAttribute("data-department-staffing");
    /* One save for every department since 14 December 2026. */
    await staffing.locator('input[name$="_1"]').fill("40");
    await manager.page.locator("button[value=staffing_a]").click();
    await manager.page.waitForURL(/gemt=bemanding/);
    const departmentId = await manager.page
      .locator(`[data-department='${department}'] input[name=department]`)
      .first()
      .getAttribute("value");
    const monday = mondayOf(cphDate(7));
    await manager.page.goto(
      `${base}/admin/medarbejdere?vis=vagtplan&uge=${monday}&afdeling=${departmentId}`,
    );
    assert.match(await manager.page.locator(`[data-plan-total='${monday}']`).innerText(), /af 40/);
    await manager.page.locator(`[data-plan-short='${monday}']`).waitFor();

    /* The notice period: a change closer than it is pointed out before sending. */
    await manager.page.goto(`${base}/admin/medarbejdere?vis=stempelure`);
    assert.equal(
      await manager.page.getAttribute("[data-reminder-last-run]", "data-reminder-last-run"),
      "never",
      "a sweep that has never run is said in amber",
    );
    await manager.page.selectOption("#plan-notice", "28");
    await manager.page.click("[data-reminder-settings] button:has-text('Gem påmindelserne')");
    await manager.page.waitForURL(/gemt=paamindelser/);
    const soon = cphDate(3);
    await manager.page.request.post(`${base}/api/admin/medarbejdere/shift`, {
      form: { op: "set", id: veraId, date: soon, start: "09:00", end: "15:00", break: "30" },
      maxRedirects: 0,
    });
    await manager.page.goto(`${base}/admin/medarbejdere?vis=vagtplan&uge=${mondayOf(soon)}`);
    assert.match(
      await manager.page.locator("[data-short-notice]").innerText(),
      /inden for varslet på 28 dage/,
    );
    await manager.page.request.post(`${base}/api/admin/medarbejdere/shift`, {
      form: { op: "discard" },
      maxRedirects: 0,
    });

    /* A forgotten clock-out: in thirteen hours ago, and the sweep reminds her
       once; it answers the same empty 204 whatever it did. */
    const ago = new Date(Date.now() - 13 * 3_600_000);
    const date = ago.toLocaleDateString("sv-SE", { timeZone: "Europe/Copenhagen" });
    const time = ago
      .toLocaleTimeString("sv-SE", {
        timeZone: "Europe/Copenhagen",
        hour: "2-digit",
        minute: "2-digit",
      })
      .slice(0, 5);
    const entry = await manager.page.request.post(`${base}/api/admin/medarbejdere/entry`, {
      form: { op: "add", id: veraId, kind: "in", date, time, reason: "Glemte at stemple ind" },
      maxRedirects: 0,
    });
    if (/fejl=/.test(entry.headers().location ?? "")) {
      console.log(
        `verify: time clock: the forgotten clock-out check needs an open month 13 hours back (${entry.headers().location}); skipped`,
      );
    } else {
      const sweep = await manager.page.request.get(`${base}/api/cron/staff`);
      assert.equal(sweep.status(), 204);
      assert.equal(await sweep.text(), "", "the sweep says nothing");
      const data = await (await vera.page.request.get(`${base}/api/medarbejder/data`)).json();
      assert.ok(
        data.reminders.some((item) => item.kind === "not_out"),
        "the forgotten clock-out was reminded",
      );
      assert.equal((await manager.page.request.get(`${base}/api/cron/staff`)).status(), 204);
      await manager.page.goto(`${base}/admin/medarbejdere?vis=stempelure`);
      assert.match(await manager.page.innerText("[data-reminder-last-run]"), /Senest kørt/);
      assert.equal(
        await manager.page.getAttribute("[data-reminder-last-run]", "data-reminder-last-run"),
        "ok",
      );
    }

    /* Someone on approved leave that day is planned but not there: the
       staffing count leaves them out (11 December 2026). Three weeks ahead,
       clear of the checks above. */
    const later = mondayOf(cphDate(21));
    const people = async () =>
      Number(
        (await manager.page.locator(`[data-plan-total='${later}']`).innerText()).match(
          /(\d+) (?:af|person)/,
        )[1],
      );
    await manager.page.goto(`${base}/admin/medarbejdere?vis=vagtplan&uge=${later}`);
    const without = await people();
    await manager.page.request.post(`${base}/api/admin/medarbejdere/shift`, {
      form: { op: "set", id: veraId, date: later, start: "08:00", end: "16:00", break: "30" },
      maxRedirects: 0,
    });
    await manager.page.goto(`${base}/admin/medarbejdere?vis=vagtplan&uge=${later}`);
    assert.equal(await people(), without + 1, "a planned shift counts");
    const leave = await manager.page.request.post(`${base}/api/admin/medarbejdere/absence`, {
      form: { op: "add", id: veraId, kind: "ferie", from: later, to: later },
      maxRedirects: 0,
    });
    assert.match(
      leave.headers().location ?? "",
      /gemt=fravaer/,
      `the leave is registered: ${leave.status()} ${leave.headers().location ?? ""}`,
    );
    await manager.page.goto(`${base}/admin/medarbejdere?vis=vagtplan&uge=${later}`);
    assert.equal(await people(), without, "a planned shift on approved leave does not");
    await manager.page.request.post(`${base}/api/admin/medarbejdere/shift`, {
      form: { op: "discard" },
      maxRedirects: 0,
    });
    await vera.ctx.close();
  },
);

/*
 * The staff section in English and in Persian (18 December 2026, the owner:
 * Danish, English and Persian, Persian right to left). Every view, an
 * employee's page and the new-employee form, on a phone and a desktop, in
 * both: the frame says the language and the direction, no Danish sentence of
 * the tables is left on the page (a key the translator could not find shows
 * Danish), Persian is there, nothing sticks out sideways, and axe reads the
 * Persian views on a phone. The switch itself is pressed once. With
 * PANEL_SHOTS set, each screen is also photographed there for a look.
 */
await step("the staff section reads in English and in Persian, right to left", async () => {
  const load = async (path) => import(new URL(`../../${path}`, import.meta.url).href);
  const tables = await Promise.all(
    ["common", "overview", "employee", "forms", "planner", "chrome", "accounts"].map((name) =>
      load(`lib/panel-i18n/${name}.ts`).then((module) => Object.values(module)[0]),
    ),
  );
  /* Danish sentences to look for, leaving out one the language writes the
     same ("Send invitation" is English too). */
  const danishFor = (lang) => [
    ...new Set(
      tables
        .flatMap((table) => Object.entries(table))
        .filter(([key, value]) => value[lang === "en" ? 0 : 1] !== key.split("|")[0])
        .map(([key]) => key.split("|")[0])
        .filter((key) => !key.includes("{") && key.includes(" ") && key.length >= 14),
    ),
  ];
  const danish = { en: danishFor("en"), fa: danishFor("fa") };
  const axeSource = readFileSync(createRequire(import.meta.url).resolve("axe-core"), "utf8");
  /* The cookie as the switch sets it, on /admin: one on / as well would be
     sent beside it and could win. */
  const panelLang = (value) => ({
    name: "kestro_panel_lang",
    value,
    domain: new URL(base).hostname,
    path: "/admin",
  });
  const shots = process.env.PANEL_SHOTS;
  if (shots) mkdirSync(shots, { recursive: true });
  const person = await createEmployee("Lea Sprog", "37");
  const views = ["personale", "vagtplan", "fravaer", "beskeder", "ledere", "afdelinger", "stempelure", "eksport"];
  const paths = [
    ...views.map((view) => `/admin/medarbejdere?vis=${view}`),
    new URL(person.url).pathname,
    "/admin/medarbejdere/ny",
    /* The section's notice ("Opret din egen konto") leads here, and it
       answered in Danish until 19 December 2026. */
    "/admin/konti",
    /* The frame's search box opens this, with what it found. */
    "/admin/soeg?q=Sprog",
  ];
  for (const viewport of [
    { width: 390, height: 844 },
    { width: 1440, height: 1000 },
  ]) {
    const { ctx, page } = await context(viewport, true);
    try {
      for (const lang of ["fa", "en"]) {
        await ctx.addCookies([panelLang(lang)]);
        for (const path of paths) {
          const label = `${lang} ${path} at ${viewport.width}`;
          await page.goto(base + path);
          const frame = page.locator("[data-panel-lang]").first();
          /* Shown, not only sent: the page streams into a hidden copy first,
             behind the layout's loading shape. */
          await frame.waitFor({ state: "visible" });
          await page.waitForLoadState("networkidle");
          assert.equal(await frame.getAttribute("data-panel-lang"), lang, label);
          assert.equal(await frame.getAttribute("lang"), lang, label);
          assert.equal(await frame.getAttribute("dir"), lang === "fa" ? "rtl" : "ltr", label);
          /* The whole screen, the panel's frame included: in the staff
             section the sidebar, the phone's bar and the notices follow the
             language too, and in Persian the shell turns right to left. */
          const shell = page.locator("[data-frame-lang]");
          assert.equal(await shell.getAttribute("data-frame-lang"), lang, `${label}: frame`);
          assert.equal(await shell.getAttribute("dir"), lang === "fa" ? "rtl" : "ltr", `${label}: frame`);
          assert.equal(
            await page.evaluate(() => document.documentElement.dir),
            lang === "fa" ? "rtl" : "ltr",
            `${label}: document`,
          );
          const text = await shell.innerText();
          const left = danish[lang].filter((key) => text.includes(key));
          assert.deepEqual(left, [], `${label}: Danish left on the page`);
          const nav = await page.locator("aside").innerText();
          for (const word of lang === "fa" ? ["کارکنان", "صندوق پیام‌ها"] : ["Staff", "Inbox"])
            assert.ok(nav.includes(word), `${label}: the sidebar says ${word}`);
          if (lang === "fa")
            assert.ok(
              (await page.locator("[data-shared-notice]").count()) === 0 ||
                /[\u0600-\u06FF]/.test(await page.locator("[data-shared-notice]").innerText()),
              `${label}: the notice in Persian`,
            );
          if (lang === "fa") assert.ok(/[\u0600-\u06FF]{3}/.test(text), `${label}: no Persian`);
          await noOverflow(page, label);
          /* The open view's tab is on the screen, not scrolled off the
             phone's row of tabs. */
          if (path.includes("?vis=")) {
            const box = await page.locator('[data-panel-lang] nav a[aria-current="page"]').first().boundingBox();
            assert.ok(box && box.x >= 0 && box.x + box.width <= viewport.width, `${label}: the open tab is in sight`);
          }
          if (lang === "fa" && viewport.width === 390) {
            await page.addScriptTag({ content: axeSource });
            const found = await page.evaluate(async () =>
              (
                await window.axe.run(document, {
                  runOnly: ["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"],
                })
              ).violations.flatMap((violation) =>
                violation.nodes.map((node) => `${violation.id}: ${node.html.slice(0, 120)}`),
              ),
            );
            assert.deepEqual(found, [], `${label}: ${found.join(" | ")}`);
          }
          if (shots) {
            const name = path.replace(/^\/admin\/medarbejdere/, "").replace(/[^a-z0-9]+/gi, "-") || "start";
            await page.screenshot({
              path: join(shots, `${lang}-${viewport.width}-${name.replace(/^-|-$/g, "") || "start"}.png`),
              fullPage: true,
            });
          }
        }
      }
      /* Outside the section the panel stays Danish and left to right,
         whatever the section's language. */
      await ctx.addCookies([panelLang("fa")]);
      await page.goto(base + "/admin/beskeder", { waitUntil: "networkidle" });
      assert.equal(await page.locator("[data-frame-lang]").getAttribute("data-frame-lang"), "da");
      assert.equal(await page.locator("[data-frame-lang]").getAttribute("dir"), "ltr");
      assert.equal(await page.evaluate(() => document.documentElement.dir), "ltr");
      assert.ok((await page.locator("aside").innerText()).includes("Medarbejdere"));
      /* The switch: Danish, then English, by pressing it, from no choice
         at all, as a manager meets it. The cookie set above is cleared
         first: the switch writes its own, and two of one name would both
         be sent. */
      await ctx.clearCookies({ name: "kestro_panel_lang" });
      await page.goto(base + "/admin/medarbejdere", { waitUntil: "networkidle" });
      await page.waitForSelector("[data-panel-lang=da]");
      /* Pressed once the switch answers (it marks itself ready when the
         page has hydrated): a press before that does nothing. */
      const choose = async (name, lang) => {
        await page.waitForSelector("[data-panel-switch][data-ready]");
        await page.getByRole("button", { name }).click();
        await page.waitForSelector(`[data-panel-lang=${lang}]`, { state: "visible" });
      };
      await choose("English", "en");
      assert.ok(await page.getByRole("heading", { level: 1, name: "Staff" }).isVisible());
      await choose("Dansk", "da");
    } finally {
      await ctx.close();
    }
  }
});

/*
 * The sign-in in the panel's language (19 December 2026, the owner: making
 * a new account in Persian ran into Danish screens). Signed out, with the
 * language set to Persian, the sign-in is Persian and right to left from
 * the document down, carries the switch, and leaves no Danish sentence.
 */
await step("the sign-in reads in Persian, right to left", async () => {
  const { ACCOUNTS } = await import(new URL("../../lib/panel-i18n/accounts.ts", import.meta.url).href);
  const danish = [
    ...new Set(
      Object.entries(ACCOUNTS)
        .filter(([key, value]) => value[1] !== key.split("|")[0])
        .map(([key]) => key.split("|")[0])
        .filter((key) => !key.includes("{") && key.includes(" ") && key.length >= 14),
    ),
  ];
  const axeSource = readFileSync(createRequire(import.meta.url).resolve("axe-core"), "utf8");
  const { ctx, page } = await context({ width: 390, height: 844 });
  try {
    await ctx.addCookies([
      { name: "kestro_panel_lang", value: "fa", domain: new URL(base).hostname, path: "/admin" },
    ]);
    await page.goto(base + "/admin", { waitUntil: "networkidle" });
    assert.equal(await page.evaluate(() => document.documentElement.lang), "fa");
    assert.equal(await page.evaluate(() => document.documentElement.dir), "rtl");
    assert.equal(await page.locator("[data-login-lang]").getAttribute("dir"), "rtl");
    assert.ok(await page.locator("[data-panel-switch]").isVisible(), "the language switch is on the sign-in");
    await page.evaluate(() => document.querySelectorAll("details").forEach((d) => (d.open = true)));
    const text = await page.innerText("body");
    const left = danish.filter((sentence) => text.includes(sentence));
    assert.deepEqual(left, [], `the sign-in: Danish left on the screen`);
    assert.ok(/[\u0600-\u06FF]{3}/.test(text), "the sign-in: no Persian");
    await noOverflow(page, "the sign-in in Persian");
    await page.addScriptTag({ content: axeSource });
    const found = await page.evaluate(async () =>
      (
        await window.axe.run(document, { runOnly: ["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"] })
      ).violations.flatMap((violation) =>
        violation.nodes.map((node) => `${violation.id}: ${node.html.slice(0, 120)}`),
      ),
    );
    assert.deepEqual(found, [], found.join(" | "));
    /* No wrong password is tried here: it would count against this
       address's limit, which accounts.mjs measures on this server later. */
  } finally {
    await ctx.close();
  }
});

/*
 * The clock in Persian (18 December 2026, the owner: the staff section in
 * Persian "even for the employees"). With the language set to Persian the
 * sign-in, every tab, segment and menu screen and the tablet read right to
 * left in Persian: the document says fa and rtl, no Danish or English
 * sentence of the clock's own is left on the screen, nothing sticks out at
 * 390px, and axe finds nothing.
 */
await step("the time clock reads in Persian, right to left", async () => {
  const { register } = await import("node:module");
  register(
    `data:text/javascript,${encodeURIComponent(
      "export async function resolve(specifier, context, next) {" +
        "try { return await next(specifier, context); } catch (error) {" +
        "if (specifier.startsWith('.') && !/\\.[cm]?[jt]s$/.test(specifier)) return next(specifier + '.ts', context);" +
        "throw error; } }",
    )}`,
  );
  const { STAFF_COPY } = await import(new URL("../../lib/staff-copy.ts", import.meta.url).href);
  const sentences = (value) =>
    typeof value === "string"
      ? [value]
      : value && typeof value === "object"
        ? Object.values(value).flatMap(sentences)
        : [];
  const foreign = [
    ...new Set(
      [...sentences(STAFF_COPY.da), ...sentences(STAFF_COPY.en)].filter(
        (text) => !text.includes("{") && text.includes(" ") && text.length >= 14,
      ),
    ),
  ];
  const axeSource = readFileSync(createRequire(import.meta.url).resolve("axe-core"), "utf8");
  const shots = process.env.CLOCK_SHOTS;
  if (shots) mkdirSync(shots, { recursive: true });
  const check = async (page, label) => {
    await page.waitForLoadState("networkidle");
    assert.equal(await page.evaluate(() => document.documentElement.lang), "fa", label);
    assert.equal(await page.evaluate(() => document.documentElement.dir), "rtl", label);
    /* The tab's name too (19 December 2026: it read "Kestro stempelur"). */
    await page.waitForFunction(() => document.title.length > 0);
    assert.ok(/[\u0600-\u06FF]/.test(await page.title()), `${label}: the title in Persian`);
    const text = await page.innerText("body");
    const left = foreign.filter((sentence) => text.includes(sentence));
    assert.deepEqual(left, [], `${label}: Danish or English left on the screen`);
    assert.ok(/[\u0600-\u06FF]{3}/.test(text), `${label}: no Persian`);
    await noOverflow(page, label);
    /* Measured at rest, as the contrast step does: a segment fading in after
       a tap is a transition, not the colour it settles on. */
    await page.waitForFunction(() =>
      document
        .getAnimations()
        .every(
          (animation) =>
            animation.playState !== "running" ||
            animation.effect?.getTiming().iterations === Infinity,
        ),
    );
    await page.addScriptTag({ content: axeSource });
    const found = await page.evaluate(async () =>
      (
        await window.axe.run(document, { runOnly: ["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"] })
      ).violations.flatMap((violation) =>
        violation.nodes.map((node) => `${violation.id}: ${node.html.slice(0, 120)}`),
      ),
    );
    assert.deepEqual(found, [], `${label}: ${found.join(" | ")}`);
    if (shots)
      await page.screenshot({ path: join(shots, `${label.replace(/[^a-z0-9]+/gi, "-")}.png`), fullPage: true });
  };
  const persian = {
    name: "kestro_staff_lang",
    value: "fa",
    domain: new URL(base).hostname,
    path: "/medarbejder",
  };
  const sara = await createEmployee("Sara Nur", "37");
  const phone = await context();
  try {
    await phone.ctx.addCookies([persian]);
    await phone.page.goto(base + "/medarbejder");
    await check(phone.page, "sign-in");
    await phone.page.goto(base + "/medarbejder/terminal");
    await check(phone.page, "tablet not set up");
    /* The number and the PIN as a Persian keyboard types them (19 December
       2026: «۱۲۵» read as neither a number nor a username until then). */
    const persianDigits = (text) => text.replace(/[0-9]/g, (digit) => "۰۱۲۳۴۵۶۷۸۹"[digit]);
    await phone.page.goto(base + "/medarbejder");
    await phone.page.fill("#staff-number", persianDigits(sara.number));
    await phone.page.fill("#staff-pin", persianDigits(sara.pin));
    await phone.page.click("main button[type=submit]");
    await phone.page.waitForSelector("[data-staff-state]");
    await check(phone.page, "stempl");
    for (const tab of ["vagter", "anmod", "beskeder"]) {
      await openTab(phone.page, tab);
      await check(phone.page, tab);
      if (tab !== "vagter") continue;
      for (const segment of ["open", "team"]) {
        await phone.page.click(`[data-segment=${segment}]`);
        await check(phone.page, `vagter ${segment}`);
      }
    }
    for (const item of ["timer", "mig", "kolleger", "mangler", "hjaelp"]) {
      await phone.page.click("[data-menu-open]");
      await phone.page.waitForSelector("[data-staff-menu]");
      if (item === "timer") await check(phone.page, "menu");
      await phone.page.click(`[data-menu-item=${item}]`);
      await phone.page.waitForSelector(`#panel-${item}:not([hidden])`);
      await check(phone.page, item);
    }
    /* The switch takes the clock back to Danish, from the menu. */
    await phone.page.click("[data-menu-open]");
    await phone.page.waitForSelector("[data-staff-lang-switch][data-ready]");
    await phone.page.locator("[data-staff-lang-switch] button[lang=da]").click();
    await phone.page.waitForFunction(() => document.documentElement.lang === "da");
    assert.equal(await phone.page.evaluate(() => document.documentElement.dir), "ltr");
    /* The three buttons are one group, named in the screen's language: the
       menu that holds them opens again after the reload. */
    await phone.page.click("[data-menu-open]");
    await phone.page.waitForSelector("[data-staff-lang-switch][data-ready]");
    assert.equal(
      await phone.page.locator("[data-staff-lang-switch]").first().getAttribute("aria-label"),
      "Sprog",
    );
  } finally {
    await phone.ctx.close();
  }
});

await step("no email the clock sent carries a message's words", async () => {
  if (!mailPort) return;
  assert.ok(mails.length > 0, "the clock's emails reached the receiver");
  for (const mail of mails) {
    assert.ok(!/Hemmeligt|Endnu en besked/.test(mail.text + mail.subject), mail.subject);
  }
});

await browser.close();
if (mailPort) await new Promise((resolve) => mailServer.close(resolve));
if (failures.length) {
  console.error(`verify: time clock: ${failures.length} failed`);
  process.exit(1);
}
console.log("verify: all time clock checks passed (local Postgres, no real data)");
