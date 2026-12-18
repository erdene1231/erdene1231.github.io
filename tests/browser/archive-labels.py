"""Check mobile archive typography and labels in the real site routes."""
import json
import os
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

from design_golden import FIXTURE_SDK, serve

ROOT = Path(__file__).resolve().parents[2]
rows = [p for p in json.loads((ROOT / "problems.json").read_text())["problems"]
        if p["source"] in ("CSES", "IOI", "EGOI")]
rows.append({**next(p for p in rows if p["source"] == "IOI"),
             "id": "task-90001", "number": 90001, "title": "USACO 2025 — Fixture",
             "ref": "USACO25 Fixture", "source": "USACO", "sourceCategory": "2025",
             "url": "https://usaco.org/index.php?page=viewproblem2&cpid=1485"})
data = {"problems": rows, "knownIds": [p["id"] for p in rows]}

def check_select(locator):
    expect(locator).to_be_visible()
    widths = locator.evaluate("""el => {
      const s = getComputedStyle(el), context = document.createElement('canvas').getContext('2d');
      context.font = s.fontWeight + ' ' + s.fontSize + ' ' + s.fontFamily;
      return {
        available: el.clientWidth - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight),
        required: context.measureText(el.selectedOptions[0].text).width
      };
    }""")
    assert widths["available"] >= widths["required"] + 3, widths

with sync_playwright() as playwright, serve(ROOT) as origin:
    browser = playwright.chromium.launch(
        executable_path=os.getenv("CHROMIUM_PATH", "/usr/bin/chromium"),
        args=["--no-sandbox"])
    for width in (320, 360, 390, 480, 768, 1440):
        for locale, theme in (("mn", "light"), ("en", "dark"), ("mn", "dark"), ("en", "light")):
            page = browser.new_page(viewport={"width": width, "height": 844}, color_scheme=theme)
            page.add_init_script("window.fixtureCatalog=" + json.dumps(data) + ";"
                                 + f'localStorage.setItem("erdene:site-language","{locale}");')
            page.route("**/*", lambda r: r.fulfill(content_type="text/javascript", body=FIXTURE_SDK)
                       if "@supabase/supabase-js" in r.request.url else
                       r.continue_() if r.request.url.startswith(origin + "/") else r.abort())
            page.goto(origin + "/#cses", wait_until="domcontentloaded")
            expect(page.locator("#cses .cses-task")).to_have_count(400)
            expect(page.locator("#cses-title")).to_have_css("letter-spacing", "normal")
            check_select(page.locator("#cses .cses-jump:visible"))
            sort = page.locator("#cses .cses-sort-menu").first
            trigger = sort.locator(".studio-row-trigger")
            trigger.click()
            sort.get_by_role("menuitemradio", name="Их бодогдсоноор" if locale == "mn" else "Most solved").click()
            expect(trigger).to_contain_text("Их бодогдсоноор" if locale == "mn" else "Most solved")
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
            page.goto(origin + "/#olympiads", wait_until="domcontentloaded")
            expect(page.locator("#olympiads-title")).to_have_text("Олимпиадууд" if locale == "mn" else "Olympiads")
            expect(page.locator(".olympiad-crumbs")).to_be_hidden()
            for family in ("IOI", "USACO"):
                page.locator(f'.olympiad-card[href="#olympiads/{family.lower()}"]').click()
                title = page.locator("#olympiads-title")
                expect(title).to_have_text(family)
                expect(title).to_have_css("letter-spacing", "normal")
                expect(page.locator(".olympiad-title-count")).to_be_visible()
                expect(page.locator(".olympiad-grid .olympiad-card").first).to_be_visible()
                assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
                page.locator('.olympiad-crumbs a[href="#olympiads"]').click()
                expect(page.locator(".olympiad-crumbs")).to_be_hidden()
            page.close()
    browser.close()
print("Archive label checks passed: 4 routes × 6 widths × 2 languages × 2 themes.")
