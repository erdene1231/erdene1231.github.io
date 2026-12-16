"""Board SVG fixture, real standalone editor and synchronized height controls."""
import json
import os
from pathlib import Path
import runpy
from playwright.sync_api import expect,sync_playwright

fixture=runpy.run_path(str(Path(__file__).with_name('graph-mobile-workspace.py')))
sample={"type":"diagram","kind":"graph","artboard":{"width":800,"height":480,"heightUnits":39.22},"nodes":[{"id":"x","label":"x","x":30,"y":25}],"edges":[],"shapes":[],"shapesOnly":True}
with fixture['serve']() as base,sync_playwright() as w:
    browser=w.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'),args=['--no-sandbox','--disable-dev-shm-usage'])
    for width,height,lang,theme in [(1363,936,'mn','light'),(390,844,'en','dark'),(568,320,'mn','dark')]:
        ctxt=fixture['new_context'](browser,width,height,lang,theme,width<700)
        ctxt.add_init_script("localStorage.setItem('erdene.graph-studio.v2',"+json.dumps(json.dumps(sample))+");")
        page=ctxt.new_page()
        page.goto(base+'/graph-studio.html?studio=graph')
        ws=page.locator('.gs-document:visible .gs-workspace')
        if width<700: ws.locator('.gs-inspector-toggle').click()
        pane=ws.locator('.gs-properties-window')
        board=pane.locator('.gs-board-reference')
        top=board.locator('[data-canvas-height-input]')
        rng=board.locator('[data-board-height-control=range]')
        mirror=board.locator('[data-board-height-control=mirror]')
        expect(top).to_have_value('39.22')
        expect(page.locator('link[data-graph-studio-board-reference-css]')).to_have_count(1)
        expect(board.locator('input[type=range]:visible')).to_have_count(1)
        expect(board.locator('input[readonly]').first).to_have_css('height','34px')
        expect(mirror).to_have_value('39.22')
        expect(rng).to_have_value('39.22')
        assert page.evaluate('document.documentElement.scrollWidth===document.documentElement.clientWidth')
        if folder:=os.getenv('GRAPH_BOARD_SCREENSHOTS'):
            Path(folder).mkdir(parents=True,exist_ok=True)
            print('Geometry', {key:pane.locator(selector).first.bounding_box() for key,selector in [('pane','.gs-board-reference'),('picker','.gs-ins-header select'),('height','[data-canvas-height-input]'),('slider','[data-board-height-control=mirror]'),('switch','.gs-switch'),('help','.gs-board-empty')]},flush=True)
            page.screenshot(path=Path(folder)/f'board-{width}-{lang}-{theme}.png',animations='disabled')
        mirror.fill('72.5')
        mirror.press('Tab')
        expect(ws.locator('.gs-canvas')).to_have_attribute('data-canvas-height','72.5')
        expect(top).to_have_value('72.5')
        rng.focus()
        rng.press('End')
        expect(top).to_have_value('1000')
        expect(rng).to_be_focused()
        rng.press('Home')
        expect(top).to_have_value('10')
        expect(mirror).to_have_value('10')
        switch=board.locator('[data-shapes-only]')
        switch.uncheck()
        expect(switch).not_to_be_checked()
        assert ws.locator('.gs-canvas [data-node="x"]').count()==1
        typography=board.locator('.gs-board-typography')
        typography.locator('summary').click()
        expect(typography.locator('select')).to_be_visible()
        board.locator('.gs-board-footer summary').click()
        expect(board.locator('.gs-board-footer p')).to_be_visible()
        print(f'PASS {width}x{height}, {lang}/{theme}',flush=True)
        ctxt.close()
    browser.close()
