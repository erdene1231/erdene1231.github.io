"""Verify the CSES archive with the app shell and a read-only catalog fixture."""
import functools
import http.server
import json
import os
import threading
from pathlib import Path
from playwright.sync_api import expect, sync_playwright

root = Path(__file__).resolve().parents[2]
pool = json.loads((root / 'problems.json').read_text())['problems']
problems = [p for p in pool if p['source'] == 'CSES']
fixture = json.dumps({'problems': problems, 'knownIds': [p['id'] for p in problems]})
sdk = """export const createClient=()=>({
 auth:{getSession:async()=>({data:{session:null}}),onAuthStateChange(){}},
 rpc:async(name)=>({data:name==='get_catalog'?window.fixture:name==='is_admin'?false:[]})
});"""


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


server = http.server.ThreadingHTTPServer(('127.0.0.1', 0),
    functools.partial(Quiet, directory=str(root)))
threading.Thread(target=server.serve_forever, daemon=True).start()
base = f'http://127.0.0.1:{server.server_port}'
try:
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH', '/usr/bin/chromium'),
                                     args=['--no-sandbox'])
        for width, theme in [(360, 'dark'), (1300, 'light')]:
            page = browser.new_page(viewport={'width': width, 'height': 900}, color_scheme=theme)
            def route(request):
                url = request.request.url
                if '@supabase/supabase-js' in url:
                    request.fulfill(content_type='text/javascript', body=sdk)
                elif url.startswith(base):
                    request.continue_()
                else:
                    request.abort()
            page.route('**/*', route)
            page.add_init_script('window.fixture=' + fixture)
            page.goto(base + '/#home')
            nav = page.locator('.site-nav [data-route="cses"]')
            page.locator('#site-menu summary').click()
            nav.click()
            page.locator('#site-language-toggle').click()
            archive = page.locator('#cses')
            intro = archive.get_by_role('region', name='Introductory Problems')
            expect(nav).to_have_attribute('aria-current', 'page')
            expect(archive.locator('.cses-task')).to_have_count(400)
            expect(archive.locator('.cses-category')).to_have_count(18)
            expect(intro.locator('.cses-progress')).to_have_text('0 / 24 problems')
            meter = intro.get_by_role('progressbar', name='Introductory Problems')
            expect(meter).to_have_attribute('value', '0')
            expect(meter).to_have_attribute('max', '24')
            expect(intro.locator('.cses-task-link').first).to_have_text('Weird Algorithm')
            intro.get_by_role('combobox').select_option('name')
            expect(intro.locator('.cses-task-link').first).to_have_text('Apple Division')
            intro.get_by_role('combobox').select_option('official')
            archive.get_by_role('combobox', name='Jump to category').select_option('graph-algorithms')
            expect(archive.get_by_role('heading', name='Graph Algorithms', exact=True)).to_be_focused()
            assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
            link = intro.get_by_role('link', name='Weird Algorithm')
            assert '/problem/' in link.get_attribute('href') or '#problem/' in link.get_attribute('href')
            link.click()
            expect(page.locator('#detail')).to_be_visible()
            if width <= 700:
                detail_url = page.url
                page.get_by_role('button', name='My progress', exact=True).click()
                expect(page.locator('#problem-progress-card')).to_be_focused()
                assert page.url == detail_url
            page.locator('#problem-status').select_option('solved')
            page.go_back()
            expect(intro.locator('.cses-progress')).to_have_text('1 / 24 problems')
            expect(meter).to_have_attribute('value', '1')
            page.reload()
            expect(intro.locator('.cses-progress')).to_have_text('1 / 24 problems')
            expect(meter).to_have_attribute('value', '1')
            page.locator('#site-language-toggle').click()
            expect(archive.get_by_role('heading', name='Анхан шатны бодлого')).to_be_visible()
            page.close()
        browser.close()
finally:
    server.shutdown()
print('CSES: all 400 tasks, 18 groups, sorting, progress, refresh, Back, MN/EN and mobile passed.')
