import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { isAbsolute, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

/* The top of /saelg-til-os as the owner rebuilt it on the morning of 11
   December 2026: the heading, the lead and one action beside one picture of
   the equipment, then the four steps of a sale, numbered, on one row from
   1024px. What is checked is what a reader relies on: one h1, a described
   picture that loads, the steps in the sale's order, the action early, and
   nothing off the screen. */
const LANGUAGES = [
  {
    code: "da",
    path: "/saelg-til-os",
    /* The owner's wording of 30 December 2026. */
    titles: ["Beskriv udstyret", "Tag stilling til buddet", "Aftal afhentning", "Modtag betaling"],
  },
  {
    code: "en",
    path: "/en/sell-to-us",
    titles: [
      "Describe the equipment",
      "Review our assessment",
      "Arrange collection",
      "Payment as agreed",
    ],
  },
];
const SCENARIOS = [
  { name: "320px", width: 320, height: 844 },
  { name: "390px", width: 390, height: 844, capture: true },
  { name: "1024px", width: 1024, height: 768 },
  { name: "1440px", width: 1440, height: 900, capture: true },
  { name: "1920px", width: 1920, height: 1080 },
  { name: "390px-no-js", width: 390, height: 844, javaScriptEnabled: false },
  { name: "1440px-reduced", width: 1440, height: 900, reducedMotion: "reduce" },
  { name: "390px-large-text", width: 390, height: 844, enlarged: true },
];

/** The sell page's header and its four steps, in a real browser. */
export async function verifyBuybackJourney(browser, base, fail) {
  console.log("verify: the sell page's header, its one action and its four steps");
  const origin = new URL(base);
  assert.ok(
    ["127.0.0.1", "localhost", "[::1]"].includes(origin.hostname),
    "sell page verification is local only",
  );
  const directory = process.env.VERIFY_ARTIFACT_DIR && resolve(process.env.VERIFY_ARTIFACT_DIR);
  if (directory) {
    const repository = fileURLToPath(new URL("../../", import.meta.url));
    const fromRepository = relative(repository, directory);
    assert.ok(
      fromRepository.startsWith("..") || isAbsolute(fromRepository),
      "screenshots stay outside the repository",
    );
    await mkdir(directory, { recursive: true });
  }

  for (const language of LANGUAGES) {
    for (const options of SCENARIOS) {
      const name = `${language.code} ${options.name}`;
      const javaScriptEnabled = options.javaScriptEnabled !== false;
      const context = await browser.newContext({
        viewport: { width: options.width, height: options.height },
        hasTouch: options.width < 640,
        javaScriptEnabled,
        reducedMotion: options.reducedMotion || "no-preference",
        locale: language.code === "da" ? "da-DK" : "en-GB",
      });
      context.setDefaultTimeout(15000);
      let closing = false;
      const errors = [];
      const writes = [];
      await context.route("**/*", async (route) => {
        const request = route.request();
        try {
          const url = new URL(request.url());
          if (url.origin !== origin.origin) return await route.abort();
          if (!["GET", "HEAD"].includes(request.method())) {
            if (url.pathname === "/api/track") return await route.fulfill({ status: 204 });
            writes.push(`${request.method()} ${url.pathname}`);
            return await route.abort();
          }
          if (request.isNavigationRequest()) {
            const response = await route.fetch({ maxRedirects: 0 });
            const headers = response.headers();
            // Local HTTP has no TLS endpoint. Preserve every other CSP rule.
            if (headers["content-security-policy"])
              headers["content-security-policy"] = headers["content-security-policy"].replace(
                /(^|;)\s*upgrade-insecure-requests\s*(?=;|$)/g,
                "$1",
              );
            return await route.fulfill({ response, headers });
          }
          return await route.continue();
        } catch (error) {
          if (closing || request.failure()?.errorText === "net::ERR_ABORTED") return;
          throw error;
        }
      });
      const page = await context.newPage();
      page.on("pageerror", (error) => errors.push(error.message));
      try {
        const response = await page.goto(base + language.path, { waitUntil: "networkidle" });
        assert.equal(response?.status(), 200, "the established sell-to-us route responds");
        if (javaScriptEnabled) {
          await page.evaluate(() => document.fonts.ready);
          const necessary = page.getByRole("button", {
            name: /^(Kun nødvendige|Necessary only)$/,
          });
          if (await necessary.isVisible()) await necessary.click();
        }

        const header = page.locator("[data-buyback-journey]");
        const journey = page.locator("[data-sell-journey]");
        const steps = journey.locator("[data-journey-step]");
        assert.equal(await header.count(), 1, "one sell page header");
        assert.equal(await header.locator("h1").count(), 1, "the header carries the one h1");
        assert.equal(await page.locator("h1").count(), 1, "the page has one h1");
        const picture = header.locator("img");
        assert.equal(await picture.count(), 1, "one picture of the equipment in the header");
        assert.ok(
          ((await picture.getAttribute("alt")) ?? "").trim().length > 20,
          "the picture says what it shows",
        );
        assert.ok(
          await picture.evaluate((image) => image.complete && image.naturalWidth > 0),
          "the picture loads",
        );
        assert.equal(await journey.count(), 1, "one list of steps");
        assert.equal(
          await journey.locator("h2").evaluate((node) => node.id),
          "buyback-process-title",
          "the steps sit under their own h2",
        );
        assert.equal(await steps.count(), 4, "the four steps of a sale");

        // Every step reads in full, in the sale's order.
        for (let index = 0; index < 4; index++) {
          const step = steps.nth(index);
          assert.ok(await step.isVisible(), "every step is visible");
          assert.equal(
            (await step.locator("h3").innerText()).trim(),
            language.titles[index],
            "the steps keep the sale's order and titles",
          );
          /* Plain 1 to 4 since round 23 (23 December 2026): "01" was the
             generated page's zero-padded counter. */
          assert.equal(
            (await step.locator("[aria-hidden='true']").first().innerText()).trim(),
            String(index + 1),
            "each step carries its number, hidden from screen readers",
          );
          assert.ok(
            (await step.locator("p").last().innerText()).trim().length > 20,
            "every step keeps its sentence",
          );
        }

        // One row from 1024px, two from 640px, one column on a phone.
        const tops = await steps.evaluateAll((items) =>
          items.map((item) => Math.round(item.getBoundingClientRect().top)),
        );
        if (options.width >= 1024 && !options.enlarged)
          assert.ok(
            tops.every((top) => top === tops[0]),
            "the four steps stand on one row from 1024px",
          );
        else if (options.width >= 640 && !options.enlarged)
          assert.ok(
            tops[0] === tops[1] && tops[2] === tops[3] && tops[2] > tops[0],
            "the steps stand two by two from 640px",
          );
        else
          assert.ok(
            tops.every((top, index) => index === 0 || top > tops[index - 1]),
            "the steps run down the page on a phone",
          );

        // One action, in the first screen, before the steps.
        const action = header.locator("a[href='#saelg-formular']");
        assert.equal(await action.count(), 1, "one action reaches the enquiry form");
        const actionBox = await action.boundingBox();
        assert.ok(actionBox?.width >= 44 && actionBox?.height >= 44, "the action is easy to tap");
        const firstStep = await steps.first().boundingBox();
        assert.ok(actionBox.y < firstStep.y, "the action comes before the steps");
        if (options.height >= 800 && !options.enlarged)
          assert.ok(
            actionBox.y + actionBox.height < options.height,
            "the action is in the first screen",
          );

        if (options.enlarged) {
          const sizes = () =>
            [
              ...document.querySelectorAll(
                "[data-buyback-journey] h1, [data-sell-journey] h3, [data-sell-journey] li p:last-of-type",
              ),
            ].map((node) => parseFloat(getComputedStyle(node).fontSize));
          const original = await page.evaluate(sizes);
          await page.evaluate(() => {
            document.documentElement.style.fontSize = "200%";
          });
          const enlarged = await page.evaluate(sizes);
          assert.ok(original.length >= 5, "heading and steps have measurable text");
          assert.ok(
            enlarged.every((size, index) => size >= original[index] * 1.9),
            "the header and steps grow with the reader's text size",
          );
        }

        // Nothing spills sideways; every word stays on the screen.
        const geometry = await page.evaluate(() => {
          const within = (node) => {
            const walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
            let text;
            while ((text = walker.nextNode())) {
              const parent = text.parentElement;
              if (!text.textContent.trim() || parent.closest(".sr-only,[aria-hidden='true']"))
                continue;
              if (!parent.getClientRects().length) continue;
              const range = document.createRange();
              range.selectNodeContents(text);
              if (
                [...range.getClientRects()].some(
                  (box) => box.width && (box.left < -2 || box.right > innerWidth + 2),
                )
              )
                return false;
            }
            return true;
          };
          return {
            overflow: document.documentElement.scrollWidth > innerWidth + 1,
            header: within(document.querySelector("[data-buyback-journey]")),
            steps: within(document.querySelector("[data-sell-journey]")),
          };
        });
        // The shared header overflows at 200% text, outside this section;
        // every word of the section itself is still checked.
        if (!options.enlarged)
          assert.equal(geometry.overflow, false, "the page reflows without sideways scrolling");
        assert.ok(geometry.header && geometry.steps, "every word stays inside the screen");

        if (options.reducedMotion === "reduce") {
          const moving = await page.evaluate(
            () =>
              [
                ...document.querySelectorAll("[data-buyback-journey] *, [data-sell-journey] *"),
              ].filter((item) => {
                const css = getComputedStyle(item);
                return css.animationName !== "none" && parseFloat(css.animationDuration) > 0.01;
              }).length,
          );
          assert.equal(moving, 0, "the section does not animate under reduced motion");
        }

        if (directory && options.capture)
          await page.screenshot({
            path: join(directory, `sell-${language.code}-${options.name}.png`),
          });

        await action.click();
        await page.waitForURL((url) => url.hash === "#saelg-formular");
        assert.ok(await page.locator("#saelg-formular").isVisible(), "the enquiry form is there");
        const deadline = Date.now() + 15000;
        for (;;) {
          const placed = await page.evaluate(() => {
            const target = document.querySelector("#saelg-formular");
            const siteHeader = document.querySelector("body > header");
            if (!target || !siteHeader) return false;
            const top = target.getBoundingClientRect().top;
            return top >= siteHeader.getBoundingClientRect().bottom - 2 && top < innerHeight;
          });
          if (placed) break;
          assert.ok(Date.now() < deadline, "the form scrolls into view below the site header");
          await page.waitForTimeout(100);
        }
        if (!javaScriptEnabled)
          assert.ok(
            await page.locator("noscript a[href='mailto:kontakt@kestro.dk']").isVisible(),
            "the no-script contact alternative remains visible",
          );
        assert.deepEqual(writes, [], "reading the page submits nothing");
        assert.deepEqual(errors, [], "the page has no JavaScript errors");
        console.log(`verify: sell page passed: ${name}`);
      } catch (error) {
        if (directory)
          await page
            .screenshot({
              path: join(directory, `sell-${language.code}-${options.name}-failure.png`),
              fullPage: true,
            })
            .catch(() => undefined);
        fail(`sell page ${name}`, error.stack || error.message);
      } finally {
        closing = true;
        await context.unrouteAll({ behavior: "ignoreErrors" });
        await context.close();
      }
    }
  }
}
