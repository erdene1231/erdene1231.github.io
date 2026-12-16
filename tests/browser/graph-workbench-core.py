"""The shared Graph Studio workbench: semantic groups, disclosures and phone UI."""
import functools
import http.server
import json
import os
from pathlib import Path
import threading
from playwright.sync_api import expect, sync_playwright
from graph_workbench_controls import advanced, board, layout

ROOT=Path(__file__).resolve().parents[2]


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*_): pass


def exercise(page,base,language,width,theme):
    page.add_init_script(f"localStorage.setItem('erdene-club:theme','{theme}');"
                         f"localStorage.setItem('erdene:site-language','{language}');")
    page.goto(base+'/graph-studio.html?studio=graph',wait_until='domcontentloaded')
    work=page.locator('.gs-workspace')
    expect(work.locator('[data-node]')).to_have_count(5)
    names=['Edit','Draw','View'] if language=='en' else ['Засах','Зурах','Харах']
    for key,name in zip(('edit','draw','view'),names):
        expect(work.get_by_role('group',name=name,exact=True)).to_have_attribute('data-toolgroup',key)
    expect(work.locator('[data-mode-tool=select]')).to_have_attribute('aria-pressed','true')
    expect(work.locator('.gs-shape-menu')).not_to_have_attribute('open','')
    work.locator('.gs-shape-menu summary').click()
    expect(work.locator('.gs-shape-menu')).to_have_attribute('open','')
    work.locator('.gs-shape-menu button').first.press('Escape')
    expect(work.locator('.gs-shape-menu')).not_to_have_attribute('open','')
    expect(work.locator('.gs-shape-menu summary')).to_be_focused()

    aside=work.locator('.gs-inspector');toggle=work.locator('.gs-inspector-toggle')
    canvas=work.locator('.gs-canvas')
    expect(toggle).to_have_attribute('aria-expanded','false' if width<700 else 'true')
    assert aside.is_visible()==(width>=700)
    assert work.locator('.gs-layers').evaluate('e=>e.open')==(width>=700)
    if width>=700:
        rail=work.locator('.gs-toolbar').bounding_box()
        scene=canvas.bounding_box()
        options=work.locator('.gs-viewbar').bounding_box()
        assert rail['width']<=60 and rail['x']+rail['width']<=scene['x']+1
        assert options['y']+options['height']<=scene['y']+1
        assert aside.bounding_box()['x']>=scene['x']+scene['width']-1
        # Keyboard and mouse reach the same panels without altering the drawing.
        canvas.press('F6')
        layer=aside.locator('.gs-layers')
        expect(layer.locator('summary')).to_be_focused()
        expect(layer).to_have_attribute('open','')
        layer.locator('summary').press('F6')
        expect(aside.locator('.gs-ins-title h2')).to_be_focused()
        page.keyboard.press('Shift+F6')
        expect(layer.locator('summary')).to_be_focused()
        page.keyboard.press('Shift+F6')
        expect(canvas).to_be_focused()
        page.keyboard.press('Shift+F6')
        expect(work.locator('[data-mode-tool=select]')).to_be_focused()
        page.keyboard.press('Shift+F6')
        expect(aside.locator('.gs-ins-title h2')).to_be_focused()
    before=canvas.bounding_box()['width']
    target=canvas.locator('[data-node="1"]')
    target.tap() if width<700 else target.click()
    if width<700:toggle.click()
    expect(toggle).to_have_attribute('aria-expanded','true')
    expect(aside).to_be_visible()
    layers=aside.locator('.gs-layers')
    if not layers.evaluate('e=>e.open'):
        if width<700:work.locator('.gs-mobile-layers').click()
        else:layers.locator('summary').click()
    rename=layers.locator('.gs-layer-name')
    expect(rename).to_have_value('')
    expect(rename).to_have_attribute('placeholder','Layer 1')
    if width>=700:
        page.locator('#site-language').evaluate("(e,v)=>{e.value=v;e.dispatchEvent(new Event('change',{bubbles:true}))}",'mn' if language=='en' else 'en')
        expect(rename).to_have_attribute('placeholder','Layer 1')
        expect(rename).to_have_value('')
        page.locator('#site-language').evaluate("(e,v)=>{e.value=v;e.dispatchEvent(new Event('change',{bubbles:true}))}",language)
    rename.press('Enter')
    expect(rename).to_have_value('')
    if width<700:work.locator('.gs-mobile-layers').click()
    expect(work.locator('[data-properties=node]')).not_to_have_attribute('open','')
    advanced(work,'node')
    expect(work.locator('[data-properties=node]')).to_have_attribute('open','')
    draft=page.evaluate("localStorage.getItem('erdene.graph-studio.v2')")
    assert draft is None, draft
    expect(work.locator('[data-node="1"]')).to_have_class('gs-node gs-active')
    board(work)
    expect(work.locator('[data-properties=node]')).to_have_count(0)
    expect(work.locator('.gs-board-reference [data-canvas-height-input]')).to_be_visible()
    toggle.click()
    expect(toggle).to_have_attribute('aria-expanded','false')
    expect(aside).to_be_hidden()
    if width>=700: assert canvas.bounding_box()['width']>before
    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
    assert page.evaluate("localStorage.getItem('erdene.graph-studio.v2')===null")
    # Standalone Studio already fills the window. Fullscreen is embed-only.
    expect(work.locator('.gs-fullscreen')).to_be_hidden()

    style=page.locator('.gs-drawing').evaluate("node=>[getComputedStyle(node).backgroundColor,getComputedStyle(node).color]")
    if out:=os.getenv('WORKBENCH_SCREENSHOTS'):
        dest=Path(out);dest.mkdir(parents=True,exist_ok=True)
        if width>=700:
            toggle.click()
            work.get_by_role('button',name='Fit the whole graph on the canvas' if language=='en' else 'Графыг бүхэлд нь багтаах').click()
            target.click()
            layers=aside.locator('.gs-layers')
            if not layers.evaluate('e=>e.open'): layers.locator('summary').click()
            page.locator('.gs-heading').scroll_into_view_if_needed()
        page.screenshot(path=dest/f'workbench-{language}-{theme}-{width}.png',full_page=True,animations='disabled')
    return style


def main():
    server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=ROOT))
    threading.Thread(target=server.serve_forever,daemon=True).start()
    base=f'http://127.0.0.1:{server.server_port}'
    try:
        with sync_playwright() as pw:
            b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'),args=['--no-sandbox','--disable-gpu'])
            palettes={}
            for width,height in [(1320,920),(390,844)]:
                for language,theme in [('mn','dark'),('en','light')]:
                    page=b.new_page(viewport={'width':width,'height':height},has_touch=width<700)
                    errors=[]
                    page.on('pageerror',lambda e:errors.append(str(e)))
                    page.route('**/*',lambda r:r.continue_() if r.request.url.startswith(base) else r.abort())
                    palettes[theme]=exercise(page,base,language,width,theme)
                    assert not errors,errors
                    page.close()
            b.close()
        assert palettes['dark']!=palettes['light'],palettes
        print('PASS: Edit/Draw/View, focus/disclosure, collaborative controls, contextual inspector, standalone fullscreen visibility, bilingual palettes and non-mutating layout.')
    finally:
        server.shutdown();server.server_close()


if __name__=='__main__':main()
