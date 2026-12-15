"""A graph's explicit Force target follows its own Ctrl+Alt transform."""
import functools
import http.server
import json
import os
from pathlib import Path
import threading

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[2]
KEY = 'erdene.graph-studio.v2'
DOC = {
    'type': 'diagram', 'kind': 'graph',
    'artboard': {'width': 640, 'height': 640, 'heightUnits': 100},
    'nodes': [{'id': str(i), 'label': str(i), 'x': x, 'y': y, 'size': 30, 'labelSize': 18}
              for i, (x, y) in enumerate([(20, 25), (38, 43), (62, 30), (75, 49), (57, 65), (76, 78)], 1)],
    'edges': [['1', '2'], ['3', '4'], ['5', '6']],
    'layers': [{'name': f'Layer {i+1}', 'members': [['node', str(2*i+1)], ['node', str(2*i+2)], ['edge', i]],
                **({'forceLength': [17, 31][i]} if i < 2 else {})} for i in range(3)]
}

class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args): pass

def main():
    server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=ROOT))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    base = f'http://127.0.0.1:{server.server_port}'
    try:
        with sync_playwright() as pw:
            browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'),
                                         args=['--no-sandbox', '--disable-dev-shm-usage'])
            page = browser.new_page(viewport={'width': 1390, 'height': 930})
            page.route('**/*', lambda r: r.continue_() if r.request.url.startswith(base) else r.abort())
            page.add_init_script(f'if (!localStorage.getItem({json.dumps(KEY)})) localStorage.setItem({json.dumps(KEY)}, {json.dumps(json.dumps(DOC))})')
            page.goto(base + '/graph-studio.html?studio=graph')
            board = page.locator('.gs-canvas')
            number = page.locator('[data-force-edge-length]')
            def state():
                return page.evaluate('(key) => JSON.parse(localStorage.getItem(key))', KEY)
            def resize(node, proportional=True, delta=28):
                board.locator(f'[data-node="{node}"]').click(modifiers=['Control', 'Alt'] if proportional else ['Control'])
                grip = board.locator('[data-object-resize-handle="se"]').bounding_box()
                x, y = grip['x'] + grip['width']/2, grip['y'] + grip['height']/2
                page.mouse.move(x, y)
                page.mouse.down()
                page.mouse.move(x+delta, y+delta, steps=8)
                page.mouse.up()
            def ratio(base, result):
                return (result['nodes'][1]['x']-result['nodes'][0]['x'])/(base['nodes'][1]['x']-base['nodes'][0]['x'])
            def check(base, result):
                expect(number).to_have_value(str(result['layers'][0]['forceLength']))
                k = ratio(base, result)
                assert abs(k - result['layers'][0]['forceLength']/base['layers'][0]['forceLength']) < 1e-6
                assert abs(k - result['nodes'][0]['size']/base['nodes'][0]['size']) < 1e-6
                assert result['layers'][1:] == base['layers'][1:]
                return k
            before = state()
            resize(1)
            after = state()
            assert check(before, after) > 1
            resize(1, delta=-27)
            smaller = state()
            assert check(after, smaller) < 1
            page.keyboard.press('Control+z')
            assert state() == after
            page.keyboard.press('Control+Shift+z')
            assert state() == smaller
            resize(1, proportional=False)
            stretched = state()
            assert ratio(smaller, stretched) > 1
            assert stretched['layers'] == smaller['layers']
            resize(5)
            assert state()['layers'] == smaller['layers']
            expect(number).to_have_value('')
            page.reload()
            board.locator('[data-node="1"]').click()
            assert abs(float(number.input_value()) - smaller['layers'][0]['forceLength']) < 1e-9
            browser.close()
            print('Ctrl+Alt grow/shrink, Ctrl only, Undo/Redo, other layers, Auto and reload passed')
    finally:
        server.shutdown()
        server.server_close()

if __name__ == '__main__':
    main()
