"""Check the Olympiads entry point against a read-only catalog fixture."""
import functools
import http.server
import json
import os
import threading
from pathlib import Path
from playwright.sync_api import expect, sync_playwright

root = Path(__file__).resolve().parents[2]
seed = json.loads((root / 'problems.json').read_text())['problems'][0]
problems = [
    {**seed, 'id': f'task-{n}', 'number': n, 'source': source, 'ref': ref,
     'title': title, 'rating': 1300, 'ratingKind': 'estimated'}
    for n, source, ref, title in [
        (914, 'IOI', 'IOI09_garage', 'Garage'),
        (857, 'EGOI', 'EGOI26_ferriswheel', 'Ferris Wheel'),
        (2105, 'ICPC', 'ICPC Asia East 2026 Shenyang A', 'Shenyang Alpha'),
        (2106, 'ICPC', 'ICPC Asia East 2025 Hong Kong B', 'Hong Kong Beta'),
        (4, 'CSES', '1068', 'Not an olympiad entry'),
    ]
]
fixture = json.dumps({'problems': problems, 'knownIds': [p['id'] for p in problems]})
sdk = '''export const createClient=()=>({
 auth:{getSession:async()=>({data:{session:null}}),onAuthStateChange(){}},
 rpc:async(name)=>({data:name==='get_catalog'?window.fixture:name==='is_admin'?false:[]})
});'''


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
            nav = page.locator('#olympiads-nav')
            page.locator('#site-menu summary').click()
            nav.click()
            section = page.locator('#olympiads')
            expect(nav).to_have_attribute('aria-current', 'page')
            expect(section.locator('.olympiad-card')).to_have_count(3)
            expect(section.get_by_role('heading')).to_have_text('Олимпиадууд')
            expect(section.get_by_role('link', name='EGOI 1 бодлого')).to_be_visible()
            page.locator('#site-language').select_option('en')
            expect(nav).to_have_text('Olympiads')
            for name in ['ICPC 2 problems', 'East Asia 2 problems', '2026 1 problem', 'Shenyang 1 problem']:
                section.get_by_role('link', name=name, exact=True).click()
            assert page.url.endswith('/#olympiads/icpc/east-asia/2026/shenyang')
            link = section.get_by_role('link', name='Shenyang Alpha')
            expect(link).to_have_attribute('href','/problem/task-2105/')
            expect(section.get_by_text('A', exact=True)).to_be_visible()
            assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
            page.reload()
            expect(link).to_be_visible()
            link.click()
            expect(page.locator('#detail')).to_be_visible()
            page.go_back()
            expect(link).to_be_visible()
            page.goto(base + '/#olympiads/egoi/2026')
            expect(section.get_by_role('link',name='Ferris Wheel')).to_be_visible()
            page.close()
        browser.close()
finally:
    server.shutdown()
print('Olympiads: desktop/mobile, MN/EN, nested links, refresh and Back passed.')
