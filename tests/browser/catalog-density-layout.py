"""Browser smoke test across catalog densities, using synthetic data."""
import json
import os
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
from design_golden import serve, fixture, FIXTURE_SDK

ROOT = Path(__file__).resolve().parents[2]
data = fixture(ROOT)
data["problems"][0]["tags"] = ["a longer topic " + str(i) for i in range(10)]
with sync_playwright() as playwright, serve(ROOT) as origin:
    browser = playwright.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH", "/usr/bin/chromium"), args=["--no-sandbox"])
    for width in (320, 480, 1440):
        for theme in ("light", "dark"):
            page = browser.new_page(viewport={"width":width, "height":900}, color_scheme=theme)
            errors = []
            page.on("pageerror", lambda error: errors.append(str(error)))
            page.add_init_script("window.fixtureCatalog=" + json.dumps(data) + ";")
            page.route("**/*", lambda r:r.fulfill(content_type="text/javascript",body=FIXTURE_SDK) if "@supabase/supabase-js" in r.request.url else r.continue_() if r.request.url.startswith(origin+"/") else r.abort())
            page.goto(origin+"/#library", wait_until="domcontentloaded")
            rows = page.locator("#problems .problem")
            expect(rows).to_have_count(len(data["problems"]))
            panel = page.locator("#catalog-filter-panel")
            panel.evaluate("e=>e.open=true")
            page.locator("#site-language").select_option("en")
            expect(panel.locator("summary")).to_have_text("Filters")
            if width<=480:
                source, status, tag = panel.evaluate("e=>['#source','#status-filter','#tag-filter'].map(id=>e.querySelector(id).getBoundingClientRect().top)")
                assert source < status and abs(status-tag)<1, (source,status,tag)
            page.locator("#show-tags").check()
            for mode in ("comfortable","compact","minimalist"):
                page.locator("#problem-density").select_option(mode)
                row=rows.first
                link=row.locator("a.open")
                expect(link).to_have_attribute("href", "/#problem/task-1")
                if mode!="minimalist":
                    expect(row.locator(".arrow svg")).to_have_count(1)
                    if width<=480:
                        tags=row.locator(".tag-chips")
                        expect(tags).to_have_css("flex-wrap","wrap")
                        assert tags.evaluate("e=>e.clientWidth>=e.scrollWidth")
                else:
                    row.locator(".catalog-status-select").select_option("solved")
                    expect(row.locator(".minimal-status")).to_have_attribute("data-status","solved")
                    assert row.locator(".minimal-status").evaluate("e=>getComputedStyle(e,'::after').borderLeftWidth")== "2px"
                    row.locator(".catalog-status-select").select_option("trying")
                    assert "linear-gradient" in row.locator(".minimal-status").evaluate("e=>getComputedStyle(e,'::before').backgroundImage")
                assert page.evaluate("document.documentElement.scrollWidth===document.documentElement.clientWidth")
            assert not errors, errors
            page.close()
            print(f"{width}px {theme}: three catalog densities passed")
    browser.close()
