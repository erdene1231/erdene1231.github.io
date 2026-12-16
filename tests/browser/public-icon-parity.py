#!/usr/bin/env python3
"""Exercise public and role-specific icon controls with the offline design fixture."""
import json
import os
from pathlib import Path
import runpy

from playwright.sync_api import expect, sync_playwright

routes = runpy.run_path(str(Path(__file__).with_name("design-routes.py")))
root = Path(__file__).resolve().parents[2]


def check(browser, origin, width, lang, theme):
    page = browser.new_page(viewport={"width": width, "height": 844}, color_scheme=theme,
                            reduced_motion="reduce")
    page.set_default_timeout(6000)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))

    def offline(route):
        url = route.request.url
        if "@supabase/supabase-js" in url:
            route.fulfill(content_type="text/javascript", body=routes["SDK"])
        elif url.startswith(origin + "/"):
            route.continue_()
        else:
            route.abort()

    page.route("**/*", offline)
    page.add_init_script("window.designFixture=" + routes["fixture_payload"](root) +
                         ";localStorage.setItem('erdene:site-language'," + json.dumps(lang) + ");")
    loc = page.locator

    def visit(fragment, selector):
        page.goto(origin + "/" + fragment, wait_until="domcontentloaded")
        expect(loc(selector).first).to_be_visible()
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), fragment

    def check_dialog(button, dialog, icon):
        control = loc(button)
        control.hover()
        control.press("Enter")
        expect(loc(dialog)).to_be_visible()
        expect(loc(dialog + " [data-icon=" + icon + "]")).to_be_visible()
        bounds = loc(dialog).bounding_box()
        assert 0 <= bounds["x"] and bounds["x"] + bounds["width"] <= width
        page.keyboard.press("Escape")
        expect(loc(dialog)).to_be_hidden()
        expect(control).to_be_focused()

    visit("", "#home-title")
    expect(loc(".home-cms-actions a").first).to_have_attribute("target", "_blank")
    expect(loc("svg[data-ui-icon]")).to_have_count(0)
    assert loc("svg.ui-icon").evaluate_all("""icons => icons.length > 20 && icons.every(svg =>
        svg.childElementCount && svg.getAttribute('aria-hidden') === 'true'
        && svg.getAttribute('focusable') === 'false')""")
    visit("#community", "#leaderboard-list .person")
    loc("#people-search").fill("absent")
    expect(loc("[data-community-empty] [data-icon=search-x]")).to_be_visible()
    loc("#people-search").fill("")
    expect(loc("#leaderboard-list .person")).to_be_visible()
    expect(loc("[data-community-empty]")).to_have_count(0)
    visit("#groups", ".group-card")
    check_dialog("#group-create", "#group-editor[open]", "check")
    loc(".group-card").first.click()
    loc("#group-practice-tab").click()
    check_dialog(".practice-title-row button", ".practice-dialog[open]", "list-checks")
    visit("#groups/fixture-group/problemset/fixture-set", ".practice-assignment-row")
    expect(loc(".practice-assignment-row button")).to_have_text(["100 / 100", "42 / 100"])
    toolbar = loc(".practice-action-icon:visible")
    assert toolbar.count() >= 4
    assert toolbar.evaluate_all("""buttons=>buttons.every(b =>
        b.getAttribute('aria-label') && b.querySelector('svg.ui-icon'))""")
    loc(".practice-action-icon:has([data-icon=chart-column])").first.click()
    expect(loc(".practice-standing").first).to_be_visible()
    visit("#admin", ".admin-hub-chevron")
    expect(loc("#admin .admin-hub-chevron")).to_have_count(6)
    visit("#learning-admin", ".learning-quality summary")
    summary = loc(".learning-quality summary").first
    summary.press("Enter")
    expect(loc(".learning-quality details[open]").first).to_be_visible()
    assert not errors, errors
    page.close()
    print("Public controls OK", width, lang, theme)


if __name__ == "__main__":
    with sync_playwright() as pw, routes["golden"].serve(root) as local:
        browser = pw.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH", "/tmp/gs-chromium"),
                                     args=["--no-sandbox"])
        for scenario in [(320, "en", "dark"), (390, "mn", "light"),
                         (768, "mn", "dark"), (1440, "en", "light")]:
            check(browser, local, *scenario)
        browser.close()
