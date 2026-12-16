"""Local-fixture checks for SVG reader and Groups controls. No live backend."""
import importlib.util,json,os
from pathlib import Path
from playwright.sync_api import expect,sync_playwright
path=Path(__file__).resolve().with_name('design-routes.py')
spec=importlib.util.spec_from_file_location('routes',path);r=importlib.util.module_from_spec(spec);spec.loader.exec_module(r)
root=path.parents[2]
lesson={'id':'fixture-lesson','title':'Fixture Lesson','summary':'Graph basics','prerequisites':'Basic arrays and loops.',
   'order':1,'levelKey':'beginner','category':'Algorithms','related':[],'prerequisiteIds':[],
   'sections':[{'title':'Traversal','key':'00000000-0000-4000-8000-000000000010','blocks':[{'type':'rich','content':[{'text':'A fixture lesson.','marks':[]}]}]}]}
user={'id':'00000000-0000-4000-8000-000000000001','email':'fixture@example.invalid'}
group={'id':'00000000-0000-4000-8000-000000000002','name':'Algorithms Club','visibility':'private','link_slug':'fixture-group','description':'Fixture group','member_count':14,'my_role':'member'}
member={'user_id':user['id'],'username':'fixture_coach','full_name':'Fixture Coach'}
fixture={'catalog':r.golden.fixture(root),'lesson':lesson,'user':user,'group':group,'member':member,'set':{}}
with r.golden.serve(root) as origin,sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/usr/bin/chromium'),args=['--no-sandbox'])
 p=b.new_page(viewport={'width':390,'height':844})
 def route(req):
  url=req.request.url
  if '@supabase/supabase-js' in url:req.fulfill(content_type='text/javascript',body=r.SDK)
  elif url.startswith(origin+'/'):req.continue_()
  else:req.abort()
 p.route('**/*',route);p.add_init_script('window.designFixture='+json.dumps(fixture)+';localStorage.setItem("erdene:site-language","mn");')
 p.goto(origin+'/#tutorial/fixture-lesson')
 panel=p.locator('#tutorial-prerequisite-panel')
 expect(panel).to_be_visible()
 before=p.get_by_text('Basic arrays and loops.',exact=False)
 expect(before).to_be_hidden()
 panel.locator('summary').click()
 expect(before).to_be_visible()
 p.locator('#site-language-toggle').click()
 expect(panel).to_have_attribute('open','')
 expect(before).to_be_visible()
 assert p.url.endswith('/#tutorial/fixture-lesson')
 for selector in ('#tutorial-copy-link','.tutorial-focus-toggle'):
  expect(p.locator(selector)).to_be_visible()
 assert abs(p.locator('#tutorial-copy-link').bounding_box()['height']-p.locator('.tutorial-focus-toggle').bounding_box()['height'])<=1
 p.set_viewport_size({'width':1363,'height':936})
 p.goto(origin+'/#groups')
 private_card=p.locator('.group-card').filter(has_text='Algorithms Club')
 expect(private_card.get_by_text('14 members · Member')).to_be_visible()
 expect(private_card.get_by_text('Private')).to_be_visible()
 pick=p.locator('#group-filter');create=p.locator('#group-create')
 assert abs(pick.bounding_box()['y']-create.bounding_box()['y'])<=1
 assert abs(pick.bounding_box()['height']-create.bounding_box()['height'])<=1
 create.click()
 expect(p.locator('#group-editor')).to_be_visible()
 expect(p.locator('#group-visibility').locator('option').first).to_have_text('Private · members and site admins')
 p.keyboard.press('Escape')
 expect(p.locator('#group-editor')).to_be_hidden()
 print('PASS: mobile reader disclosure, preserved route/language and equal actions; group SVG layout, privacy info/dialog and control alignment.')
