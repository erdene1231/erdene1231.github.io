"""Exercise Tutorial Studio's compact actions and native rich-text behavior."""
import functools
import http.server
import os
from pathlib import Path
import threading
from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[2]


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


server = http.server.ThreadingHTTPServer(
    ("127.0.0.1", 0), functools.partial(Quiet, directory=str(ROOT))
)
threading.Thread(target=server.serve_forever, daemon=True).start()
base = f"http://127.0.0.1:{server.server_port}"
fixture = """<!doctype html>
<html lang="mn"><head><meta name="viewport" content="width=device-width,initial-scale=1">
<link rel="stylesheet" href="/styles.css"><link rel="stylesheet" href="/theme.css">
<link rel="stylesheet" href="/studio-palette.css"><link rel="stylesheet" href="/tutorial-block-editor.css">
<link rel="stylesheet" href="/tutorial-studio.css"><link rel="stylesheet" href="/tutorial-editor-actions.css">
</head><body><form><section id="admin-tutorials"><div id="document"></div></section></form>
<script type="module">
import {mountBlockEditor} from '/tutorial-block-editor.js';
window.sections=[
  {key:'a',title:'Part A',blocks:[
    {key:'a1',type:'rich',content:[{text:'Alpha beta',marks:[]}]},
    {key:'a2',type:'heading',level:2,text:'Other block'}
  ]},
  {key:'b',title:'Part B',blocks:[]}
];
window.opens=[];window.submits=0;
window.editor=mountBlockEditor(document.querySelector('#document'),sections,{
  openGraphLibrary(opener,title){opens.push([opener.getAttribute('aria-haspopup'),title]);return ()=>{}}
});
document.querySelector('form').onsubmit=e=>{e.preventDefault();submits++};
</script></body></html>"""

try:
    with sync_playwright() as pw:
        browser = pw.chromium.launch(
            executable_path=os.environ.get("CHROMIUM_PATH", "/usr/bin/chromium"), args=["--no-sandbox"]
        )
        for width, theme in [(1200, "light"), (375, "dark")]:
            page = browser.new_page(viewport={"width": width, "height": 850}, has_touch=width < 700)
            page.route("**/editor-actions-fixture", lambda route: route.fulfill(body=fixture, content_type="text/html"))
            page.goto(base + "/editor-actions-fixture")
            page.evaluate("(theme)=>document.documentElement.dataset.theme=theme", theme)
            rich = page.locator(".block-rich-input")
            tools = page.locator(".tutorial-editor-rich-tools")
            expect(tools.locator("button.tutorial-editor-action svg")).to_have_count(6)
            expect(tools.locator("input[type=url]")).to_be_hidden()
            bold = tools.get_by_role("button", name="Bold", exact=True)
            expect(bold).to_have_css("background-color", "rgba(0, 0, 0, 0)")
            expect(bold).to_have_css("height", "34px" if width > 700 else "44px")
            expect(bold).to_have_attribute("aria-keyshortcuts", "Control+B Meta+B")

            def select_alpha():
                rich.focus()
                rich.evaluate("""e=>{
                    const node=document.createTreeWalker(e,NodeFilter.SHOW_TEXT).nextNode();
                    const range=document.createRange();range.setStart(node,0);range.setEnd(node,5);
                    const selected=window.getSelection();selected.removeAllRanges();selected.addRange(range);
                    document.dispatchEvent(new Event('selectionchange'));
                }""")

            select_alpha()
            rich.press("Control+b")
            expect(bold).to_have_attribute("aria-pressed", "true")
            assert page.evaluate("sections[0].blocks[0].content[0].marks[0]") == "bold"
            select_alpha()
            rich.press("Control+k")
            trigger = tools.get_by_role("button", name="Холбоос", exact=True)
            url = tools.get_by_role("textbox", name="Текстийн холбоос", exact=True)
            expect(trigger).to_have_attribute("aria-expanded", "true")
            expect(url).to_be_focused()
            url.fill("javascript:alert(1)")
            url.press("Enter")
            expect(url).to_have_attribute("aria-invalid", "true")
            assert page.evaluate("submits") == 0
            assert not page.evaluate("sections[0].blocks[0].content.some(r=>r.href)")
            url.fill("https://example.com")
            url.press("Escape")
            expect(url).to_be_hidden()
            expect(trigger).to_be_focused()
            trigger.click()
            url.fill("https://example.com")
            url.press("Enter")
            expect(url).to_be_hidden()
            expect(rich).to_be_focused()
            expect(rich.locator("a")).to_have_text("Alpha")
            assert page.evaluate("sections[0].blocks[0].content[0].href") == "https://example.com/"
            assert page.evaluate("submits") == 0

            section = page.locator(".editor-section").first
            section_toolbar = section.locator("..").locator(".tutorial-editor-section-actions")
            expect(section_toolbar.locator("svg")).to_have_count(4)
            expect(section_toolbar.get_by_role("button", name="↑ Хэсэг", exact=True)).to_be_disabled()
            first = section.locator(".editor-block").first
            expect(first.locator(".tutorial-editor-block-actions svg")).to_have_count(4)
            first.get_by_role("button", name="Block доош зөөх", exact=True).click()
            assert page.evaluate("sections[0].blocks.map(b=>b.key)") == ["a2", "a1"]
            first.get_by_role("button", name="Хувилах", exact=True).click()
            assert page.evaluate("sections[0].blocks.length") == 3
            first.get_by_role("button", name="Хасах", exact=True).click()
            assert page.evaluate("sections[0].blocks.length") == 2
            expect(section.locator("[data-insert-graph]")).to_have_count(0)
            opener = section.locator("[data-open-block-picker]")
            opener.click()
            picker = page.locator("dialog[open]")
            expect(picker).to_be_visible()
            expect(picker.locator('[data-block-option="rich"]')).to_be_focused()
            page.keyboard.press("ArrowDown")
            assert not picker.locator('[data-block-option="rich"]').evaluate("e => e === document.activeElement")
            page.keyboard.press("Escape")
            expect(picker).to_be_hidden()
            expect(opener).to_be_focused()
            opener.click()
            picker.locator('[data-block-option="graph-studio"]').press("Enter")
            graph = section.get_by_role("button", name="Graph Studio-оос оруулах", exact=True)
            expect(graph.locator("svg")).to_have_count(1)
            graph.click()
            assert page.evaluate("opens[0]") == ["dialog", "1. Part A"]
            section_toolbar.get_by_role("button", name="Хэсэг хувилах", exact=True).click()
            assert page.evaluate("sections.map(s=>s.title)") == ["Part A", "Part A", "Part B"]
            section_toolbar.get_by_role("button", name="Хэсэг хасах", exact=True).click()
            assert page.evaluate("sections.map(s=>s.title)") == ["Part A", "Part B"]
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
            print(f"PASS {width}px {theme}: icon sizes, formatting, link validation/focus, action boundaries and Graph Studio opener", flush=True)
            page.close()
        browser.close()
finally:
    server.shutdown()
