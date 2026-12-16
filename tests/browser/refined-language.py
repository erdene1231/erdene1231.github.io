"""Exercise the visible single language action against localhost fixture data."""
import json
import os
from pathlib import Path
import runpy
from playwright.sync_api import expect, sync_playwright
from design_golden import serve, fixture

ROOT=Path(__file__).resolve().parents[2]
fr=runpy.run_path(str(Path(__file__).with_name('graph-artboard-frames.py')))
row,_=fr['fixture']()
row['body']['sections']=[{'title':'Дараалал','blocks':[{'type':'p','text':'Унших туршилтын мөр.'*36} for _ in range(10)]}]
row['body']['translations']['en']['sections']=[{'title':'Array','blocks':[{'type':'p','text':'A different-length English sentence. '*25} for _ in range(10)]}]
missing= {'body':{**row['body'],'id':'mn-only','title':'Зөвхөн Монгол'},'revision':1}
del missing['body']['translations']
catalog=fixture(ROOT)
SDK=fr['SDK'].replace("{problems:[],knownIds:[]}","window.fixtureCatalog")
with sync_playwright() as p,serve(ROOT) as origin:
 browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/tmp/graph-chrome'),args=['--no-sandbox','--disable-gpu','--disable-dev-shm-usage'])
 for w,h in [(320,568),(360,800),(375,812),(390,844),(430,932),(480,850),(568,320),(768,1024),(1024,768),(1280,720),(1366,768),(1440,900),(1920,1080)]:
  page=browser.new_page(viewport={'width':w,'height':h},color_scheme='dark' if w%2 else 'light')
  errors=[]
  page.on('pageerror',lambda e:errors.append(str(e)))
  page.route('**/*',lambda r:r.fulfill(content_type='text/javascript',body=SDK) if '@supabase/supabase-js' in r.request.url else r.continue_() if r.request.url.startswith(origin+'/') else r.abort())
  page.add_init_script('window.fixtureCatalog='+json.dumps(catalog)+';window.testTutorials='+json.dumps([row,missing])+';')
  page.goto(origin+'/#library',wait_until='domcontentloaded')
  toggle=page.locator('#site-language-toggle')
  expect(toggle).to_be_visible()
  assert toggle.locator('svg').bounding_box()['width']==18
  assert toggle.locator('svg').get_attribute('stroke-width')=='1.8'
  assert toggle.locator('svg path').count()==6
  assert toggle.evaluate("e=>e.closest('[data-site-language-control]').nextElementSibling.id")== 'theme-toggle'
  expect(page.locator('#site-language')).to_be_hidden()
  expect(page.locator('#problems .problem').first).to_be_visible()
  page.locator('#search').fill('Tree')
  expect(toggle).to_have_accessible_name('Англи хэл рүү шилжих')
  toggle.press('Enter')
  expect(page.locator('html')).to_have_attribute('lang','en')
  expect(toggle).to_have_accessible_name('Switch to Mongolian')
  expect(page.locator('#search')).to_have_value('Tree')
  if w<=700:
   assert toggle.bounding_box()['width']>=43.5,toggle.bounding_box()
   assert toggle.bounding_box()['height']>=43.5,toggle.bounding_box()
  assert page.evaluate('document.documentElement.scrollWidth <= innerWidth+1')
  href=origin+'/#tutorial/'+row['body']['id']
  page.goto(href,wait_until='domcontentloaded')
  expect(page.locator('#tutorial-content')).to_have_attribute('lang','en')
  expect(page.locator('#tutorial-language')).to_be_hidden()
  expect(page.locator('#tutorial-content')).to_have_attribute('aria-busy','false')
  block=page.locator('[data-reader-block]').nth(4)
  expect(block).to_be_visible()
  block.evaluate("e=>window.scrollBy({top:e.getBoundingClientRect().top-92,behavior:'instant'})")
  before=block.evaluate('e=>e.getBoundingClientRect().top')
  assert 88<before<96,(w,before)
  toggle.press('Space')
  expect(page.locator('#tutorial-content')).to_have_attribute('lang','mn')
  page.wait_for_function('before=>Math.abs(document.querySelectorAll("[data-reader-block]")[4].getBoundingClientRect().top-before)<=4',arg=before,timeout=6000)
  page.evaluate('''()=>window.addEventListener('erdene:before-theme',()=>{window.themeStartY=document.querySelectorAll('[data-reader-block]')[4].getBoundingClientRect().top;},{once:true})''')
  page.locator('#theme-toggle').press('Enter')
  page.wait_for_function('()=>Number.isFinite(window.themeStartY)&&Math.abs(document.querySelectorAll("[data-reader-block]")[4].getBoundingClientRect().top-window.themeStartY)<=4',timeout=6000)
  toggle.click()
  page.goto(origin+'/#tutorial/mn-only',wait_until='domcontentloaded')
  expect(page.locator('#tutorial-content')).to_have_attribute('lang','mn')
  expect(page.get_by_text('English unavailable. Showing the Mongolian lesson.')).to_be_visible()
  assert page.evaluate('document.documentElement.scrollWidth <= innerWidth+1'),w
  assert not errors,errors
  page.close();print(f'PASS {w}x{h}: single toggle, untouched search, reader fallback and retained block position',flush=True)
 browser.close()
