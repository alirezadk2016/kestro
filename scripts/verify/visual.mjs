
export async function verifyVisualPolish(browser, base, fail) {
  console.log("verify: visual interactions and lightweight fallbacks");
  async function visit(context, path, consent = true) {
    const page = await context.newPage();
    page.on("pageerror", (error) => fail(path, error.message));
    const response = await page.goto(base + path, { waitUntil: "networkidle" });
    if (response.status() !== 200) throw new Error(`${path}: HTTP ${response.status()}`);
    if (consent) {
      const refuse = page.getByRole("button", { name: /^(Kun nødvendige|Necessary only)$/ });
      if (await refuse.isVisible()) await refuse.click();
    }
    return page;
  }
  function overflow(page) {
    return page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1);
  }

  for (const path of ["/", "/en"]) {
    for (const width of [320, 390, 430]) {
      const context = await browser.newContext({
        viewport: { width, height: 844 },
        locale: "en-GB",
      });
      const page = await visit(context, path, false);
      const action = await page.locator(".home-hero-actions > a").first().boundingBox();
      const modal = await page.locator('[role="dialog"]').first().boundingBox();
      if (action.y + action.height > (modal?.y ?? 844))
        fail(`${path} ${width}`, "mobile hero action obscured on first visit");
      if (await page.locator(".home-hero .glass-card").count())
        fail(path, "mobile hero has a decorative text card");
      if (await overflow(page)) fail(`${path} ${width}`, "mobile hero overflows");
      await context.close();
    }
  }

  // A wide fixed-ratio hero once clipped all five labels below its own box.
  for (const path of ["/", "/en"]) {
    const context = await browser.newContext({
      viewport: { width: 1920, height: 1080 },
      reducedMotion: "reduce",
    });
    const page = await visit(context, path);
    for (const width of [1920, 1785, 1536, 1460, 1440]) {
      await page.setViewportSize({ width, height: 1080 });
      await page.evaluate(() => document.fonts.ready);
      const clipped = await page.locator(".home-hero").evaluate((hero) => {
        const strip = hero.lastElementChild;
        const items = [...strip.querySelectorAll("ul:first-child > li")];
        const bottom = hero.getBoundingClientRect().bottom;
        return (
          items.length !== 5 ||
          strip.getBoundingClientRect().bottom > bottom + 1 ||
          items.some((item) => item.getBoundingClientRect().bottom > bottom + 1) ||
          hero.nextElementSibling.getBoundingClientRect().top <
            strip.getBoundingClientRect().bottom - 1
        );
      });
      if (clipped) fail(`${path} ${width}`, "homepage feature labels clipped or covered");
    }
    await page.evaluate(() => {
      document.documentElement.style.fontSize = "200%";
    });
    const enlargedClipped = await page
      .locator(".home-hero")
      .evaluate(
        (hero) =>
          hero.lastElementChild.getBoundingClientRect().bottom >
          hero.getBoundingClientRect().bottom + 1,
      );
    if (enlargedClipped) fail(path, "enlarged text clips homepage feature strip");
    await context.close();
  }

  for (const path of ["/kvalitet", "/en/condition-and-quality"]) {
    console.log(`verify: grade comparison ${path}`);
    for (const [width, height] of [
      [320, 667],
      [844, 430],
      [1440, 900],
    ]) {
      const context = await browser.newContext({ viewport: { width, height } });
      const page = await visit(context, path);
      for (let index = 0; index < 3; index++) {
        await page.locator(".grade-choice").nth(index).click();
        if (!(await page.locator(`.grade-panel[data-grade="${index}"]`).isVisible()))
          fail(path, `grade ${index} selection failed`);
      }
      await page.locator(".grade-choice input").last().focus();
      await page.keyboard.press("ArrowLeft");
      if (!(await page.locator('.grade-panel[data-grade="1"]').isVisible()))
        fail(path, "native grade keyboard navigation failed");
      /* No pictures since 28 November 2026 (they were AI-generated), so no
         zoom dialog to test: the grades are read, not looked at. */
      if (await page.locator(".grade-panel img, .grade-lightbox").count())
        fail(path, "grade comparison shows an illustrative picture again");
      if (await overflow(page)) fail(path, `grade comparison overflows at ${width}`);
      await context.close();
    }
    const context = await browser.newContext({
      javaScriptEnabled: false,
      viewport: { width: 390, height: 844 },
    });
    const page = await visit(context, path, false);
    await page.locator(".grade-choice").last().click();
    if (!(await page.locator('.grade-panel[data-grade="2"]').isVisible()))
      fail(path, "grade comparison requires JavaScript");
    await context.close();
  }

  for (const path of ["/produkter/smartphones", "/en/products/smartphones"]) {
    console.log(`verify: smartphone enquiries ${path}`);
    const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const page = await visit(context, path);
    const first = page.locator(".phone-brand-links a").first();
    const brand = await first.locator("span").innerText();
    await first.click();
    await page.locator("#udstyr").waitFor();
    if ((await page.locator("#udstyr").inputValue()) !== brand)
      fail(path, "phone enquiry did not preserve selected brand");
    const response = await page.request.get(page.url());
    if (!(response.headers()["x-robots-tag"] ?? "").includes("noindex"))
      fail(path, "query enquiry should not be indexed");
    if ((await page.locator('link[rel="canonical"]').getAttribute("href")).includes("?"))
      fail(path, "enquiry canonical includes prefill query");
    await context.close();
  }

  for (const path of ["/saelg-til-os", "/en/sell-to-us"]) {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const page = await visit(context, path);
    await page.locator('.buyback-hero a[href="#saelg-formular"]').click();
    if (!(await page.locator("#saelg-formular").isVisible()))
      fail(path, "buyback form target missing");
    if (await overflow(page)) fail(path, "buyback page overflows");
    await context.close();
  }

  /* The fleet rollout is a spine of five steps (2 December 2026); the sticky
     3D laptop it replaced is gone, and nothing may load it again. Every step
     is in the page without JavaScript, the line runs down on a phone and
     across from xl, and neither width overflows. */
  for (const [mode, width] of [
    ["phone", 390],
    ["tablet", 1024],
    ["wide", 1440],
    ["no-js", 1440],
  ]) {
    console.log(`verify: fleet rollout ${mode}`);
    const context = await browser.newContext({
      viewport: { width, height: 900 },
      javaScriptEnabled: mode !== "no-js",
    });
    const page = await context.newPage();
    const heavy = [];
    page.on("request", (request) => {
      if (/\.glb$|thinkpad-.*texture|laptop-wallpaper|fleet-journey/.test(request.url()))
        heavy.push(request.url());
    });
    await page.goto(base + "/flaadeloesninger", { waitUntil: "networkidle" });
    const steps = page.locator("[data-journey-step]");
    if ((await steps.count()) !== 5) fail(mode, "fleet rollout does not have its five steps");
    await steps.first().scrollIntoViewIfNeeded();
    await page.waitForTimeout(300);
    if (heavy.length) fail(mode, `fleet page loaded 3D assets: ${heavy[0]}`);
    const layout = await steps.evaluateAll((items) =>
      items.map((item) => {
        const box = item.getBoundingClientRect();
        return { top: Math.round(box.top), left: Math.round(box.left) };
      }),
    );
    const across = layout.every((box) => box.top === layout[0].top);
    const down = layout.every((box, index) => index === 0 || box.top > layout[index - 1].top);
    if (width >= 1280 ? !across : !down)
      fail(mode, `fleet rollout runs the wrong way at ${width}px`);
    if (await overflow(page)) fail(mode, "fleet page overflows");
    await context.close();
  }
}
