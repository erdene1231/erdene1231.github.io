"""Existing validated catalog stays interactive while authoritative refresh waits or fails."""
import functools,http.server,json,os,threading
from pathlib import Path
from playwright.sync_api import expect,sync_playwright
root=Path(__file__).resolve().parents[2]
seed=json.loads((root/'problems.json').read_text())['problems'][0]
def catalog(title):
    return {'problems':[{**seed,'id':'cache-demo','title':title}], 'knownIds':['cache-demo']}
cached=catalog('Cached task')
fresh=catalog('Fresh server task')
sdk='''export const createClient=()=>({
 auth:{getSession:async()=>({data:{session:null}}),onAuthStateChange(){}},
 async rpc(name){
  if(name==='get_catalog'){window.catalogReads++;return new Promise(resolve=>window.finishCatalog=resolve);}
  return {data:name==='is_admin'?false:[]};
 }
});'''
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*args): pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(root)))
threading.Thread(target=server.serve_forever,daemon=True).start()
base=f'http://127.0.0.1:{server.server_port}'
try:
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/usr/bin/chromium'),args=['--no-sandbox'])
        for width in (375,1300):
            page=browser.new_page(viewport={'width':width,'height':900})
            def route(r):
                url=r.request.url
                if '@supabase/supabase-js' in url:r.fulfill(content_type='text/javascript',body=sdk)
                elif url.startswith(base):r.continue_()
                else:r.abort()
            page.route('**/*',route)
            page.add_init_script('window.catalogReads=0;if (!localStorage.getItem("think-cp:online-catalog"))localStorage.setItem("think-cp:online-catalog",'+json.dumps(json.dumps(cached))+');')
            page.goto(base+'/#library',wait_until='domcontentloaded')
            page.wait_for_function('catalogReads===1 && typeof finishCatalog==="function"')
            page.evaluate("document.documentElement.dataset.theme='dark'")
            assert page.evaluate("""()=>{
              const ref=getComputedStyle(document.querySelector('#status-filter .facet-trigger'));
              return ['#source','#tag-filter'].every(sel=>{
                const facet=document.querySelector(sel);
                const button=getComputedStyle(facet.querySelector('.facet-trigger'));
                return button.backgroundColor===ref.backgroundColor&&button.borderTopColor===ref.borderTopColor&&
                       button.color===ref.color&&getComputedStyle(facet.querySelector('.facet-heading')).color===ref.color;
              });
            }""")
            link=page.get_by_role('link',name='Cached task',exact=False).first
            expect(link).to_be_visible()
            expect(link).to_have_attribute('href','/#problem/cache-demo')
            link.click()
            expect(page.locator('#detail-title')).to_contain_text('Cached task')
            page.go_back()
            expect(link).to_be_visible()
            page.evaluate('finishCatalog({data:null,error:{message:"503"}})')
            expect(page.locator('#catalog-sync-status')).to_be_visible()
            expect(link).to_be_visible()
            page.locator('#refresh-catalog').click()
            page.wait_for_function('catalogReads===2')
            expect(link).to_be_visible()
            page.evaluate('(d)=>finishCatalog({data:d})',fresh)
            expect(page.get_by_role('link',name='Fresh server task',exact=False).first).to_be_visible()
            expect(page.locator('#catalog-sync-status')).to_be_hidden()
            page.reload()
            page.wait_for_function('catalogReads===1')
            expect(page.get_by_role('link',name='Fresh server task',exact=False).first).to_be_visible()
            page.close()
        browser.close()
finally:
    server.shutdown()
print('Warm catalog links work before network; 503 preserves cache; background refresh and warm reload passed on mobile and desktop.')
