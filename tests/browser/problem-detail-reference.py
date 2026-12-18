"""Check the reference shell's responsive composition and controls on the actual route."""
import json
import os
from pathlib import Path
from playwright.sync_api import expect, sync_playwright
from design_golden import FIXTURE_SDK, serve

ROOT=Path(__file__).resolve().parents[2]
row=next(p for p in json.loads((ROOT/'problems.json').read_text())['problems'] if p['id']=='task-199')
viewport_cases=((320,568),(360,800),(390,844),(568,320),(768,900),(1280,900),(1440,900),(1920,1080))
with sync_playwright() as pw, serve(ROOT) as origin:
    browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/usr/bin/chromium'),args=['--no-sandbox'])
    for width,height in viewport_cases:
      for theme,locale in (('light','mn'),('dark','en')):
        page=browser.new_page(viewport={'width':width,'height':height},color_scheme=theme)
        errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
        page.add_init_script('window.fixtureCatalog='+json.dumps({'problems':[row],'knownIds':[row['id']]})+';'
            +f'localStorage.setItem("erdene:site-language","{locale}");localStorage.setItem("erdene-club:theme","{theme}");')
        page.route('**/*',lambda r:r.fulfill(content_type='text/javascript',body=FIXTURE_SDK)
                   if '@supabase/supabase-js' in r.request.url else
                   r.continue_() if r.request.url.startswith(origin+'/') else r.abort())
        page.goto(origin+'/#problem/task-199',wait_until='domcontentloaded')
        expect(page.locator('#detail-title')).to_contain_text('Tree XOR')
        expect(page.locator('html')).to_have_attribute('data-theme',theme)
        rail=page.locator('#detail .problem-page-sidebar').bounding_box()
        article=page.locator('#detail .problem-page-content').bounding_box()
        mobile=width<=800
        if mobile:
            assert abs(rail['width']-article['width'])<1 and rail['y']+rail['height']<=article['y']
        else:
            assert rail['width']==304 and rail['x']>article['x']+article['width']
        progress=page.locator('#problem-progress-card')
        assert progress.evaluate('e=>e.open')==(not mobile)
        if mobile:progress.locator('summary').click()
        status=page.locator('#detail-status-trigger')
        status.focus();status.press('ArrowDown')
        popup=page.locator('#detail-status-options')
        expect(popup).to_be_visible()
        bounds=popup.bounding_box()
        assert bounds['x']>=0 and bounds['x']+bounds['width']<=width+.1 and bounds['y']>=0 and bounds['y']+bounds['height']<=height+.1,bounds
        popup.locator('[aria-selected=true]').press('ArrowDown')
        page.keyboard.press('Enter')
        expect(popup).to_be_hidden()
        expect(status).to_be_focused()
        expect(page.locator('#problem-status')).to_have_value('trying')
        notes=page.locator('#problem-notes-card')
        if mobile:notes.locator('summary').click()
        page.locator('#notes').fill('Unsaved note <here>')
        notes.locator('summary').click()
        notes.locator('summary').click()
        expect(page.locator('#notes')).to_have_value('Unsaved note <here>')
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
        assert not errors,errors
        print(f'PASS {width}×{height} {theme}/{locale}',flush=True)
        page.close()
    browser.close()
