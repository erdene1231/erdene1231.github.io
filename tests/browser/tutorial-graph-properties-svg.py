"""Approved/16-Graph-block.svg: geometry, theme and native controls on four sheets."""
import json
import os
import runpy
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

helper = runpy.run_path(str(Path(__file__).with_name("tutorial-studio-modes.py")))
golden = helper["golden"]
fixture = helper["data"]
sdk = helper["sdk"]
root = Path(__file__).resolve().parents[2]
shots = os.getenv("TUTORIAL_GRAPH_PROPERTIES_SHOTS")

def render(browser, origin, width, theme, language="mn"):
    page = browser.new_page(viewport={"width": width, "height": 1000},
                            color_scheme=theme, has_touch=width < 600)
    page.route("**/*", lambda r: r.fulfill(content_type="text/javascript", body=sdk)
               if "@supabase/supabase-js" in r.request.url else
               r.continue_() if r.request.url.startswith(origin + "/") else r.abort())
    data = fixture()
    lesson = data["lesson"]
    lesson["title"] = "Хоёртын хайлт"
    lesson["sections"][0]["title"] = "Гол санаа"
    lesson["sections"][0]["blocks"] = [{
        "type": "diagram", "kind": "array", "studioVisual": True,
        "key": "00000000-0000-4000-8000-000000000077",
        "captionAbove": "Дундах элементийг сонгох", "caption": "Дундах индекс mid = 3",
        "rows": [["2", "4", "6", "9", "13", "17", "24"]], "highlights": ["0:3"],
    }]
    lesson["translations"]["en"]["sections"] = lesson["sections"]
    page.add_init_script(f"window.designFixture={json.dumps(data)};window.draftRevision=0;"
                         f"localStorage.setItem('erdene:site-language','{language}');"
                         f"localStorage.setItem('erdene:theme','{theme}');")
    page.goto(origin + "/index.html?studio=tutorial&tutorial-editor=fixture-lesson#admin-tutorials")
    card = page.locator(".ts-graph-properties")
    expect(card).to_be_visible(timeout=12000)
    if width >= 850:
        for key in ("outline", "inspector"):
            pane = page.locator(f"[data-ts-pane-toggle={key}]")
            if pane.get_attribute("aria-expanded") == "true":
                pane.click()
    page.evaluate("document.fonts.ready")
    if width in (390, 1240):
        x, w = (29, 332) if width == 390 else (167, 906)
        for sel, expected in {
            "[data-visual-caption=captionAbove]": (x,502,w,42),
            ".editor-visual-preview": (x,554,w,174),
            ".ts-graph-properties-edit": (x,743,208,40),
            "[data-visual-caption=caption]": (x,818,w,42),
            "[data-open-block-picker]": (x,877,w,40),
        }.items():
            rect = page.locator(sel).first.bounding_box()
            assert all(abs(a-b) <= 1 for a,b in zip(rect.values(), expected)), (sel, rect, expected)
        field, line = (("rgb(27, 42, 59)", "rgb(53, 73, 94)") if theme == "dark"
                       else ("rgb(242, 245, 248)", "rgb(210, 219, 228)"))
        preview = card.locator(".editor-visual-preview")
        assert preview.evaluate("e=>[getComputedStyle(e).backgroundColor,getComputedStyle(e).borderTopColor,getComputedStyle(e).borderRadius]") == [field,line,"9px"]
        expect(card.locator("table td")).to_have_text(["2", "4", "6", "9", "13", "17", "24"])
        td = card.locator("table td").first.bounding_box()
        assert abs(td["height"] - 44) <= 1 and abs(td["width"] - (36 if width == 390 else 118)) <= 1, td
        if shots:
            Path(shots).mkdir(parents=True, exist_ok=True)
            page.screenshot(path=str(Path(shots)/f"{width}-{theme}.png"), animations="disabled")
    assert page.evaluate("document.documentElement.scrollWidth === innerWidth")
    zoom = card.get_by_role("button", name="Enlarge visual preview" if language=="en" else "Дүрсийг томруулж харах")
    zoom.click()
    expect(zoom).to_have_attribute("aria-pressed", "true")
    zoom.click()
    expect(zoom).to_have_attribute("aria-pressed", "false")
    caption = card.locator("[data-visual-caption=caption]")
    caption.fill("Зассан тайлбар")
    expect(caption).to_have_value("Зассан тайлбар")
    expect(page.locator(".ts-save-indicator")).to_have_attribute("data-state","dirty")
    print(f"PASS {width}px {theme} {language}: SVG geometry/palette or narrow overflow; native options and draft")
    page.close()

with sync_playwright() as p, golden.serve(root) as origin:
    browser = p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/tmp/gs-chromium'), args=["--no-sandbox"])
    for width in (390,1240):
        for theme in ("light","dark"):
            render(browser,origin,width,theme)
    render(browser,origin,320,"dark","en")
    browser.close()
