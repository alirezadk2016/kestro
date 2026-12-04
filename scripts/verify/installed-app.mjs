import assert from "node:assert/strict";
import crypto from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import sharp from "sharp";

/*
 * The site as an installed app (28 November 2026).
 *
 * The manifest, its icons and the worker in public/sw.js, checked the way a
 * phone meets them: Chromium is asked whether it would install the site, the
 * worker is let register the way an installed app registers it, and then the
 * connection is cut.
 *
 * In a persistent profile, because Chromium will not consider installing
 * anything from an incognito one, and every other context in these checks is
 * incognito.
 *
 * What has to hold, besides "it installs":
 *
 *   - In a browser tab nothing registers and nothing is stored (the privacy
 *     policy says so).
 *   - The panel is never copied — not its login screen, not a page behind a
 *     valid session, not a disguised address of one — and offline it is not
 *     answered from anywhere.
 *   - Offline, a page opened before comes back, and one that was not says so
 *     in its own language, with no address of its own to be indexed.
 */
const ICON_SIZES = { any: [192, 512], maskable: [512] };

export async function verifyInstalledApp(chromium, base, fail, { executablePath } = {}) {
  /* ---- The files, over HTTP -------------------------------------------- */

  try {
    const response = await fetch(base + "/manifest.webmanifest");
    assert.equal(response.status, 200, "the manifest answers");
    assert.match(response.headers.get("content-type") ?? "", /^application\/manifest\+json/);
    const manifest = await response.json();
    assert.equal(manifest.start_url, "/", "the app opens on the front page");
    assert.equal(manifest.scope, "/", "the app covers the site");
    assert.equal(manifest.display, "standalone", "the app opens in its own window");
    assert.ok(manifest.name && manifest.short_name, "the app has a name");

    for (const [purpose, sizes] of Object.entries(ICON_SIZES)) {
      for (const px of sizes) {
        const icon = manifest.icons.find((i) => i.purpose === purpose && i.sizes === `${px}x${px}`);
        assert.ok(icon, `a ${px}px ${purpose} icon is declared`);
        const file = await fetch(base + icon.src);
        assert.equal(file.status, 200, `${icon.src} answers`);
        assert.equal(file.headers.get("content-type"), "image/png", `${icon.src} is a PNG`);
        const image = sharp(Buffer.from(await file.arrayBuffer()));
        const meta = await image.metadata();
        assert.deepEqual([meta.width, meta.height], [px, px], `${icon.src} is ${px}px`);
        if (purpose === "maskable") {
          /* A phone cuts its own shape from the full square: a transparent
             corner here would show as a black or white notch. */
          const { data, info } = await image
            .ensureAlpha()
            .raw()
            .toBuffer({ resolveWithObject: true });
          const corner = data[info.channels - 1];
          assert.equal(corner, 255, `${icon.src} is full-bleed`);
        }
      }
    }
    for (const shortcut of manifest.shortcuts ?? []) {
      const page = await fetch(base + shortcut.url, { redirect: "manual" });
      assert.equal(page.status, 200, `shortcut ${shortcut.url} answers`);
    }

    for (const path of ["/", "/en", "/produkter", "/en/contact"]) {
      const html = await (await fetch(base + path)).text();
      assert.match(html, /<link rel="manifest" href="\/manifest\.webmanifest"/, `${path} links it`);
      assert.match(
        html,
        new RegExp(`<meta name="theme-color" content="${manifest.theme_color}"`),
        `${path} has the manifest's theme colour`,
      );
      const apple = html.match(/<link rel="apple-touch-icon" href="([^"]+)"/)?.[1];
      assert.ok(apple, `${path} links an iPhone icon`);
      const file = await fetch(new URL(apple, base));
      assert.equal(file.status, 200, "the iPhone icon answers");
      const { data, info } = await sharp(Buffer.from(await file.arrayBuffer()))
        .ensureAlpha()
        .raw()
        .toBuffer({ resolveWithObject: true });
      assert.deepEqual([info.width, info.height], [180, 180], "the iPhone icon is 180px");
      assert.equal(data[info.channels - 1], 255, "the iPhone icon has no transparent corner");
    }

    const worker = await fetch(base + "/sw.js");
    assert.equal(worker.status, 200, "the worker answers");
    assert.match(worker.headers.get("content-type") ?? "", /javascript/, "as a script");
    assert.match(worker.headers.get("cache-control") ?? "", /no-store/, "never from a cache");
    assert.equal(worker.headers.get("service-worker-allowed"), null, "no wider scope");
  } catch (error) {
    fail("installed app", error.message);
  }

  /* ---- In a browser ----------------------------------------------------- */

  const profile = mkdtempSync(join(tmpdir(), "kestro-app-"));
  const context = await chromium.launchPersistentContext(profile, {
    // Use the same resolved browser as the ordinary contexts. A system Chrome
    // installation may be available when Playwright's bundled binary is not.
    ...(executablePath ? { executablePath } : {}),
    viewport: { width: 390, height: 844 },
  });
  context.setDefaultTimeout(15000);
  // System Chrome can offer installation in headless mode before this test
  // sends its controlled event. Hold only trusted browser events in this
  // temporary profile, so the pre-offer state is deterministic. The untrusted
  // synthetic events below still reach the application's real event handler.
  await context.addInitScript(() => {
    window.addEventListener("beforeinstallprompt", (event) => {
      if (!event.isTrusted) return;
      event.preventDefault();
      event.stopImmediatePropagation();
    });
  });
  try {
    const page = context.pages()[0] ?? (await context.newPage());
    await page.goto(base + "/", { waitUntil: "load" });
    const cdp = await context.newCDPSession(page);
    const { installabilityErrors } = await cdp.send("Page.getInstallabilityErrors");
    assert.deepEqual(
      installabilityErrors.map((e) => e.errorId),
      [],
      "Chromium would install the site",
    );
    const { errors } = await cdp.send("Page.getAppManifest");
    assert.deepEqual(errors, [], "the manifest parses without a complaint");

    await page.waitForTimeout(1500);
    assert.equal(
      await page.evaluate(async () => Boolean(await navigator.serviceWorker.getRegistration())),
      false,
      "a browser tab registers no worker",
    );

    /* The footer's install button (components/InstallApp.tsx). A browser
       sends beforeinstallprompt when the visitor is eligible. Its timing
       differs between bundled Chromium and system Chrome, so this test sends
       a controlled event in Chromium's shape: cancelable, with prompt() and
       userChoice. Native installability itself is checked above with CDP. */
    const button = page.locator("footer [data-install-app]");
    assert.equal(await button.count(), 0, "no install button before the browser offers one");
    await page.evaluate(() => {
      const event = new Event("beforeinstallprompt", { cancelable: true });
      event.prompt = () => {
        window.__verifyPrompted = true;
        return Promise.resolve();
      };
      event.userChoice = Promise.resolve({ outcome: "dismissed" });
      window.dispatchEvent(event);
      window.__verifyPrevented = event.defaultPrevented;
    });
    await button.waitFor();
    assert.equal(
      await page.evaluate(() => window.__verifyPrevented),
      true,
      "the browser's own install bar is held back for the button",
    );
    assert.ok((await button.boundingBox()).height >= 44, "the install button is 44px tall");
    await button.click();
    await page.waitForFunction(() => window.__verifyPrompted === true);
    await button.waitFor({ state: "detached" });
    await page.evaluate(() => {
      const event = new Event("beforeinstallprompt", { cancelable: true });
      event.prompt = () => Promise.resolve();
      event.userChoice = Promise.resolve({ outcome: "accepted" });
      window.dispatchEvent(event);
    });
    await button.waitFor();
    await page.evaluate(() => window.dispatchEvent(new Event("appinstalled")));
    await button.waitFor({ state: "detached" });

    /* The installed app: the window reports display-mode standalone. Only the
       one query is answered differently; the page's own code decides the
       rest, so this exercises components/AppServiceWorker.tsx as shipped. */
    await page.addInitScript(() => {
      const real = window.matchMedia.bind(window);
      window.matchMedia = (query) =>
        query.includes("display-mode: standalone")
          ? {
              matches: true,
              media: query,
              onchange: null,
              addEventListener() {},
              removeEventListener() {},
              addListener() {},
              removeListener() {},
              dispatchEvent: () => false,
            }
          : real(query);
    });
    await page.goto(base + "/", { waitUntil: "load" });
    const scope = await page.evaluate(async () => (await navigator.serviceWorker.ready).scope);
    assert.equal(scope, base + "/", "the installed app registers the worker for the site");
    await page.evaluate(() => {
      const event = new Event("beforeinstallprompt", { cancelable: true });
      event.prompt = () => Promise.resolve();
      event.userChoice = Promise.resolve({ outcome: "dismissed" });
      window.dispatchEvent(event);
    });
    await page.waitForTimeout(300);
    assert.equal(
      await page.locator("footer [data-install-app]").count(),
      0,
      "inside the installed app there is no install button",
    );
    await page.reload({ waitUntil: "load" });
    assert.ok(
      await page.evaluate(() => Boolean(navigator.serviceWorker.controller)),
      "the worker answers the app's pages",
    );

    /* Somebody who is also the owner: a valid panel session in the same app. */
    const secret = process.env.VERIFY_ADMIN_SECRET;
    if (secret) {
      const expires = String(Date.now() + 10 * 60_000);
      const signature = crypto.createHmac("sha256", secret).update(expires).digest("base64url");
      const cookieUrl = new URL(base);
      cookieUrl.protocol = "https:";
      await context.addCookies([
        {
          name: "__Host-kestro_admin",
          value: `${expires}.${signature}`,
          url: cookieUrl.href,
          secure: true,
          httpOnly: true,
          sameSite: "Lax",
        },
      ]);
    }
    for (const path of [
      "/produkter",
      "/admin",
      "/admin/beskeder",
      "/%61dmin/beskeder",
      "/admin%2Fbeskeder",
      "/tilbud?model=verify",
      "/",
    ]) {
      await page.goto(base + path, { waitUntil: "load" }).catch(() => undefined);
    }
    await page.waitForLoadState("networkidle");
    await page.waitForTimeout(500);
    const kept = await page.evaluate(async () => {
      const out = [];
      for (const name of await caches.keys()) {
        for (const request of await (await caches.open(name)).keys()) {
          out.push({ name, url: request.url });
        }
      }
      return out;
    });
    const decoded = (url) => {
      let path = new URL(url).pathname;
      for (let i = 0; i < 4; i += 1) {
        try {
          path = decodeURIComponent(path);
        } catch {
          break;
        }
      }
      return path.toLowerCase();
    };
    const panel = kept.filter(({ url }) => /^\/(admin|api)/.test(decoded(url)));
    assert.deepEqual(panel, [], "nothing from the panel is copied");
    assert.deepEqual(
      kept.filter(({ url }) => new URL(url).searchParams.has("_rsc")),
      [],
      "Next's client requests are left to the network",
    );
    const pages = kept.filter(({ name }) => name.startsWith("kestro-pages"));
    assert.ok(
      pages.some(({ url }) => new URL(url).pathname === "/produkter"),
      "a public page opened in the app is kept",
    );
    assert.ok(
      !pages.some(({ url }) => new URL(url).search),
      "an address with a query string is not kept as a page of its own",
    );

    await context.setOffline(true);
    const again = await page.goto(base + "/produkter", { waitUntil: "load" });
    assert.equal(again?.status(), 200, "offline, a page opened before comes back");
    assert.equal(await page.locator("main h1").count(), 1, "as the page itself");

    for (const [path, lang, heading] of [
      ["/kontakt", "da", "Ingen forbindelse"],
      ["/en/contact", "en", "No connection"],
    ]) {
      const response = await page.goto(base + path, { waitUntil: "load" });
      assert.equal(response?.status(), 503, `offline, ${path} says it cannot load`);
      assert.equal(await page.evaluate(() => document.documentElement.lang), lang, `${path} lang`);
      assert.equal((await page.locator("h1").textContent())?.trim(), heading, `${path} heading`);
      assert.equal(
        await page.locator('meta[name="robots"]').getAttribute("content"),
        "noindex",
        `${path} offline page is noindex`,
      );
      assert.equal(
        await page.locator("a.retry").getAttribute("href"),
        base + path,
        `${path} offers to try the same page again`,
      );
      for (const box of await page
        .locator("a")
        .evaluateAll((links) => links.map((a) => a.getBoundingClientRect().height))) {
        assert.ok(box >= 44, `${path} offline links are 44px tall`);
      }
    }

    for (const path of ["/admin", "/admin/beskeder"]) {
      const answered = await page
        .goto(base + path, { waitUntil: "load", timeout: 8000 })
        .then(() => true)
        .catch(() => false);
      assert.equal(answered, false, `offline, ${path} is answered from nowhere`);
    }
  } catch (error) {
    fail("installed app", error.message);
  } finally {
    await context.setOffline(false).catch(() => undefined);
    await context.close();
    rmSync(profile, { recursive: true, force: true });
  }

  /* ---- On an iPhone ----------------------------------------------------- */

  /* No browser there sends an install event, and no website can install
     itself; the button opens a sheet with Safari's three taps instead. */
  const phone = await chromium.launch(executablePath ? { executablePath } : {});
  try {
    const context = await phone.newContext({
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
      userAgent:
        "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1",
    });
    const page = await context.newPage();
    for (const [path, words] of [
      ["/", ["Tryk på Del", "Føj til hjemmeskærm", "Tilføj"]],
      ["/en", ["Tap Share", "Add to Home Screen", "Add”"]],
    ]) {
      await page.goto(base + path, { waitUntil: "load" });
      const button = page.locator("footer [data-install-app='ios']");
      await button.waitFor();
      assert.equal(
        await button.getAttribute("aria-haspopup"),
        "dialog",
        `${path} says it opens a sheet`,
      );
      const sheet = page.locator("dialog[data-install-sheet]");
      assert.equal(await sheet.isVisible(), false, `${path} keeps the guide closed until asked`);

      await button.click();
      await sheet.waitFor({ state: "visible" });
      assert.equal(await button.getAttribute("aria-expanded"), "true", `${path} reports it open`);
      const steps = sheet.locator("ol > li");
      assert.equal(await steps.count(), 3, `${path} shows three steps`);
      const text = await sheet.textContent();
      for (const word of words) assert.ok(text.includes(word), `${path} guide names "${word}"`);
      const box = await sheet.boundingBox();
      assert.ok(box.x >= 0 && box.x + box.width <= 390, `${path} guide fits the phone`);
      assert.ok(box.y + box.height <= 844 + 1, `${path} guide sits on the screen`);
      const close = sheet.getByRole("button");
      assert.ok((await close.boundingBox()).height >= 44, `${path} close is 44px`);

      await close.click();
      await sheet.waitFor({ state: "hidden" });
      await page
        .waitForFunction(
          () =>
            document
              .querySelector("footer [data-install-app='ios']")
              ?.getAttribute("aria-expanded") === "false",
          undefined,
          { timeout: 3000 },
        )
        .catch(() => undefined);
      assert.equal(await button.getAttribute("aria-expanded"), "false", `${path} closes`);
      await button.click();
      await sheet.waitFor({ state: "visible" });
      await page.keyboard.press("Escape");
      await sheet.waitFor({ state: "hidden" });
    }
    await context.close();
  } catch (error) {
    fail("installed app", `iPhone: ${error.message}`);
  } finally {
    await phone.close();
  }
}
