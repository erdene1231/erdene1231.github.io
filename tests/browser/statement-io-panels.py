"""Real MN/EN statement routes; native sample panels, clipboard, scrolling and local grader filenames."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
import os
import re
from pathlib import Path
from threading import Thread

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[2]
cses=json.loads((ROOT/'audit/cses-statements/statement-patches-07.json').read_text())
werewolf=(ROOT/'supabase/136-ioi-2018-werewolf-statement.sql').read_text().split('$werewolf136$')[1]
BATCH=[next(p for p in cses if p['id']=='cses-1625'),json.loads(werewolf)]
CATALOG = {p['id']: p for p in json.loads((ROOT/'problems.json').read_text())['problems']}
grader=BATCH[1]
CATALOG[grader['id']]={**CATALOG['cses-1625'],**{k:grader[k] for k in ('id','source','number','title','ref')},'url':grader['statementProvenance']['sourceUrl']}
POOL=[{**CATALOG[p['id']],'hasStatement':True,'revision':8} for p in BATCH]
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
            page.add_init_script('Object.defineProperty(navigator,"clipboard",{value:{writeText:async s=>{window.copiedSample=s;}}})')
            for item in BATCH:
                page.goto(base+'/index.html#problem/'+item['id'],wait_until='domcontentloaded')
                root=page.locator('#problem-statement')
                select=root.locator('select'); expect(select).to_be_visible(timeout=15000)
                for lang in ('mn','en'):
                    select.select_option(lang)
                    article=root.locator('article'); expect(article).to_have_attribute('lang',lang)
                    section=article.locator('section').nth(4)
                    source=item['statement'] if lang=='mn' else item['statement']['translations']['en']
                    expected=[b['text'] for b in source['sections'][4]['blocks'] if b['type']=='code']
                    pairs=section.locator('.tutorial-samples'); expect(pairs).to_have_count(len(expected)//2)
                    assert section.locator('.tutorial-code').count()==0
                    assert pairs.locator('pre code').all_text_contents()==expected
                    assert pairs.locator('.sample-label strong').all_text_contents()==['Input','Output']*(len(expected)//2)
                    if lang=='mn':assert pairs.locator('.sample-label-local').all_text_contents()==['Оролт','Гаралт']*(len(expected)//2)
                    first=pairs.first; panels=first.locator('.tutorial-sample-panel')
                    a,b=(x.bounding_box() for x in (panels.nth(0),panels.nth(1)))
                    if width>700: assert abs(a['y']-b['y'])<1 and b['x']>a['x']+a['width'], (a,b)
                    else: assert abs(a['x']-b['x'])<1 and b['y']>=a['y']+a['height'], (a,b)
                    for i in (0,1):
                        page.evaluate('window.copiedSample=null')
                        panels.nth(i).get_by_role('button').click()
                        assert page.evaluate('window.copiedSample')==expected[i]
                    if item['id']=='task-710':
                        captions=[''.join(run['text'] for run in block['content']) for block in source['sections'][4]['blocks'] if block['type']=='rich' and any('sample-' in run['text'] for run in block['content'])]
                        assert len(captions)==len(expected)
                        for i,cap in enumerate(captions):expect(pairs.locator('.tutorial-sample-panel').nth(i)).to_contain_text(cap)
                    elif width==375:
                        pre=first.locator('pre').first
                        assert pre.evaluate("e=>e.scrollWidth>e.clientWidth && (e.scrollLeft=50)>0 && e.scrollLeft>0")
                    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
            assert not errors,errors
            page.close()
        browser.close()
        print('PASS: genuine CSES/IOI route fixtures, both languages, side-by-side/stacked layout, horizontal scroll, byte-exact Copy, localized filenames.')
finally:
    server.shutdown()
