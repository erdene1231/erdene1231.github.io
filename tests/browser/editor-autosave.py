"""Check Settings and the Studio File menus with local fixtures only."""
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
  auth:{getSession:async()=>({data:{session:location.pathname.endsWith('graph-studio.html')&&!location.search.includes('signed-in')?null:{user}}}),onAuthStateChange:()=>{}},
  from(){return {select:()=>({eq:()=>Object.assign(Promise.resolve({data:[]}),{maybeSingle:async()=>({data:null})})})};},
  rpc:async name=>({data:name==='is_admin'?true:name==='get_admin_catalog'?[]:
   name==='admin_tutorial_workspace'?{catalog:[],drafts:[]}:null})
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

            tutorial = ctx.new_page()
            tutorial.goto(base + '/?studio=tutorial#admin-tutorials')
            expect(tutorial.locator('#tutorial-studio-library')).to_be_visible()
            tutorial.keyboard.press('Escape')
            problem = ctx.new_page()
            problem.goto(base + '/?studio=problem#admin-section')
            graph = ctx.new_page()
            graph.goto(base + '/graph-studio.html?studio=graph')
            storage = graph.locator('#gs-storage')
            expect(storage).to_contain_text('automatically')
            menus = [
                (tutorial, '#admin-tutorials .ts-file-menu summary', '#tutorial-file-auto-save'),
                (problem, '#ps-file-label', '#ps-auto-save'),
                (graph, '#gs-file-menu-toggle', '#gs-file-auto-save'),
            ]
            for studio, summary, item in menus:
                studio.locator(summary).click()
                action = studio.get_by_role('checkbox', name='Auto Save', exact=True)
                expect(action).to_have_attribute('id', item[1:])
                expect(action).to_be_checked()
                expect(action.locator('svg')).to_be_visible()
            if path := os.getenv('AUTOSAVE_MENU_SCREENSHOT'):
                graph.screenshot(path=path)
            graph.locator('#gs-file-auto-save').press('Space')
            for studio, _, item in menus:
                expect(studio.locator(item)).not_to_be_checked()
            expect(toggle).not_to_be_checked()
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
            for studio, _, item in menus:
                expect(studio.locator(item)).to_be_checked()
            print('Studio File menus: Graph, Tutorial and Problem show Auto Save and stay in sync with Settings')
            print('Editor autosave: Settings default, cross-tab toggle, manual Graph Save and resumed autosave verified')

            signed_in = ctx.new_page()
            signed_in.set_viewport_size({'width': 1440, 'height': 320})
            signed_in.goto(base + '/graph-studio.html?studio=graph&signed-in')
            save_existing = signed_in.locator('#gs-save-existing')
            expect(save_existing).not_to_have_attribute('hidden', '')
            signed_in.locator('#gs-file-menu-toggle').click()
            expect(save_existing).to_be_enabled()
            signed_in.locator('.gs-file-actions').evaluate(
                '(menu) => { menu.scrollTop = menu.scrollHeight }')
            expect(save_existing).to_be_in_viewport(ratio=1)
            if path := os.getenv('AUTOSAVE_SHORT_MENU_SCREENSHOT'):
                signed_in.screenshot(path=path)
            save_existing.click()
            expect(signed_in.locator('#gs-save-existing-dialog')).to_be_visible()
            print('Graph Studio: Save to Existing File is reachable at 1440×320 while signed in')
    finally:
        server.shutdown()


if __name__ == '__main__':
    main()
