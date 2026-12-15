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
            panel=page.locator('.tutorial-mobile-filter-panel')
            help_panel=page.locator('.tutorial-mobile-help')
            level=page.locator('#tutorial-level')
            search=page.locator('#tutorial-search')
            cards=page.locator('#tutorial-grid .tutorial-card')
            expect(cards).to_have_count(2)
            begin=cards.first.bounding_box()
            assert begin and begin['x']>=0 and begin['x']+begin['width']<=width+1,(width,theme,lang,begin)
            assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
            if width <= 700:
                # Closed controls and help do not obscure the search, and remain accessible.
                expect(level).to_be_hidden()
                expect(search).to_be_visible()
                summary=panel.locator('summary')
                expect(summary).to_have_text('Filters' if lang=='en' else 'Шүүлтүүр')
                assert summary.bounding_box()['height'] >= 44
                assert summary.bounding_box()['y'] < search.bounding_box()['y']
                summary.focus()
                page.keyboard.press('Enter')
                expect(level).to_be_visible()
                expect(help_panel.locator('#tutorial-prerequisite-map')).to_be_hidden()
                help_panel.locator(':scope > summary').click()
                expect(help_panel.locator('#tutorial-prerequisite-map')).to_be_visible()
                help_panel.locator(':scope > summary').click()
            else:
                expect(panel).to_have_count(0)
                expect(level).to_be_visible()
            level.select_option('advanced')
            expect(cards).to_have_count(1)
            search.fill('frame-audit')
            expect(cards).to_have_count(1)
            if width==390:
                page.set_viewport_size({'width':1100,'height':height})
                expect(panel).to_have_count(0)
                expect(level).to_have_value('advanced')
                expect(page.locator('#tutorial-browser > #tutorial-prerequisite-map')).to_be_visible()
                page.set_viewport_size({'width':width,'height':height})
                expect(panel).to_be_visible()
                expect(level).to_have_value('advanced')
                expect(search).to_have_value('frame-audit')
            cards.first.click()
            expect(page).to_have_url(origin+'/#tutorial/'+slug)
            expect(page.locator('#tutorial-content .tutorial-artboard')).to_be_visible(timeout=15000)
            expect(page.locator('#tutorial-reader .tutorial-reader-actions #tutorial-language')).to_be_visible()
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
