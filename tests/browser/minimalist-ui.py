"""Actual app catalog/status persistence with synthetic Auth and own-row storage."""
import functools,http.server,json,os,tempfile,threading
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[2]
class Quiet(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(ROOT)));threading.Thread(target=server.serve_forever,daemon=True).start();base=f'http://127.0.0.1:{server.server_port}'
pool=json.loads((ROOT/'problems.json').read_text())['problems'][:325]
for p in pool:p['tags']=['test-tag'];p['ratingBasis']='Hidden solution direction';p['lesson']='Lesson must not appear in Minimalist'
target=min(pool,key=lambda p:p['number'])
target['tags']=['communication','encoding','boolean circuits','constructive algorithms','number theory']
try:
 with sync_playwright()as pw:
  browser=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/usr/bin/chromium'),args=['--no-sandbox']);page=browser.new_page(viewport={'width':1200,'height':950});errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
  fixture='''window.actor=localStorage.getItem('fixture:actor')||'00000000-0000-0000-0000-000000000001';window.authCallback=null;window.holdSave=false;window.holdResolve=null;window.writes=[];window.reads=[];window.remote=JSON.parse(localStorage.getItem('fixture:progress')||'{}');window.switchActor=id=>{actor=id;localStorage.setItem('fixture:actor',id);authCallback('SIGNED_IN',{user:{id}});};window.MathJax={startup:{promise:Promise.resolve()},typesetClear:()=>{},typesetPromise:async()=>{}};
window.testClient={auth:{onAuthStateChange:cb=>{authCallback=cb;},getSession:async()=>({data:{session:{user:{id:actor}}}})},rpc:async(name,args)=>({data:name==='get_catalog'?CATALOG:name==='is_admin'?false:name==='study_list_groups'?{groups:[]}:[] ,error:null}),from:table=>({select:fields=>{const filters={};const result=()=>{reads.push({table,fields,filters:{...filters}});return{data:table==='progress'?Object.entries(remote[filters.user_id]||{}).map(([problem_id,value])=>({problem_id,...value})):table==='profiles'?null:[],error:null};};const query={eq(k,v){filters[k]=v;return query;},maybeSingle:async()=>result(),then(resolve,reject){return Promise.resolve(result()).then(resolve,reject);}};return query;},upsert:async rows=>{const batch=Array.isArray(rows)?rows:[rows];if(batch.some(r=>r.user_id!==actor))return{error:{message:'owner mismatch'}};writes.push({table,rows:batch});if(holdSave&&table==='progress')await new Promise(r=>holdResolve=r);if(table==='progress')for(const r of batch){remote[r.user_id]||={};remote[r.user_id][r.problem_id]={status:r.status,notes:r.notes};}localStorage.setItem('fixture:progress',JSON.stringify(remote));return{error:null};}})};'''.replace('CATALOG',json.dumps({'problems':pool,'knownIds':[p['id']for p in pool]}))
  def route(r):
   u=r.request.url
   if 'cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm'in u:r.fulfill(status=200,content_type='text/javascript',body='export function createClient(){return window.testClient;}')
   elif not u.startswith(base):r.abort()
   elif '/config.js'in u:r.fulfill(status=200,content_type='text/javascript',body='window.THINK_CP_CONFIG={supabaseUrl:"https://fixture.invalid",supabaseKey:"public-test-fixture"};')
   else:r.continue_()
  page.route('**/*',route);page.add_init_script(fixture);page.goto(base+'/index.html#library',wait_until='networkidle');page.wait_for_function('document.querySelectorAll("#problems .open:not(:disabled)").length===100');page.locator('#sort').select_option('number-asc');page.locator('#problem-density').select_option('minimalist');page.locator('#minimalist-columns').select_option('3');ids=lambda:page.locator('#problems .open').evaluate_all('es=>es.map(e=>e.dataset.problemId)');sorted_ids=[p['id']for p in sorted(pool,key=lambda p:p['number'])];ordered=sorted_ids[:300];assert ids()==ordered
  assert page.locator('#problems .problem-learning-links,#problems .arrow,#problems .badge,#problems .hint-meter').count()==0;assert page.locator('#problems .tag-chip').count()==0;assert page.locator('#problems .minimal-status-select').count()==300;assert page.locator('#problems .minimal-status-select').first.get_attribute('aria-label');assert'Hidden solution direction'not in page.locator('#problems').evaluate('e=>e.innerHTML')
  first=ordered[0];select=lambda:page.locator('.minimal-status-select').filter(has=None).first
  def check_swatch(value,color,label):
   swatch=page.locator('.minimal-status').first
   assert swatch.get_attribute('data-status')==value
   assert select().get_attribute('title')==label
   assert select().locator('option:checked').text_content()==label
   assert swatch.evaluate("""(e)=>{const p=getComputedStyle(e,'::before');return [p.content,p.backgroundColor,p.width,p.height,e.children.length]} """)==['""',color,'32px','32px',1]
   assert page.locator('#problems .minimal-status-icon,#problems .minimal-status svg').count()==0
  def wait_saved():page.wait_for_function('document.querySelector("#notice").textContent.includes("Онлайн progress хадгалагдлаа")')
  select().select_option('trying');wait_saved();assert page.locator('.minimal-status').first.get_attribute('data-status')=='trying';check_swatch('trying','rgb(232, 196, 66)','Оролдож байгаа');assert page.evaluate('location.hash')=='#library'
  select().focus();select().press('ArrowDown');wait_saved();assert select().input_value()=='solved';check_swatch('solved','rgb(35, 122, 65)','Бодсон');assert page.evaluate('document.activeElement.classList.contains("minimal-status-select")');assert page.locator('#problems .tag-chip').count()==0
  select().select_option('new');wait_saved();check_swatch('new','rgb(185, 45, 59)','Эхлээгүй');select().select_option('solved');wait_saved();select().select_option('solved');assert page.evaluate('location.hash')=='#library'
  page.locator('#problems .open').first.click();page.wait_for_function('location.hash.startsWith("#problem/")');before=page.evaluate('JSON.stringify(remote)');page.go_back();page.wait_for_function('location.hash==="#library"');assert page.evaluate('JSON.stringify(remote)')==before
  page.reload(wait_until='networkidle');page.wait_for_function('document.querySelectorAll(".minimal-status-select:not(:disabled)").length===300');assert select().input_value()=='solved';assert page.locator('#minimalist-columns').input_value()=='3';assert page.locator('#problem-density').input_value()=='minimalist'
  # Container width, independently from viewport, determines the effective grid.
  page.locator('#problems').evaluate("e=>e.style.width='615px'");page.wait_for_function("document.getElementById('problems').dataset.columns==='1'");assert page.locator('#minimalist-columns').input_value()=='3';page.locator('#problems').evaluate("e=>e.style.width='616px'");page.wait_for_function("document.getElementById('problems').dataset.columns==='2'");page.locator('#problems').evaluate("e=>e.style.width='932px'");page.wait_for_function("document.getElementById('problems').dataset.columns==='3'");page.locator('#problems').evaluate("e=>e.style.removeProperty('width')")
  states=[];scratch=tempfile.TemporaryDirectory(prefix='erdene-minimalist-');out=Path(os.environ.get('MINIMALIST_ARTIFACTS',scratch.name));out.mkdir(parents=True,exist_ok=True)
  for width,theme in[(375,'light'),(768,'light'),(1200,'light'),(1600,'light'),(375,'dark'),(768,'dark'),(1200,'dark'),(1600,'dark')]:
   page.set_viewport_size({'width':width,'height':950});page.evaluate('t=>document.documentElement.dataset.theme=t',theme);page.wait_for_timeout(80);actual=page.locator('#problems').get_attribute('data-columns');assert actual==('1'if width==375 else'2'if width==768 else'3');assert page.locator('#minimalist-columns').input_value()=='3';assert ids()==sorted_ids[:100*int(actual)];assert page.evaluate('document.documentElement.scrollWidth<=document.documentElement.clientWidth');assert page.locator('#problems').evaluate('e=>e.scrollWidth<=e.clientWidth');geometry=page.locator('.minimal-status').first.bounding_box();assert geometry['width']==44 and geometry['height']==44;check_swatch('solved','rgb(35, 122, 65)','Бодсон')
   positions=page.locator('#problems .problem').evaluate_all('es=>es.slice(0,5).map(e=>({x:e.getBoundingClientRect().x,y:e.getBoundingClientRect().y}))');assert all(positions[i]['y']<=positions[i+1]['y']for i in range(4));page.locator('#problems .problem').nth(1).locator('select').select_option('trying');wait_saved();page.locator('#problems .problem').first.screenshot(path=str(out/f'minimalist-{width}-{theme}.png'));page.evaluate("document.querySelector('#problems').scrollIntoView({block:'start'})");page.screenshot(path=str(out/f'viewport-{width}-{theme}.png'));states.append({'width':width,'theme':theme,'columns':int(actual),'touch':44,'circle':32,'overflow':False})
  for count in['1','2','3']:page.locator('#minimalist-columns').select_option(count);assert page.locator('#problems').get_attribute('data-columns')==count;assert ids()==sorted_ids[:100*int(count)]
  page.locator('#show-tags').check();assert page.locator('#problems .tag-chip').count()==304
  card=page.locator('#problems .open').first;strip=card.locator('.catalog-tag-strip')
  page.set_viewport_size({'width':375,'height':950})
  page.wait_for_function('document.querySelector("#problems").dataset.columns==="1"')
  assert strip.evaluate("e=>e.scrollWidth>e.clientWidth&&[...e.children].every(x=>getComputedStyle(x).flexShrink==='0'&&getComputedStyle(x).whiteSpace==='nowrap')")
  def spin(delta):
   return strip.evaluate("(e,d)=>!e.dispatchEvent(new WheelEvent('wheel',{deltaY:d,bubbles:true,cancelable:true}))",delta)
  assert spin(90) and strip.evaluate('e=>e.scrollLeft')>0
  assert spin(1000) and not spin(90)  # Once the row reaches its right edge, the page may scroll.
  assert spin(-1000) and strip.evaluate('e=>e.scrollLeft')==0 and not spin(-90)
  strip.scroll_into_view_if_needed();strip.hover();y=page.evaluate('scrollY')
  page.mouse.wheel(0,90);page.wait_for_function('document.querySelector(".catalog-tag-strip").scrollLeft>0')
  assert page.evaluate('scrollY')==y
  strip.evaluate('e=>e.scrollLeft=0')
  card.focus();card.press('ArrowRight');assert strip.evaluate('e=>e.scrollLeft')>0
  assert page.evaluate('location.hash')=='#library'
  page.locator('#show-tags').uncheck();assert page.locator('#problems .tag-chip').count()==0
  page.set_viewport_size({'width':1200,'height':950})
  page.wait_for_function('document.querySelector("#problems").dataset.columns==="3"')
  page.locator('#problem-next').click();assert ids()==sorted_ids[300:];assert page.locator('#problem-next').is_disabled()
  page.set_viewport_size({'width':768,'height':950})
  page.wait_for_function('document.querySelectorAll("#problems .open").length===125')
  assert ids()==sorted_ids[200:]
  page.locator('#problem-prev').click();assert ids()==sorted_ids[:200]
  page.set_viewport_size({'width':1200,'height':950})
  page.wait_for_function('document.querySelectorAll("#problems .open").length===300')
  # A narrower viewport on return still puts the opened problem on the visible page.
  page.locator('#problems .open').nth(270).click();page.wait_for_url('**#problem/'+sorted_ids[270])
  page.set_viewport_size({'width':375,'height':950})
  page.go_back();page.wait_for_url('**#library')
  page.wait_for_function("id=>[...document.querySelectorAll('#problems .open')].some(x=>x.dataset.problemId===id)",arg=sorted_ids[270])
  assert ids()==sorted_ids[200:300]
  page.set_viewport_size({'width':1200,'height':950})
  page.wait_for_function('document.querySelectorAll("#problems .open").length===300')
  page.locator('#search').fill(pool[0]['title']);assert page.locator('#problems .problem').count()>=1;page.locator('#search').fill('');assert ids()==ordered
  for mode in['comfortable','compact']:
   page.locator('#problem-density').select_option(mode);assert page.locator('#problems .minimal-status-select').count()==0;assert page.locator('#minimalist-columns-label').is_hidden();assert page.locator('#problems .badge').count()==100;assert page.locator('#problems .tag-chip').count()==5;assert ids()==sorted_ids[:100]
  page.locator('#problem-density').select_option('minimalist');page.locator('#status-filter .facet-trigger').click();page.locator('#status-filter input[value=solved]').check();page.keyboard.press('Escape');assert page.locator('#problems .problem').count()==1;select().select_option('new');wait_saved();assert page.locator('#problems .problem').count()==0;assert page.locator('#status-filter .facet-trigger').evaluate('e=>e===document.activeElement');page.locator('#reset-filters').click();
  # Pending Alice request completes under its original owner; Bob stays isolated.
  page.evaluate('holdSave=true');select().select_option('solved');page.wait_for_function('holdResolve!==null');page.evaluate("switchActor('00000000-0000-0000-0000-000000000002')");page.wait_for_function('document.querySelectorAll(".minimal-status-select:not(:disabled)").length===300');assert select().input_value()=='new';page.evaluate('holdSave=false;holdResolve();holdResolve=null');page.wait_for_timeout(100);assert select().input_value()=='new';select().select_option('trying');wait_saved();page.reload(wait_until='networkidle');page.wait_for_function('document.querySelectorAll(".minimal-status-select:not(:disabled)").length===300');assert select().input_value()=='trying';page.evaluate("switchActor('00000000-0000-0000-0000-000000000001')");page.wait_for_function('document.querySelectorAll(".minimal-status-select:not(:disabled)").length===300');assert select().input_value()=='solved';assert errors==[],errors
  result={'status':'passed','actual_app_setEntry_and_sync':True,'all_statuses_keyboard_save_reload':True,'no_navigation_side_effect':True,'preferred_columns_preserved_when_clamped':True,'container_width_615_616_932_tested':True,'row_major_filter_pagination_preserved':True,'effective_page_sizes':[100,200,300],'resize_preserves_catalog_anchor':True,'hidden_tags_respected':True,'legacy_controls_not_in_minimalist_dom':True,'other_modes_preserved':True,'late_alice_result_cannot_change_bob':True,'states':states,'limits':'Synthetic Auth/own-row storage through actual app modules; no real-user mutation or authenticated live-browser claim.'};(out/'minimalist-browser.json').write_text(json.dumps(result,indent=2)+'\n');print(json.dumps(result));browser.close()
finally:server.shutdown()
