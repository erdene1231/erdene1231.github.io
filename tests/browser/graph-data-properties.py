"""Gallery chart and table controls through the Studio UI on desktop and touch layouts."""
from functools import partial
from http.server import ThreadingHTTPServer
import os
from pathlib import Path
import runpy
from threading import Thread
from playwright.sync_api import expect, sync_playwright
from graph_workbench_controls import inspector

gallery = runpy.run_path(str(Path(__file__).with_name('graph-insert-gallery.py')))
ROOT = Path(__file__).resolve().parents[2]

def exercise(browser, base, width):
    phone = width < 600
    context = browser.new_context(viewport={'width': width, 'height': 870},
                                  has_touch=phone, is_mobile=phone, accept_downloads=True)
    context.route('**/*', lambda r: r.continue_() if r.request.url.startswith(base+'/') else r.abort())
    page = context.new_page()
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(base+'/graph-studio.html?studio=graph')
    page.locator('#site-language').select_option('en')
    work = page.locator('.gs-workspace')
    button = lambda name: work.get_by_role('button', name=name, exact=True)
    field = lambda name: work.get_by_label(name, exact=True)
    canvas = work.locator('.gs-canvas')
    def insert(category, item):
        dialog = gallery['open_gallery'](page, category, item)
        gallery['apply'](dialog)
        inspector(work)
    def set_field(name, value):
        inp = field(name)
        inp.fill(value)
        inp.press('Tab')
    def shapes():
        return gallery['save_json'](page)['shapes']
    for index, chart in enumerate(('pie', 'bar')):
        insert('charts', chart)
        button('Add category').click()
        expect(field('Category 4')).to_be_focused()
        set_field('Category 4', '$x_i$')
        set_field('Value 4', '13' if chart == 'pie' else '-13')
        swatch = field('Color 4')
        swatch.fill('#227788')
        swatch.dispatch_event('change')
        original = shapes()[index]
        up = button('Move category up 4')
        up.scroll_into_view_if_needed()
        panel = work.locator('.gs-inspector')
        offset = panel.evaluate('e=>e.scrollTop')
        up.click()
        expect(button('Move category up 3')).to_be_focused()
        assert abs(panel.evaluate('e=>e.scrollTop') - offset) <= 2, (width,chart,offset,panel.evaluate('e=>e.scrollTop'))
        moved = shapes()[index]
        assert moved['series'] == original['series'][:2] + [original['series'][3], original['series'][2]]
        expect(canvas.locator(f'[data-shape-type={chart}] [data-series-label="2"].graph-math-label')).to_have_attribute('data-math-ready','true')
        button('Undo').click()
        assert shapes()[index] == original
        button('Redo').click()
        assert shapes()[index] == moved
        inspector(work)
        work.locator('.gs-inspector select').first.select_option('s'+str(index))
        button('Move category down 3').click()
        expect(field('Category 4')).to_be_focused()
        button('Remove category 4').click()
        expect(field('Category 3')).to_be_focused()
        assert shapes()[index]['series'] == original['series'][:3]
    for category, item in [('diagrams','array'),('diagrams','matrix'),('table','table')]:
        insert(category,item)
        expect(work.locator('.gs-data-grid')).to_be_visible()
    grid = work.locator('.gs-data-grid')
    cell = lambda address: grid.locator('[data-field="'+address+'"]')
    cell('B2').click()
    set_field('Cell value','$q^2$')
    button('Select row').click()
    expect(field('Cell value')).to_have_value('$q^2$')
    button('Select column').click()
    expect(cell('B3')).to_have_attribute('aria-pressed','true')
    expect(cell('A2')).to_have_attribute('aria-pressed','false')
    button('Select row').click()
    expect(grid.locator('button[aria-pressed=true]')).to_have_count(3)
    button('Merge cells').click()
    expect(cell('A2')).to_be_focused()
    button('Unmerge cells').click()
    expect(cell('B2')).to_have_text('$q^2$')
    cell('B2').click()
    button('Select column').click()
    expect(grid.locator('button[aria-pressed=true]')).to_have_count(3)
    button('Merge cells').click()
    expect(cell('B1')).to_be_focused()
    button('Unmerge cells').click()
    cell('B2').click()
    original = shapes()[-1]
    button('Insert row above').click()
    expect(cell('B2')).to_be_focused()
    expect(cell('B3')).to_have_text('$q^2$')
    button('Insert column to the left').click()
    expect(cell('C3')).to_have_text('$q^2$')
    inserted = shapes()[-1]
    button('Remove selected row').click()
    expect(cell('C2')).to_have_text('$q^2$')
    button('Undo').click()
    assert shapes()[-1] == inserted
    button('Redo').click()
    inspector(work)
    work.locator('.gs-inspector select').first.select_option('s4')
    cell('B2').click()
    button('Remove selected column').click()
    expect(cell('B2')).to_have_text('$q^2$')
    assert shapes()[-1] == original
    # Horizontal grid position survives range/merge redraws on a wide editable table.
    for _ in range(8):
        button('Add column').click()
    cell('K2').click()
    scroll = work.locator('.gs-data-scroll')
    left = scroll.evaluate('e=>e.scrollLeft')
    assert left > 0
    button('Select column').click()
    expect(grid.locator('button[aria-pressed=true]')).to_have_count(3)
    assert abs(scroll.evaluate('e=>e.scrollLeft')-left) <= 2
    for a, b in [('A1','B1'),('E1','F1')]:
        cell(a).click()
        button('Select range').click()
        cell(b).click()
        button('Merge cells').click()
    button('Select row').click()
    button('Unmerge cells').click()
    expect(cell('B1')).to_be_visible()
    expect(cell('F1')).to_be_visible()
    assert shapes()[-1]['merges'] == []
    button('Undo').click()
    assert shapes()[-1]['merges'] == [[0,0,1,2],[0,4,1,2]]
    assert not errors, errors
    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
    context.close()

if __name__ == '__main__':
    server=ThreadingHTTPServer(('127.0.0.1',0),partial(gallery['Quiet'],directory=ROOT))
    Thread(target=server.serve_forever,daemon=True).start()
    try:
        with sync_playwright() as p:
            browser=p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'),
                                      args=['--no-sandbox','--disable-dev-shm-usage'])
            for width in (1280,390):
                exercise(browser,f'http://127.0.0.1:{server.server_port}',width)
            browser.close()
        print('PASS gallery bar, pie, array, matrix, and table Properties on 1280px and 390px touch layouts')
    finally:
        server.shutdown()
        server.server_close()
