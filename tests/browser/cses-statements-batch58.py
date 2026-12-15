"""Open the existing problem URLs; stub only the Supabase response. Uses native MathJax."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
import os
import re
from pathlib import Path
from threading import Thread

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[2]
BATCH = json.loads((ROOT/'audit/cses-statements/statement-patches-58.json').read_text())
CATALOG = {p['id']: p for p in json.loads((ROOT/'problems.json').read_text())['problems']}
POOL = [{**CATALOG[p['id']], 'hasStatement': True, 'revision': 2} for p in BATCH]
DOCS = {p['id']: {'statement':p['statement'], 'statementProvenance':p['statementProvenance']} for p in BATCH}
SDK = """
export function createClient() {
  return {
    auth: {getSession: async()=>({data:{session:null}}), onAuthStateChange(){}},
    from(table){
      return {select:()=>({eq:(key,id)=>({
        maybeSingle:async()=>({data:table==='problem_catalog'&&window.docs[id]?{body:window.docs[id],revision:2}:null})
      })})};
    },
    async rpc(name) {
      if(name==='get_catalog')return {data:{problems:window.pool,knownIds:window.pool.map(p=>p.id)}};
      return {data:[]};
    }
  };
}"""

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

server = ThreadingHTTPServer(('127.0.0.1', 0), partial(Quiet, directory=str(ROOT)))
Thread(target=server.serve_forever, daemon=True).start()
base = f'http://127.0.0.1:{server.server_port}'
try:
    with sync_playwright() as pw:
        browser = pw.chromium.launch(
            executable_path=os.environ.get('CHROMIUM_PATH', '/usr/bin/chromium'),
            args=['--no-sandbox','--disable-dev-shm-usage','--disable-gpu','--renderer-process-limit=1'])
        for width,theme in [(1440,'dark'),(390,'light')]:
            page = browser.new_page(viewport={'width':width,'height':930},color_scheme=theme)
            page.add_init_script('window.pool='+json.dumps(POOL)+';window.docs='+json.dumps(DOCS))
            errors = []
            page.on('pageerror',lambda error:errors.append(str(error)))
            def route(r):
                url = r.request.url
                if '@supabase/supabase-js' in url:
                    r.fulfill(content_type='text/javascript',body=SDK)
                elif url.startswith(base+'/config.js'):
                    r.fulfill(content_type='text/javascript',body='window.THINK_CP_CONFIG={supabaseUrl:"https://fixture.invalid",supabaseKey:"fixture",problemBackendVersion:32,problemStatementStorage:"catalog-inline-v1"};')
                elif not url.startswith(base):
                    r.abort()
                else:
                    r.continue_()
            page.route('**/*',route)
            for item in BATCH:
                page.goto(base+'/index.html#problem/'+item['id'],wait_until='domcontentloaded')
                root = page.locator('#problem-statement')
                select,article = root.locator('select'),root.locator('article')
                expect(select).to_be_visible(timeout=15000)
                for lang in ('mn','en'):
                    select.select_option(lang)
                    expect(article).to_have_attribute('lang',lang)
                    document = item['statement'] if lang=='mn' else item['statement']['translations']['en']
                    expected_codes = [b['text'] for b in document['sections'][4]['blocks'] if b['type']=='code']
                    expect(article.locator('mjx-container').first).to_be_attached(timeout=18000)
                    assert not article.locator('mjx-merror,[data-mjx-error]').count(),(item['id'],lang)
                    assert article.locator('pre code').all_text_contents()==expected_codes,(item['id'],lang)
                    for index in (0,1,2,3,4):
                        section = article.locator('section').nth(index)
                        text = ' '.join(b['text'] for b in document['sections'][index]['blocks'] if b['type']=='p')
                        expect(section.locator('mjx-container')).to_have_count(len(re.findall(r'\$[^$]+\$',text)))
                    expect(article.locator('section').nth(3)).to_contain_text('512 MB')
                    expect(article.locator('section').nth(1)).to_contain_text('Стандарт оролтоос' if lang=='mn' else 'standard input')
                    expect(article.locator('section').nth(2)).to_contain_text('Стандарт гаралт' if lang=='mn' else 'standard output')
                    links = article.locator('section').last.locator('a').evaluate_all('nodes=>nodes.map(n=>[n.href,n.rel])')
                    prov = item['statementProvenance']
                    keys=('sourceUrl','licenseUrl','rightsReference')
                    if item['id'] =='cses-2415':
                        keys+=('sourceFigureUrl',)
                        figure=article.locator('figure.tutorial-artboard')
                        svg=figure.locator('svg[role=img]')
                        expect(figure).to_be_visible()
                        expect(svg).to_have_attribute('viewBox','0 0 396 180')
                        expect(svg.locator('.artboard-nodes circle')).to_have_count(9)
                        expect(svg.locator('.artboard-edge')).to_have_count(9)
                        expect(svg.locator(".artboard-arrow[data-arrow-end='end']")).to_have_count(9)
                        expect(svg.locator('[data-shape-index]')).to_have_count(0)
                        positions = svg.locator('.artboard-edge').evaluate_all(
                            'paths=>[4,5].map(i=>paths[i].getPointAtLength(paths[i].getTotalLength()/2).y)')
                        assert positions[0]<20 and positions[1]>36,positions
                        expect(svg.locator('desc')).to_contain_text('2 → 5')
                        expect(svg.locator('desc')).to_contain_text('5 → 2')
                        assert svg.evaluate('node=>node.getBoundingClientRect().width<=innerWidth')
                        assert not figure.locator('img,button').count()
                        assert not figure.locator('figcaption').count()
                        assert svg.locator('title').text_content()
                        if out_dir:=os.environ.get('CSES_BATCH58_CAPTURE_DIR'):
                            figure.screenshot(path=str(Path(out_dir)/f"{item['id']}-{width}-{lang}.png"))
                    assert links==[[prov[k],'noopener noreferrer'] for k in keys], (item['id'],lang,links)
                    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'),(item['id'],lang,width)
            # The published native figure is a regular, editable Studio document.
            graph = DOCS['cses-2415']['statement']['sections'][0]['blocks'][1]
            page.goto(base+'/graph-studio.html?studio=graph',wait_until='domcontentloaded')
            page.locator('#gs-file').set_input_files({
                'name':'functional-graph.json','mimeType':'application/json','buffer':json.dumps(graph).encode(),
            })
            work = page.locator('.gs-workspace')
            canvas = work.locator('.gs-canvas')
            expect(canvas.locator('[data-node]')).to_have_count(9)
            expect(canvas.locator('[data-edge]')).to_have_count(9)
            node = canvas.locator('[data-node="9"]')
            node.locator('circle').click()
            if not work.locator('.gs-inspector').is_visible():
                work.locator('.gs-inspector-toggle').click()
            edit = work.get_by_label(re.compile(r'^(Оройн текст|Vertex label)$'))
            expect(edit).to_have_value('9')
            edit.fill('9 edit')
            edit.press('Tab')
            expect(node.locator('title')).to_have_text('9 edit')
            work.get_by_role('button',name=re.compile(r'^(Буцаах|Undo)$')).click()
            expect(node.locator('title')).to_have_text('9')
            with page.expect_download() as exported:
                page.locator('#gs-file-menu-toggle').click()
                page.locator('#gs-export').click()
            doc = json.loads(Path(exported.value.path()).read_text())
            for key in ('type','kind','artboard','nodes','edges','edgeStyles'):
                assert doc[key]==graph[key],(width,key)
            assert not errors,errors
            page.close()
        browser.close()
        print('PASS: 6 existing routes, exact native bilingual samples, MathJax, valid source/license links and no horizontal overflow (24 language/viewport combinations), plus Studio edit/undo/export at both widths.')
finally:
    server.shutdown()
