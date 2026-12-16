"""Verify native lesson prerequisites after removing the catalog map."""
import functools
import http.server
import json
import os
from pathlib import Path
import threading

from playwright.sync_api import expect,sync_playwright

ROOT=Path(__file__).resolve().parents[2]
def read(p):return json.loads((ROOT/p).read_text())
ids=['dfs','tree-basics','lca','heavy-light-decomposition','graph-basics','recursion','bit-operations','bfs','segment-tree']
rows=[read('audit/conventional-names/'+i+'.json') for i in ids]
public=[{'body':r['body'],'revision':r.get('revision',1),'published':True} for r in rows]
pk={row['body']['id'] for row in public}
edges={(source,row['body']['id']) for row in public for source in row['body']['prerequisiteIds'] if source in pk}
tasks=read('problems.json')['problems']
fixture={'catalog':{'problems':tasks,'knownIds':[p['id'] for p in tasks]},'tutorials':public}
sdk="""
export const createClient=()=>({
 auth:{getSession:async()=>({data:{session:null}}),onAuthStateChange(){}},
 rpc:async(name)=>{
  window.calls.push(name);
  if(name==='get_tutorials'){
    await new Promise(resolve=>window.releasePublished=resolve);
    return {data:window.fixture.tutorials};
  }
  return {data:name==='get_catalog'?window.fixture.catalog:name==='is_admin'?false:[]};
 },
 from(table){window.calls.push('table:'+table);return {select(){return {eq:()=>Promise.resolve({data:[]})}}};}
});
"""
class Quiet(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(ROOT)))
threading.Thread(target=server.serve_forever,daemon=True).start()
base=f'http://127.0.0.1:{server.server_port}'

def run():
 with sync_playwright() as pw:
  browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/usr/bin/chromium'),args=['--no-sandbox','--disable-dev-shm-usage','--disable-gpu','--disable-software-rasterizer','--renderer-process-limit=1','--no-zygote'])
  page=browser.new_page(viewport={'width':375,'height':850},color_scheme='dark',reduced_motion='reduce')
  errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
  def route(r):
   url=r.request.url
   if '@supabase/supabase-js' in url:r.fulfill(content_type='text/javascript',body=sdk)
   elif url.startswith(base):r.continue_()
   else:r.abort()
  page.route('**/*',route)
  page.add_init_script('window.calls=[];window.fixture='+json.dumps(fixture)+';')
  page.goto(base+'/#tutorials')
  page.wait_for_function('typeof releasePublished==="function"')
  expect(page.locator('#tutorial-learning-guide,#tutorial-prerequisite-map')).to_have_count(0)
  page.evaluate('releasePublished()')
  expect(page.locator('.tutorial-card')).to_have_count(len(public),timeout=15000)
  for lang,width in [('mn',375),('en',1360)]:
   page.set_viewport_size({'width':width,'height':850})
   if lang=='en':page.locator('#site-language-toggle').click()
   expect(page.locator('#tutorial-learning-guide,#tutorial-prerequisite-map')).to_have_count(0)
   for target in ('tree-basics','lca'):
    lesson=page.locator(f'.tutorial-card[href="#tutorial/{target}"]')
    expected={f'#tutorial/{source}' for source,child in edges if child==target}
    expect(lesson.locator('.tutorial-result-prereq')).to_contain_text(str(len(expected)))
    lesson.press('Enter')
    page.wait_for_url(f'**#tutorial/{target}')
    panel=page.locator('#tutorial-prerequisite-panel')
    expect(panel).to_be_visible()
    if panel.get_attribute('open') is None:panel.locator('summary').press('Enter')
    links=page.locator('#tutorial-prerequisite-links a')
    expect(links).to_have_count(len(expected))
    assert set(links.evaluate_all('(links)=>links.map(a=>a.hash)'))==expected
    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
    page.locator('.tutorial-reader-actions .tutorial-back').click()
    expect(lesson).to_be_visible()
   page.locator('.tutorial-ref-views button').last.click()
   expect(page.locator('#tutorial-prerequisite-map')).to_have_count(0)
   expect(page.locator('.tutorial-card[href="#tutorial/lca"] .tutorial-result-prereq')).to_contain_text('3')
   page.locator('.tutorial-ref-views button').first.click()
  assert not any(n.startswith(('admin_','save_','upsert_')) for n in page.evaluate('calls'))
  assert not errors,errors
  browser.close()
 print('PASS: catalog count and actual lesson links, keyboard disclosure, MN/EN mobile and desktop')

try:run()
finally:server.shutdown()
