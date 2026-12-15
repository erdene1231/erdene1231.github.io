"""The full account action stays within the sticky site header."""
import json,os,runpy
from pathlib import Path
from playwright.sync_api import expect,sync_playwright
root=Path(__file__).resolve().parents[2]
g=runpy.run_path(str(root/'tests/browser/design_golden.py'))
with sync_playwright() as p,g['serve'](root) as origin:
    browser=p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/tmp/gs-chromium'),args=['--no-sandbox'])
    for width in (320,390,430,480,510,568,700,701,768):
        for lang in ('mn','en'):
            page=browser.new_page(viewport={'width':width,'height':600})
            page.route('**/*',lambda r:r.fulfill(content_type='text/javascript',body=g['FIXTURE_SDK']) if '@supabase/supabase-js' in r.request.url else r.continue_() if r.request.url.startswith(origin+'/') else r.abort())
            page.add_init_script(f"window.fixtureCatalog={json.dumps(g['fixture'](root))};localStorage.setItem('erdene:site-language','{lang}');")
            page.goto(origin+'/#library',wait_until='domcontentloaded')
            if width<=700:
                expect(page.locator('#site-navigation #site-refresh')).to_have_count(1)
                page.locator('#site-menu > summary').click()
            expect(page.locator('#site-refresh')).to_be_visible()
            if width<=700:page.locator('#site-menu > summary').click()
            expect(page.locator('#account')).to_be_visible()
            account=page.locator('#account-label')
            assert account.evaluate("""e=>{const label=e.getBoundingClientRect(),b=e.parentNode.getBoundingClientRect(),a=e.closest('header').getBoundingClientRect();return label.width>=28 && label.left>=b.left && label.right<=b.right+.5 && b.right<=a.right+.5}"""),(width,lang,account.bounding_box())
            assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
            page.close()
    print('Account: no clipping at 9 phone/tablet widths in Mongolian and English')
    browser.close()
