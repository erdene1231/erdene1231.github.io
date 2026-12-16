"""Phone catalog, lesson navigation, and resizing via the real site entry point."""
import json
import os
from pathlib import Path
import runpy
from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[2]
HERE = Path(__file__).resolve().parent
golden = runpy.run_path(str(HERE / 'design_golden.py'))
fixtures = runpy.run_path(str(HERE / 'graph-artboard-frames.py'))
row, graph = fixtures['fixture']()
row['body']['translations']['en']['summary'] = 'A readable compact topic summary.'
other = json.loads(json.dumps(row))
other['body'].update(id='second-mobile-example', levelKey='beginner', order=2, title='Нэмэлт жишээ')
other['body']['translations']['en']['title'] = 'Second example'
slug = row['body']['id']

viewports = [(320,568),(360,780),(390,844),(414,896),(430,932),(568,320),(768,1024),(1040,768),(1440,900)]

with sync_playwright() as p, golden['serve'](ROOT) as origin:
    for width,height in viewports:
        browser = p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH', '/tmp/gs-chromium'),
                                    args=['--no-sandbox','--disable-dev-shm-usage','--disable-gpu'])
        for theme,lang in [('light','mn'),('light','en'),('dark','mn'),('dark','en')]:
            page = browser.new_page(viewport={'width':width,'height':height},has_touch=width<900,color_scheme=theme)
            errors = []
            page.on('pageerror',lambda e:errors.append(str(e)))
            page.route('**/*',lambda r:r.fulfill(content_type='text/javascript',body=fixtures['SDK']) if '@supabase/supabase-js' in r.request.url else r.continue_() if r.request.url.startswith(origin+'/') else r.abort())
            page.add_init_script('window.testTutorials='+json.dumps([row,other])+';localStorage.setItem("erdene:site-language",'+json.dumps(lang)+');')
            page.goto(origin+'/#tutorials',wait_until='domcontentloaded')
            panel=page.locator('#tutorial-filter-sheet')
            trigger=page.locator('.tutorial-filter-button')
            level=page.locator('#tutorial-level')
            search=page.locator('#tutorial-search')
            cards=page.locator('#tutorial-grid .tutorial-card')
            expect(cards).to_have_count(2)
            begin=cards.first.bounding_box()
            assert begin and begin['x']>=0 and begin['x']+begin['width']<=width+1,(width,theme,lang,begin)
            assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
            expect(page.locator('#tutorial-prerequisite-map,#tutorial-learning-guide')).to_have_count(0)
            source=page.locator('.tutorial-source-button')
            source.press('Enter')
            expect(page.locator('#tutorial-credit-popover')).to_be_visible()
            expect(page.locator('#tutorial-source-credit a[target="_blank"]')).to_have_count(2)
            page.keyboard.press('Escape')
            expect(page.locator('#tutorial-credit-popover')).to_be_hidden()
            views=page.locator('.tutorial-ref-views button')
            views.last.press('Space')
            expect(views.last).to_have_attribute('aria-pressed','true')
            assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
            views.first.click()
            if width <= 700:
                expect(level).to_be_hidden()
                expect(search).to_be_visible()
                assert trigger.bounding_box()['height'] >= 44
                assert abs(trigger.bounding_box()['y']-search.bounding_box()['y'])<=1
                trigger.press('Enter')
                expect(panel).to_be_visible()
                staged=panel.locator('select').first
                staged.select_option('advanced')
                expect(cards).to_have_count(2)
                expect(panel.locator('.primary')).to_contain_text('1')
                panel.locator('.tutorial-filter-clear').click()
                expect(panel.locator('.primary')).to_contain_text('2')
                page.keyboard.press('Escape')
                expect(trigger).to_be_focused()
                expect(level).to_have_value('')
                trigger.click()
                staged.select_option('advanced')
                panel.locator('.primary').click()
                expect(trigger).to_have_attribute('data-filtered','')
            else:
                expect(trigger).to_be_hidden()
                expect(level).to_be_visible()
                level.select_option('advanced')
            expect(cards).to_have_count(1)
            search.fill('frame-audit')
            expect(cards).to_have_count(1)
            if width==390:
                page.set_viewport_size({'width':1100,'height':height})
                expect(trigger).to_be_hidden()
                expect(level).to_have_value('advanced')
                page.set_viewport_size({'width':width,'height':height})
                expect(trigger).to_be_visible()
                expect(level).to_have_value('advanced')
                expect(search).to_have_value('frame-audit')
            cards.first.click()
            expect(page).to_have_url(origin+'/#tutorial/'+slug)
            expect(page.locator('#tutorial-content .tutorial-artboard')).to_be_visible(timeout=15000)
            expect(page.locator('#site-language-toggle')).to_be_visible()
            if width<=700:
                toc=page.locator('#tutorial-contents-panel')
                expect(toc.locator('summary')).to_be_visible()
                assert toc.get_attribute('open') is None
                toc.locator('summary').tap()
                toc.locator('a').first.tap()
                expect(toc.locator('a').first).to_have_attribute('aria-current','step')
                assert toc.get_attribute('open') is None
            assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
            assert not errors,errors
            print(f'PASS {width}x{height} {theme} {lang}',flush=True)
            page.close()
        browser.close()
