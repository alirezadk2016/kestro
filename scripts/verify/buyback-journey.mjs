import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { isAbsolute, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const MEDIA = [
  "/thinkpad-t480-6-cutout.webp",
  "/buyback-journey/offer.webp",
  "/buyback-journey/collection.webp",
  "/buyback-journey/agreement.webp",
];
const LANGUAGES = [
  { code: "da", path: "/saelg-til-os" },
  { code: "en", path: "/en/sell-to-us" },
];
const SCENARIOS = [
  { name: "320px", width: 320, height: 844 },
  { name: "390px-short", width: 390, height: 560 },
  { name: "1440px", width: 1440, height: 900, capture: true },
  { name: "1920px", width: 1920, height: 1080 },
  { name: "390px-no-js", width: 390, height: 844, javaScriptEnabled: false },
  { name: "1440px-reduced", width: 1440, height: 900, reducedMotion: "reduce" },
  { name: "390px-large-text", width: 390, height: 844, enlarged: true },
];

/** The seller can read every step, change it natively and reach the enquiry.
 * This is a local-only browsing test: it never sends a contact enquiry. */
export async function verifyBuybackJourney(browser, base, fail) {
  console.log("verify: native buyback picture journey and enquiry access");
  const origin = new URL(base);
  assert.ok(
    ["127.0.0.1", "localhost", "[::1]"].includes(origin.hostname),
    "buyback regression verification is local only",
  );
  const directory = process.env.VERIFY_ARTIFACT_DIR && resolve(process.env.VERIFY_ARTIFACT_DIR);
  if (directory) {
    const repository = fileURLToPath(new URL("../../", import.meta.url));
    const fromRepository = relative(repository, directory);
    assert.ok(
      fromRepository.startsWith("..") || isAbsolute(fromRepository),
      "buyback screenshots stay outside the repository",
    );
    await mkdir(directory, { recursive: true });
  }

  // An optimizer response must finish even if an assertion closes its visitor.
  const images = await browser.newContext();
  const pending = new Set();
  try {
    for (const language of LANGUAGES) {
      for (const options of SCENARIOS) {
        const name = `${language.code} ${options.name}`;
        const javaScriptEnabled = options.javaScriptEnabled !== false;
        const context = await browser.newContext({
          viewport: { width: options.width, height: options.height },
          javaScriptEnabled,
          reducedMotion: options.reducedMotion || "no-preference",
          locale: language.code === "da" ? "da-DK" : "en-GB",
        });
        context.setDefaultTimeout(15000);
        context.setDefaultNavigationTimeout(30000);
        let closing = false;
        const pageErrors = [];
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
            if (url.pathname === "/_next/image") {
              const fetch = images.request.get(request.url(), {
                maxRedirects: 0,
                headers: await request.allHeaders(),
              });
              pending.add(fetch);
              let response;
              try {
                response = await fetch;
              } finally {
                pending.delete(fetch);
              }
              return await route.fulfill({ response });
            }
            if (request.isNavigationRequest() || request.headers().rsc === "1") {
              const response = await route.fetch({ maxRedirects: 0 });
              const headers = response.headers();
              // Preserve the production policy except for loopback HTTPS upgrade.
              if (request.isNavigationRequest() && headers["content-security-policy"])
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
        page.on("pageerror", (error) => pageErrors.push(error.message));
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
          const journey = page.locator("[data-buyback-journey]");
          assert.equal(await journey.count(), 1, "the seller has one picture journey");
          if (options.enlarged) {
            const fontSizes = () =>
              [
                ...document.querySelectorAll(
                  "[data-buyback-journey] h1, [data-buyback-label='0'] > span:not([aria-hidden]), [data-buyback-copy='0'] > p",
                ),
              ].map((node) => parseFloat(getComputedStyle(node).fontSize));
            const original = await page.evaluate(fontSizes);
            await page.evaluate(() => {
              document.documentElement.style.fontSize = "200%";
            });
            const enlarged = await page.evaluate(fontSizes);
            assert.equal(
              original.length,
              3,
              "heading, step caption and explanation have measurable text",
            );
            assert.ok(
              enlarged.every((size, index) => size >= original[index] * 1.9),
              "actual journey text grows with the 200% text preference",
            );
          }
          const choices = journey.locator("input[data-buyback-choice]");
          assert.equal(await choices.count(), 4, "the journey exposes its four steps");
          assert.equal(
            await journey.locator("[data-buyback-copy] h3").count(),
            4,
            "all four explanations are in the server HTML",
          );
          assert.equal(
            await journey.locator("[data-buyback-panel]").count(),
            4,
            "all four stage pictures are present",
          );
          assert.ok(await choices.first().isChecked(), "the first step is selected on arrival");
          assert.equal(
            await journey.locator("canvas").count(),
            0,
            "the journey does not require a renderer",
          );

          async function checkSelection(index) {
            for (let candidate = 0; candidate < 4; candidate++) {
              await journey
                .locator(`[data-buyback-panel='${candidate}']`)
                .waitFor({ state: candidate === index ? "visible" : "hidden" });
              await journey
                .locator(`[data-buyback-copy='${candidate}']`)
                .waitFor({ state: candidate === index ? "visible" : "hidden" });
              assert.equal(
                await choices.nth(candidate).isChecked(),
                candidate === index,
                "one step is selected",
              );
              assert.equal(
                await journey.locator(`[data-buyback-panel='${candidate}']`).isVisible(),
                candidate === index,
                "the picture follows the chosen step",
              );
              assert.equal(
                await journey.locator(`[data-buyback-copy='${candidate}']`).isVisible(),
                candidate === index,
                "the explanation follows the chosen step",
              );
            }
            const panel = journey.locator(`[data-buyback-panel='${index}']`);
            assert.equal(
              await panel.getAttribute("data-media-kind"),
              index === 0 ? "photo" : "illustration",
              "the real device and conceptual process pictures are labelled honestly",
            );
            const image = panel.locator("img");
            assert.equal(await image.count(), 1, "the selected stage has one clear image");
            // All stage images are eager. In a script-disabled document,
            // Playwright's optional 3D-image stability waiter can stall even
            // though native selection and CSS visibility have settled.
            if (javaScriptEnabled) await image.scrollIntoViewIfNeeded();
            const picture = await image.evaluate(async (node) => {
              await node.decode();
              const url = new URL(node.currentSrc || node.src, location.href);
              const css = getComputedStyle(node);
              return {
                source:
                  url.pathname === "/_next/image" ? url.searchParams.get("url") : url.pathname,
                ready: node.complete && node.naturalWidth > 0,
                fit: css.objectFit,
                alt: node.alt,
              };
            });
            assert.equal(picture.source, MEDIA[index], "each step shows its intended picture");
            assert.ok(
              picture.ready && picture.alt.trim().length > 10,
              "the current picture decodes and has meaningful alternative text",
            );
            assert.equal(picture.fit, "contain", "the complete subject is retained");
            const geometry = await journey.evaluate((node) => {
              const container = node.getBoundingClientRect();
              const visible = [
                ...node.querySelectorAll(
                  "[data-buyback-copy], [data-buyback-panel], [data-buyback-label]",
                ),
              ].filter(
                (item) =>
                  getComputedStyle(item).visibility !== "hidden" &&
                  getComputedStyle(item).display !== "none",
              );
              const walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
              let text;
              let textClipped = false;
              while ((text = walker.nextNode())) {
                const parent = text.parentElement;
                if (!text.textContent.trim() || parent.closest(".sr-only,[aria-hidden='true']"))
                  continue;
                const style = getComputedStyle(parent);
                if (style.visibility === "hidden" || !parent.getClientRects().length) continue;
                const range = document.createRange();
                range.selectNodeContents(text);
                if (
                  [...range.getClientRects()].some(
                    (box) =>
                      box.width &&
                      box.height &&
                      (box.left < -2 ||
                        box.right > innerWidth + 2 ||
                        box.left < container.left - 2 ||
                        box.right > container.right + 2 ||
                        box.bottom > container.bottom + 2),
                  )
                )
                  textClipped = true;
              }
              return {
                overflow: document.documentElement.scrollWidth > innerWidth + 1,
                textClipped,
                clipped: visible.some((item) => {
                  const box = item.getBoundingClientRect();
                  return (
                    box.width === 0 ||
                    box.height === 0 ||
                    box.left < container.left - 2 ||
                    box.right > container.right + 2 ||
                    box.bottom > container.bottom + 2
                  );
                }),
              };
            });
            // The existing shared mobile header's rem-sized action row overflows
            // at 200% root text. It is outside this section's scope. Keep the full
            // document check at every normal size, and inspect every real text
            // rectangle in the requested journey at enlarged size as well.
            if (!options.enlarged)
              assert.equal(
                geometry.overflow,
                false,
                "the page reflows without horizontal scrolling",
              );
            assert.equal(
              geometry.textClipped,
              false,
              "all visible journey text remains readable inside the viewport",
            );
            assert.equal(
              geometry.clipped,
              false,
              "the selected explanation, picture and controls remain inside the section",
            );
          }

          for (let index = 0; index < 4; index++) {
            const label = journey.locator(`[data-buyback-label='${index}']`);
            const box = await label.boundingBox();
            assert.ok(
              box?.width >= 44 && box?.height >= 44,
              "every visible step target is touch-sized",
            );
            assert.equal(
              await label.getAttribute("for"),
              await choices.nth(index).getAttribute("id"),
              "each step label has its native input association",
            );
            await label.click();
            await checkSelection(index);
            if (directory && (options.capture || options.name === "390px-short")) {
              await page.evaluate(() => scrollTo(0, 0));
              await journey.screenshot({
                path: join(
                  directory,
                  `buyback-${language.code}-${options.name}-step-${index + 1}.png`,
                ),
                animations: "disabled",
              });
            }
          }

          await choices.nth(3).focus();
          await page.keyboard.press("ArrowLeft");
          await checkSelection(2);
          await page.keyboard.press("ArrowRight");
          await checkSelection(3);
          await choices.first().focus();
          await page.keyboard.press("Space");
          await checkSelection(0);
          if (language.code === "da" && options.name === "1440px") {
            await page.evaluate(() => scrollTo(0, 0));
            await journey.locator("[data-buyback-label='1']").click();
            const slowed = await journey.evaluate((node) => {
              const active = node
                .getAnimations({ subtree: true })
                .filter(
                  (animation) =>
                    animation.effect?.target?.matches?.("[data-buyback-panel]") &&
                    animation.effect.getKeyframes().some((frame) => "transform" in frame),
                );
              active.forEach((animation) => animation.updatePlaybackRate(0.1));
              return active.length;
            });
            assert.ok(
              slowed > 0,
              "the actual spatial picture transition can be inspected at 10% speed",
            );
            if (directory)
              await page.screenshot({
                path: join(directory, "buyback-da-1440px-motion-10-percent.png"),
              });
            await journey.locator("[data-buyback-label='3']").click();
            await journey.locator("[data-buyback-label='2']").click();
            await journey.evaluate((node) =>
              node
                .getAnimations({ subtree: true })
                .forEach((animation) => animation.updatePlaybackRate(1)),
            );
            await checkSelection(2);
            await journey.locator("[data-buyback-label='0']").click();
            await checkSelection(0);
          }
          if (options.reducedMotion === "reduce") {
            const moving = await journey.evaluate((node) =>
              [...node.querySelectorAll("[data-buyback-panel], [data-buyback-copy]")]
                .filter((item) => {
                  const style = getComputedStyle(item);
                  const seconds = (value) =>
                    value.split(",").some((part) => parseFloat(part) > 0.01);
                  return (
                    seconds(style.transitionDuration) ||
                    (style.animationName !== "none" && seconds(style.animationDuration))
                  );
                })
                .map((item) => item.tagName),
            );
            assert.deepEqual(moving, [], "reduced motion removes nonessential journey movement");
          }
          await page.waitForTimeout(650);
          assert.ok(
            await choices.first().isChecked(),
            "the page does not advance the seller's place automatically",
          );

          const formLink = journey.locator("a[href='#saelg-formular']");
          assert.equal(
            await formLink.count(),
            1,
            "one primary action reaches the real enquiry form",
          );
          await formLink.click();
          // Next's client navigation can finish after the click resolves.
          await page.waitForURL((url) => url.hash === "#saelg-formular");
          assert.equal(
            new URL(page.url()).hash,
            "#saelg-formular",
            "the native enquiry fragment is retained",
          );
          const target = page.locator("#saelg-formular");
          assert.ok(await target.isVisible(), "the actual enquiry heading remains available");
          await page.waitForFunction(
            () => {
              const target = document.querySelector("#saelg-formular");
              const header = document.querySelector("body > header");
              if (!target || !header) return false;
              const top = target.getBoundingClientRect().top;
              return top >= header.getBoundingClientRect().bottom - 2 && top < innerHeight;
            },
            undefined,
            { polling: 100 },
          );
          const position = await target.evaluate((node) => ({
            top: node.getBoundingClientRect().top,
            header: document.querySelector("body > header").getBoundingClientRect().bottom,
            viewport: innerHeight,
          }));
          assert.ok(
            position.top >= position.header - 2 && position.top < position.viewport,
            "the form anchor lands below the sticky header",
          );
          if (!javaScriptEnabled)
            assert.ok(
              await page.locator("noscript a[href='mailto:kontakt@kestro.dk']").isVisible(),
              "the existing no-script contact alternative remains visible",
            );
          assert.deepEqual(writes, [], "exploring steps does not submit an enquiry");
          assert.deepEqual(pageErrors, [], "the journey has no JavaScript errors");
          console.log(`verify: buyback passed: ${name}`);
        } catch (error) {
          fail(`buyback ${name}`, error.stack || error.message);
        } finally {
          closing = true;
          await context.unrouteAll({ behavior: "ignoreErrors" });
          await context.close();
        }
      }
    }
  } finally {
    await Promise.allSettled([...pending]);
    await images.close();
  }
}
