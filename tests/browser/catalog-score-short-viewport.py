"""Keep score actions visible in a short landscape viewport."""
import json
import os
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
from design_golden import serve, fixture, FIXTURE_SDK

ROOT = Path(__file__).resolve().parents[2]
data = fixture(ROOT)
data['problems'][0]['title'] = ('A long problem title makes the score dialog describe an example '
                               'with three lines of text of real-world proportions')
with sync_playwright() as playwright, serve(ROOT) as origin:
    browser=playwright.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/usr/bin/chromium'),args=['--no-sandbox'])
    for theme,lang in [('light','en'), ('dark','mn')]:
        p=browser.new_page(viewport={'width':568,'height':320},has_touch=True,color_scheme=theme)
        p.route('**/*',lambda r:r.fulfill(content_type='text/javascript',body=FIXTURE_SDK) if '@supabase/supabase-js' in r.request.url else r.continue_() if r.request.url.startswith(origin+'/') else r.abort())
        p.add_init_script('window.fixtureCatalog='+json.dumps(data)+';')
        p.goto(origin+'/#library',wait_until='domcontentloaded')
        trigger=p.locator('.catalog-score[data-problem-id=task-1]')
        if lang=='en':
            p.locator('#catalog-filter-panel').evaluate('e=>e.open=true')
            p.locator('#site-menu > summary').click()
            p.locator('#site-language').select_option('en')
            p.locator('#site-menu > summary').click()
        trigger.click()
        score=p.locator('#progress-score-input')
        save=p.locator('#progress-score-editor-save')
        clear=p.locator('#progress-score-editor-clear')
        dialog=p.locator('#progress-score-dialog')
        score.fill('42')
        save.click()
        expect(trigger).to_have_text('42/100')
        trigger.click()
        np=p.locator('#progress-score-editor-problem').evaluate('e=>e.offsetHeight/parseFloat(getComputedStyle(e).lineHeight)')
        assert 2.9<=np<=3.1,np
        def actions_visible():
            viewport=p.evaluate('visualViewport.height')
            for action in [save,clear]:
                bounds=action.bounding_box()
                assert bounds['y']>=0 and bounds['height']>=44 and bounds['y']+bounds['height']<=viewport, bounds
                assert action.evaluate('e=>{const r=e.getBoundingClientRect();return e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));}')
        actions_visible()
        body=p.locator('.progress-score-scroll')
        assert body.evaluate('e=>e.scrollHeight>e.clientHeight')
        body.evaluate('e=>e.scrollTop=0')
        actions_visible()
        score.fill('101')
        save.click()
        expect(dialog).to_be_visible()
        assert score.evaluate('e=>e.validity.rangeOverflow')
        actions_visible()
        clear.click()
        expect(dialog).not_to_be_visible()
        expect(trigger).to_have_text('—/100')
        print(f'568×320 {theme}/{lang}: actions visible, input scroll and range validation preserved')
        p.close()
    browser.close()
