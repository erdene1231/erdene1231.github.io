"""Verify a public tutorial becomes readable before the refresh finishes."""
import functools,http.server,json,os,threading
from pathlib import Path
from playwright.sync_api import expect,sync_playwright
root=Path(__file__).resolve().parents[2]
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*args):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(root)))
threading.Thread(target=server.serve_forever,daemon=True).start()
base=f'http://127.0.0.1:{server.server_port}'
sdk='''export const createClient=()=>({
 auth:{getSession:async()=>({data:{session:null}}),onAuthStateChange(){}},
 rpc:async(name)=>{if(name==='get_tutorials')return new Promise(()=>{});return {data:name==='get_catalog'?{problems:[],knownIds:[]}:[]};}
});'''
def document(rev):
    return {'revision':rev,'body':{'id':'test-cache','levelKey':'beginner','order':1,'title':'Tutorial revision '+str(rev),'sections':[{'title':'Example','blocks':[{'type':'p','text':'Public tutorial text '+str(rev)+'.'}]}]}}
cors={'access-control-allow-origin':'*','access-control-allow-headers':'apikey,content-type,x-erdene-tutorial-reader','access-control-allow-methods':'POST, OPTIONS'}
try:
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/usr/bin/chromium'),args=['--no-sandbox'])
        for width in (375,1300):
            page=browser.new_page(viewport={'width':width,'height':880})
            held=[]
            def route(r):
                url=r.request.url
                if '@supabase/supabase-js' in url:r.fulfill(content_type='text/javascript',body=sdk)
                elif url.startswith(base):r.continue_()
                elif '/rest/v1/rpc/get_published_tutorial' in url and r.request.method=='OPTIONS':r.fulfill(status=204,headers=cors)
                elif '/rest/v1/rpc/get_published_tutorial' in url:
                    assert 'authorization' not in r.request.headers
                    assert r.request.headers['x-erdene-tutorial-reader']=='canonical-v1'
                    assert r.request.post_data_json=={'p_id':'test-cache'}
                    held.append(r)
                else:r.abort()
            page.route('**/*',route)
            page.goto(base+'/#tutorial/test-cache',wait_until='domcontentloaded')
            title=page.locator('#tutorial-title');content=page.locator('#tutorial-content')
            page.wait_for_timeout(300)
            assert len(held)==1
            held.pop().fulfill(json=document(1),headers=cors)
            expect(title).to_have_text('Tutorial revision 1')
            expect(content).to_contain_text('Public tutorial text 1.')
            page.wait_for_function("""()=>new Promise(resolve=>{
                const r=indexedDB.open('erdene-public-tutorial-documents-v1',1);
                r.onerror=()=>resolve(false);r.onsuccess=()=>{const db=r.result;
                 const row=db.transaction('tutorials').objectStore('tutorials').get('test-cache');
                 row.onsuccess=()=>{resolve(row.result?.revision===1);db.close()};
                };
            })""")
            page.reload(wait_until='domcontentloaded')
            expect(content).to_contain_text('Public tutorial text 1.')
            assert len(held)==1
            held.pop().fulfill(json=document(2),headers=cors)
            expect(content).to_contain_text('Public tutorial text 2.')
            page.reload(wait_until='domcontentloaded')
            expect(content).to_contain_text('Public tutorial text 2.')
            assert len(held)==1
            held.pop().fulfill(body='null',content_type='application/json',headers=cors)
            expect(page.locator('#tutorial-reader')).to_be_hidden()
            expect(page.locator('#tutorial-message')).to_be_visible()
            page.close()
        browser.close()
finally:
    server.shutdown()
print('Previous public tutorial renders before held refresh; new revision replaces cached content; authoritative missing hides it; desktop/mobile passed.')
