"""Real #tutorials navigation and the published prerequisite map; transport only is mocked."""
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
draft={**rows[0]['body'],'id':'private-draft-fixture','title':'Private unpublished fixture','prerequisiteIds':['tree-basics']}
pk={row['body']['id'] for row in public}
edges={(source,row['body']['id']) for row in public for source in row['body']['prerequisiteIds'] if source in pk}
tasks=read('problems.json')['problems']
fixture={'catalog':{'problems':tasks,'knownIds':[p['id'] for p in tasks]},'tutorials':public+[{'published':False,'revision':1,'body':draft}]}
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
  map_=page.locator('#tutorial-prerequisite-map')
  trigger=map_.locator(':scope>summary')
  expect(trigger).to_have_text('Урьдчилсан хичээлийн зураглал',timeout=15000)
  page.wait_for_function('typeof releasePublished==="function"')
  trigger.press('Enter')
  expect(map_).to_contain_text('баталгаажаагүй')
  expect(map_.locator('a')).to_have_count(0)
  page.evaluate('releasePublished()')

  chain=map_.locator('.prerequisite-map-chain a')
  expect(chain).to_have_count(4,timeout=15000)
  assert chain.evaluate_all('(links)=>links.map(a=>a.hash)')==[f'#tutorial/{id}' for id in ids[:4]]
  euler=map_.locator('.prerequisite-map-example p a')
  expect(euler).to_have_attribute('href','#tutorial/lca/part/4')
  expect(euler).to_have_text('Давтан тойролт, RMQ ба зай')
  pick=map_.get_by_label('Хичээл сонгох')
  expect(pick).to_have_value('tree-basics')
  expect(pick.locator('option')).to_have_count(len(public))
  expect(pick.locator('option[value="private-draft-fixture"]')).to_have_count(0)
  dependents=map_.locator('.prerequisite-map-after a')
  assert '#tutorial/lca' in dependents.evaluate_all('(links)=>links.map(a=>a.hash)')
  before=map_.locator('.prerequisite-map-before a')
  expect(before).to_have_attribute('href','#tutorial/dfs')

  pick.select_option('lca')
  assert set(before.evaluate_all('(links)=>links.map(a=>a.hash)'))=={'#tutorial/tree-basics','#tutorial/bit-operations','#tutorial/bfs'}
  assert '#tutorial/heavy-light-decomposition' in dependents.evaluate_all('(links)=>links.map(a=>a.hash)')
  all_=map_.locator('[data-prerequisite-all]')
  expect(all_.locator('li')).to_have_count(0)
  all_.locator('summary').press('Enter')
  expect(all_.locator('li')).to_have_count(len(edges))
  actual=set(tuple(row) for row in all_.locator('li').evaluate_all('(rows)=>rows.map(n=>[n.dataset.prerequisite,n.dataset.lesson])'))
  assert edges==actual
  assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')

  # Site-wide switch localizes the map, not the authored titles or its selection.
  page.locator('#site-language').select_option('en')
  expect(trigger).to_have_text('Prerequisite map')
  expect(map_.get_by_label('Choose a lesson')).to_have_value('lca')
  expect(euler).to_have_text('Repeated traversal, RMQ and distances')
  expect(all_.locator('li')).to_have_count(len(edges))
  page.set_viewport_size({'width':1360,'height':900})
  assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
  euler.press('Enter')
  page.wait_for_url('**#tutorial/lca/part/4')
  expect(page.locator('#tutorial-content #tutorial-lca-4 h3')).to_have_text('Repeated traversal, RMQ and distances')
  page.locator('.tutorial-reader-actions .tutorial-back').click()
  expect(trigger).to_have_text('Prerequisite map')
  map_.locator('.prerequisite-map-chain a[href="#tutorial/heavy-light-decomposition"]').press('Enter')
  page.wait_for_url('**#tutorial/heavy-light-decomposition')
  expect(page.locator('#tutorial-title')).to_contain_text('Heavy-light decomposition')
  assert not any(n.startswith(('admin_','save_','upsert_')) for n in page.evaluate('calls'))
  assert not errors,errors
  browser.close()
 print('PASS: authored snapshots only, exact canonical edges, keyboard disclosure/links, bilingual Euler section, mobile and desktop')

try:run()
finally:server.shutdown()
