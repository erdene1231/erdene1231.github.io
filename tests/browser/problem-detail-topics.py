"""Sidebar tags and related links on the actual problem route, no live writes."""
import json
import os
from pathlib import Path

from playwright.sync_api import expect, sync_playwright
from design_golden import FIXTURE_SDK, serve

ROOT = Path(__file__).resolve().parents[2]
ids = ('task-199','cses-1068')
rows = [p for p in json.loads((ROOT/'problems.json').read_text())['problems'] if p['id'] in ids]
catalog = {'problems':rows, 'knownIds':list(ids)}
cf = next(p for p in rows if p['id']=='task-199')
with sync_playwright() as pw, serve(ROOT) as origin:
    browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/usr/bin/chromium'),args=['--no-sandbox'])
    for width in (320,390,1024,1440):
      for locale,theme in (('mn','dark'),('en','light')):
        page=browser.new_page(viewport={'width':width,'height':900},color_scheme=theme)
        errors=[];page.on('pageerror',lambda error:errors.append(str(error)))
        page.add_init_script('window.fixtureCatalog='+json.dumps(catalog)+';'
            +f'localStorage.setItem("erdene:site-language","{locale}");'
            +'''localStorage.setItem('think-cp:v2:guest',JSON.stringify({progress:{'task-199':{status:'solved',notes:'saved fixture'}}}));''')
        page.route('**/*',lambda r:r.fulfill(content_type='text/javascript',body=FIXTURE_SDK)
                   if '@supabase/supabase-js' in r.request.url else
                   r.continue_() if r.request.url.startswith(origin+'/') else r.abort())
        page.goto(origin+'/#problem/task-199',wait_until='domcontentloaded')
        expect(page.locator('#detail-title')).to_contain_text('Tree XOR')
        topic=page.locator('#problem-topic-section')
        toggle=topic.locator('#reveal-detail-tags')
        tagChips=topic.locator('#detail-tags')
        expect(topic).to_be_visible()
        assert page.locator('.problem-page-content #problem-topic-section').count()==0
        expect(toggle).to_have_attribute('aria-expanded','true')
        expect(tagChips.locator('button')).to_have_text(cf['tags'])
        toggle.press('Enter')
        expect(toggle).to_be_focused()
        expect(tagChips).to_be_hidden()
        expect(toggle).to_have_attribute('aria-expanded','false')
        toggle.press('Space')
        expect(tagChips).to_be_visible()
        bookmark=page.locator('#problem-bookmark-action button')
        expect(bookmark).to_be_visible()
        expect(bookmark).to_have_attribute('aria-pressed','false')
        page.locator('#notes').evaluate("e=>{e.value='private unsaved fixture'}")
        toggle.click()
        expect(page.locator('#notes')).to_have_value('private unsaved fixture')
        expect(bookmark).to_have_attribute('aria-pressed','false')
        bookmark.click()
        expect(bookmark).to_have_attribute('aria-pressed','true')
        expect(bookmark).to_be_focused()
        expect(toggle).to_have_attribute('aria-expanded','false')
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
        toggle.click()
        chip=tagChips.locator('button').first
        chip.click()
        expect(page.locator('body')).to_have_attribute('data-site-page','library')
        expect(page.locator('#tag-filter')).to_contain_text(cf['tags'][0])
        expect(page.locator('#problems .problem').first).to_be_visible()
        # Exercise actual link rendering with read-only fixture lesson sources.
        page.goto(origin+'/#problem/cses-1068',wait_until='domcontentloaded')
        expect(page.locator('#detail-title')).to_contain_text('Weird Algorithm')
        expect(page.locator('#reveal-detail-tags')).to_have_attribute('aria-expanded','false')
        page.evaluate("""async()=>{
          const {renderDetailTopics}=await import('/problem-detail-topics.js?v=1');
          const fixture={
            linksForProblem:()=>[{id:'lesson-test',title:'Related lesson',primary:true}],
            renderProblemLinks(problem,links){const a=document.createElement('a');a.href='#plan/3';a.textContent='Өдөр 3';links.append(a);}
          };
          window.topicsFixture=()=>renderDetailTopics({problem:{id:'cses-1068',tags:[]},tagsVisible:false,siteText:(mn,en)=>document.documentElement.lang==='en'?en:mn,learning:fixture,filterTag:()=>{}});
          window.topicsFixture();
        }""")
        expect(toggle).to_be_disabled()
        expect(topic.locator('#detail-learning-links a[href="#plan/3"]')).to_be_visible()
        expect(topic.locator('#detail-learning-links a[href="#tutorial/lesson-test"]')).to_be_visible()
        expect(tagChips).to_be_hidden()
        assert not errors,errors
        page.close()
    browser.close()
print('PASS: sidebar tag controls and related links at 4 widths × 2 theme/locale pairs.')
