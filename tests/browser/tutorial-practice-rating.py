"""Check the native tutorial reader, including published lessons not in curriculum.json.
Run: CHROMIUM_PATH=/path/to/chromium python tests/browser/tutorial-practice-rating.py
All transport is local or mocked; no production writes or authentication.
"""
import copy
import json
import os
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[2]
def read(path):
    return json.loads((ROOT / path).read_text())

tasks = copy.deepcopy(read('problems.json')['problems'][:5])
for task, (rating, kind) in zip(tasks, [(1900,'official'),(1100,'estimated'),(1100,'official'),(None,'unrated'),(800,'official')]):
    task.update(rating=rating, ratingKind=kind)
seed = read('learning-problems.json')['problems'][0]
keys = [p['id'] for p in tasks]
rels = {'variants':[], 'next':None, 'practice':[
    {'key':key, 'stage':'Standard', 'priority':key==keys[0], 'reason':'Test reason'}
    for key in [keys[3], keys[2], keys[0], str(seed['number']), keys[1], keys[4]]
]}
block = lambda key: {'type':'problem','problemKey':key}
section = {'title':'Keep authored block order', 'blocks':[block(str(tasks[0]['number'])),block(str(tasks[4]['number']))]}
def topic(id, relations=None):
    body={'id':id,'levelKey':'beginner','order':2,'title':id,'sections':[section],
          'translations':{'en':{'title':'English '+id,'sections':[section]}}}
    if relations is not None: body['learningRelations']=relations
    return {'body':body, 'revision':1, 'published':True}

fixtures = {'catalog':{'problems':tasks, 'knownIds':keys},'tutorials':[
    topic('introduction',rels), topic('custom-published',rels),
    topic('custom-empty',{'variants':[],'practice':[]}), topic('custom-invalid',{**rels,'practice':[{'key':'gone'}]})
]}
sdk = """export const createClient=()=>({
    auth:{getSession:async()=>({data:{session:null}}),onAuthStateChange:()=>{}},
    rpc:async name=>({data:name==='get_catalog'?window.fixture.catalog:name==='get_tutorials'?window.fixture.tutorials:name==='is_admin'?false:[]})
});"""
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args): pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(ROOT)))
Thread(target=server.serve_forever,daemon=True).start()
base=f'http://127.0.0.1:{server.server_port}'
def order(cards):
    return cards.evaluate_all("(xs)=>xs.map(x=>x.dataset.problemId||x.querySelector('strong').textContent)")
try:
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/usr/bin/chromium'),
                 args=['--no-sandbox','--disable-dev-shm-usage','--disable-gpu','--no-zygote'])
        for width,height in [(1280,900),(390,844)]:
            page=browser.new_page(viewport={'width':width,'height':height},reduced_motion='reduce')
            errors=[]; page.on('pageerror',lambda e:errors.append(str(e)))
            def route(r):
                if '@supabase/supabase-js' in r.request.url:r.fulfill(content_type='text/javascript',body=sdk)
                elif r.request.url.startswith(base):r.continue_()
                else:r.abort()
            page.route('**/*',route)
            page.add_init_script('window.fixture='+json.dumps(fixtures)+';localStorage.setItem("think-cp:v2:guest",'+
                json.dumps(json.dumps({'progress':{keys[0]:{'status':'solved','notes':''},keys[1]:{'status':'trying','notes':''}},'dirty':[]}))+');')
            page.goto(base+'/#tutorial/introduction',wait_until='domcontentloaded')
            cards=page.locator('#tutorial-learning-extras .learning-problem')
            expected=[p['id'] if p in tasks else p['title'] for p in sorted(tasks+[seed],
                key=lambda p:(p['rating'] if p['ratingKind']!='unrated' else float('inf'),p['number']))]
            for tid in ['introduction','custom-published']:
                page.evaluate('(id)=>location.hash="#tutorial/"+id',tid)
                for lang in ['mn','en']:
                    page.locator('#tutorial-language').select_option(lang)
                    expect(page.locator('#tutorial-title')).to_have_text(('English ' if lang=='en' else '')+tid)
                    expect(cards).to_have_count(len(expected))
                    assert order(cards)==expected,(order(cards),expected)
                    assert order(page.locator('#tutorial-content .learning-problem'))==[keys[0],keys[4]],'Inline authored sequence changed'
                    assert '★' in cards.locator('.learning-problem-open strong').filter(has_text=tasks[0]['title']).inner_text()
                    expect(cards.locator('.badge.solved')).to_have_count(1)
                    expect(cards.locator('.badge.trying')).to_have_count(1)
                    expect(cards.filter(has_text=seed['title']).get_by_role('link')).to_have_attribute('href',seed['url'])
                    expect(cards.filter(has_text=seed['title']).get_by_role('button')).to_have_count(0)
                    assert '≈ 1100' in cards.filter(has_text=tasks[1]['title']).inner_text()
            bookmark=cards.locator('[data-bookmark="'+keys[0]+'"]')
            bookmark.click(); expect(bookmark).to_have_text('Saved ✓')
            assert order(cards)==expected
            # A later catalog refresh updates ratings in the open reader without losing the bookmark.
            page.evaluate('()=>{fixture.catalog.problems[0].rating=900;document.getElementById("refresh-catalog").click()}')
            expect(cards.locator('.learning-problem-open small').filter(has_text='1900')).to_have_count(0)
            assert order(cards)==[*expected[:2],keys[0],*[x for x in expected[2:] if x!=keys[0]]],order(cards)
            expect(bookmark).to_have_text('Saved ✓')
            cards.filter(has_text=tasks[0]['title']).locator('.learning-problem-open').click()
            page.wait_for_function('id=>location.hash==="#problem/"+id',arg=keys[0])
            for tid in ['custom-empty','custom-invalid']:
                page.evaluate('(id)=>location.hash="#tutorial/"+id',tid)
                expect(page.locator('#tutorial-title')).to_contain_text(tid)
                expect(page.locator('#tutorial-learning-extras > section')).to_have_count(0)
            assert not errors,errors
            page.close()
            print(f'{width}x{height}: native static + custom lessons MN/EN, rated/estimated, ties, unrated, seed-only, progress, actions and unchanged inline order PASS')
        browser.close()
finally:
    server.shutdown()
