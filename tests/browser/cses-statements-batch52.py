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
BATCH = json.loads((ROOT/'audit/cses-statements/statement-patches-52.json').read_text())
CATALOG = {p['id']: p for p in json.loads((ROOT/'problems.json').read_text())['problems']}
POOL = [{**CATALOG[p['id']], 'hasStatement': True, 'revision': 8} for p in BATCH]
DOCS = {p['id']: {'statement':p['statement'], 'statementProvenance':p['statementProvenance']} for p in BATCH}
SDK = """
export function createClient() {
  return {
    auth: {getSession: async()=>({data:{session:null}}), onAuthStateChange(){}},
    from(table){
      return {select:()=>({eq:(key,id)=>({
        maybeSingle:async()=>({data:table==='problem_catalog'&&window.docs[id]?{body:window.docs[id],revision:8}:null})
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
        for width,theme in [(1440,'dark'),(375,'light')]:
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
                    has_figure = item['id']=='cses-3111'
                    if has_figure:
                        block = document['sections'][4]['blocks'][4]
                        assert block['type']=='diagram' and block['kind']=='graph'
                        figure = article.locator('section').nth(4).locator('figure.tutorial-artboard')
                        svg = figure.locator('svg[role=img]')
                        expect(figure).to_be_visible()
                        expect(svg).to_have_attribute('viewBox','0 0 313 177')
                        expect(figure).to_have_attribute('aria-label',block['caption'])
                        assert svg.locator('rect.artboard-node-body').count()==4
                        assert svg.locator('text.artboard-node-label').all_text_contents()==['1','2','3','4']
                        assert svg.locator('path.artboard-edge').count()==3
                        assert svg.locator('path.artboard-arrow').count()==0
                        assert svg.locator('text[data-edge-label]').all_text_contents()==['5','1','2']
                        desc = svg.locator('desc')
                        assert svg.get_attribute('aria-describedby')==desc.get_attribute('id')
                        text = 'Орой: 1: 1; 2: 2; 3: 3; 4: 4. Ирмэг: ' if lang=='mn' else 'Vertices: 1: 1; 2: 2; 3: 3; 4: 4. Edges: '
                        expect(desc).to_have_text(text+'1 — 2: 5; 2 — 3: 1; 2 — 4: 2')
                        assert not figure.locator('img,button,input').count()
                        assert svg.evaluate('(el)=>el.getBoundingClientRect().width<=el.parentElement.clientWidth+1')
                        if out_dir:=os.environ.get('CSES_BATCH52_CAPTURE_DIR'):
                            figure.screenshot(path=str(Path(out_dir)/f"network-{width}-{lang}.png"))
                    else:
                        assert not article.locator('figure.tutorial-artboard').count()
                    if item['id']=='cses-3408':
                        expect(article.locator('section').nth(4)).to_contain_text('Жишээг эхээр нь үлдээв' if lang=='mn' else 'reproduced as published')
                    expect(article.locator('section').nth(3)).to_contain_text('512 MB')
                    expect(article.locator('section').nth(1)).to_contain_text('Стандарт оролтоос' if lang=='mn' else 'standard input')
                    expect(article.locator('section').nth(2)).to_contain_text('Стандарт гаралт' if lang=='mn' else 'standard output')
                    links = article.locator('section').last.locator('a').evaluate_all('nodes=>nodes.map(n=>[n.href,n.rel])')
                    prov = item['statementProvenance']
                    keys=('sourceUrl','licenseUrl','rightsReference')+('sourceFigureUrl',)*has_figure
                    assert links==[[prov[k],'noopener noreferrer'] for k in keys], (item['id'],lang,links)
                    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'),(item['id'],lang,width)
            assert not errors,errors
            page.close()
        browser.close()
        print('PASS: 6 existing routes, exact native bilingual samples, MathJax, valid source/license links and no horizontal overflow (24 language/viewport combinations).')
finally:
    server.shutdown()
