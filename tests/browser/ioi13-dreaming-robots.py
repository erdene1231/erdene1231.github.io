"""Native MN/EN problem statement viewer/admin; synthetic RPC/Auth, actual MathJax/editor."""
import functools,http.server,json,threading,re,os
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[2]
class Quiet(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(ROOT)));threading.Thread(target=server.serve_forever,daemon=True).start();base=f'http://127.0.0.1:{server.server_port}'
manifest=json.loads((ROOT/'audit/ioi-statements/2013-DREAMING-ROBOTS.json').read_text())
base_rows=json.loads((ROOT/'tests/data/ioi13-dreaming-robots-r1.json').read_text())
pool=[];docs={}
for r in base_rows:
 pid=r['problem_id'];d=manifest[pid];pool.append({**r['body'],'revision':r['revision']+1,'hasStatement':True,'hasEditorial':False})
 docs[pid]={'body':d['statement'],'provenance':d['statementProvenance'],'problemRevision':r['revision']+1,'revision':r['revision']+1}
checks=[]
try:
 with sync_playwright()as pw:
  browser=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/usr/bin/chromium'),args=['--no-sandbox']);page=browser.new_page(viewport={'width':1200,'height':950});page.set_default_timeout(20000);errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
  page.add_init_script('window.pool='+json.dumps(pool)+';window.docs='+json.dumps(docs)+''';window.calls=[];window.statementMode='normal';window.role=false;window.testClient={auth:{onAuthStateChange:cb=>window.authCallback=cb,getSession:async()=>({data:{session:null}})},from:name=>({select:()=>({eq:(field,value)=>name==='profiles'?{maybeSingle:async()=>({data:null})}:name==='problem_catalog'?{maybeSingle:async()=>{calls.push({name:'inline_statement_read',id:value});if(statementMode==='defer')return await new Promise(resolve=>window.resolveStatement=resolve);if(statementMode==='error')return{error:{message:'private backend error'}};const d=docs[value];return{data:d?{body:{statement:d.body,statementProvenance:d.provenance},revision:d.problemRevision}:null};}}:Promise.resolve({data:[]})}),upsert:async()=>({data:[]})}),rpc:async(name,args)=>{calls.push({name,args});if(name==='get_catalog')return{data:{problems:pool,knownIds:pool.map(p=>p.id)}};if(name==='admin_import_learning_problems')return{error:{code:'22023',message:'Priority must be low, medium or high.'}};if(name==='is_admin')return{data:role};if(name==='get_admin_catalog')return{data:pool};if(name==='get_problem_statement'){if(statementMode==='defer')return await new Promise(resolve=>window.resolveStatement=resolve);if(statementMode==='error')return{error:{message:'private backend error'}};return{data:docs[args.p_problem_id]||null};}if(name==='admin_save_problem'){if(args.p_body.statement===null&&args.p_body.statementProvenance?.capabilityProbe)return{error:{code:'22023',message:'NATIVE_STATEMENT_PROVENANCE_WITHOUT_BODY'}};const index=pool.findIndex(p=>p.number===args.p_number),body=args.p_body;docs[pool[index].id]={body:body.statement,provenance:body.statementProvenance,revision:2,problemRevision:2};pool[index]={...pool[index],title:body.title,revision:2};window.lastSave=body;return{data:{...pool[index],...body,revision:2}};}if(name==='get_problem_editorial')return{data:null};return{data:[]};}};''')
  def route(r):
   url=r.request.url
   if 'cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm'in url:r.fulfill(status=200,content_type='text/javascript',body='export function createClient(){return window.testClient;}')
   elif not url.startswith(base):r.abort()
   elif '/config.js'in url:r.fulfill(status=200,content_type='text/javascript',body='window.THINK_CP_CONFIG={supabaseUrl:"https://fixture.invalid",supabaseKey:"public-test-fixture",problemBackendVersion:32,problemStatementStorage:"catalog-inline-v1"};')
   else:r.continue_()
  page.route('**/*',route)
  for pid,d in manifest.items():
   page.goto(base+'/index.html#problem/'+pid,wait_until='networkidle');root=page.locator('#problem-statement');root.locator('article section').first.wait_for()
   for width,theme in [(390,'light'),(1240,'dark')]:
    page.set_viewport_size({'width':width,'height':900});page.evaluate('(v)=>document.documentElement.dataset.theme=v',theme)
    for lang in ['en','mn']:
     root.locator('select').select_option(lang)
     v=d['statement'] if lang=='mn' else d['statement']['translations']['en']
     root.get_by_text(v['sections'][0]['title'],exact=True).first.wait_for()
     sections=root.locator('article section');assert sections.count()==len(v['sections'])
     assert sections.nth(4).locator('table').count()==(1 if pid=='task-704' else 2)
     assert 'travelTime(' in sections.nth(4).inner_text() if pid=='task-704' else 'putaway(' in sections.nth(4).inner_text()
     figure_count=sum(b['type']=='diagram' for section in v['sections'] for b in section['blocks'])
     assert root.locator('figure .graph-artboard-view').count()==figure_count
     expect=[b['text'] for section in v['sections'] for b in section['blocks'] if b['type']=='code']
     assert root.locator('pre code').all_text_contents()==expect
     assert 'CC BY' in sections.last.inner_text()
     assert (root.locator('mjx-merror,[data-mjx-error]').count()==0)
     checks.append([pid,lang,width,theme])
  assert not errors,errors
  browser.close()
finally:server.shutdown()
print(json.dumps({'pass':checks}))
