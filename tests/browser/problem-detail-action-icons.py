"""Exercise icon actions in the real problem detail page with fixture data."""
import json
import os
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
from design_golden import serve, fixture, FIXTURE_SDK

ROOT = Path(__file__).resolve().parents[2]
data = fixture(ROOT)
data['problems'][0].update(hints=['Санаа 1','Санаа 2','Санаа 3'],hintsEn=['Hint one','Hint two','Hint three'],priorityLevel='medium',priority=False,hasEditorial=True)
with sync_playwright() as pw, serve(ROOT) as origin:
    browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/usr/bin/chromium'),args=['--no-sandbox'])
    for width,theme,lang in ((390,'light','en'),(1440,'dark','mn')):
        page=browser.new_page(viewport={'width':width,'height':900},color_scheme=theme)
        page.set_default_timeout(8000)
        page.route('**/*',lambda r:r.fulfill(content_type='text/javascript',body=FIXTURE_SDK) if '@supabase/supabase-js' in r.request.url else r.continue_() if r.request.url.startswith(origin+'/') else r.abort())
        page.add_init_script('window.fixtureCatalog='+json.dumps(data)+''';window.clipFail=false;Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async value=>{if(clipFail)throw Error('denied');window.copied=value}}})''')
        page.goto(origin+'/#library',wait_until='domcontentloaded')
        if lang=='en':
            if width<=700:page.locator('#site-menu > summary').click()
            page.locator('#site-language').select_option('en')
            if width<=700:page.locator('#site-menu > summary').click()
        page.locator('a.open[data-problem-id=task-1]').click()
        expect(page.locator('body')).to_have_attribute('data-site-page','detail')
        def tools_open():
            toggle=page.locator('.mobile-problem-drawer-toggle')
            if width>700 and toggle.is_visible() and toggle.get_attribute('aria-expanded')=='false':
                toggle.click()
        if width<=700:
            expect(page.locator('.phone-problem-actions #problem-share')).to_be_visible()
            expect(page.locator('.mobile-problem-drawer-toggle')).to_have_attribute('aria-expanded','false')
        else:
            tools_open()
            page.locator('#problem-more-label').click()
        names=['Show hints','View solvers','Read editorial','Copy link'] if lang=='en' else ['Hint харах','Бодсон хүмүүс','Editorial харах','Холбоос хуулах']
        hints,solvers,editorial,share=[page.locator('#problem-'+key) for key in ('hints-button','solvers-button','editorial-button','share')]
        for button,name in zip((hints,solvers,editorial,share),names):
            expect(button).to_have_attribute('title',name)
            expect(button).to_have_accessible_name(name)
            expect(button).to_have_text('')
            expect(button.locator('svg')).to_be_visible()
            box=button.bounding_box()
            assert box['width']>=44 and box['height']>=44,box
        hints.press('Enter')
        expect(hints).to_have_attribute('aria-expanded','true')
        expect(page.locator('#problem-hints-panel')).to_be_focused()
        tools_open()
        hints.click()
        expect(hints).to_have_attribute('aria-expanded','false')
        tools_open()
        solvers.click()
        assert page.locator('#solver-list').evaluate("e=>e.closest('section')===document.activeElement")
        tools_open()
        editorial.click()
        expect(page.locator('#problem-editorial details')).to_have_attribute('open','')
        expect(page.locator('#problem-editorial summary')).to_be_focused()
        tools_open()
        share.click()
        page.wait_for_function('window.copied===location.href')
        expect(page.locator('#problem-share-message')).not_to_have_text('')
        page.evaluate('window.clipFail=true')
        tools_open()
        share.click()
        expect(page.locator('#problem-share-url')).to_be_visible()
        assert page.locator('#problem-share-url').input_value()==page.url
        print(f'{width}px {theme}/{lang}: four icon actions, labels, focus and exact copy passed')
        page.close()
    browser.close()
