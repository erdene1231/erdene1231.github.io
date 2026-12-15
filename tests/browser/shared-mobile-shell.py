"""Verify the single live header controls across phone routes and desktop resizing."""
import json
import os
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
from design_golden import serve, fixture, FIXTURE_SDK

ROOT = Path(__file__).resolve().parents[2]
with sync_playwright() as pw, serve(ROOT) as origin:
    browser = pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH', '/tmp/gs-chromium'), args=['--no-sandbox'])
    for w, h in [(320, 568), (360, 640), (390, 844), (414, 860), (430, 900), (568, 320), (768, 1024), (1440, 960)]:
        for theme, lang in [('dark', 'en'), ('light', 'mn')]:
            page = browser.new_page(viewport={'width':w,'height':h}, color_scheme=theme, reduced_motion='reduce', is_mobile=w<700, has_touch=w<700)
            page.route('**/*',lambda r:r.fulfill(content_type='text/javascript',body=FIXTURE_SDK) if '@supabase/supabase-js' in r.request.url else r.continue_() if r.request.url.startswith(origin+'/') else r.abort())
            page.add_init_script('window.fixtureCatalog='+json.dumps(fixture(ROOT))+';localStorage.setItem("erdene:site-language",'+json.dumps(lang)+')')
            page.goto(origin+'/#home', wait_until='domcontentloaded')
            expect(page.locator('html')).to_have_attribute('lang',lang)
            expect(page.locator('html')).to_have_attribute('data-theme',theme)
            theme_toggle = page.locator('.top .top-actions #theme-toggle')
            for fragment, page_key in [('#home','home'),('#cses','cses'),('#olympiads','olympiads'),('#library','library'),('#home','home')]:
                page.evaluate('(hash)=>location.hash=hash',fragment)
                expect(page.locator('body')).to_have_attribute('data-site-page',page_key)
                expect(theme_toggle).to_be_visible()
                expect(page.locator('#site-language')).to_have_count(1)
                host = '#site-navigation' if w<=700 else 'header .top-actions'
                expect(page.locator(f'{host} #site-language')).to_have_count(1)
                expect(page.locator(f'{host} #site-refresh')).to_have_count(1)
                account=page.locator('.top #account').bounding_box()
                assert account and 0<=account['x'] and account['x']+account['width']<=w+1, account
                assert page.evaluate('document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1'), page_key
            if w<=700:
                trigger=page.locator('#site-menu > summary')
                trigger.click()
                expect(page.locator('#site-language')).to_be_visible()
                page.locator('#site-language').focus()
                page.keyboard.press('Escape')
                expect(trigger).to_be_focused()
                expect(page.locator('#site-language')).to_be_hidden()
                page.set_viewport_size({'width':1000,'height':800})
                expect(page.locator('.top-actions #site-language')).to_be_visible()
            page.close()
        print(f'{w}×{h}: 10 route checks in Light/MN and Dark/EN')
    browser.close()
