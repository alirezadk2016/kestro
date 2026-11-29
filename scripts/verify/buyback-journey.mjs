import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { isAbsolute, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const PHOTO = "/thinkpad-t480-2-cutout.webp";
const MODEL = "/models/buyback-studio.glb";
const LANGUAGES = [
  { code: "da", path: "/saelg-til-os", labels: ["Udstyr", "Vurdering", "Afhentning", "Betaling"] },
  {
    code: "en",
    path: "/en/sell-to-us",
    labels: ["Equipment", "Assessment", "Collection", "Payment"],
  },
];
const SCENARIOS = [
  { name: "320px", width: 320, height: 844 },
  { name: "390px-short", width: 390, height: 560 },
  { name: "1440px", width: 1440, height: 900, capture: true, lifecycle: true },
  { name: "1920px", width: 1920, height: 1080 },
  { name: "390px-no-js", width: 390, height: 844, javaScriptEnabled: false },
  { name: "1440px-reduced", width: 1440, height: 900, reducedMotion: "reduce" },
  { name: "390px-large-text", width: 390, height: 844, enlarged: true },
  { name: "1440px-save-data", width: 1440, height: 900, saveData: true },
  { name: "1440px-model-unavailable", width: 1440, height: 900, assetFailure: true },
];

function pixelDifference(first, second) {
  assert.equal(first.length, second.length, "pose samples have comparable dimensions");
  let difference = 0;
  for (let i = 0; i < first.length; i++) difference += Math.abs(first[i] - second[i]);
  return difference / (first.length * 255);
}

/** Verify the seller's actual choices, delivered rendering and failure paths.
 * Metadata alone cannot prove that a WebGL scene drew the selected pose. */
export async function verifyBuybackJourney(browser, base, fail) {
  console.log("verify: word-only buyback choices, real 3D poses and photographic fallbacks");
  const origin = new URL(base);
  assert.ok(
    ["127.0.0.1", "localhost", "[::1]"].includes(origin.hostname),
    "buyback verification is local only",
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

  // Finish optimizer requests even when a failed visitor is closed.
  const images = await browser.newContext();
  const pendingImages = new Set();
  try {
    for (const language of LANGUAGES) {
      for (const options of SCENARIOS) {
        const name = `${language.code} ${options.name}`;
        const javaScriptEnabled = options.javaScriptEnabled !== false;
        const staticOnly =
          !javaScriptEnabled || options.reducedMotion === "reduce" || options.saveData;
        const enhanced = !staticOnly && !options.assetFailure;
        const context = await browser.newContext({
          viewport: { width: options.width, height: options.height },
          javaScriptEnabled,
          reducedMotion: options.reducedMotion || "no-preference",
          locale: language.code === "da" ? "da-DK" : "en-GB",
        });
        context.setDefaultTimeout(15000);
        context.setDefaultNavigationTimeout(30000);
        let closing = false;
        const errors = [];
        const writes = [];
        const modelRequests = [];
        await context.addInitScript(
          ({ saveData, recordContexts }) => {
            if (saveData) {
              const connection = navigator.connection || {};
              Object.defineProperty(connection, "saveData", {
                configurable: true,
                get: () => true,
              });
              if (!navigator.connection)
                Object.defineProperty(navigator, "connection", {
                  configurable: true,
                  value: connection,
                });
            }
            if (recordContexts) {
              window.__verifyBuybackWebgl = 0;
              const original = HTMLCanvasElement.prototype.getContext;
              HTMLCanvasElement.prototype.getContext = function (type, ...args) {
                if (/^webgl/.test(type)) window.__verifyBuybackWebgl++;
                return Reflect.apply(original, this, [type, ...args]);
              };
            }
          },
          { saveData: !!options.saveData, recordContexts: !!staticOnly },
        );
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
            if (/\.(glb|gltf)$/i.test(url.pathname)) modelRequests.push(url.pathname);
            if (options.assetFailure && url.pathname === MODEL) return await route.abort();
            if (url.pathname === "/_next/image") {
              const fetch = images.request.get(request.url(), {
                maxRedirects: 0,
                headers: await request.allHeaders(),
              });
              pendingImages.add(fetch);
              let response;
              try {
                response = await fetch;
              } finally {
                pendingImages.delete(fetch);
              }
              return await route.fulfill({ response });
            }
            if (request.isNavigationRequest() || request.headers().rsc === "1") {
              const response = await route.fetch({ maxRedirects: 0 });
              const headers = response.headers();
              // Local HTTP has no TLS endpoint. Preserve the rest of the real CSP.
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
          const journey = page.locator("[data-buyback-journey]");
          const scene = journey.locator("[data-buyback-scene]");
          const renderer = scene.locator("[data-buyback-renderer]");
          const poster = renderer.locator("[data-buyback-poster]");
          const choices = journey.locator("input[data-buyback-choice]");
          assert.equal(await journey.count(), 1, "one seller journey is present");
          assert.equal(await scene.count(), 1, "one coherent equipment scene is present");
          assert.equal(await renderer.count(), 1, "one enhancement owns that scene");
          assert.equal(await choices.count(), 4, "four native choices expose the sale process");
          assert.equal(
            await journey.locator("[data-buyback-copy] h3").count(),
            4,
            "all four explanations remain in server HTML",
          );
          assert.equal(
            await poster.locator("img").count(),
            1,
            "one genuine photograph remains available as the fallback",
          );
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
              "heading, choice and explanation have measurable text",
            );
            assert.ok(
              enlarged.every((size, index) => size >= original[index] * 1.9),
              "the actual journey text grows with the user's text preference",
            );
          }

          async function checkCopy(index) {
            for (let candidate = 0; candidate < 4; candidate++) {
              await journey
                .locator(`[data-buyback-copy='${candidate}']`)
                .waitFor({ state: candidate === index ? "visible" : "hidden" });
              assert.equal(
                await choices.nth(candidate).isChecked(),
                candidate === index,
                "one canonical native choice is selected",
              );
              assert.equal(
                await journey.locator(`[data-buyback-copy='${candidate}']`).isVisible(),
                candidate === index,
                "the readable explanation follows the chosen step",
              );
            }
          }

          async function checkPoster() {
            await poster.waitFor({ state: "visible" });
            await page.waitForFunction(
              () => {
                const node = document.querySelector("[data-buyback-poster]");
                return (
                  node &&
                  Number(getComputedStyle(node).opacity) > 0.95 &&
                  getComputedStyle(node).visibility !== "hidden"
                );
              },
              undefined,
              { polling: 100 },
            );
            const photograph = await poster.locator("img").evaluate(async (node) => {
              await node.decode();
              const url = new URL(node.currentSrc || node.src, location.href);
              return {
                source:
                  url.pathname === "/_next/image" ? url.searchParams.get("url") : url.pathname,
                ready: node.complete && node.naturalWidth > 0,
                fit: getComputedStyle(node).objectFit,
                alt: node.alt,
              };
            });
            assert.equal(
              photograph.source,
              PHOTO,
              "fallbacks use the inspected real equipment photograph",
            );
            assert.ok(
              photograph.ready && photograph.alt.trim().length > 10,
              "the fallback decodes and has meaningful alternative text",
            );
            assert.equal(photograph.fit, "contain", "the complete real equipment remains visible");
          }

          async function readyPose(index) {
            await scene.scrollIntoViewIfNeeded();
            await page.waitForFunction(
              () =>
                ["ready", "fallback"].includes(
                  document.querySelector("[data-buyback-renderer]")?.dataset.buybackRenderer,
                ),
              undefined,
              { timeout: 30000 },
            );
            assert.equal(
              await renderer.getAttribute("data-buyback-renderer"),
              "ready",
              "a normal visitor gets working 3D, not a silently substituted poster",
            );
            await page.waitForFunction(
              (index) => {
                const node = document.querySelector("[data-buyback-renderer]");
                return (
                  node?.dataset.stage === String(index) &&
                  node.dataset.motion === "idle" &&
                  Math.abs(Number(node.dataset.progress) - index) < 0.01 &&
                  Number(node.dataset.frames) > 0 &&
                  Number(node.dataset.meshes) > 0
                );
              },
              index,
              { timeout: 20000, polling: 100 },
            );
            const canvas = renderer.locator("canvas");
            assert.equal(
              await canvas.count(),
              1,
              "one canvas presents the continuous physical model",
            );
            assert.ok(await canvas.isVisible(), "the successful model draw is visible");
            await canvas.evaluate(async (node) => {
              await Promise.all(
                node.getAnimations().map((animation) => animation.finished.catch(() => undefined)),
              );
            });
            return canvas;
          }

          async function samplePose(index) {
            const canvas = await readyPose(index);
            const box = await canvas.boundingBox();
            assert.ok(
              box?.width >= 64 && box?.height >= 64,
              "the model has a useful rendered area",
            );
            const bytes = await canvas.screenshot();
            const { data } = await sharp(bytes)
              .resize(96, 96, { fit: "fill" })
              .removeAlpha()
              .raw()
              .toBuffer({ resolveWithObject: true });
            const background = [0, 1, 2].map(
              (channel) =>
                (data[channel] +
                  data[95 * 3 + channel] +
                  data[95 * 96 * 3 + channel] +
                  data[(96 * 96 - 1) * 3 + channel]) /
                4,
            );
            let foreground = 0;
            for (let pixel = 0; pixel < data.length; pixel += 3)
              if (
                (Math.abs(data[pixel] - background[0]) +
                  Math.abs(data[pixel + 1] - background[1]) +
                  Math.abs(data[pixel + 2] - background[2])) /
                  3 >
                10
              )
                foreground++;
            assert.ok(
              foreground / (96 * 96) > 0.025,
              "the canvas contains actual visible model pixels, not an empty background",
            );
            if (directory && (options.capture || options.name === "390px-short"))
              await journey.screenshot({
                path: join(directory, `buyback-${language.code}-${options.name}-pose-${index}.png`),
                animations: "disabled",
              });
            return data;
          }

          async function checkGeometry() {
            const geometry = await journey.evaluate((node) => {
              const container = node.getBoundingClientRect();
              const visible = [
                ...node.querySelectorAll(
                  "h1,a[href='#saelg-formular'],[data-buyback-copy],[data-buyback-label],[data-buyback-scene]",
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
                    !box.width ||
                    !box.height ||
                    box.left < container.left - 2 ||
                    box.right > container.right + 2 ||
                    box.bottom > container.bottom + 2
                  );
                }),
              };
            });
            // Enlarged text exposes an existing shared-header overflow outside
            // this section. Keep whole-document checks at every normal width;
            // every actual journey text rectangle is still checked at 200%.
            if (!options.enlarged)
              assert.equal(
                geometry.overflow,
                false,
                "the page reflows without horizontal scrolling",
              );
            assert.equal(
              geometry.textClipped,
              false,
              "all visible journey text stays readable inside the viewport",
            );
            assert.equal(
              geometry.clipped,
              false,
              "the heading, choices, explanation, scene and CTA fit inside their section",
            );
          }

          async function checkSelection(index) {
            await checkCopy(index);
            if (enhanced) await readyPose(index);
            else {
              if (javaScriptEnabled) await scene.scrollIntoViewIfNeeded();
              if (options.assetFailure) {
                await page.waitForFunction(
                  () =>
                    document.querySelector("[data-buyback-renderer]")?.dataset.buybackRenderer ===
                    "fallback",
                  undefined,
                  { timeout: 30000 },
                );
                assert.equal(
                  await renderer.getAttribute("data-failure"),
                  "load",
                  "an unavailable model is handled as a load failure",
                );
              }
              await checkPoster();
            }
            await checkGeometry();
          }

          assert.ok(await choices.first().isChecked(), "the first choice is selected on arrival");
          const poses = [];
          let firstCanvas;
          let meshCount;
          for (let index = 0; index < 4; index++) {
            const label = journey.locator(`[data-buyback-label='${index}']`);
            assert.equal(
              (await label.innerText()).trim(),
              language.labels[index],
              "choices are plain words without numbered or symbolic decoration",
            );
            assert.equal(
              await label.locator("svg").count(),
              0,
              "choice labels contain no decorative icons",
            );
            const box = await label.boundingBox();
            assert.ok(
              box?.width >= 44 && box?.height >= 44,
              "every native choice has a usable touch target",
            );
            assert.equal(
              await label.getAttribute("for"),
              await choices.nth(index).getAttribute("id"),
              "labels retain their native input association",
            );
            const controlled = (
              (await choices.nth(index).getAttribute("aria-controls")) || ""
            ).split(/\s+/);
            assert.ok(
              controlled.includes(await scene.getAttribute("id")) &&
                controlled.includes(`buyback-copy-${index}`),
              "each choice names the common scene and its own explanation",
            );
            assert.ok(
              ((await choices.nth(index).getAttribute("aria-label")) || "").includes(
                language.labels[index],
              ),
              "the accessible name contains the visible choice text",
            );
            await label.click();
            await checkSelection(index);
            if (enhanced) {
              poses[index] = await samplePose(index);
              if (!firstCanvas) {
                firstCanvas = await renderer.locator("canvas").elementHandle();
                meshCount = await renderer.getAttribute("data-meshes");
              } else {
                assert.ok(
                  await renderer
                    .locator("canvas")
                    .evaluate((node, original) => node === original, firstCanvas),
                  "all phases use the same continuous rendering surface",
                );
                assert.equal(
                  await renderer.getAttribute("data-meshes"),
                  meshCount,
                  "the loaded equipment scene persists between poses",
                );
                assert.ok(
                  pixelDifference(poses[index - 1], poses[index]) > 0.002,
                  "adjacent sale stages produce genuinely different rendered poses",
                );
              }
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

          if (enhanced) {
            assert.deepEqual(
              modelRequests,
              [MODEL],
              "one model supplies the complete continuous scene",
            );
            await journey.locator("[data-buyback-label='3']").click();
            await journey.locator("[data-buyback-label='1']").click();
            await journey.locator("[data-buyback-label='2']").click();
            await checkSelection(2);
            assert.ok(
              pixelDifference(await samplePose(2), poses[2]) < 0.015,
              "rapid retargeting returns to the chosen physical pose without a stale frame",
            );
            await journey.locator("[data-buyback-label='0']").click();
            await checkSelection(0);
          } else if (staticOnly) {
            assert.deepEqual(
              modelRequests,
              [],
              "no-JS, reduced-motion and data-saving visitors do not download the 3D model",
            );
            assert.equal(
              await page.evaluate(() => window.__verifyBuybackWebgl || 0),
              0,
              "static visitors create no WebGL context",
            );
            assert.notEqual(
              await renderer.getAttribute("data-buyback-renderer"),
              "ready",
              "a real photographic fallback remains active",
            );
          } else {
            assert.deepEqual(
              modelRequests,
              [MODEL],
              "the failed asset is attempted once without a retry loop",
            );
          }

          if (options.reducedMotion === "reduce") {
            const moving = await journey.evaluate((node) =>
              [...node.querySelectorAll("[data-buyback-copy],[data-buyback-poster],canvas")]
                .filter((item) => {
                  const css = getComputedStyle(item);
                  const lasts = (value) => value.split(",").some((part) => parseFloat(part) > 0.01);
                  return (
                    lasts(css.transitionDuration) ||
                    (css.animationName !== "none" && lasts(css.animationDuration))
                  );
                })
                .map((item) => item.tagName),
            );
            assert.deepEqual(moving, [], "the static fallback respects reduced motion");
          }

          if (options.lifecycle && language.code === "da") {
            async function pausedFrames(reason) {
              await page.waitForFunction(
                () => document.querySelector("[data-buyback-renderer]")?.dataset.motion === "idle",
              );
              // Drain pending layout/resize work, then observe a bounded idle
              // budget. This measures stopped rendering, not a navigation delay.
              await page.evaluate(
                () =>
                  new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))),
              );
              const before = await renderer.getAttribute("data-frames");
              await page.waitForTimeout(350);
              assert.equal(await renderer.getAttribute("data-frames"), before, reason);
            }
            await pausedFrames("a settled pose does not keep drawing idle frames");
            await journey.locator("[data-buyback-label='3']").click();
            await page.waitForFunction(
              () => document.querySelector("[data-buyback-renderer]")?.dataset.motion === "running",
            );
            await page.locator("footer").scrollIntoViewIfNeeded();
            await pausedFrames("an offscreen scene stops rendering");
            await readyPose(3);
            await journey.locator("[data-buyback-label='1']").click();
            await page.waitForFunction(
              () => document.querySelector("[data-buyback-renderer]")?.dataset.motion === "running",
            );
            // Exercise the public visibility-change lifecycle independently of
            // headless Chrome's treatment of background tabs.
            try {
              await page.evaluate(() => {
                Object.defineProperty(document, "hidden", { configurable: true, get: () => true });
                Object.defineProperty(document, "visibilityState", {
                  configurable: true,
                  get: () => "hidden",
                });
                document.dispatchEvent(new Event("visibilitychange"));
              });
              await pausedFrames("the hidden-document lifecycle stops rendering");
            } finally {
              await page.evaluate(() => {
                delete document.hidden;
                delete document.visibilityState;
                document.dispatchEvent(new Event("visibilitychange"));
              });
            }
            await readyPose(1);
            const lost = await renderer.locator("canvas").evaluate((canvas) => {
              const extension = canvas.getContext("webgl2")?.getExtension("WEBGL_lose_context");
              if (!extension) return false;
              extension.loseContext();
              return true;
            });
            assert.ok(lost, "the regression fixture can exercise real WebGL context loss");
            await page.waitForFunction(
              () =>
                document.querySelector("[data-buyback-renderer]")?.dataset.buybackRenderer ===
                "fallback",
            );
            assert.equal(
              await renderer.getAttribute("data-failure"),
              "context",
              "a lost graphics context selects the recoverable fallback",
            );
            await checkPoster();
            await journey.locator("[data-buyback-label='3']").click();
            await checkCopy(3);
            await journey.locator("[data-buyback-label='0']").click();
            await checkCopy(0);
            assert.deepEqual(
              modelRequests,
              [MODEL],
              "context loss leaves usable native controls without repeatedly downloading the model",
            );
          }

          const formLink = journey.locator("a[href='#saelg-formular']");
          assert.equal(await formLink.count(), 1, "one primary action reaches the real enquiry");
          await formLink.click();
          await page.waitForURL((url) => url.hash === "#saelg-formular");
          const target = page.locator("#saelg-formular");
          assert.ok(await target.isVisible(), "the actual enquiry remains available");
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
          if (!javaScriptEnabled)
            assert.ok(
              await page.locator("noscript a[href='mailto:kontakt@kestro.dk']").isVisible(),
              "the established no-script contact alternative remains visible",
            );
          assert.deepEqual(writes, [], "exploring the process does not submit an enquiry");
          assert.deepEqual(
            errors,
            [],
            "the process and its recovery paths have no JavaScript errors",
          );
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
    await Promise.allSettled([...pendingImages]);
    await images.close();
  }
}
