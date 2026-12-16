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
    page.locator('#site-language').evaluate("(e,v)=>{e.value=v;e.dispatchEvent(new Event('change',{bubbles:true}))}",'en')
    work = page.locator('.gs-document:visible .gs-workspace')
    button = lambda name: work.get_by_role('button', name=name, exact=True)
    field = lambda name: work.get_by_label(name, exact=True)
    canvas = work.locator('.gs-canvas')
    def insert(category, item):
        if phone and work.locator('.gs-mobile-close-properties').is_visible():work.locator('.gs-mobile-close-properties').click()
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
        field('Category options 4').click()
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
        if phone:work.locator('.gs-mobile-picker').click()
        work.locator('.gs-ins-header>select').select_option('s'+str(index))
        field('Category options 3').click()
        button('Move category down 3').click()
        expect(field('Category 4')).to_be_focused()
        button('Remove category 4').click()
        expect(field('Category 3')).to_be_focused()
        assert shapes()[index]['series'] == original['series'][:3]
        if chart=='pie':
            set_field('Value 1','0')
            set_field('Value 2','0')
            prior=shapes()[index]
            assert [v['value'] for v in prior['series'][:2]]==[0,0]
            assert prior['series'][2]['value']>0
            set_field('Value 3','0')
            assert shapes()[index]==prior
            if not button('Remove category 3').is_visible():field('Category options 3').click()
            button('Remove category 3').click()
            assert shapes()[index]==prior
            expect(work.locator('.gs-local-notice')).to_have_count(0)
    for category, item in [('diagrams','array'),('diagrams','matrix'),('table','table')]:
        insert(category,item)
        expect(canvas.locator('g[data-cell]').first).to_be_visible()
    grid=canvas.locator('[data-shape="4"]')
    cell=lambda r,c:grid.locator(f'g[data-cell="{r},{c}"] > rect')
    panel=work.locator('.gs-properties-window')
    cell(1,1).click()
    panel.locator('[data-table-settings] > summary').click()
    cols=panel.locator('[data-table-count=columns]')
    cols.fill('4');cols.press('Tab')
    cell(1,1).click()
    set_field('Cell value','$q^2$')
    original=shapes()[-1]
    cell(1,3).click(modifiers=['Shift'])
    expect(panel.locator('[data-table-selection]')).to_have_text('B2 : D2')
    panel.locator('input[type=color]').evaluate("e=>{e.value='#34abcd';e.dispatchEvent(new Event('change',{bubbles:true}))}")
    changed=shapes()[-1]
    assert changed['rows']==original['rows']
    assert changed['cellColors']=={**original.get('cellColors',{}),**dict.fromkeys(('1,1','1,2','1,3'),'#34abcd')}
    button('Merge cells').click()
    assert shapes()[-1]['merges']==[[1,1,1,3]]
    button('Unmerge cells').click()
    assert shapes()[-1]['rows']==original['rows']
    button('Select row').click()
    expect(canvas.locator('[data-table-cell-selected]')).to_have_count(4)
    button('Select column').click()
    expect(canvas.locator('[data-table-cell-selected]')).to_have_count(3)
    if phone:work.locator('.gs-mobile-close-properties').click()
    button('Undo').click()
    assert shapes()[-1]['merges']==[[1,1,1,3]]
    button('Redo').click()
    assert shapes()[-1]['merges']==[]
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
