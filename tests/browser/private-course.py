"""Test the real Pages entry point with no live-account or progress writes."""
import gzip,json,os,threading
from base64 import b64encode
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from playwright.sync_api import expect,sync_playwright

root=Path(__file__).resolve().parents[2]
def read(name): return json.loads((root/name).read_text())
raw=open(os.environ['COURSE100_TEST_FILE'],'rb').read()
uid='11111111-1111-4111-8111-111111111111'
fixture=dict(uid=uid,payload=b64encode(gzip.compress(raw)).decode(),catalog={'problems':[],'knownIds':[]},tutorials=[])
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args): pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(root)))
threading.Thread(target=server.serve_forever,daemon=True).start()
base=f'http://127.0.0.1:{server.server_port}'
sdk="""
const session=()=>{const id=localStorage.getItem('fixture-account');return id?{user:{id,email:'fixture@example.invalid'}}:null;};
let notifyAuth;
window.fixtureLogout=()=>{localStorage.removeItem('fixture-account');notifyAuth?.('SIGNED_OUT',null);};
window.privateReads=0;
export const createClient=()=>({
 auth:{getSession:async()=>({data:{session:session()}}),onAuthStateChange:fn=>{notifyAuth=fn;}},
 rpc:async name=>({data:name==='is_admin'?session()?.user?.id===fixture.uid:name==='get_catalog'?fixture.catalog:[]}),
 from(table){return{select(){return{eq(){return Object.assign(Promise.resolve({data:[]}),{maybeSingle:async()=>{
 if(table==='private_course_assets'){privateReads++;return{data:session()?.user?.id===fixture.uid?{gzip_base64:fixture.payload}:null};}
 return {data:null};}});}};}};}
});
"""
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/usr/bin/chromium'),args=['--no-sandbox','--disable-dev-shm-usage'])
    for account in (None,'22222222-2222-4222-8222-222222222222',uid):
        page=browser.new_page(viewport={'width':390 if account is None else 1280,'height':820})
        errs=[]
        page.on('pageerror',lambda e: errs.append(str(e)))
        page.route('**/*',lambda r: r.fulfill(content_type='text/javascript',body=sdk) if '@supabase/supabase-js' in r.request.url else r.continue_() if r.request.url.startswith(base) else r.abort())
        page.add_init_script('window.fixture='+json.dumps(fixture)+';'+(f"if(!sessionStorage.fixtureBoot){{localStorage.setItem('fixture-account',{json.dumps(account)});sessionStorage.fixtureBoot='yes';}}" if account else ''))
        page.goto(base+'/#plan/1')
        body=page.locator('#study-plan-body')
        if account==uid:
            expect(body.locator('.plan-detail')).to_be_visible(timeout=20000)
            page.goto(base+'/#admin')
            expect(page.locator('#private-course-nav')).to_be_visible()
            page.locator('#private-course-nav').click()
            expect(body.locator('.plan-day')).to_have_count(100)
            page.evaluate('fixtureLogout()')
            expect(body).to_contain_text('одоогоор нийтэд нээлттэй биш')
            expect(body.locator('.plan-day')).to_have_count(0)
        else:
            expect(body).to_contain_text('одоогоор нийтэд нээлттэй биш',timeout=15000)
            expect(body.locator('.plan-detail')).to_have_count(0)
            assert page.evaluate('privateReads')==0
            page.locator('#site-language').select_option('en')
            expect(body).to_contain_text('The 100-day course is not currently public.')
            page.locator('.site-nav [data-route=plan]').click()
            expect(body.locator('.advanced-roadmap')).to_be_visible()
            expect(body.locator('a[href="#plan"]')).to_have_count(0)
        assert not errs,errs
        page.close()
    browser.close()
print('guest, member, owner, sign-out and independent roadmap passed')
