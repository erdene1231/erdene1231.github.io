"""Group report download modal geometry and unchanged export formats."""
import json
import os
from pathlib import Path
import runpy
from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[2]
helper = runpy.run_path(str(Path(__file__).with_name('design-routes.py')))
golden, sdk = helper['golden'], helper['SDK']
user = {'id':'00000000-0000-4000-8000-000000000001','email':'fixture@example.invalid'}
group = {'id':'00000000-0000-4000-8000-000000000002','name':'Fixture Team','visibility':'private','link_slug':'fixture-group','description':'Fixture group'}
payload = {'catalog':golden.fixture(ROOT),'lesson':{},'user':user,'group':group,'set':{},
           'member':{'user_id':user['id'],'username':'fixture','full_name':'Fixture Student'}}
with sync_playwright() as pw,golden.serve(ROOT) as origin:
    browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/tmp/gs-chromium'),args=['--no-sandbox'])
    for width,height,theme,lang in [(1440,902,'light','en'),(390,640,'dark','mn'),(320,580,'light','en'),(844,390,'dark','en')]:
        page = browser.new_page(viewport={'width':width,'height':height},color_scheme=theme,accept_downloads=True)
        errors=[]; page.on('pageerror',lambda error: errors.append(str(error)))
        page.route('**/*',lambda r:r.fulfill(content_type='text/javascript',body=sdk) if '@supabase/supabase-js' in r.request.url else r.continue_() if r.request.url.startswith(origin+'/') else r.abort())
        page.add_init_script('window.designFixture='+json.dumps(payload)+';localStorage.setItem("erdene:site-language",'+json.dumps(lang)+');')
        page.goto(origin+'/#groups/fixture-group',wait_until='domcontentloaded')
        page.locator('#group-day-export').click()
        modal=page.locator('#group-export-dialog')
        btn=modal.locator('#group-export-download')
        select=modal.locator('#group-export-format-open')
        formats=modal.locator('#group-export-format-menu')
        summary=modal.locator('#group-export-summary')
        content=modal.locator('.group-export-options')
        expect(btn).to_be_enabled(timeout=10000)
        expect(summary).to_have_text('1 өдөр · 1 сурагч' if lang=='mn' else '1 day · 1 student')
        for control in (btn,select,summary):
            expect(control).to_be_in_viewport(ratio=1)
        assert content.evaluate("e=>e.scrollWidth<=e.clientWidth")
        if height<700: assert content.evaluate("e=>e.scrollHeight>e.clientHeight")
        content.evaluate("e=>e.scrollTop=e.scrollHeight")
        expect(btn).to_be_in_viewport(ratio=1)
        if width==1440:
            for option,ext,magic in [('xlsx','xlsx',b'PK'),('latex','tex',b'% Compile with XeLaTeX'),('pdf','pdf',b'%PDF')]:
                select.click()
                expect(formats).to_be_visible()
                formats.get_by_role('menuitemradio',name={'xlsx':'Excel (.xlsx)','latex':'A4 LaTeX (.tex)','pdf':'A4 PDF (.pdf)'}[option],exact=False).click()
                with page.expect_download(timeout=20000) as download:
                    btn.click()
                file=download.value
                assert file.suggested_filename.endswith('.'+ext),file.suggested_filename
                assert file.path().read_bytes().startswith(magic)
                expect(btn).to_be_enabled()
        page.keyboard.press('Escape')
        expect(modal).to_be_hidden()
        assert not errors,errors
        print(f'PASS {width}x{height} {theme} {lang}: pinned group export controls',flush=True)
        page.close()
    browser.close()
