"""Calendar integration through actual group journal and saved practice-set routes."""
import json
import os
from pathlib import Path
import runpy
from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[2]
helpers = runpy.run_path(str(Path(__file__).with_name("design-routes.py")))
golden, sdk = helpers["golden"], helpers["SDK"]
fixtures = json.loads(helpers["fixture_payload"](ROOT))
fixtures["set"]["group_id"] = fixtures["group"]["id"]

with sync_playwright() as pw, golden.serve(ROOT) as origin:
    browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH", "/tmp/chromium"), args=["--no-sandbox"])
    for width,height,theme,lang in [
        (320,568,"dark","mn"),(320,568,"light","en"),
        (844,320,"dark","en"),(1440,900,"light","mn"),
    ]:
        page = browser.new_page(viewport={"width":width,"height":height},color_scheme=theme)
        errors=[]
        page.on("pageerror",lambda error: errors.append(str(error)))
        def route(request):
            url=request.request.url
            if "@supabase/supabase-js" in url:
                request.fulfill(content_type="text/javascript",body=sdk)
            else:
                request.continue_() if url.startswith(origin+"/") else request.abort()
        page.route("**/*",route)
        page.add_init_script(
            "window.designFixture="+json.dumps(fixtures,ensure_ascii=False)+
            ";localStorage.setItem('erdene:site-language',"+json.dumps(lang)+");"
        )
        page.goto(origin+"/#groups/fixture-group",wait_until="domcontentloaded")
        journal=page.locator("#group-notes-view")
        journal_button=journal.locator(".group-calendar-trigger")
        journal_date=journal.locator("#group-day")
        journal_button.click()
        popup=journal.locator(".group-calendar-popup")
        month=popup.get_by_role("combobox",name="Month" if lang=="en" else "Сар")
        year=popup.get_by_role("spinbutton",name="Year" if lang=="en" else "Он")
        expect(popup).to_be_visible()
        date_before=journal_date.input_value()
        month.select_option("02")
        year.fill("2021");year.press("Enter")
        expect(year).to_have_value("2021")
        expect(month).to_have_value("02")
        expect(month.locator("option:checked")).to_have_text("February" if lang=="en" else "2-р сар")
        expect(popup.locator(".group-calendar-day")).to_have_count(28)
        expect(journal_date).to_have_value(date_before)
        expect(popup.get_by_role("button",name="Next month" if lang=="en" else "Дараагийн сар")).to_be_enabled()
        year.fill("2024");year.press("Enter")
        expect(popup.locator(".group-calendar-day")).to_have_count(35)
        leap=popup.locator("[data-date='2024-02-29']")
        leap.click()
        expect(popup).not_to_be_visible()
        expect(journal_date).to_have_value("2024-02-29")
        expect(journal_button).to_be_focused()
        journal_button.click()
        expect(leap).to_be_focused()
        page.keyboard.press("ArrowRight")
        expect(popup.locator("[data-date='2024-03-01']")).to_be_focused()
        expect(month).to_have_value("03")
        page.keyboard.press("Escape")
        expect(journal_button).to_be_focused()
        expect(journal_date).to_have_value("2024-02-29")
        journal_button.click()
        popup.locator(".group-calendar-today").click()
        expect(journal_date).to_have_value(date_before)
        journal_button.click()
        popup.locator(".group-calendar-clear").click()
        expect(journal_date).to_have_value("")
        expect(journal.locator("#group-today")).to_have_count(0)
        journal_button.click()
        popup.locator(".group-calendar-today").click()
        expect(journal_date).to_have_value(date_before)

        page.goto(origin+"/#groups/fixture-group/problemset/fixture-set",wait_until="domcontentloaded")
        page.locator("#group-practice-view button[data-icon=edit]").click()
        editor=page.locator(".practice-set-editor")
        native=editor.locator("#practice-set-date")
        button=editor.locator(".group-calendar-trigger")
        button.click()
        popup=editor.locator(".group-calendar-popup")
        month=popup.locator(".group-calendar-month")
        year=popup.locator(".group-calendar-year")
        expect(year).to_have_attribute("min","2000")
        expect(year).to_have_attribute("max","2100")
        expect(native).to_have_value(fixtures["set"]["practice_date"])
        month.select_option("01");year.fill("1984");year.press("Enter")
        expect(year).to_have_value("2000")
        expect(popup.locator(".group-calendar-arrow").first).to_be_disabled()
        expect(popup.locator("[data-date='1999-12-31']")).to_be_disabled()
        assert popup.evaluate("""e=>{
          const r=e.getBoundingClientRect(), head=e.querySelector('.group-calendar-head'), footer=e.querySelector('.group-calendar-footer');
          return r.width<=284 && r.left>=0 && r.top>=0 && r.right<=innerWidth+1 && r.bottom<=innerHeight+1
            && e.scrollWidth<=e.clientWidth && head.scrollWidth<=head.clientWidth && footer.scrollWidth<=footer.clientWidth;
        }""")
        assert page.evaluate("document.documentElement.scrollWidth===document.documentElement.clientWidth")
        expect(native).to_have_value(fixtures["set"]["practice_date"])
        popup.locator("[data-date='2000-01-15']").click()
        expect(native).to_have_value("2000-01-15")
        expect(editor).to_be_visible()
        page.keyboard.press("Escape")
        expect(editor).not_to_be_visible()
        assert not errors,errors
        print(f"PASS {width}×{height} {theme} {lang}: journal and set calendar year/month, bounds, selection, Escape, focus",flush=True)
        page.close()
    browser.close()
