"""Exercise cold, warm and refreshed public tutorial catalog against a held RPC."""
import functools,http.server,os,threading
from pathlib import Path
from playwright.sync_api import expect,sync_playwright
root=Path(__file__).resolve().parents[2]
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*args):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(root)))
threading.Thread(target=server.serve_forever,daemon=True).start()
base=f'http://127.0.0.1:{server.server_port}'
sdk='''export const createClient=()=>({
 auth:{getSession:()=>new Promise(()=>{}),onAuthStateChange(){}},
 rpc:async(name)=>{
  if(name==='get_catalog')return new Promise(()=>{});
  if(name!=='get_tutorials')return {data:[]};
  const data=await fetch('/tutorial-catalog-fixture').then(r=>r.json());
  return {data};
 }
});'''
def lesson(id, title):
    return {'revision':1,'body':{'id':id,'title':title,'order':1,'levelKey':'beginner','category':'Cache sample','aliases':'algo helper','sections':[{'title':'Lesson','blocks':[{'type':'p','text':'Full lesson content is not in the index.'}]}]}}
try:
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/usr/bin/chromium'),args=['--no-sandbox'])
        for width in (390,1440):
            page=browser.new_page(viewport={'width':width,'height':830})
            held=[]
            def route(r):
                url=r.request.url
                if '@supabase/supabase-js' in url:r.fulfill(content_type='text/javascript',body=sdk)
                elif url.endswith('/tutorial-catalog-fixture'):held.append(r)
                elif url.startswith(base):r.continue_()
                else:r.abort()
            page.route('**/*',route)
            page.goto(base+'/#tutorials',wait_until='domcontentloaded')
            expect(page.locator('#tutorial-message')).to_contain_text('Хичээлийн санг ачаалж')
            expect(page.locator('#tutorial-count')).to_be_empty()
            expect(page.locator('#tutorial-grid')).to_be_empty()
            assert len(held)==1
            held.pop().fulfill(json=[lesson('previous','Cached tutorial')])
            expect(page.get_by_role('link',name='Cached tutorial',exact=False)).to_be_visible()
            index=page.evaluate("localStorage.getItem('erdene:public-tutorial-index-v1')")
            assert 'Cached tutorial' in index and 'Full lesson content' not in index and '"sections"' not in index
            page.reload(wait_until='domcontentloaded')
            expect(page.get_by_role('link',name='Cached tutorial',exact=False)).to_be_visible()
            assert len(held)==1
            expect(page.locator('#tutorial-message')).to_be_empty()
            expect(page.locator('#tutorial-count')).to_have_text('1 / 1 хичээл')
            page.locator('#tutorial-search').fill('algo helper')
            expect(page.get_by_role('link',name='Cached tutorial',exact=False)).to_be_visible()
            held.pop().fulfill(json=[lesson('current','Refreshed tutorial')])
            expect(page.get_by_role('link',name='Refreshed tutorial',exact=False)).to_be_visible()
            expect(page.get_by_role('link',name='Cached tutorial',exact=False)).to_have_count(0)
            page.close()
        browser.close()
finally:
    server.shutdown()
print('Tutorial catalog: cold loading, instant warm cards, search, and stale removal on desktop and mobile.')
