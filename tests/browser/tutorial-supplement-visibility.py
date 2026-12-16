"""Exercise a library-only visibility preference through native #tutorial routes."""
import functools
import http.server
import json
import os
from pathlib import Path
import threading

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[2]
PREF = 'erdene:tutorial-hide-supplements'


def tutorial(id, priority, level, category, mn, en, *, summary='', prerequisites=None):
    def section(text):
        return [{'title': 'First', 'blocks': [{'type': 'p', 'text': text}]}]
    return {'revision': 1, 'body': {
        'id': id, 'levelKey': level, 'order': 1, 'category': category,
        'title': mn, 'summary': summary, 'priorityLevel': priority,
        'prerequisiteIds': prerequisites or [], 'sections': section(mn),
        'translations': {'en': {'title': en, 'summary': summary, 'sections': section(en)}}
    }}


ROWS = [
    tutorial('introduction', 'medium', 'beginner', 'Core', 'Товч оршил', 'Intro'),
    tutorial('complexity', 'high', 'intermediate', 'Core', 'Төвөгшил', 'Complexity', summary='Reviewmarker'),
    tutorial('binary-search', 'high', 'intermediate', 'Searching', 'Хоёртын хайлт', 'Binary Search',
             summary='Reviewmarker', prerequisites=['complexity']),
    # These are legal lesson IDs; inherited Object members must not be chapters.
    tutorial('constructor', 'low', 'advanced', 'Extra', 'Нэмэлт жишээ', 'Unmapped extra')
]
SDK = """export function createClient(){return {
    auth:{onAuthStateChange:()=>{},getSession:async()=>({data:{session:null}})},
    rpc:async name=>({data:name==='get_tutorials'?window.fixtureTutorials:
        name==='get_catalog'?{problems:[],knownIds:[]}:name==='is_admin'?false:[]})
};}"""


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def run(base):
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'),
                                    args=['--no-sandbox', '--disable-gpu', '--renderer-process-limit=1'])
        for width, lang, expected_label in [(1320, 'mn', 'Нэмэлт хичээлүүдийг нуух'),
                                            (390, 'en', 'Hide supplementary lessons')]:
            page = browser.new_page(viewport={'width': width, 'height': 900})
            errors = []
            page.on('pageerror', lambda error: errors.append(str(error)))
            page.add_init_script(f"""window.fixtureTutorials={json.dumps(ROWS, ensure_ascii=False)};
                localStorage.setItem('erdene:site-language','{lang}');
                localStorage.setItem('erdene:tutorial-language','{lang}');""")

            def route(request):
                url = request.request.url
                if '@supabase/supabase-js' in url:
                    request.fulfill(content_type='text/javascript', body=SDK)
                elif url.startswith(base):
                    request.continue_()
                else:
                    request.abort()

            page.route('**/*', route)
            page.goto(base + '/index.html#tutorials', wait_until='domcontentloaded')
            toggle = page.locator('#tutorial-hide-supplements')
            cards = page.locator('#tutorial-grid .tutorial-card')
            total = page.locator('#tutorial-count')
            expect(cards).to_have_count(4)
            expect(toggle).not_to_be_checked()
            expect(cards.locator('h4').last).to_have_text('Unmapped extra' if lang == 'en' else 'Нэмэлт жишээ')
            assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
            def change(field, value):
                if width<=700:
                    page.locator('.tutorial-filter-button').click()
                    sheet=page.locator('#tutorial-filter-sheet')
                    if field=='supplements':
                        sheet.get_by_role('checkbox',name=expected_label).set_checked(value)
                    else:
                        sheet.locator('select').nth(['level','category','priority-filter','priority-sort'].index(field)).select_option(value)
                    sheet.locator('.primary').click()
                elif field=='supplements':
                    toggle.set_checked(value)
                else:
                    page.locator('#tutorial-'+field).select_option(value)

            expect(page.locator('#tutorial-prerequisite-map')).to_have_count(0)
            change('supplements',True)
            expect(toggle).to_be_checked()
            expect(cards).to_have_count(2)
            expect(total).to_contain_text('2 / 4')
            change('priority-sort','priority')
            expect(cards.first).to_have_attribute('href','#tutorial/complexity')
            change('priority-filter','high')
            change('level','intermediate')
            page.locator('#tutorial-search').fill('Reviewmarker')
            expect(cards).to_have_count(1)
            change('category','Searching')
            expect(cards).to_have_count(0)
            expect(total).to_contain_text('0 / 4')
            expect(page.locator('.tutorial-result-empty button')).to_have_count(2)
            change('supplements',False)
            expect(cards).to_have_count(1)
            expect(cards.first).to_have_attribute('href', '#tutorial/binary-search')
            change('supplements',True)
            page.reload(wait_until='domcontentloaded')
            expect(toggle).to_be_checked()
            expect(cards).to_have_count(2)

            page.goto(base + '/index.html#tutorial/binary-search/part/0', wait_until='domcontentloaded')
            expect(page.locator('#tutorial-reader')).to_be_visible()
            expect(page.locator('#tutorial-binary-search-0')).to_be_visible()
            expect(toggle).to_be_hidden()
            expect(page.locator('#tutorial-prerequisite-links a')).to_have_attribute('href','#tutorial/complexity')
            page.goto(base + '/index.html#tutorials', wait_until='domcontentloaded')
            expect(cards).to_have_count(2)
            expect(toggle).to_be_checked()

            change('supplements',False)
            expect(cards).to_have_count(4)
            assert page.evaluate(f"localStorage.getItem('{PREF}')") == 'false'
            page.reload(wait_until='domcontentloaded')
            expect(cards).to_have_count(4)
            expect(toggle).not_to_be_checked()
            assert not errors, errors
            page.close()
        browser.close()
    print('PASS: native library preference on desktop/mobile; MN/EN; filters; persistence; direct links and reader prerequisites')


server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=ROOT))
threading.Thread(target=server.serve_forever, daemon=True).start()
try:
    run(f'http://127.0.0.1:{server.server_port}')
finally:
    server.shutdown()
