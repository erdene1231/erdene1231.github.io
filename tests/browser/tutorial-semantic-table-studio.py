"""Public semantic table, its native version and a separate local Studio edit."""
from functools import partial
from http.server import ThreadingHTTPServer
import json
import os
from pathlib import Path
import runpy
import subprocess
from threading import Thread
from urllib.parse import parse_qs, urlparse

from playwright.sync_api import expect, sync_playwright
from graph_workbench_controls import inspector, workspace_popup

ROOT = Path(__file__).resolve().parents[2]
FIXTURE = runpy.run_path(str(Path(__file__).with_name('graph-artboard-frames.py')))
SOURCE = {
    'type': 'table', 'key': 'semantic-source', 'headers': ['Төлөв', '$k$'],
    'rows': [['$x^2$', '$x^2$'], ['first', 'Өндөр']],
    'gridPresentation': {
        'merges': [{'row': 0, 'col': 0, 'rowSpan': 1, 'colSpan': 2}],
        'colors': [{'row': 1, 'col': 1, 'color': '#004488'}],
        'fontSizes': [{'row': -1, 'col': 1, 'size': 24}, {'row': 1, 'col': 1, 'size': 22}],
    },
}
BLOCKED = {'type': 'table', 'headers': ['Unmatched math'], 'rows': [['$x']]}


def exercise(browser, base, native, width, lang):
    ctx = browser.new_context(viewport={'width': width, 'height': 880},
                              has_touch=width < 600, is_mobile=width < 600)

    def route(request):
        if '@supabase/supabase-js' in request.request.url:
            request.fulfill(content_type='text/javascript', body=FIXTURE['SDK'])
        elif request.request.url.startswith(base + '/'):
            request.continue_()
        else:
            request.abort()

    ctx.route('**/*', route)
    row, _ = FIXTURE['fixture']()
    blocks = [SOURCE, {**native, 'key': 'converted-copy'}, BLOCKED]
    for body in (row['body'], row['body']['translations']['en']):
        body['sections'][0]['blocks'] = blocks
    ctx.add_init_script('window.testTutorials=' + json.dumps([row]) +
                        f"; localStorage.setItem('erdene:site-language','{lang}');")
    page = ctx.new_page()
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.goto(base + '/#tutorial/' + row['body']['id'], wait_until='domcontentloaded')
    content = page.locator('#tutorial-content')
    tables = content.locator('.tutorial-table-wrap table')
    expect(tables).to_have_count(3)
    actions = content.get_by_role('button', name='View in Graph Studio' if lang == 'en' else 'Graph Studio-д харах')
    expect(actions).to_have_count(2)
    expect(tables.first.locator('mjx-container')).to_have_count(2, timeout=20000)

    def metrics(table):
        return table.evaluate("""t=>{
          const origin=t.getBoundingClientRect();
          return [...t.querySelectorAll('th,td,mjx-container')].map(e=>{
            const r=e.getBoundingClientRect(),s=getComputedStyle(e);
            return [e.tagName,e.className,e.textContent,e.rowSpan,e.colSpan,s.color,s.backgroundColor,s.fontSize,
              ...[r.x-origin.x,r.y-origin.y,r.width,r.height].map(n=>Math.round(n*100)/100)];
          });
        }""")

    assert metrics(tables.nth(0)) == metrics(tables.nth(1))
    for index in (0, 1):
        child = workspace_popup(page, actions.nth(index))
        child.on('pageerror', lambda error: errors.append(str(error)))
        key = 'erdene.graph-studio.v2.workspace.' + parse_qs(urlparse(child.url).query)['workspace'][0]
        current = lambda: child.evaluate('k=>JSON.parse(localStorage[k])', key)
        assert current() == {k: v for k, v in native.items() if k not in ['key', 'lessonGrid']}
        scene = child.locator('.gs-canvas [data-shape-type=table]')
        expect(scene.locator('[data-math-ready=true]')).to_have_count(2, timeout=20000)
        work = child.locator('.gs-workspace')
        inspector(work)
        work.locator('.gs-inspector select').first.select_option('s0')
        work.locator('.gs-data-grid [data-field=B2]').click()
        value = work.locator('input[data-field=value]')
        value.fill('Edited $n$')
        value.press('Tab')
        assert current()['shapes'][0]['rows'][1][1] == 'Edited $n$'
        child.reload(wait_until='domcontentloaded')
        expect(scene.locator('[data-cell-text="1,1"]')).to_have_attribute('data-math-ready', 'true', timeout=20000)
        child.close()
    assert page.evaluate('testTutorials[0].body.sections[0].blocks') == blocks
    assert not errors, errors
    ctx.close()


if __name__ == '__main__':
    convert = ("import fs from 'node:fs'; import {asSemanticTable} from './tutorial-graph-studio.js';"
               "console.log(JSON.stringify(asSemanticTable(JSON.parse(fs.readFileSync(0,'utf8')))))")
    native = json.loads(subprocess.check_output(['node', '--input-type=module', '-e', convert],
                                                cwd=ROOT, input=json.dumps(SOURCE), text=True))
    server = ThreadingHTTPServer(('127.0.0.1', 0), partial(FIXTURE['Quiet'], directory=ROOT))
    Thread(target=server.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as pw:
            browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'),
                                         args=['--no-sandbox', '--disable-dev-shm-usage'])
            for width, lang in [(1280, 'mn'), (390, 'en')]:
                exercise(browser, f'http://127.0.0.1:{server.server_port}', native, width, lang)
            browser.close()
    finally:
        server.shutdown()
        server.server_close()
    print('PASS semantic and converted reader metrics, formula/header styles, isolated editable copies and fallback')
