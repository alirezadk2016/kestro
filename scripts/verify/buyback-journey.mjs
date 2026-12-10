import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { isAbsolute, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { setTimeout as waitForPoll } from "node:timers/promises";
import sharp from "sharp";

/* The owner-supplied T480 photographs, cut out and set on one lit turntable
   that ends in the section's navy (10 December 2026): from the front, at an
   angle, closing and from behind, one per step of a sale. */
const PHOTOS = ["t480-front", "t480-angle", "t480-closing", "t480-rear"].map(
  (name) => `/buyback-photographs/${name}-stage.webp`,
);
const LANGUAGES = [
  {
    code: "da",
    path: "/saelg-til-os",
    titles: ["Beskriv udstyret", "Se vores vurdering", "Aftal afhentning", "Betaling som aftalt"],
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
  { name: "390px-short", width: 390, height: 560 },
  { name: "1440px", width: 1440, height: 900, capture: true },
  { name: "1920px", width: 1920, height: 1080 },
  { name: "390px-no-js", width: 390, height: 844, javaScriptEnabled: false, capture: true },
  { name: "1440px-reduced", width: 1440, height: 900, reducedMotion: "reduce" },
  { name: "390px-large-text", width: 390, height: 844, enlarged: true },
  { name: "1440px-save-data", width: 1440, height: 900, saveData: true },
];

async function sampleImage(bytes) {
  return sharp(bytes)
    .rotate()
    .flatten({ background: "#ffffff" })
    .resize(32, 24, { fit: "fill" })
    .toColourspace("srgb")
    .removeAlpha()
    .raw()
    .toBuffer();
}

function imageDifference(first, second) {
  assert.equal(
    first.length,
    second.length,
    "delivered and source samples use the same colour space",
  );
  let total = 0;
  for (let i = 0; i < first.length; i++) total += Math.abs(first[i] - second[i]);
  return total / (first.length * 255);
}

/** Verify the seller's native choices and the actual photographs they reveal.
 * Image dimensions alone cannot detect a wrong or duplicated delivered picture. */
export async function verifyBuybackJourney(browser, base, fail) {
  console.log(
    "verify: the sell page's steps, its four delivered photographs and accessible fallbacks",
  );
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

  // Keep optimizer requests alive independently of a visitor's teardown. The
  // source samples also prove that each delivered picture is the intended file,
  // allowing ordinary lossy resizing rather than judging a photograph's pixels.
  const images = await browser.newContext();
  const pendingImages = new Set();
  const sources = new Map();
  const deliveries = new Map();
  async function sourceSample(path) {
    if (!sources.has(path))
      sources.set(
        path,
        (async () => {
          const response = await images.request.get(base + path, { maxRedirects: 0 });
          assert.equal(response.status(), 200, `the source photograph is available: ${path}`);
          const bytes = await response.body();
          const metadata = await sharp(bytes).metadata();
          assert.equal(metadata.width, 1448, "source photographs retain their authored resolution");
          assert.equal(metadata.height, 1086, "source photographs retain their 4:3 composition");
          return sampleImage(bytes);
        })(),
      );
    return sources.get(path);
  }
  async function deliverySample(url) {
    if (!deliveries.has(url))
      deliveries.set(
        url,
        (async () => {
          const response = await images.request.get(url, { maxRedirects: 0 });
          assert.equal(response.status(), 200, "the displayed image response succeeds");
          const bytes = await response.body();
          const metadata = await sharp(bytes).metadata();
          assert.ok(metadata.width > 0 && metadata.height > 0, "the delivered photograph decodes");
          assert.ok(
            Math.abs(metadata.width / metadata.height - 4 / 3) < 0.005,
            "optimization preserves the full photograph's aspect ratio",
          );
          return sampleImage(bytes);
        })(),
      );
    return deliveries.get(url);
  }

  try {
    const originals = await Promise.all(PHOTOS.map(sourceSample));
    for (let first = 0; first < originals.length; first++)
      for (let second = first + 1; second < originals.length; second++)
        assert.notDeepEqual(
          originals[first],
          originals[second],
          "the four stages have distinct photograph content",
        );

    for (const language of LANGUAGES) {
      for (const options of SCENARIOS) {
        const name = `${language.code} ${options.name}`;
        const javaScriptEnabled = options.javaScriptEnabled !== false;
        const touch = options.width < 640;
        const context = await browser.newContext({
          viewport: { width: options.width, height: options.height },
          hasTouch: touch,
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
          ({ saveData }) => {
            if (!saveData) return;
            const connection = navigator.connection || {};
            Object.defineProperty(connection, "saveData", { configurable: true, get: () => true });
            if (!navigator.connection)
              Object.defineProperty(navigator, "connection", {
                configurable: true,
                value: connection,
              });
          },
          { saveData: !!options.saveData },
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
              // Local HTTP has no TLS endpoint. Preserve every other CSP rule.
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
          const serverHTML = await response.text();
          assert.equal(
            (serverHTML.match(/data-buyback-picture="[0-3]"/g) || []).length,
            4,
            "all four photographic stages are delivered in server HTML",
          );
          if (javaScriptEnabled) {
            await page.evaluate(() => document.fonts.ready);
            const necessary = page.getByRole("button", {
              name: /^(Kun nødvendige|Necessary only)$/,
            });
            if (await necessary.isVisible()) await necessary.click();
          }

          const journey = page.locator("[data-buyback-journey]");
          const scene = journey.locator("figure[data-buyback-scene]");
          const choices = journey.locator("input[data-buyback-choice]");
          const pictures = journey.locator("[data-buyback-picture]");
          const steps = journey.locator("[data-buyback-copy]");
          assert.equal(await journey.count(), 1, "one seller journey is present");
          assert.equal(await journey.locator("h1").count(), 1, "the journey carries the one h1");
          assert.equal(await scene.count(), 1, "one coherent photographic sequence is present");
          assert.equal(await scene.getAttribute("id"), "buyback-photographs");
          assert.equal(await choices.count(), 4, "four native choices turn the photograph");
          assert.equal(await pictures.count(), 4, "each sale stage has its own photograph");
          assert.equal(await scene.locator("img").count(), 4, "all four photographs are available");
          assert.equal(await steps.count(), 4, "the four steps of a sale are listed");
          assert.equal(
            await journey.locator("[data-buyback-steps] [data-buyback-copy] h3").count(),
            4,
          );
          assert.equal(
            (await journey.locator("#buyback-process-heading").evaluate((n) => n.tagName)) === "H2",
            true,
            "the steps sit under an h2, their titles are h3",
          );
          assert.equal(await journey.locator("canvas,[data-buyback-renderer]").count(), 0);
          const caption = scene.locator("figcaption[data-buyback-photo-caption]");
          assert.equal(await caption.count(), 1, "one caption names the photographed machine");
          assert.ok(await caption.isVisible(), "image provenance is visible to the visitor");
          const captionText = await caption.innerText();
          assert.match(captionText, /ThinkPad T480/);
          assert.match(captionText, /eksempel|example/i);
          assert.doesNotMatch(
            captionText,
            /AI[- ]generer|AI[- ]generated/i,
            "the sell page shows real photographs, no generated pictures",
          );
          // The owner turned down numbered markers, counters and icons for
          // this section (28 November 2026); the redesign keeps to that.
          assert.equal(
            await journey
              .locator("[data-buyback-steps] svg, [data-buyback-steps] .mark-tile")
              .count(),
            0,
            "the steps carry no icons",
          );
          assert.doesNotMatch(
            await journey.locator("[data-buyback-steps]").innerText(),
            /\b0?[1-4]\s*(\/|af|of)\s*0?4\b|^\s*0?[1-4]\s*$/im,
            "the steps carry no numbers or counters",
          );
          // No frame round the photograph: no fill, edge or shadow drawn by
          // the page, and the file's own edge lands on the section's navy.
          const frame = await scene.evaluate((node) => {
            const stage = node.firstElementChild;
            const css = getComputedStyle(stage);
            const section = getComputedStyle(node.closest("[data-buyback-journey]"));
            return {
              background:
                css.backgroundImage === "none" ? css.backgroundColor : css.backgroundImage,
              border: css.borderTopWidth,
              shadow: css.boxShadow,
              section: section.backgroundColor,
            };
          });
          assert.equal(frame.background, "rgba(0, 0, 0, 0)", "the stage paints no panel");
          assert.equal(frame.border, "0px", "the stage draws no edge");
          assert.equal(frame.shadow, "none", "the stage casts no shadow");
          assert.equal(frame.section, "rgb(8, 15, 29)", "the section is the photographs' navy");

          if (options.enlarged) {
            const fontSizes = () =>
              [
                ...document.querySelectorAll(
                  "[data-buyback-journey] h1, [data-buyback-label='0'], [data-buyback-copy='0'] > p",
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
              "heading, step title and explanation have measurable text",
            );
            assert.ok(
              enlarged.every((size, index) => size >= original[index] * 1.9),
              "the actual journey text grows with the user's text preference",
            );
          }

          // The one action is in the first screen, before the steps.
          const actionTop = await journey
            .locator("a[href='#saelg-formular']")
            .evaluate((node) => node.getBoundingClientRect().top);
          const firstStepTop = await steps
            .first()
            .evaluate((node) => node.getBoundingClientRect().top);
          assert.ok(actionTop < firstStepTop, "the enquiry action comes before the steps");
          if (options.height >= 800 && !options.enlarged)
            assert.ok(actionTop + 44 < options.height, "the enquiry action is in the first screen");

          async function waitForPageState(predicate, argument, message) {
            if (javaScriptEnabled)
              return page.waitForFunction(predicate, argument, { polling: 100 });
            // With scripting disabled, an injected polling timer can stop after
            // its first sample. Poll from Node while the browser runs its real
            // native CSS transition; do not fast-forward or remove that fade.
            const deadline = Date.now() + 15000;
            while (!(await page.evaluate(predicate, argument))) {
              assert.ok(Date.now() < deadline, message);
              await waitForPoll(100);
            }
          }

          // Sizes and positions that must not move when a step is chosen. The
          // photograph is held in view while the page scrolls (sticky), so it
          // is measured by its size and the pictures by their place in it.
          async function measureLayout() {
            return journey.evaluate((node) => {
              const section = node.getBoundingClientRect();
              const stage = node.querySelector("[data-buyback-scene]").getBoundingClientRect();
              const within = (element, outer) => {
                const rect = element.getBoundingClientRect();
                return [rect.left - outer.left, rect.top - outer.top, rect.width, rect.height];
              };
              return [
                [section.width, section.height],
                [stage.width, stage.height],
                within(node.querySelector("a[href='#saelg-formular']"), section),
                ...[...node.querySelectorAll("[data-buyback-copy]")].map((step) =>
                  within(step, section),
                ),
                ...[...node.querySelectorAll("[data-buyback-picture]")].map((picture) =>
                  within(picture, stage),
                ),
              ];
            });
          }

          async function checkGeometry() {
            const geometry = await journey.evaluate((node) => {
              const container = node.getBoundingClientRect();
              const visible = [
                ...node.querySelectorAll(
                  "h1,a[href='#saelg-formular'],[data-buyback-copy],[data-buyback-label],[data-buyback-scene],[data-buyback-picture]",
                ),
              ].filter((item) => {
                const css = getComputedStyle(item);
                return css.visibility !== "hidden" && css.display !== "none";
              });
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
                    box.left < -2 ||
                    box.right > innerWidth + 2 ||
                    box.left < container.left - 2 ||
                    box.right > container.right + 2 ||
                    box.bottom > container.bottom + 2
                  );
                }),
              };
            });
            // The existing shared header overflows at 200% text, outside this
            // section's scope. Keep whole-document checks at every normal width;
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
              "all journey text stays readable inside the viewport",
            );
            assert.equal(
              geometry.clipped,
              false,
              "the heading, steps, pictures and CTA fit their section",
            );
          }

          let baseline;
          const alternatives = new Set();
          async function checkSelection(index) {
            await waitForPageState(
              (selected) => {
                return [0, 1, 2, 3].every((candidate) => {
                  const picture = document.querySelector(`[data-buyback-picture='${candidate}']`);
                  if (!picture) return false;
                  const css = getComputedStyle(picture);
                  return candidate === selected
                    ? css.visibility === "visible" && Number(css.opacity) > 0.99
                    : css.visibility === "hidden" && Number(css.opacity) < 0.01;
                });
              },
              index,
              `the ordinary native CSS fade settles on photograph ${index}`,
            );
            const spine = await steps.evaluateAll((nodes) =>
              nodes.map((node) => getComputedStyle(node).borderLeftColor),
            );
            for (let candidate = 0; candidate < 4; candidate++) {
              assert.equal(
                await choices.nth(candidate).isChecked(),
                candidate === index,
                "one native choice is selected",
              );
              assert.equal(
                await pictures.nth(candidate).isVisible(),
                candidate === index,
                "the selected photograph alone is exposed",
              );
              const step = steps.nth(candidate);
              assert.ok(await step.isVisible(), "every step stays readable, chosen or not");
              assert.equal(
                (await step.locator("h3").innerText()).trim(),
                language.titles[candidate],
                "the steps keep the sale's order and titles",
              );
              assert.ok(
                (await step.locator("p").innerText()).trim().length > 20,
                "every step keeps its explanation visible",
              );
              if (candidate !== index)
                assert.notEqual(
                  spine[candidate],
                  spine[index],
                  "the chosen step's length of the spine is lit, the others are not",
                );
            }
            const picture = journey.locator(`[data-buyback-picture='${index}']`);
            assert.equal(await picture.getAttribute("id"), `buyback-picture-${index}`);
            const photograph = await picture.locator("img").evaluate(async (node) => {
              await node.decode();
              const url = new URL(node.currentSrc || node.src, location.href);
              const css = getComputedStyle(node);
              const panel = node.parentElement.getBoundingClientRect();
              const box = node.getBoundingClientRect();
              return {
                url: url.href,
                source:
                  url.pathname === "/_next/image" ? url.searchParams.get("url") : url.pathname,
                ready: node.complete && node.naturalWidth > 0,
                ratio: node.naturalWidth / node.naturalHeight,
                width: node.getAttribute("width"),
                height: node.getAttribute("height"),
                fit: css.objectFit,
                clip: css.clipPath,
                transform: css.transform,
                alt: node.alt,
                loading: node.getAttribute("loading"),
                priority: node.fetchPriority,
                panelRatio: panel.width / panel.height,
                contained:
                  box.left >= panel.left - 1 &&
                  box.right <= panel.right + 1 &&
                  box.top >= panel.top - 1 &&
                  box.bottom <= panel.bottom + 1,
              };
            });
            assert.equal(
              photograph.source,
              PHOTOS[index],
              "each selection delivers its intended stage photograph",
            );
            assert.ok(
              photograph.ready && photograph.alt.trim().length > 15,
              "the photograph decodes with meaningful alternative text",
            );
            assert.deepEqual(
              [photograph.width, photograph.height],
              ["1448", "1086"],
              "SSR dimensions reserve the authored 4:3 frame",
            );
            assert.ok(Math.abs(photograph.ratio - 4 / 3) < 0.005);
            assert.ok(
              Math.abs(photograph.panelRatio - 4 / 3) < 0.005,
              "the stage keeps its 4:3 frame at every viewport",
            );
            assert.equal(
              photograph.fit,
              "contain",
              "the complete scene remains visible without cropping",
            );
            assert.equal(photograph.clip, "none", "the photograph has no clipping mask");
            assert.equal(photograph.transform, "none", "photos do not spin or tilt between steps");
            assert.ok(photograph.contained, "the photograph stays inside its reserved frame");
            assert.equal(
              photograph.priority,
              index === 0 ? "high" : "low",
              "initial visibility determines image priority",
            );
            assert.equal(
              photograph.loading,
              "eager",
              "all photographs load before their first interaction",
            );
            assert.ok(
              imageDifference(originals[index], await deliverySample(photograph.url)) < 0.03,
              "the decoded delivered content matches the source photograph after lossy optimization",
            );
            alternatives.add(photograph.alt);
            const layout = await measureLayout();
            if (!baseline) baseline = layout;
            else
              assert.ok(
                layout.every((rect, i) =>
                  rect.every((value, j) => Math.abs(value - baseline[i][j]) < 1),
                ),
                "choosing a step does not move the photograph, the steps or the action",
              );
            await checkGeometry();
          }

          assert.ok(
            await choices.first().isChecked(),
            "the first photograph is selected on arrival",
          );
          await checkSelection(0);
          for (let index = 0; index < 4; index++) {
            const label = journey.locator(`[data-buyback-label='${index}']`);
            const step = steps.nth(index);
            assert.equal(
              (await label.innerText()).trim(),
              language.titles[index],
              "each step's title is its choice",
            );
            assert.equal(
              await label.locator("svg").count(),
              0,
              "choice labels contain no decorative icons",
            );
            const box = await step.boundingBox();
            assert.ok(box?.width >= 44 && box?.height >= 44, "every step is a usable target");
            assert.ok(
              await step.evaluate((node) => {
                node.scrollIntoView({ block: "center" });
                const body = node.querySelector("p").getBoundingClientRect();
                const hit = document.elementFromPoint(
                  body.left + Math.min(body.width / 2, 40),
                  body.top + body.height / 2,
                );
                return hit?.closest("label") === node.querySelector("label");
              }),
              "a tap anywhere on a step chooses it, not only on its title",
            );
            assert.equal(await choices.nth(index).getAttribute("type"), "radio");
            assert.equal(await choices.nth(index).getAttribute("name"), "buyback-step");
            assert.equal(
              await label.getAttribute("for"),
              await choices.nth(index).getAttribute("id"),
              "labels retain their native radio association",
            );
            const controlled = (
              (await choices.nth(index).getAttribute("aria-controls")) || ""
            ).split(/\s+/);
            for (const id of ["buyback-photographs", `buyback-picture-${index}`])
              assert.ok(
                controlled.includes(id),
                "each choice identifies the shared sequence and its photograph",
              );
            assert.equal(
              await journey
                .getByRole("radio", { name: language.titles[index], exact: true })
                .count(),
              1,
              "the accessible name is the visible step title",
            );
            if (touch) await label.tap();
            else await label.click();
            await checkSelection(index);
            if (directory && options.capture)
              await journey.screenshot({
                path: join(directory, `buyback-${language.code}-${options.name}-step-${index}.png`),
              });
          }
          assert.equal(alternatives.size, 4, "each photograph has its own relevant description");

          await choices.nth(3).focus();
          await page.keyboard.press("ArrowLeft");
          await checkSelection(2);
          await page.keyboard.press("ArrowRight");
          await checkSelection(3);
          await choices.first().focus();
          await page.keyboard.press("Space");
          await checkSelection(0);

          // Native input changes can interrupt an unfinished fade. The settled
          // image and copy must always follow the final choice, including no-JS.
          for (const index of [3, 1, 0, 2])
            await journey.locator(`[data-buyback-label='${index}']`).click();
          await checkSelection(2);
          await journey.locator("[data-buyback-label='0']").click();
          await checkSelection(0);

          if (options.reducedMotion === "reduce") {
            const moving = await journey.evaluate((node) =>
              [...node.querySelectorAll("*")]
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
            assert.deepEqual(moving, [], "the photographic journey respects reduced motion");
          }
          assert.deepEqual(
            modelRequests,
            [],
            "photographic choices never download a 3D model, even with JavaScript",
          );
          assert.equal(
            await journey.locator("canvas").count(),
            0,
            "photographs need no graphics rendering surface",
          );

          const formLink = journey.locator("a[href='#saelg-formular']");
          assert.equal(await formLink.count(), 1, "one primary action reaches the real enquiry");
          const actionBox = await formLink.boundingBox();
          assert.ok(
            actionBox?.width >= 44 && actionBox?.height >= 44,
            "the enquiry action remains easy to tap",
          );
          await formLink.click();
          await page.waitForURL((url) => url.hash === "#saelg-formular");
          assert.ok(
            await page.locator("#saelg-formular").isVisible(),
            "the actual enquiry remains available",
          );
          await waitForPageState(
            () => {
              const target = document.querySelector("#saelg-formular");
              const header = document.querySelector("body > header");
              if (!target || !header) return false;
              const top = target.getBoundingClientRect().top;
              return top >= header.getBoundingClientRect().bottom - 2 && top < innerHeight;
            },
            undefined,
            "the enquiry target scrolls into view below the shared header",
          );
          if (!javaScriptEnabled)
            assert.ok(
              await page.locator("noscript a[href='mailto:kontakt@kestro.dk']").isVisible(),
              "the established no-script contact alternative remains visible",
            );
          assert.deepEqual(writes, [], "exploring photographs does not submit an enquiry");
          assert.deepEqual(errors, [], "the complete process has no JavaScript errors");
          console.log(`verify: buyback passed: ${name}`);
        } catch (error) {
          if (directory)
            await page
              .screenshot({
                path: join(directory, `buyback-${language.code}-${options.name}-failure.png`),
                fullPage: true,
              })
              .catch(() => undefined);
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
