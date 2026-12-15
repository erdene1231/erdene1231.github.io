"""Exercise the real Graph Studio bottom-edge resize, without live writes."""
import functools
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
import math
import os
from pathlib import Path
import threading

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[2]
KEY = 'erdene.graph-studio.v2'
START = {
    'type': 'diagram', 'kind': 'graph',
    'artboard': {'width': 320, 'height': 320, 'heightUnits': 100, 'font': 'sans', 'fontSize': 18},
    'nodes': [{'id': '1', 'label': 'Near bottom', 'x': 40, 'y': 82}],
    'edges': [],
}


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_): pass


def center(handle):
    b = handle.bounding_box()
    return round(b['x'] + b['width'] / 2), round(b['y'] + b['height'] / 2)


def storage(page):
    return page.evaluate("key => JSON.parse(localStorage.getItem(key))", KEY)


def height(canvas):
    return float(canvas.get_attribute('data-canvas-height'))


def run():
    with ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=ROOT)) as server:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        base = f'http://127.0.0.1:{server.server_port}'
        with sync_playwright() as pw:
            browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH', '/tmp/gs-chromium'), args=['--no-sandbox'])
            for width, touch in [(1360, False), (390, True)]:
                ctx = browser.new_context(viewport={'width': width, 'height': 920}, has_touch=touch)
                ctx.route('**/*', lambda route: route.continue_() if route.request.url.startswith(base + '/') else route.abort())
                ctx.add_init_script(f"localStorage.setItem({json.dumps(KEY)}, {json.dumps(json.dumps(START))}); localStorage.setItem('erdene:site-language','en');")
                page = ctx.new_page()
                errors = []
                page.on('pageerror', lambda error: errors.append(str(error)))
                page.goto(base + '/graph-studio.html?studio=graph', wait_until='domcontentloaded')
                canvas = page.locator('#gs-app .gs-canvas')
                handle = canvas.get_by_role('slider', name='Canvas height')
                expect(handle).to_be_visible()
                expect(handle).to_have_attribute('aria-valuenow', '100')
                frame = canvas.locator('.gs-coordinate-box')
                pixel_height = frame.bounding_box()['height']
                before = storage(page)
                x, y = center(handle)

                if touch:
                    # Mouse-mode Graph Studio tools should not consume a touch
                    # drag that began on the resize grip.
                    cdp = ctx.new_cdp_session(page)
                    cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [{'x': x, 'y': y}]})
                    cdp.send('Input.dispatchTouchEvent', {'type': 'touchMove', 'touchPoints': [{'x': x, 'y': y + 25}]})
                    expect(canvas.locator('.gs-canvas-height-guide')).to_be_visible()
                    cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []})
                else:
                    # Escape must cancel the visible preview without changing data.
                    page.mouse.move(x, y)
                    page.mouse.down()
                    page.mouse.move(x, y + 25, steps=5)
                    expect(canvas.locator('.gs-canvas-height-guide')).to_be_visible()
                    expect(canvas).to_have_attribute('data-canvas-height', '100')
                    assert storage(page) == before
                    page.keyboard.press('Escape')
                    page.mouse.up()
                    expect(canvas.locator('.gs-canvas-height-guide')).to_be_hidden()
                    assert storage(page) == before
                    page.mouse.move(x, y)
                    page.mouse.down()
                    page.mouse.move(x, y + 25, steps=5)
                    page.mouse.up()

                page.wait_for_function("e => +e.dataset.canvasHeight > 100", arg=canvas.element_handle())
                grown = height(canvas)
                assert math.isclose(grown, 100 + 2500 / pixel_height, abs_tol=.12 if touch else .02), (grown, pixel_height)
                added = storage(page)
                assert math.isclose(added['nodes'][0]['y'] * grown / 100, 82, abs_tol=.001)
                assert added['artboard']['width'] == 320
                page.keyboard.press('Control+z')
                expect(canvas).to_have_attribute('data-canvas-height', '100')
                assert storage(page) == before, storage(page)
                page.keyboard.press('Control+Shift+z')
                assert height(canvas) == grown
                page.keyboard.press('Control+z')
                expect(canvas).to_have_attribute('data-canvas-height', '100')

                handle.focus()
                page.keyboard.press('Home')
                expect(canvas).to_have_attribute('data-canvas-height', '10')
                smaller = storage(page)
                assert math.isclose(smaller['artboard']['contentScale'], .1)
                assert math.isclose(smaller['nodes'][0]['x'], 4)
                page.keyboard.press('ArrowDown')
                assert height(canvas) == 10
                page.keyboard.press('End')
                expect(canvas).to_have_attribute('data-canvas-height', '1000')
                page.keyboard.press('ArrowUp')
                assert height(canvas) == 1000
                page.locator('#gs-tab-new').click()
                dialog = page.locator('#gs-template-dialog')
                expect(dialog).to_be_visible()
                value = dialog.locator('#gs-new-height')
                expect(value).to_have_attribute('min', '10')
                value.fill('9.99')
                assert not value.evaluate("input => input.validity.valid")
                value.fill('10')
                expect(dialog.locator('#gs-template-preview [data-canvas-height]')).to_have_attribute('data-canvas-height', '10')
                dialog.locator('#gs-template-apply').click()
                expect(dialog).to_be_hidden()
                expect(canvas.and_(page.locator(':visible'))).to_have_attribute('data-canvas-height', '10')
                assert not errors, errors
                print(f'PASS {width}px: {"touch" if touch else "mouse/Escape"}, one undo/redo, keyboard bounds, saved fixed width, proportional fitting')
                ctx.close()
            browser.close()
        server.shutdown()


if __name__ == '__main__':
    run()
