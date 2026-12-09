"""Every public template, both languages, phone and desktop (webapp-testing).

Run (see CLAUDE.md, "Skills beside mak and atelier"):
  PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers python3 .claude/skills/webapp-testing/scripts/with_server.py \
    --server "exec node node_modules/next/dist/bin/next start -p 4420 -H localhost" --port 4420 --timeout 60 \
    -- <venv>/bin/python -I .claude/skills/atelier/scripts/webapp_check.py http://localhost:4420 \
       .claude/skills/atelier/scripts/templates.json
"""
import json
import sys
from urllib.parse import urlparse

from playwright.sync_api import sync_playwright

BASE = sys.argv[1].rstrip("/")
TEMPLATES = json.load(open(sys.argv[2]))["pages"]
VIEWPORTS = [("phone", 390, 844), ("desktop", 1440, 900)]
problems = []
checked = 0


def watch(page, where):
    def console(msg):
        # The 404 template answers 404 on purpose; the browser logs that.
        if where.startswith("not-found") and "404" in msg.text:
            return
        if msg.type == "error":
            problems.append(f"{where}: console error: {msg.text[:160]}")

    def failed(request):
        if urlparse(request.url).netloc == urlparse(BASE).netloc:
            problems.append(f"{where}: request failed: {request.url} {request.failure}")

    def response(resp):
        same = urlparse(resp.url).netloc == urlparse(BASE).netloc
        if same and resp.status >= 400 and resp.request.resource_type != "document":
            problems.append(f"{where}: {resp.status} for {resp.url}")

    page.on("console", console)
    page.on("pageerror", lambda err: problems.append(f"{where}: page error: {err}"))
    page.on("requestfailed", failed)
    page.on("response", response)


with sync_playwright() as p:
    browser = p.chromium.launch(headless=True)
    for vp, width, height in VIEWPORTS:
        for name, path in TEMPLATES.items():
            ctx = browser.new_context(viewport={"width": width, "height": height})
            ctx.add_init_script("try{localStorage.setItem('kestro-lang-hint','dismissed')}catch(e){}")
            page = ctx.new_page()
            where = f"{name} {vp} da"
            watch(page, where)
            resp = page.goto(BASE + path)
            page.wait_for_load_state("networkidle")
            expected = 404 if name == "not-found" else 200
            if resp.status != expected:
                problems.append(f"{where}: document {resp.status}, expected {expected}")
            checked += 1
            # The language switch: the English version is linked and answers.
            switch = page.locator('a[hreflang="en"], a[lang="en"]').first
            if name != "not-found":
                if switch.count() == 0:
                    problems.append(f"{where}: no link to the English version")
                else:
                    href = switch.get_attribute("href")
                    where_en = f"{name} {vp} en"
                    page_en = ctx.new_page()
                    watch(page_en, where_en)
                    resp_en = page_en.goto(BASE + href if href.startswith("/") else href)
                    page_en.wait_for_load_state("networkidle")
                    checked += 1
                    if resp_en.status != 200:
                        problems.append(f"{where_en}: {href} answered {resp_en.status}")
                    elif page_en.locator("html").get_attribute("lang") != "en":
                        problems.append(f"{where_en}: {href} is not marked lang=en")
            ctx.close()

        # Menus and the form, once per size.
        ctx = browser.new_context(viewport={"width": width, "height": height})
        page = ctx.new_page()
        watch(page, f"menus {vp}")
        page.goto(BASE + "/")
        page.wait_for_load_state("networkidle")
        if vp == "desktop":
            page.click("button[aria-controls=header-products]")
            if not page.locator("#header-products").is_visible():
                problems.append("desktop: the product menu did not open")
            elif page.locator("#header-products a").count() < 5:
                problems.append("desktop: the product menu has too few links")
            page.keyboard.press("Escape")
        else:
            page.click("button[aria-controls=mobile-menu]")
            if not page.locator("#mobile-menu").is_visible():
                problems.append("phone: the menu did not open")
        page.goto(BASE + "/kontakt")
        page.wait_for_load_state("networkidle")
        form = page.locator("main form").first
        form.locator("button[type=submit]").first.click()
        page.wait_for_timeout(500)
        invalid = page.locator("main form :invalid, main form [aria-invalid=true]").count()
        if not page.url.endswith("/kontakt"):
            problems.append(f"{vp}: an empty contact form left the page ({page.url})")
        if invalid == 0:
            problems.append(f"{vp}: an empty contact form showed no invalid field")
        ctx.close()
    browser.close()

print(f"checked {checked} page loads, menus and the contact form at 390 and 1440")
for line in problems:
    print("PROBLEM", line)
print("no problems" if not problems else f"{len(problems)} problems")
sys.exit(1 if problems else 0)
