"""Real native app/editor/MathJax; synthetic SDK/Auth and no production mutations."""
import functools,http.server,json,os,pathlib,re,tempfile,threading
from playwright.sync_api import sync_playwright
R=pathlib.Path(__file__).resolve().parents[2]
scratch=tempfile.TemporaryDirectory(prefix='erdene-course100-')
out=pathlib.Path(os.environ.get('COURSE100_ARTIFACTS',scratch.name))
out.mkdir(parents=True,exist_ok=True)
def read(name):return json.loads((R/name).read_text())
plan=read('study-plan.json')
setup=read('audit/course100-v2/setup-tutorials.json')
inventory=read('audit/PACKAGE03-FINAL-INVENTORY.json')['lessons']
lessons={x['id']:x for x in read('tutorials.json')['tutorials']}
for row in inventory:
 name=row['id'];file=R/f'audit/package03-lessons/{name}.json'
 if file.is_file():lessons[name]=json.loads(file.read_text())['body']
tutorials=[{'body':lessons[row['id']],'revision':row['revision']} for row in inventory]+[{'body':t,'revision':1} for t in setup]
problems=read('problems.json')['problems']
catalog={'problems':problems,'knownIds':[t['id'] for t in problems]}
# Browser assertions share each ES-module alias with the runtime that loads it.
runtime='\n'.join((R/path).read_text() for path in ['app.js','learning.js','tutorials.js','tutorial-editor.js','tutorial-block-editor.js','tutorial-block-renderer.js'])
def versioned(name):
 refs=set(re.findall(r"\./("+re.escape(name)+r"\?v=\d+)",runtime))
 assert len(refs)==1,(name,refs)
 return './'+refs.pop()
def live(js):
 for name in ['tutorials.js','tutorial-model.js','tutorial-blocks.js','tutorial-block-editor.js']:
  js=re.sub(r'\./'+re.escape(name)+r'(?:\?v=\d+)?(?=["\'])',lambda _:versioned(name),js)
 return js
class Quiet(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(R)));threading.Thread(target=server.serve_forever,daemon=True).start();base=f'http://127.0.0.1:{server.server_port}';checks=[]
try:
 with sync_playwright()as pw:
  browser=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/usr/bin/chromium'),args=['--no-sandbox']);page=browser.new_page(viewport={'width':1200,'height':1000});page.set_default_timeout(30000);errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
  page.add_init_script('window.fixtureCatalog='+json.dumps(catalog)+';window.fixtureTutorials='+json.dumps(tutorials)+';window.fixturePlan='+json.dumps(plan)+''';window.testClient={auth:{onAuthStateChange:cb=>window.authCallback=cb,getSession:async()=>({data:{session:null}})},from:name=>({select:()=>({eq:()=>({maybeSingle:async()=>({data:null})})})}),rpc:async(name,args)=>({data:name==='get_catalog'?fixtureCatalog:name==='get_tutorials'?fixtureTutorials:name==='is_admin'?false:[]})};''')
  def route(r):
   if'cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm'in r.request.url:r.fulfill(status=200,content_type='text/javascript',body='export function createClient(){return window.testClient;}')
   elif '/config.js?'in r.request.url:r.fulfill(status=200,content_type='text/javascript',body=(R/'config.js').read_text()+'\nwindow.THINK_CP_CONFIG.course100Version=2;window.THINK_CP_CONFIG.nativeQuizVersion=1;')
   elif not r.request.url.startswith(base):r.abort()
   else:r.continue_()
  page.route('**/*',route);page.goto(base+'/index.html#plan/1',wait_until='networkidle');page.wait_for_selector('.tutorial-quiz');root=page.locator('#study-plan-body');assert root.locator('.quiz-feedback').is_hidden();assert root.get_by_role('button',name='Хариулт шалгах',exact=True).is_disabled()
  quiz=plan['days'][0]['document']['sections'][2]['blocks'][0];wrong=next(o['id']for o in quiz['options']if o['id']!=quiz['answerId'])
  root.locator('.tutorial-quiz input[value="'+wrong+'"]').check();root.get_by_role('button',name='Хариулт шалгах',exact=True).click();assert root.locator('.tutorial-quiz').get_attribute('data-result')=='incorrect';assert root.locator('.quiz-feedback').is_visible();assert root.locator('.tutorial-quiz input:disabled').count()==3
  root.get_by_role('button',name='Дахин оролдох',exact=True).click();assert root.locator('.tutorial-quiz input:checked').count()==0;assert root.locator('.quiz-feedback').is_hidden();radio=root.locator('.tutorial-quiz input[value="'+quiz['answerId']+'"]');radio.focus();page.keyboard.press('Space');root.get_by_role('button',name='Хариулт шалгах',exact=True).click();assert root.locator('.tutorial-quiz').get_attribute('data-result')=='correct';checks.append('reader wrong/correct feedback, keyboard choice, retry and repeated-check guard')
  page.goto(base+'/index.html#plan/2',wait_until='networkidle');page.wait_for_selector('.tutorial-quiz');assert root.locator('.quiz-feedback').is_hidden();assert root.locator('.tutorial-sample-panel mjx-container').count()==0;assert root.locator('.sample-input pre code').text_content()=='2 3\n';assert root.locator('.sample-output pre code').text_content()=='5\n'
  root.get_by_label('Хөтөлбөрийн хэл / Course language').select_option('en');page.reload(wait_until='networkidle');page.wait_for_selector('.tutorial-quiz');assert root.get_by_role('button',name='Check answer',exact=True).is_visible();assert root.locator('input[type=radio]:checked').count()==0;checks.append('navigation/reload resets practice answer, preserves language and literal sample text')
  for width,theme in[(375,'light'),(375,'dark'),(1200,'light'),(1200,'dark')]:
   page.set_viewport_size({'width':width,'height':1000});page.evaluate('(v)=>document.documentElement.dataset.theme=v',theme);assert page.evaluate('document.documentElement.scrollWidth<=innerWidth');root.screenshot(path=str(out/f'course-day2-{width}-{theme}.png'))
  checks.append('responsive course and quiz at375/1200 in both themes')
  page.evaluate(live('''async()=>{const {drawArticle,typeset}=await import('./tutorials.js');const {validateTutorial}=await import('./tutorial-model.js');const host=document.createElement('article');host.className='tutorial-content';document.body.append(host);for(const day of fixturePlan.days){validateTutorial(day.document);for(const lang of ['mn','en']){await typeset([host],()=>drawArticle(day.document,host,lang));if(host.querySelector('mjx-merror,[data-mjx-error]'))throw Error('bad math day'+day.day);const expected=(lang==='en'?day.document.translations.en:day.document).sections.flatMap(s=>s.blocks).filter(b=>b.type==='quiz').length;if(host.querySelectorAll('.tutorial-quiz').length!==expected)throw Error('quiz count');if(host.querySelector('.quiz-feedback:not([hidden])'))throw Error('premature feedback');}}host.remove();}'''));checks.append('all100 bilingual documents render and validate, no math errors or early feedback')
  page.evaluate(live('''async()=>{const {mountBlockEditor}=await import('./tutorial-block-editor.js');window.sections=[{title:'Quiz authoring',blocks:[]}];window.editorHost=document.createElement('div');editorHost.id='quiz-author-test';document.body.append(editorHost);window.editor=mountBlockEditor(editorHost,sections);window.createNativeQuiz=()=>sections[0].blocks[0];}'''));host=page.locator('#quiz-author-test')
  host.get_by_label('Нэмэх block төрөл',exact=True).select_option('quiz');host.get_by_role('button',name='+ Block нэмэх',exact=True).click();host.get_by_label('Асуулт',exact=True).fill('Is $2+2=4$? <img src=x onerror=alert(1)>');host.get_by_label('Сонголт 1',exact=True).fill('Yes');host.get_by_label('Сонголт 2',exact=True).fill('No');host.get_by_label('Шалгасны дараах тайлбар',exact=True).fill('$2+2=4$. Literal <img> text stays safe.');host.get_by_label('Зөв хариулт',exact=True).select_option('b');before=page.evaluate('createNativeQuiz().answerId');host.locator('.quiz-option-editor').nth(1).get_by_role('button',name='↑',exact=True).click();assert page.evaluate('createNativeQuiz().answerId')==before;assert page.evaluate('createNativeQuiz().options[0].id')==before
  host.get_by_role('button',name='Сонголт нэмэх',exact=True).click();host.locator('.quiz-option-editor').first.get_by_role('button',name='Хасах',exact=True).click();assert page.evaluate('createNativeQuiz().answerId')=='';host.get_by_label('Зөв хариулт',exact=True).select_option(page.evaluate('createNativeQuiz().options[0].id'))
  host.get_by_role('button',name='Хувилах',exact=True).first.click();assert page.evaluate('sections[0].blocks[0].quizId!==sections[0].blocks[1].quizId');page.evaluate(live('''async()=>{const {validateExtendedBlock}=await import('./tutorial-blocks.js');for(const b of sections[0].blocks)validateExtendedBlock(b);const saved=JSON.stringify(sections);editor.destroy();const data=JSON.parse(saved);const {mountBlockEditor}=await import('./tutorial-block-editor.js');window.editor=mountBlockEditor(editorHost,data);if(JSON.stringify(editor.sections)!==saved)throw Error('native serialization');}'''));checks.append('real editor add/question/options/answer/reorder/delete/duplicate and serialize/reload maintain identities')
  page.evaluate('editor.destroy();editorHost.remove()')
  for t in setup:
   page.goto(base+'/index.html#tutorial/'+t['id'],wait_until='networkidle');page.wait_for_selector('#tutorial-content section');assert page.locator('#tutorial-content img').count()==sum(b['type']=='image'for s in t['sections']for b in s['blocks']);page.wait_for_function('Array.from(document.querySelectorAll("#tutorial-content img")).every(i=>i.complete&&i.naturalWidth>0)');assert page.locator('#tutorial-content mjx-merror').count()==0
   for width,theme in [(375,'light'),(375,'dark'),(1200,'light'),(1200,'dark')]:
    page.set_viewport_size({'width':width,'height':1000});page.evaluate('(v)=>document.documentElement.dataset.theme=v',theme);assert page.evaluate('document.documentElement.scrollWidth<=innerWidth');assert page.locator('#tutorial-content img').evaluate_all('(imgs)=>imgs.every(i=>i.getBoundingClientRect().width<=innerWidth)')
   if t['id']=='cpp-devcpp':page.locator('#tutorial-content').screenshot(path=str(out/'devcpp-rendered.png'))
  checks.append('three real tutorial routes, licensed static illustrations load without Storage/auth permissions;375/1200 and both themes')
  page.goto(base+'/index.html#tutorial/cpp-windows-vscode/part/0',wait_until='networkidle');page.wait_for_selector('#tutorial-content section');page.locator('#tutorial-reading-mode').select_option('step')
  for i in range(4):
   page.evaluate('(i)=>location.hash="#tutorial/cpp-windows-vscode/part/"+i',i);page.wait_for_function('(i)=>document.querySelectorAll("#tutorial-content>section")[i].hidden===false',arg=i);page.locator('[data-read-current]').click()
  page.goto(base+'/index.html#plan/1',wait_until='networkidle');page.wait_for_selector('.tutorial-quiz');root.get_by_role('button',name='Төлөвлөгөөг эхлүүлэх',exact=True).click()
  for i in range(3):root.locator('.learning-checklist input[type=checkbox]').nth(i).check()
  page.wait_for_function('document.querySelector("#study-plan-body progress").value===1');page.reload(wait_until='networkidle');page.wait_for_function('document.querySelector("#study-plan-body progress").value===1');checks.append('assigned-section reads and daily checks persist through reload; no quiz automatically marks a day complete')

  trace=page.evaluate("""({scripts:document.querySelectorAll('script[src*="vendor/mathjax/tex-svg.js"]').length,modules:performance.getEntriesByType("resource").filter(x=>x.name.includes("/tutorials.js?")).map(x=>x.name)})""")
  assert trace['scripts']==0,trace  # Foundational day has no formulas: intentionally lazy.
  assert len(trace['modules'])==1,trace
  page.evaluate(live('''async()=>{const {drawArticle,typeset}=await import('./tutorials.js');
   const host=document.createElement('article');host.id='course-lazy-math-probe';host.className='tutorial-content';document.body.append(host);
   await typeset([host],()=>drawArticle({title:'Math probe',sections:[{title:'Probe',blocks:[{type:'math',tex:'2+2=4'}]}]},host,'en'));await typeset([host]);
  }'''))
  page.wait_for_selector('#course-lazy-math-probe mjx-container svg')
  assert page.locator('script[src*="vendor/mathjax/tex-svg.js"]').count()==1
  checks.append('no eager runtime on formula-free day; explicitly rendering math loads one matching runtime')
  # Status changes must round-trip through the same problem ID in all four native views.
  lesson_day=plan['days'][2];required=lesson_day['required'][0];problem=next(p for p in problems if str(p['number'])==required)
  pid=problem['id']
  def jump(route):
   page.evaluate('(route)=>location.hash=route',route)
  def check_progress_views(status,total):
   jump('#library')
   page.locator('#search').fill(problem['title'])
   row=page.locator('#problems article.problem').filter(has=page.locator(f'[data-problem-id="{pid}"]'))
   row.locator('.badge.'+status).wait_for()
   jump('#tutorial/'+lesson_day['tutorials'][0])
   page.locator(f'#tutorial-learning-extras [data-problem-id="{pid}"] .badge.{status}').wait_for()
   jump('#plan/'+str(lesson_day['day']))
   root.locator(f'[data-problem-id="{pid}"] .badge.{status}').first.wait_for()
   assert f'{total}/1' in root.locator('.plan-detail .learning-note').last.text_content()
   jump('#profile')
   stats=page.locator('#learning-profile-body .learning-stat').filter(has=page.get_by_text('Нийт бодсон',exact=True))
   stats.get_by_text(str(total),exact=True).wait_for()
   tile=page.locator('.profile-activity [data-date]').last
   assert tile.get_attribute('data-solved')==str(total)
  check_progress_views('new',0)
  jump('#problem/'+pid)
  status=page.locator('#problem-status')
  status.select_option('solved')
  check_progress_views('solved',1)
  page.reload(wait_until='networkidle')
  check_progress_views('solved',1)
  jump('#problem/'+pid)
  status.select_option('trying')
  check_progress_views('trying',0)
  jump('#problem/'+pid)
  status.select_option('solved')
  check_progress_views('solved',1)
  assert not errors,errors
  checks.append('one real problem status flows through catalog, tutorial, course day and profile, with reload/unsolve/re-solve and no double count')
  browser.close()
finally:server.shutdown()
report={'status':'passed','checks':checks,'limits':'Actual app/editor/MathJax with synthetic read-only SDK/Auth. No production save, Windows installation or IOI VM claim.'};(out/'native-browser.json').write_text(json.dumps(report,indent=2)+'\n');print(json.dumps(report))
