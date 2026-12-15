"""Real lesson route: no catalog hero, compact controls, correct TOC offset."""
import json
import os
import runpy
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

HERE=Path(__file__).resolve().parent
ROOT=Path(os.environ.get('ERDENE_TEST_CHECKOUT',HERE.parents[1]))
g=runpy.run_path(str(HERE/'graph-artboard-frames.py'))
golden=runpy.run_path(str(HERE/'design_golden.py'))
row,_=g['fixture']()
sections=[{'title':f'DP 7.{i}', 'blocks':[{'type':'p','text':f'Example {i}: '+('compute the next state from the previous result. '*6)} for _ in range(8)]} for i in range(1,5)]
row['body']['sections']=sections
row['body']['translations']['en']['sections']=sections
out=os.environ.get('SCREENSHOT_DIR')
if out: Path(out).mkdir(parents=True,exist_ok=True)
with sync_playwright() as p,golden['serve'](ROOT) as origin:
    browser=p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/tmp/gs-chromium'),args=['--no-sandbox'])
    for width,theme,lang in [(1440,'dark','mn'),(834,'light','en'),(390,'light','mn'),(320,'dark','en')]:
        page=browser.new_page(viewport={'width':width,'height':820},color_scheme=theme,has_touch=width<600)
        errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
        page.route('**/*',lambda r:r.fulfill(content_type='text/javascript',body=g['SDK']) if '@supabase/supabase-js' in r.request.url else r.continue_() if r.request.url.startswith(origin+'/') else r.abort())
        page.add_init_script('window.testTutorials='+json.dumps([row])+';localStorage.setItem("erdene:site-language",'+json.dumps(lang)+');')
        page.goto(origin+'/#tutorials',wait_until='domcontentloaded')
        hero=page.locator('#tutorials > .section-head')
        expect(hero).to_be_visible()
        page.locator('.tutorial-card[href="#tutorial/'+row['body']['id']+'"]').click()
        title=page.locator('#tutorial-title')
        expect(title).to_be_focused(timeout=15000)
        expect(hero).to_be_hidden()
        expect(page.locator('#tutorial-reader .tutorial-reader-actions #tutorial-language')).to_be_visible()
        expect(page.locator('#tutorial-language')).to_have_count(1)
        gap=title.evaluate("e=>e.getBoundingClientRect().top-document.querySelector('body > .top').getBoundingClientRect().bottom")
        assert 0<gap<245,(width,gap)
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
        if out: page.screenshot(path=str(Path(out)/f'{width}-{theme}-{lang}.png'))
        for i in (2,3):
            toc=page.locator('#tutorial-contents-panel')
            if toc.get_attribute('open') is None: toc.locator('summary').click()
            link=toc.locator('a[href$="/part/'+str(i-1)+'"]')
            link.click()
            expect(page).to_have_url(origin+'/#tutorial/'+row['body']['id']+'/part/'+str(i-1))
            expect(link).to_have_attribute('aria-current','step',timeout=5000)
            heading=page.get_by_role('heading',name=f'DP 7.{i}',exact=True)
            expect(heading).to_be_focused()
            page.evaluate("()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))")
            expect(link).to_have_attribute('aria-current','step')
            offset=heading.evaluate("e=>e.closest('section').getBoundingClientRect().top")
            assert 70<=offset<=90,(width,i,offset)
        page.locator('.tutorial-reader-actions .tutorial-back').click()
        expect(hero).to_be_visible()
        expect(page.locator('#tutorials > .tutorial-options #tutorial-language')).to_be_visible()
        assert not errors,errors
        print(f'PASS {width}px {theme} {lang}: compact header, returning to library, exact TOC route/selection/focus',flush=True)
        page.close()
    browser.close()
