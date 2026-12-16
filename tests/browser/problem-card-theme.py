"""Theme switching immediately recolors a hovered Problems card."""
import json
import os
from pathlib import Path

from playwright.sync_api import expect, sync_playwright
from design_golden import FIXTURE_SDK, fixture, serve

ROOT=Path(__file__).resolve().parents[2]
with sync_playwright() as p, serve(ROOT) as origin:
    browser=p.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'],args=['--no-sandbox'])
    for w,h in ((390,844),(1363,936)):
        page=browser.new_page(viewport={'width':w,'height':h},color_scheme='light',reduced_motion='no-preference')
        page.route('**/*',lambda r:r.fulfill(content_type='text/javascript',body=FIXTURE_SDK)
            if '@supabase/supabase-js' in r.request.url else r.continue_()
            if r.request.url.startswith(origin+'/') else r.abort())
        page.add_init_script('window.fixtureCatalog='+json.dumps(fixture(ROOT))+';')
        page.goto(origin+'/#library')
        first=page.locator('#problems .problem').first
        expect(first).to_be_visible()
        for mode in ('minimalist','compact','comfortable'):
            page.locator('#problem-density').select_option(mode)
            first.hover()
            for theme in ('dark','light'):
                state=first.evaluate("""e=>{
                  const before=e.getBoundingClientRect();
                  const oldColor=getComputedStyle(e).backgroundColor;
                  document.querySelector('#theme-toggle').click();
                  const nextColor=getComputedStyle(e).backgroundColor;
                  const animations=e.getAnimations().filter(a=>a.constructor.name==='CSSTransition').length;
                  const after=e.getBoundingClientRect();
                  return {theme:document.documentElement.dataset.theme,oldColor,nextColor,animations,
                   sameSize:before.width===after.width&&before.height===after.height,
                   duration:getComputedStyle(e).transitionDuration};
                }""")
                assert state['theme']==theme and state['animations']==0 and state['sameSize'],(w,mode,state)
                assert state['duration']=='0s',(w,mode,state)
                assert first.evaluate('e=>getComputedStyle(e).backgroundColor')==state['nextColor']
        print(f'{w}×{h}: all three densities switch themes immediately without resizing',flush=True)
        page.close()
    browser.close()
