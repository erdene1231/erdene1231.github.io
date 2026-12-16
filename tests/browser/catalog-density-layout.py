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
    for width in (320, 390, 480, 1440):
        for theme in ("light", "dark"):
            page = browser.new_page(viewport={"width":width, "height":690}, color_scheme=theme)
            errors = []
            page.on("pageerror", lambda error: errors.append(str(error)))
            page.add_init_script("window.fixtureCatalog=" + json.dumps(data) + ";")
            page.route("**/*", lambda r:r.fulfill(content_type="text/javascript",body=FIXTURE_SDK) if "@supabase/supabase-js" in r.request.url else r.continue_() if r.request.url.startswith(origin+"/") else r.abort())
            page.goto(origin+"/#library", wait_until="domcontentloaded")
            rows = page.locator("#problems .problem")
            expect(rows).to_have_count(len(data["problems"]))
            panel = page.locator("#catalog-filter-panel")
            search = page.locator("#search")
            toggles = page.locator("#library .catalog-toggles")
            if width<=480:
                expect(panel).not_to_have_attribute("open","")
                assert page.locator("main>.stats").bounding_box()["height"]<80
                assert rows.nth(1).bounding_box()["y"]+rows.nth(1).bounding_box()["height"]<=690
                assert search.bounding_box()["y"]>panel.bounding_box()["y"]
                assert abs(search.bounding_box()["y"]-page.locator("#shuffle-catalog").bounding_box()["y"])<3, (search.bounding_box(),page.locator("#shuffle-catalog").bounding_box(),page.locator(".catalog-search-row").bounding_box())
                expect(page.locator(".top-actions #site-language-toggle")).to_have_count(1)
                page.locator("#site-menu > summary").click()
                expect(page.locator("#site-navigation #site-refresh")).to_be_visible()
            else:
                assert page.locator(".top-actions #site-language-toggle").count()==1
            if width<=480:
                page.locator("#site-menu > summary").click()
            page.locator("#site-language-toggle").click()
            expect(page.locator("html")).to_have_attribute("lang","en")
            info = toggles.locator(".catalog-rating-info")
            assert info.locator("svg").is_visible()
            info.get_by_label("About ratings").click()
            expect(info.locator(".rating-legend")).to_be_visible()
            info.get_by_label("About ratings").press("Escape")
            expect(info.locator(".rating-legend")).to_be_hidden()
            expect(toggles.locator(".catalog-view-icon")).to_be_visible()
            panel.evaluate("e=>e.open=true")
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
                if width<=480:
                    expect(row.locator(".number")).to_be_hidden()
                    assert row.locator(".problem-meta small.catalog-phone-label").is_visible()
                    expect(row.locator(".catalog-score")).to_contain_text("/100")
                else:
                    expect(row.locator(".number")).to_be_visible()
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
            if width==480:
                page.set_viewport_size({"width":1100,"height":690})
                expect(page.locator(".top-actions #site-language-toggle")).to_have_count(1)
                expect(page.locator(".progress-stat #progress")).to_have_count(1)
                expect(rows.first.locator(".number")).to_be_visible()
            if width == 390:
                panel.evaluate("e=>e.open=false")
                search.fill("Apartments")
                expect(rows).to_have_count(1)
                expect(rows.first.locator("a.open")).to_contain_text("Apartments")
                page.locator("#reset-filters").click()
                expect(rows).to_have_count(len(data["problems"]))
                page.evaluate("location.hash='#home'")
                expect(page.locator(".top-actions #site-language-toggle")).to_have_count(1)
                expect(page.locator("#site-navigation #site-refresh")).to_have_count(1)
                page.evaluate("location.hash='#library'")
                expect(page.locator(".top-actions #site-language-toggle")).to_have_count(1)
            assert not errors, errors
            page.close()
            print(f"{width}px {theme}: three catalog densities passed")
    browser.close()
