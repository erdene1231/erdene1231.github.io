"""Trusted mobile touch input in the standalone Graph Studio editor."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import os
from pathlib import Path
from threading import Thread

from playwright.sync_api import expect, sync_playwright


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def main():
    root = Path(__file__).resolve().parents[2]
    with ThreadingHTTPServer(('127.0.0.1', 0), partial(QuietHandler, directory=str(root))) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        base = f'http://127.0.0.1:{server.server_port}'
        browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'), args=[
            '--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu',
            '--disable-software-rasterizer', '--renderer-process-limit=1', '--no-zygote',
        ])
        ctx = browser.new_context(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True)
        ctx.route('**/*', lambda r: r.fulfill(content_type='text/javascript', body='window.THINK_CP_CONFIG={};')
                  if r.request.url.startswith(base+'/config.js?')
                  else r.continue_() if r.request.url.startswith(base) else r.abort())
        page = ctx.new_page()
        page.set_default_timeout(6000)
        errors = []
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.goto(base + '/graph-studio.html?studio=graph')
        board = page.locator('.gs-canvas')
        expect(board).to_be_visible()
        session = ctx.new_cdp_session(page)

        def touch(kind, *points):
            session.send('Input.dispatchTouchEvent', {'type': kind, 'touchPoints': [
                {'x': x, 'y': y, 'id': i} for i, x, y in points
            ]})

        def matrix():
            return board.evaluate("""b => {
              const w=b.querySelector(':scope > g[transform]');
              const m=new DOMMatrix(getComputedStyle(w).transform);
              return {tx:m.e,ty:m.f,z:m.a};
            }""")

        board.scroll_into_view_if_needed()
        old = matrix()
        box = board.bounding_box()
        x, y = round(box['x'] + box['width']/2), round(box['y'] + box['height']/2)
        touch('touchStart', (1, x-24, y), (2, x+24, y))
        touch('touchMove', (1, x-44, y), (2, x+44, y))
        page.wait_for_function('(z)=>new DOMMatrix(getComputedStyle(document.querySelector(".gs-world")).transform).a>z', arg=old['z'])
        scaled = matrix()
        touch('touchMove', (1, x-44+22, y+18), (2, x+44+22, y+18))
        page.wait_for_function('(e)=>new DOMMatrix(getComputedStyle(document.querySelector(".gs-world")).transform).e>=e+20', arg=scaled['tx'])
        shifted = matrix()
        assert abs(shifted['z']-scaled['z']) < .01, shifted
        assert abs(shifted['ty']-scaled['ty']-18) < 2, shifted
        touch('touchEnd')

        # Start on the drawing area in Add vertex mode. Neither two-finger
        # scrolling nor a lone swipe should add a vertex.
        page.get_by_role('button', name='+ Орой', exact=True).tap()
        expect(board).to_have_attribute('data-mode', 'node')
        original = board.locator('[data-node]').count()
        touch('touchStart', (1, x, y+20))
        touch('touchStart', (1, x, y+20), (2, x+32, y+20))
        touch('touchMove', (1, x, y+35), (2, x+32, y+35))
        touch('touchEnd')
        assert board.locator('[data-node]').count() == original
        touch('touchStart', (1, x, y+35))
        touch('touchMove', (1, x+30, y+35))
        touch('touchEnd')
        assert board.locator('[data-node]').count() == original

        # A regular tap still creates a vertex, and select-mode touch drag moves it.
        outline = board.locator('.gs-coordinate-box').bounding_box()
        # The mobile toolbar can change the fitted canvas height. Pick an
        # empty coordinate rather than relying on a screen pixel off center.
        tap_x = outline['x'] + .55 * outline['width']
        tap_y = outline['y'] + .56 * outline['height']
        page.touchscreen.tap(tap_x, tap_y)
        expect(board.locator('[data-node]')).to_have_count(original+1)
        node = board.locator('[data-node]').last
        page.get_by_role('button', name='Сонгох', exact=True).tap()
        expect(board).to_have_attribute('data-mode', 'select')
        node_id = node.get_attribute('data-node')
        b = node.bounding_box()
        nx, ny = b['x']+b['width']/2, b['y']+b['height']/2
        touch('touchStart', (1, nx, ny))
        touch('touchMove', (1, nx+22, ny+20))
        touch('touchEnd')
        page.wait_for_function('({left,id})=>document.querySelector(`.gs-canvas [data-node="${id}"]`)?.getBoundingClientRect().left>left', arg={"left": b['x']+10, "id": node_id})
        value = board.locator(f'[data-node-value="{node_id}"]')
        value.tap()
        value.tap()
        expect(page.locator('.gs-inline-text')).to_be_focused()
        assert not errors, errors
        browser.close()
    print('Graph Studio mobile pinch, two-finger pan, safe creation and touch drag passed')


if __name__ == '__main__':
    main()
