"""Actual bilingual navigation, reader and Graph Studio, with synthetic Auth/RPC."""
import functools, http.server, json, os, re, threading
from pathlib import Path
from playwright.sync_api import expect, sync_playwright
from graph_workbench_controls import workspace_popup

ROOT=Path(__file__).resolve().parents[2]
tasks=json.loads((ROOT/'problems.json').read_text())['problems'][:3]
tasks[0]['title']='Хадгалах'   # Literal user content must not become "Save."
lesson={'id':'locale-lesson','title':'Монгол хичээл', 'summary':'Монгол тайлбар','order':1,'levelKey':'beginner','category':'Суурь',
        'sections':[{'title':'Монгол хэсэг','blocks':[{'type':'p','text':'Хадгалах'}]}],
        'translations':{'en':{'title':'English lesson','summary':'English summary',
                              'sections':[{'title':'English section','blocks':[{'type':'p','text':'Source-authored English'}]}]}}}
legacy={**lesson,'id':'legacy-lesson','order':2}
del legacy['translations']
data=json.dumps({'catalog':{'problems':tasks,'knownIds':[x['id'] for x in tasks]},'lessons':[{'body':x,'revision':1} for x in (lesson,legacy)]})
sdk="""export const createClient=()=>({
 auth:{getSession:async()=>({data:{session:null}}),onAuthStateChange(){}},
 rpc:async name=>({data:name==='get_catalog'?window.fixture.catalog:name==='get_tutorials'?window.fixture.lessons:name==='is_admin'?false:[]})
});"""
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*args):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(ROOT)))
threading.Thread(target=server.serve_forever,daemon=True).start()
base=f'http://127.0.0.1:{server.server_port}'
try:
 with sync_playwright() as pw:
  browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/usr/bin/chromium'),args=['--no-sandbox'])
  for width,theme in [(320,'light'),(390,'dark'),(1360,'light'),(1360,'dark')]:
   context=browser.new_context(viewport={'width':width,'height':900},color_scheme=theme,reduced_motion='reduce')
   errors=[]
   def route(r):
    if '@supabase/supabase-js' in r.request.url:r.fulfill(content_type='text/javascript',body=sdk)
    elif r.request.url.startswith(base):r.continue_()
    else:r.abort()
   context.route('**/*',route)
   context.add_init_script('window.fixture='+data)
   def page():
    p=context.new_page();p.set_default_timeout(8500);p.on('pageerror',lambda e:errors.append(str(e)));return p
   p=page();p.goto(base+'/#home')
   choice=p.locator('#site-language')
   expect(choice).to_have_value('mn')
   expect(p.locator('.site-nav [data-route=home]')).to_have_text('Нүүр')
   choice.select_option('en')
   expect(p.locator('html')).to_have_attribute('lang','en')
   expect(p.locator('.site-nav [data-route=home]')).to_have_text('Home')
   expect(p.locator('.site-nav [data-route=library]')).to_have_text('Problems')
   expect(p.locator('#home-title')).to_have_text('Problems and algorithms')
   expect(p.get_by_label('Site language')).to_be_visible()
   expect(p.locator('#home-continue-list')).to_contain_text('No problems in progress.')
   assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
   p.locator('#account').click()
   auth=p.locator('#auth')
   secret=p.locator('#password')
   expect(auth.get_by_text('Password',exact=True)).to_be_visible()
   expect(p.locator('#auth-info')).to_contain_text('Sign up with email')
   secret.fill('unchanged fixture')
   p.keyboard.press('Escape');expect(auth).to_be_hidden()
   p.locator('#site-menu summary').click()
   p.locator('.site-nav [data-route=library]').click()
   expect(p.locator('#problems .problem')).to_have_count(3)
   expect(p.locator('#problems .problem h3').filter(has_text='Хадгалах')).to_have_count(1)
   if not p.locator('#catalog-filter-panel').evaluate('e=>e.open'):p.locator('#catalog-filter-panel > summary').click()
   expect(p.locator('#search')).to_have_attribute('placeholder','Name, ID, or tag: binary search, grid, dp…')
   expect(p.locator('#source .facet-trigger')).to_have_text('All sources')
   expect(p.locator('#problem-page')).to_have_text('Page 1 / 1 · 1–3 / 3 problems')
   expect(p.locator('#problems .problem .tag-chips')).to_have_count(0)
   p.locator('#problem-density').select_option('comfortable')
   expect(p.locator('#problems .problem .arrow').filter(has_text='↗').first).to_have_attribute('aria-label',re.compile(r'^Open '))
   p.locator('#search').fill('Хадгалах')
   expect(p.locator('#results-count')).to_contain_text('1 / 3 problems')
   choice.select_option('mn')
   expect(p.locator('#source .facet-trigger')).to_have_text('Бүх эх сурвалж')
   expect(p.locator('#search')).to_have_value('Хадгалах')
   expect(p.locator('#results-count')).to_contain_text('1 / 3 бодлого')
   p.locator('#account').click();expect(secret).to_have_value('unchanged fixture');p.keyboard.press('Escape')
   choice.select_option('en')
   p.goto(base+'/#problem/'+tasks[0]['id'])
   expect(p.locator('#detail-title')).to_contain_text('Хадгалах')
   expect(p.locator('#notes')).to_have_attribute('placeholder','What did you notice? Where did you get stuck?')
   if not p.locator('#notes').is_visible():p.locator('.mobile-problem-drawer-toggle').click()
   p.locator('#notes').fill('Хадгалах')
   choice.select_option('mn')
   expect(p.locator('#notes')).to_have_value('Хадгалах')
   choice.select_option('en')
   p.goto(base+'/#problem/non-existent')
   expect(p.locator('#detail-title')).to_have_text('Problem not found')
   p.evaluate("localStorage.setItem('erdene:tutorial-language','mn');localStorage.setItem('erdene:plan-language','mn')")
   p.goto(base+'/#tutorial/locale-lesson')
   expect(p.locator('#tutorial-title')).to_have_text('English lesson',timeout=15000)
   expect(p.locator('#tutorial-content')).to_contain_text('Source-authored English')
   expect(p.locator('html')).to_have_attribute('lang','en')
   choice.select_option('mn')
   expect(p.locator('#tutorial-title')).to_have_text('Монгол хичээл')
   expect(p.locator('#tutorial-content')).to_contain_text('Хадгалах')
   choice.select_option('en')
   p.goto(base+'/#tutorial/legacy-lesson')
   expect(p.locator('#tutorial-content')).to_contain_text('An English version has not been published yet.')
   expect(p.locator('#tutorial-content')).not_to_contain_text('Хадгалах')
   p.get_by_role('button',name='Read in Mongolian',exact=True).click()
   expect(p.locator('#tutorial-content')).to_have_attribute('lang','mn')
   expect(p.locator('#tutorial-content')).to_contain_text('Хадгалах')
   p.reload()
   expect(p.locator('#tutorial-content')).to_contain_text('An English version has not been published yet.')
   p.goto(base+'/#plan/1')
   expect(p.locator('#study-plan-body')).to_have_text('The 100-day course is not currently public.')
   p.goto(base+'/#plan/advanced')
   expect(p.locator('#study-plan-body')).to_have_text('The Advanced / IOI roadmap is not currently public.')
   g=page();g.goto(base+'/graph-studio.html?studio=graph')
   gchoice=g.locator('#site-language');expect(gchoice).to_have_value('en')
   expect(g.locator('#gs-edge-list')).to_have_text('Create graph from input')
   expect(g.locator('.gs-canvas')).to_have_attribute('aria-label','Graph canvas')
   g.locator('#gs-file-menu-toggle').click()
   g.locator('#gs-edge-list').click()
   g.locator('#gs-edge-list-text').fill('2 1\n1 2')
   expect(g.locator('#gs-edge-list-base option:checked')).to_have_text('Start at 1')
   expect(g.locator('#gs-edge-list-custom option:checked')).to_have_text('Auto-detect → vertex annotations')
   expect(g.locator('#gs-edge-list-format')).to_contain_text('u v w')
   expect(g.get_by_role('radio',name='New canvas (separate tab)',exact=True)).to_be_checked()
   expect(g.get_by_role('radio',name='New layer on the current canvas',exact=True)).to_be_visible()
   fresh=workspace_popup(g,g.locator('#gs-edge-list-open'))
   expect(fresh.locator('html')).to_have_attribute('lang','en')
   expect(fresh.locator('.gs-canvas [data-node]')).to_have_count(2)
   expect(g.locator('.gs-canvas [data-node]')).to_have_count(5)
   fresh.close()
   g.locator('[data-node="0"] rect').click()
   label=g.locator('.gs-inspector input[maxlength="500"]')
   label.fill('Устгах')
   expect(g.locator('[data-node="0"] title')).to_have_text('Устгах')
   gchoice.select_option('mn')
   expect(g.locator('#gs-edge-list')).to_have_text('Оролтоор граф үүсгэх')
   expect(choice).to_have_value('mn')
   expect(g.locator('[data-node="0"] title')).to_have_text('Устгах')
   g.reload();expect(gchoice).to_have_value('mn')
   expect(g.locator('[data-node="0"] title')).to_have_text('Устгах')
   assert not errors,errors
   print(f'{width} {theme}: persistent site switching, catalog/auth, authored MN/EN, roadmap, cross-tab Graph Studio, preserved drafts: PASS',flush=True)
   context.close()
  browser.close()
finally:
 server.shutdown();server.server_close()
