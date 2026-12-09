"""Plan privacy and owner rendering using a synthetic Auth/Data API."""
import base64
import gzip
import functools
import http.server
import json
import os
from pathlib import Path
import threading

from playwright.sync_api import expect, sync_playwright

ROOT=Path(__file__).resolve().parents[2]
def read(name):return json.loads((ROOT/name).read_text())
lessons=read('audit/PACKAGE03-FINAL-INVENTORY.json')['lessons']
tutorials={t['id']:t for t in read('tutorials.json')['tutorials']}
for row in lessons:
    name=row['id'];body=ROOT/f'audit/package03-lessons/{name}.json'
    if body.is_file():tutorials[name]=read(body.relative_to(ROOT))['body']
assert len(tutorials)==len(lessons)
tutorials=[{'body':tutorials[t['id']],'revision':t['revision']} for t in lessons]
# Keep task details in the fixture so the actual native problem route opens.
tasks=read('problems.json')['problems']
catalog={'problems':tasks,'knownIds':[row['id'] for row in tasks]}
roadmap_path=os.getenv('ROADMAP_TEST_PAYLOAD')
synthetic={'id':'advanced-ioi-v1','version':1,'intro':['Танилцуулга','Introduction'],
 'instructions':['Дасгал','Practice'],'debrief':['Дүгнэлт','Debrief'],
 'tracks':[{'id':'fixture','title':['Нэг чиглэл','One track'],'goal':['Зорилго','Goal'],
 'checkpoint':['Шалгах','Test'],'prerequisites':[],'lessons':[],'practice':[]}]}
data=Path(roadmap_path).read_bytes() if roadmap_path else json.dumps(synthetic).encode()
tracks=len(json.loads(data)['tracks'])
pack=base64.b64encode(gzip.compress(data)).decode()
sdk="""
 export const createClient=()=>({
   auth:{onAuthStateChange(cb){window.authChange=cb},getSession:async()=>({data:{session:window.fixture.mode==='guest'?null:{user:{id:window.fixture.mode,email:'fixture@example.invalid'}}}})},
   from(table){return {select(column){return {eq(key,id){return {maybeSingle:async()=>{
     window.calls.push([table,id]);
     return {data:window.fixture.mode==='owner'&&id==='advanced-ioi-v1'?{gzip_base64:window.fixture.pack}:null};
   }};}};}}},
   rpc:async(n,a)=>{
     window.calls.push(n);
     return {data:n==='get_catalog'?window.fixture.catalog:n==='get_tutorials'?window.fixture.tutorials:n==='is_admin'?['owner','admin'].includes(window.fixture.mode):[]};
   }
 });
"""
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*args):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(ROOT)))
threading.Thread(target=server.serve_forever,daemon=True).start()
base=f'http://127.0.0.1:{server.server_port}'

try:
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/usr/bin/chromium'),args=['--no-sandbox'])
        for width,theme,mode in [(375,'light','guest'),(375,'dark','member'),(1360,'light','admin'),(1360,'dark','owner')]:
            page=browser.new_page(viewport={'width':width,'height':900},color_scheme=theme,reduced_motion='reduce')
            errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
            def route(request):
                url=request.request.url
                if '@supabase/supabase-js' in url:request.fulfill(content_type='text/javascript',body=sdk)
                elif url.startswith(base):request.continue_()
                else:request.abort()
            page.route('**/*',route)
            page.add_init_script('window.calls=[];window.fixture='+json.dumps({'tutorials':tutorials,'catalog':catalog,'mode':mode,'pack':pack}))
            page.goto(base+'/#plan')
            root=page.locator('#study-plan-body')
            expect(root).to_contain_text('одоогоор нийтэд нээлттэй биш',timeout=15000)
            expect(root.locator('.plan-day')).to_have_count(0)
            page.goto(base+'/#plan/advanced')
            board=root.locator('.advanced-roadmap')
            expect(page.locator('.site-nav [data-route=plan]')).to_have_count(0)
            if mode!='owner':
                expect(root).to_contain_text('одоогоор нийтэд нээлттэй биш')
                expect(board).to_have_count(0)
                expect(page.locator('#private-roadmap-nav')).to_be_hidden()
                if mode in ('guest','member'):
                    assert not any(isinstance(x,list) for x in page.evaluate('calls'))
            else:
                expect(board.locator('[data-roadmap-track]')).to_have_count(tracks)
                expect(board.get_by_role('heading',level=2)).to_be_focused()
                language=root.get_by_label('Хөтөлбөрийн хэл / Course language')
                language.select_option('en');expect(language).to_be_focused()
                expect(board.get_by_role('heading',name='Advanced / IOI training roadmap')).to_be_visible()
                page.goto(base+'/#admin')
                expect(page.locator('#private-roadmap-nav')).to_be_visible()
                page.locator('#private-roadmap-nav').click()
                expect(board.locator('[data-roadmap-track]')).to_have_count(tracks)
                page.evaluate("""() => {window.fixture.mode='guest'; window.authChange('SIGNED_OUT', null);}""")
                expect(board).to_have_count(0)
                expect(page.locator('#private-roadmap-nav')).to_be_hidden()
            assert not errors,errors
            print(f'{width}px {theme} {mode}: PASS',flush=True)
            page.close()
        browser.close()
finally:
    server.shutdown()
