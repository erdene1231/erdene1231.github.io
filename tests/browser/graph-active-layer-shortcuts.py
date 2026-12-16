"""Canvas-only shortcuts and active-layer selection in the real standalone editor."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
import os
from pathlib import Path
from threading import Thread

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[2]
DRAFT = 'erdene.graph-studio.v2'
SCENE = {
    'type': 'diagram', 'kind': 'graph', 'artboard': {'width': 720, 'height': 400},
    'nodes': [{'id': 'a', 'label': 'A', 'x': 20, 'y': 25},
              {'id': 'b', 'label': 'B', 'x': 55, 'y': 25}],
    'edges': [['a', 'b']], 'connectors': [{'from': 0, 'to': 'a'}],
    'shapes': [
        {'type': 'table', 'x': 10, 'y': 52, 'w': 30, 'h': 22,
         'rows': [['$n$']], 'merges': []},
        {'type': 'text', 'x': 64, 'y': 73, 'text': 'Caption $x^2$'},
        {'type': 'text', 'x': 45, 'y': 90, 'text': 'Hidden'},
        {'type': 'text', 'x': 85, 'y': 85, 'text': 'Locked'},
    ],
}
LAYERS = [
    {'name': 'Graph and table', 'members': [['node', 'a'], ['node', 'b'], ['edge', 0],
                                            ['shape', 0], ['connector', 0]]},
    {'name': 'Formula', 'members': [['shape', 1]]},
    {'name': 'Empty', 'members': []},
    {'name': 'Hidden', 'hidden': True, 'members': [['shape', 2]]},
    {'name': 'Locked', 'locked': True, 'members': [['shape', 3]]},
]


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


def exercise(browser, base, width, mac=False):
    ctx = browser.new_context(viewport={'width': width, 'height': 890},
                              is_mobile=width < 600, has_touch=width < 600)
    if mac:
        ctx.add_init_script("Object.defineProperty(Navigator.prototype,'platform',{get:()=> 'MacIntel'}); Object.defineProperty(Navigator.prototype,'userAgentData',{get:()=>({platform:'macOS'})});")
    primary = 'Alt' if mac else 'Control'
    ctx.route('**/*', lambda r: r.continue_() if r.request.url.startswith(base + '/') else r.abort())
    page = ctx.new_page()
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.goto(base + '/graph-studio.html?studio=graph', wait_until='domcontentloaded')
    work = page.locator('.gs-document:visible')
    stage = work.locator('.gs-canvas')
    expect(stage).to_be_visible()
    page.locator('#site-language').evaluate("(e,v)=>{e.value=v;e.dispatchEvent(new Event('change',{bubbles:true}))}",'en')

    def upload(doc):
        count=page.locator('.gs-document').count()
        page.locator('#gs-file').set_input_files({
            'name': 'synthetic.json', 'mimeType': 'application/json',
            'buffer': json.dumps(doc).encode(),
        })
        expect(stage.locator('[data-node=a]')).to_have_count(1)
        expect(page.locator('.gs-document')).to_have_count(count+1)

    def stored():
        with page.expect_download() as download:
            page.locator('#gs-file-menu-toggle').click()
            page.locator('#gs-export').click()
        return json.loads(Path(download.value.path()).read_text())

    def selected():
        return set(stage.locator('[data-node].gs-active,[data-edge].gs-active,'
                                 'g[data-shape].gs-shape-active,g[data-connector].gs-active')
                   .evaluate_all("""els=>els.map(e=>['node','edge','shape','connector']
                     .map(k=>e.hasAttribute('data-'+k)?k+':'+e.dataset[k]:null).find(Boolean))"""))

    # On earlier graph documents the implicit topology is its own layer.
    upload(SCENE)
    stage.locator('[data-node=a]').click()
    stage.press(primary+'+a')
    assert selected() == {'node:a', 'node:b', 'edge:0'}, selected()
    assert page.evaluate('window.getSelection().isCollapsed')
    assert 'layers' not in stored()
    if mac:
        stage.locator('[data-node=a]').click(modifiers=['Alt','Shift'])
        assert selected() == {'node:a','node:b'}, selected()

    upload({**SCENE, 'layers': LAYERS})
    assert len(stored()['layers'])==5
    baseline = stored()
    if not work.locator('.gs-inspector').is_visible():
        work.locator('.gs-inspector-toggle').click()
    layers = work.locator('.gs-layers')
    if not layers.evaluate('e=>e.open'):
        if width<600:work.locator('.gs-mobile-layers').click()
        else:layers.locator('summary').click()

    def click_layer(index):
        if not work.locator('.gs-inspector').is_visible():
            work.locator('.gs-inspector-toggle').click()
        layers.locator(f'[data-layer-type=layer][data-layer-id="{index}"]').click()

    # Choose one object, then include all and only its editable siblings.
    stage.locator('[data-node=a]').click()
    stage.press('+')
    stage.press('h')
    expect(stage).to_have_attribute('data-mode', 'pan')
    stage.press('ArrowRight')
    page.evaluate('()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r())))')
    # Tool changes resize the view bar. Compare the camera in viewport units.
    def camera():
        return stage.evaluate('''e=>{
          const m=e.querySelector('.gs-world').transform.baseVal.consolidate().matrix;
          return [m.a,m.e/e.clientWidth,m.f/e.clientHeight].map(v=>v.toFixed(6))
        }''')
    transform=camera()
    stage.press('Meta+a')
    mixed = {'node:a', 'node:b', 'edge:0', 'shape:0', 'connector:0'}
    assert selected() == mixed, selected()
    assert camera()==transform,(transform,camera())
    assert stored() == baseline
    # Undo and redo affect a real nudge and skip the selection operation.
    stage.press('ArrowRight')
    nudged = stored()
    assert nudged['nodes'][0]['x'] == baseline['nodes'][0]['x'] + 1
    assert nudged['shapes'][0]['x'] == baseline['shapes'][0]['x'] + 1
    assert nudged['shapes'][1:] == baseline['shapes'][1:]
    stage.press(primary+'+z')
    assert stored() == baseline
    stage.press(primary+'+Shift+z')
    assert stored() == nudged

    click_layer(1)
    action = layers.locator('[data-select-layer-all]')
    expect(action).to_have_accessible_name('Select all in layer')
    if width < 600:
        action.tap()
    else:
        action.click()
    assert selected() == {'shape:1'}, selected()
    expect(stage).to_be_focused()

    # Real editable text fields and normal page text retain native selection.
    text = page.get_by_label('Shape text', exact=True)
    text.press('Control+a')
    assert text.evaluate('e=>e.selectionStart===0 && e.selectionEnd===e.value.length')
    text.press('t')
    expect(stage).to_have_attribute('data-mode', 'select')
    text.fill(SCENE['shapes'][1]['text'])
    text.press('Tab')
    outside = page.locator('#theme-toggle')
    outside.press('Control+a')
    assert page.evaluate('!window.getSelection().isCollapsed')
    page.evaluate('window.getSelection().removeAllRanges()')

    for idx in (2, 3, 4):
        click_layer(idx)
        stage.press(primary+'+a')
        assert not selected(), (idx, selected())
        if idx in (3, 4):
            expect(action).to_be_disabled()
    assert stored() == nudged
    click_layer(1)
    for key, mode in [('p', 'path'), ('t', 'text'), ('v', 'select')]:
        stage.press(key)
        expect(stage).to_have_attribute('data-mode', mode)
    assert not errors, errors
    ctx.close()


if __name__ == '__main__':
    server = ThreadingHTTPServer(('127.0.0.1', 0), partial(Quiet, directory=ROOT))
    Thread(target=server.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as pw:
            browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'),
                                         args=['--no-sandbox', '--disable-dev-shm-usage'])
            for width in (1280, 390):
                exercise(browser, f'http://127.0.0.1:{server.server_port}', width)
            exercise(browser, f'http://127.0.0.1:{server.server_port}', 1280, mac=True)
            browser.close()
    finally:
        server.shutdown()
        server.server_close()
    print('PASS active layer keyboard/touch selection, tools, native text selection, camera and history')
