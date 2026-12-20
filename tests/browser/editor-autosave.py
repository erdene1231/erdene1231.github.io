"""Check the real Settings and Graph Studio with local fixtures only."""
import functools
import http.server
import os
from pathlib import Path
import threading

from playwright.sync_api import expect, sync_playwright


ROOT = Path(__file__).resolve().parents[2]
SDK = """
export function createClient(){
 const user={id:'00000000-0000-0000-0000-000000000001',email:'fixture@example.invalid'};
 return {
  auth:{getSession:async()=>({data:{session:location.pathname.endsWith('graph-studio.html')?null:{user}}}),onAuthStateChange:()=>{}},
  from(){return {select:()=>({eq:()=>Object.assign(Promise.resolve({data:[]}),{maybeSingle:async()=>({data:null})})})};},
  rpc:async()=>({data:null})
 };
}
"""


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


def main():
    server = http.server.ThreadingHTTPServer(
        ('127.0.0.1', 0), functools.partial(Quiet, directory=str(ROOT)))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    base = f'http://127.0.0.1:{server.server_port}'
    try:
        with sync_playwright() as pw:
            browser = pw.chromium.launch(
                executable_path=os.getenv('CHROMIUM_PATH'), args=['--no-sandbox'])
            ctx = browser.new_context(viewport={'width': 1200, 'height': 850})
            ctx.add_init_script("localStorage.setItem('erdene:site-language','en')")

            def route(request):
                url = request.request.url
                if '@supabase/supabase-js' in url:
                    request.fulfill(content_type='text/javascript', body=SDK)
                elif url.startswith(base + '/'):
                    request.continue_()
                else:
                    request.abort()

            ctx.route('**/*', route)
            page = ctx.new_page()
            page.goto(base + '/index.html#home')
            account = page.locator('#account')
            expect(account).to_have_attribute('aria-controls', 'account-menu')
            account.click()
            page.locator('#account-menu-settings').click()
            toggle = page.get_by_role('checkbox', name='Editor autosave')
            expect(toggle).to_be_checked()

            graph = ctx.new_page()
            graph.goto(base + '/graph-studio.html?studio=graph')
            storage = graph.locator('#gs-storage')
            expect(storage).to_contain_text('automatically')
            toggle.uncheck()
            expect(storage).to_have_text('Autosave off')
            if path := os.getenv('AUTOSAVE_SCREENSHOT'):
                page.bring_to_front()
                page.locator('#auth').screenshot(path=path)
            graph.bring_to_front()
            node = graph.locator('[data-node="0"]')

            def move_node(dx):
                glyph = node.locator(':scope > :is(rect,circle)')
                box = glyph.bounding_box()
                x, y = box['x'] + box['width'] / 2, box['y'] + box['height'] / 2
                graph.mouse.move(x, y)
                graph.mouse.down()
                graph.mouse.move(x + dx, y + 20, steps=8)
                graph.mouse.up()

            move_node(40)
            expect(storage).to_have_text('Unsaved · Autosave off')
            key = 'erdene.graph-studio.v2'
            assert graph.evaluate('(key)=>localStorage.getItem(key)', key) is None
            graph.locator('#gs-file-menu-toggle').click()
            graph.locator('#gs-file-save').click()
            expect(storage).to_have_text('Draft saved in this browser.')
            saved = graph.evaluate('(key)=>localStorage.getItem(key)', key)
            assert saved is not None
            move_node(50)
            toggle.check()
            graph.wait_for_function(
                "([key,saved])=>localStorage.getItem(key)!==saved", arg=[key, saved])
            print('Editor autosave: Settings default, cross-tab toggle, manual Graph Save and resumed autosave verified')
    finally:
        server.shutdown()


if __name__ == '__main__':
    main()
