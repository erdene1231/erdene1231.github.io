"""Real admin entrypoint with a stub backend; no live reads or writes."""
import json
import os
from pathlib import Path
import runpy
from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[2]
helper = runpy.run_path(str(Path(__file__).with_name('design-routes.py')))
golden = helper['golden']
sdk = helper['SDK'].replace(
    "if(name==='get_catalog')return {data:catalog};",
    """if(name==='get_catalog')return {data:catalog};
    if(name==='get_admin_catalog')return {data:catalog.problems};
    if(/^admin_(save|archive|import|grant)_/.test(name)){window.fixtureWrites.push(name);return {error:{message:'Fixture writes prohibited'}};}""",
)
user = {'id':'00000000-0000-4000-8000-000000000001','email':'fixture@example.invalid'}
fixture = {
    'catalog':golden.fixture(ROOT), 'lesson':{}, 'user':user, 'set':{}, 'group':{},
    'member':{'user_id':user['id'],'username':'fixtures','full_name':'Fixture Admin'},
}
with sync_playwright() as pw, golden.serve(ROOT) as origin:
    browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH', '/tmp/gs-chromium'), args=['--no-sandbox'])
    for width,height,theme,lang in [(390,640,'light','mn'),(390,640,'dark','en'),(1440,900,'light','en'),(1440,900,'dark','mn')]:
        page = browser.new_page(viewport={'width':width,'height':height}, color_scheme=theme, has_touch=width<600)
        errors = []
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.route('**/*',lambda r:r.fulfill(content_type='text/javascript',body=sdk) if '@supabase/supabase-js' in r.request.url else r.continue_() if r.request.url.startswith(origin+'/') else r.abort())
        page.add_init_script('window.designFixture='+json.dumps(fixture)+';window.fixtureWrites=[];localStorage.setItem("erdene:site-language",'+json.dumps(lang)+');')
        page.goto(origin+'/#admin',wait_until='domcontentloaded')
        hub = page.locator('#admin')
        expect(hub).to_be_visible()
        target = hub.locator('#learning-admin-nav')
        expect(target).to_contain_text('Контентын чанар ба импорт' if lang=='mn' else 'Content quality and imports')
        expect(hub.locator('#private-course-nav')).to_have_attribute('href','#plan')
        cols = hub.locator('.admin-hub-grid').evaluate("(e)=>getComputedStyle(e).gridTemplateColumns.split(' ').length")
        assert cols == (1 if width<=680 else 2 if width<=1100 else 3),cols
        for href in ('#learning-admin','#admin-section'):
            assert page.locator('main').evaluate("m=>m.lastElementChild.id==='site-footer'")
            if href=='#admin-section':
                # The admin hub now opens Problem Studio in a new tab (separately
                # verified in problem-studio.py). Exercise the legacy editor URL here.
                expect(hub.locator('a[href="/?studio=problem#admin-section"]')).to_have_attribute('target','_blank')
                page.goto(origin+'/'+href,wait_until='domcontentloaded')
            else:
                hub.locator(f'a[href="{href}"]').click()
            target_route = page.locator(href)
            expect(target_route).to_be_visible()
            assert page.locator('#site-footer').bounding_box()['y']>=target_route.bounding_box()['y']+target_route.bounding_box()['height']-1
            if href=='#learning-admin':
                page.go_back()
                expect(hub).to_be_visible()
        expect(page.locator('#admin-catalog-status')).not_to_be_empty()
        editor=page.locator('#admin-section')
        picker=editor.locator('.admin-picker button')
        extras=editor.locator('.admin-extra-tools')
        expect(picker).to_be_in_viewport()
        assert picker.bounding_box()['y']<extras.bounding_box()['y']
        expect(extras.locator('#admin-source-form')).to_be_hidden()
        extras.locator('summary').click()
        expect(extras.locator('#admin-source-form')).to_be_visible()
        extras.locator('summary').click()
        picker.click()
        dialog=page.locator('.problem-selection-dialog[open]')
        expect(dialog).to_have_attribute('data-selection-mode','single')
        expect(dialog.locator('[data-selection-chosen]')).to_be_hidden()
        first=dialog.locator('[data-selection-available] label').first
        expect(first.get_by_role('radio')).to_be_visible()
        assert first.inner_text().count('≈ 800')==1,first.inner_text()
        first.get_by_role('radio').check()
        dialog.locator('[data-selection-available] input').nth(1).press('Space')
        expect(dialog.locator('[data-selection-available] input:checked')).to_have_count(1)
        dialog.locator('[data-selection-apply]').click()
        expect(page.locator('#admin-title')).to_have_value('Apartments')
        page.locator('#admin-new').click()
        for selector,value in [('#admin-title','Verification fixture'),('#admin-ref','1900/A'),
                               ('#admin-url','https://codeforces.com/problemset/problem/1900/A'),('#admin-tags','implementation')]:
            page.locator(selector).fill(value)
        expect(page.locator('#admin-rating-basis')).to_have_value('')
        page.locator('#admin-save').click()
        feedback = page.locator('#admin-message')
        expect(feedback).to_contain_text('Шинэ бодлогын rating-ийн үндэслэлийг бичнэ үү.' if lang=='mn' else 'Explain the rating for this new problem.')
        expect(feedback).to_be_focused()
        expect(feedback).to_be_in_viewport()
        expect(page.locator('#admin-rating-basis')).to_have_attribute('aria-invalid','true')
        assert page.evaluate('fixtureWrites.length')==0
        page.locator('#admin-rating-fix').click()
        expect(page.locator('#admin-rating-basis')).to_be_focused()
        page.locator('#admin-rating-basis').fill('Measured against comparable problems.')
        expect(page.locator('#admin-rating-basis')).not_to_have_attribute('aria-invalid','true')
        expect(feedback).to_be_empty()
        assert not errors,errors
        print(f'PASS {width}x{height} {theme} {lang}: hub, footer, picker, and visible no-write rating error')
        page.close()
    browser.close()
