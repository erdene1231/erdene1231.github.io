"""Exercise managed layers, lock guards and geometry from the standalone Studio."""
import functools
import http.server
import json
import os
import threading
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

from graph_workbench_controls import expand, inspector

ROOT = Path(__file__).resolve().parents[2]
DOC = {
    "type": "diagram", "kind": "graph", "artboard": {"width": 700, "height": 400},
    "nodes": [{"id": "A", "label": "A", "x": 22, "y": 20},
              {"id": "B", "label": "B", "x": 63, "y": 20}],
    "edges": [["A", "B"]], "edgeStyles": [{"direction": "none"}],
    "shapes": [{"type": "rect", "x": 11, "y": 57, "w": 22, "h": 15}],
    "layerOrder": [["graph", 0], ["shape", 0]]
}


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


def export(page):
    with page.expect_download() as output:
        page.locator('#gs-file-menu-toggle').click()
        page.locator('#gs-export').click()
    return json.loads(Path(output.value.path()).read_text())


def run(browser, base, width):
    mobile = width < 700
    with browser.new_context(viewport={'width': width, 'height': 860},
                             has_touch=mobile, is_mobile=mobile) as ctx:
        ctx.route('**/*', lambda r: r.continue_() if r.request.url.startswith(base+'/') else r.abort())
        errors = []
        page = ctx.new_page()
        page.on('pageerror', lambda exc: errors.append(str(exc)))
        page.goto(base+'/graph-studio.html?studio=graph', wait_until='domcontentloaded')
        page.locator('#gs-file').set_input_files({'name': 'layers.json',
            'mimeType': 'application/json', 'buffer': json.dumps(DOC).encode()})
        w = page.locator('.gs-workspace')
        canvas = w.locator('.gs-canvas')
        expect(canvas.locator('[data-scene-layer="shape:0"]')).to_have_count(1)
        inspector(w)
        expand(w, '.gs-layers')
        layers = w.locator('.gs-layers')
        action = lambda key: layers.locator(f'[data-layer-action="{key}"]')
        active = layers.locator('[aria-current=true]')
        name = layers.locator('.gs-layer-name')
        assert export(page) == DOC
        canvas.focus()
        canvas.press('+')
        camera = w.locator('.gs-world').get_attribute('transform')
        action('new').click()
        name.fill('Annotations')
        name.press('Enter')
        expect(active).to_have_text('Annotations')
        created = export(page)
        assert [r['members'] for r in created['layers']] == [
            [['node','A'], ['node','B'], ['edge',0]], [['shape',0]], []]
        assert 'layerOrder' not in created
        assert all(created[k] == v for k,v in DOC.items() if k != 'layerOrder')
        # Keyboard placement and the normal gallery both use the empty active layer.
        w.locator('.gs-shape-menu > summary').click()
        w.locator('.gs-shape-menu').get_by_role('button',name='+ Текст',exact=True).click()
        canvas.press('Enter')
        expect(canvas.locator('[data-scene-layer="layer:2"] [data-shape]')).to_have_count(1)
        content = export(page)
        assert content['layers'][2] == {'name':'Annotations','members':[['shape',1]]}
        assert all(content[k] == v for k,v in created.items() if k not in ('layers','shapes'))
        assert content['shapes'][0] == DOC['shapes'][0]
        action('lock').click()
        expect(action('lock')).to_have_attribute('aria-pressed','true')
        expect(action('all')).to_be_disabled()
        protected = export(page)
        w.locator('.gs-shape-menu > summary').click()
        w.locator('.gs-shape-menu').get_by_role('button',name='+ Текст',exact=True).click()
        canvas.press('Enter')
        assert export(page) == protected
        action('hide').click()
        expect(canvas.locator('[data-scene-layer="layer:2"]')).to_have_count(0)
        hidden = export(page)
        assert hidden['layers'][2] == {**content['layers'][2],'locked':True,'hidden':True}
        assert w.locator('.gs-world').get_attribute('transform') == camera
        # Reopen using the real file input and retain both flags and exact content.
        page.locator('#gs-file').set_input_files({'name':'saved.json','mimeType':'application/json',
                                                 'buffer':json.dumps(hidden).encode()})
        expect(canvas.locator('[data-scene-layer="layer:2"]')).to_have_count(0)
        assert export(page) == hidden
        active = layers.locator('[data-layer-type=layer][data-layer-id="2"]')
        active.click()
        action('hide').click()
        action('lock').click()
        active.locator('..').locator('[data-layer-shift="-1"]').click()
        moved = export(page)
        assert [r['name'] for r in moved['layers']] == [
            created['layers'][0]['name'],'Annotations',created['layers'][1]['name']]
        assert canvas.locator('[data-scene-layer]').evaluate_all(
            'rows=>rows.map(r=>r.dataset.sceneLayer)') == ['layer:0','layer:1','layer:2']
        w.locator('.gs-history button').first.click()
        assert export(page) == content
        expect(layers.locator('[aria-current=true]')).to_have_attribute('data-layer-id','2')
        w.locator('.gs-history button').last.click()
        assert export(page) == moved
        expect(layers.locator('[aria-current=true]')).to_have_attribute('data-layer-id','1')

        # A legacy selection group spans an editable and a protected layer.
        # Selecting it must never move its locked member or cascade-delete its connector.
        protected_group = {**content, 'groups': [[['shape',0],['shape',1]]],
                           'connectors':[{'from':0,'to':1,'direction':'none'}]}
        protected_group['layers'][2]['members'].append(['connector',0])
        protected_group['layers'][2]['locked'] = True
        page.locator('#gs-file').set_input_files({'name':'groups.json','mimeType':'application/json',
                                                  'buffer':json.dumps(protected_group).encode()})
        inspector(w)
        expect(w.get_by_label('Засах элемент',exact=True).locator('option[value="s1"]')).to_be_disabled()
        w.get_by_label('Засах элемент',exact=True).select_option('g0')
        canvas.focus()
        canvas.press('ArrowRight')
        shifted = export(page)
        assert shifted['shapes'][0]['x'] == protected_group['shapes'][0]['x']+1
        assert shifted['shapes'][1] == protected_group['shapes'][1]
        canvas.press('Delete')
        assert export(page) == shifted
        assert shifted['layers'] == protected_group['layers'] and shifted['groups'] == protected_group['groups']
        assert not errors, errors
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
        print(f'PASS {width}px create, rename, insert, hide, lock, reorder, JSON reopen, undo/redo')


if __name__ == '__main__':
    server=http.server.ThreadingHTTPServer(('127.0.0.1',0),
        functools.partial(Quiet,directory=ROOT))
    threading.Thread(target=server.serve_forever,daemon=True).start()
    try:
        with sync_playwright() as pw:
            browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'),
                args=['--no-sandbox','--disable-dev-shm-usage'])
            for width in (1280,390):
                run(browser,f'http://127.0.0.1:{server.server_port}',width)
            browser.close()
    finally:
        server.shutdown()
        server.server_close()
