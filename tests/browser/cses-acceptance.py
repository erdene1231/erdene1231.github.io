"""Verify CSES sort/menu/layout in the actual route with local, read-only fixtures."""
import json
import os
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

from design_golden import FIXTURE_SDK, serve

ROOT = Path(__file__).resolve().parents[2]
rows = [p for p in json.loads((ROOT / "problems.json").read_text())["problems"] if p["source"] == "CSES"]
data = {"problems": rows, "knownIds": [p["id"] for p in rows]}
out = os.getenv("CSES_SCREENSHOTS")
if out:
    Path(out).mkdir(parents=True, exist_ok=True)

with sync_playwright() as playwright, serve(ROOT) as origin:
    browser = playwright.chromium.launch(
        executable_path=os.getenv("CHROMIUM_PATH", "/usr/bin/chromium"),
        args=["--no-sandbox"])
    for width in map(int, os.getenv("CSES_TEST_WIDTHS", "320,360,390,768,1024,1440").split(",")):
        for theme in ("dark", "light"):
            for locale in ("mn", "en"):
                height = 960 if width == 1440 else 844
                page = browser.new_page(viewport={"width": width, "height": height}, color_scheme=theme)
                errors = []
                page.on("pageerror", lambda error: errors.append(str(error)))
                page.add_init_script("window.fixtureCatalog=" + json.dumps(data) + ";"
                                     + "localStorage.setItem('think-cp:v2:guest', JSON.stringify({progress:{"
                                     + "'cses-1068':{status:'solved',notes:''},'cses-1083':{status:'trying',notes:''}}}));"
                                     + f'localStorage.setItem("erdene:site-language","{locale}");')
                page.route("**/*", lambda r: r.fulfill(content_type="text/javascript", body=FIXTURE_SDK)
                           if "@supabase/supabase-js" in r.request.url else
                           r.continue_() if r.request.url.startswith(origin + "/") else r.abort())
                page.goto(origin + "/#cses", wait_until="domcontentloaded")
                root = page.locator("#cses")
                expect(root.locator(".cses-task")).to_have_count(400)
                expect(root.locator(".cses-category")).to_have_count(18)
                section = root.locator(".cses-category").first
                records = section.locator(".cses-task")
                original = records.evaluate_all("rows=>rows.map(row=>row.dataset.csesId)")
                expect(records.first.locator(".cses-rate")).to_have_text("95.8%")
                href = records.first.locator("a").get_attribute("href")
                expect(records.first.locator(".cses-counts")).to_have_text("186 693 / 194 853")
                assert page.evaluate("document.documentElement.scrollWidth<=innerWidth"), (width,theme,locale)
                parity = out and width in (390, 1440) and locale == "mn"
                if parity:
                    page.screenshot(path=f"{out}/16-{width}-{theme}.png", animations="disabled")
                toggle = section.locator(".cses-rate-button")
                menu = section.locator(".cses-sort-menu")
                trigger = menu.locator(".studio-row-trigger")
                trigger.press("ArrowDown")
                expect(trigger).to_have_attribute("aria-expanded","true")
                choices = menu.get_by_role("menuitemradio")
                expect(choices).to_have_count(5)
                expect(choices.first).to_have_attribute("aria-checked","true")
                popup = menu.get_by_role("menu")
                box = popup.bounding_box()
                assert box and box["x"] >= 0 and box["y"] >= 0 and box["x"] + box["width"] <= width + 1 and box["y"] + box["height"] <= height + 1, (box, width)
                if parity:
                    page.screenshot(path=f"{out}/17-{width}-{theme}.png", animations="disabled")
                choices.first.press("Escape")
                expect(trigger).to_be_focused()
                expect(trigger).to_have_attribute("aria-expanded","false")
                assert trigger.locator("span").evaluate("e=>e.scrollWidth<=e.clientWidth+1")
                for direction in ("descending","ascending"):
                    toggle.click()
                    expect(section.locator("th.cses-rate")).to_have_attribute("aria-sort",direction)
                    assert trigger.locator("span").evaluate("e=>e.scrollWidth<=e.clientWidth+1")
                    ids = records.evaluate_all("rows=>rows.map(row=>row.dataset.csesId)")
                    values = records.locator(".cses-counts").all_text_contents()
                    ratios = [int(s)/int(a) for s,a in [v.replace(" ","").split(" / ") for v in values]]
                    assert ratios==sorted(ratios,reverse=direction=="descending") and set(ids)==set(original)
                    expect(section.locator('[data-cses-id="1068"] a')).to_have_attribute("href",href)
                    expect(section.locator('[data-cses-id="1068"] .cses-mark')).to_have_class("cses-mark solved")
                    expect(section.locator('[data-cses-id="1083"] .cses-mark')).to_have_class("cses-mark trying")
                    expect(section.locator('.cses-progress')).to_have_text("1 / 24")
                    if parity:
                        page.screenshot(path=f"{out}/{'18' if direction == 'descending' else '19'}-{width}-{theme}.png", animations="disabled")
                trigger.click()
                expect(choices.last).to_have_attribute("aria-checked","true")
                choices.first.click()
                assert original == records.evaluate_all("rows=>rows.map(row=>row.dataset.csesId)")
                expect(section.locator("th.cses-rate")).to_have_attribute("aria-sort","none")
                root.locator(".cses-jump:visible").select_option("graph-algorithms")
                expect(root.locator("#cses-graph-algorithms-heading")).to_be_focused()
                if width == 390:
                    cell=records.first.locator(".cses-counts")
                    name=records.first.locator(".cses-task-name")
                    assert cell.bounding_box()["y"] > name.bounding_box()["y"]
                assert not errors, errors
                page.close()
    browser.close()
print("CSES acceptance: 6 widths × 2 themes × 2 languages; active sort, accessible popup, category/link preservation, 400 rows.")
