"""The actual site language button must not move the document on reflow."""
import json
import os
from pathlib import Path
from playwright.sync_api import expect, sync_playwright
from design_golden import FIXTURE_SDK, fixture, serve

ROOT=Path(__file__).resolve().parents[2]
SITE=Path(os.getenv('LANG_SCROLL_CHECKOUT',ROOT))
# Force a predictable change equivalent to a translated header gaining a line.
REFLOW="""<style>
#language-scroll-heading {height:65px}
html[lang=en] #language-scroll-heading {height:105px}
.language-scroll-block {height:160px}
</style>"""

with sync_playwright() as pw, serve(SITE) as origin:
    browser=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/usr/bin/chromium'),
                               args=['--no-sandbox','--disable-dev-shm-usage'])
    for width,height in ((1440,900),(390,844)):
      context=browser.new_context(viewport={'width':width,'height':height}, color_scheme='light')
      page=context.new_page()
      errors=[];page.on('pageerror',lambda error:errors.append(str(error)))
      page.add_init_script('window.fixtureCatalog='+json.dumps(fixture(SITE))+';localStorage.setItem("erdene:site-language","mn");')
      page.route('**/*',lambda r:r.fulfill(content_type='text/javascript',body=FIXTURE_SDK)
                 if '@supabase/supabase-js' in r.request.url else
                 r.continue_() if r.request.url.startswith(origin+'/') else r.abort())
      page.goto(origin+'/#problem/task-1',wait_until='domcontentloaded')
      expect(page.locator('#detail-title')).to_contain_text('Breadth First Search')
      lang=page.locator('#site-language-toggle')
      expect(lang).to_be_visible()
      page.evaluate("""style=>{
        document.head.insertAdjacentHTML('beforeend',style);
        const reading=document.createElement('div');
        reading.id='language-scroll-fixture';
        reading.innerHTML='<div id="language-scroll-heading"></div>'+Array.from({length:16},(_,i)=>
           '<div class="language-scroll-block" data-reader-block="test:'+i+'">Block '+i+'</div>').join('');
        document.querySelector('#detail .problem-page-content').prepend(reading);
      }""",REFLOW)
      def flip(locale, *, already_scrolled=False):
          if already_scrolled:lang.evaluate('button=>button.click()')
          else:lang.click()
          expect(page.locator('html')).to_have_attribute('lang',locale)
          page.evaluate('()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(r))))')
      # Content is visible at the initial viewport, but its anchor must not pull
      # the page down when the translated heading grows.
      assert page.evaluate('scrollY')==0
      flip('en')
      assert page.evaluate('scrollY')==0, (width,page.evaluate('scrollY'))
      flip('mn')
      assert page.evaluate('scrollY')==0
      page.wait_for_timeout(1650)
      block=page.locator('[data-reader-block="test:5"]')
      page.evaluate("""()=>{const b=document.querySelector('[data-reader-block="test:5"]');scrollBy({top:b.getBoundingClientRect().top-120,behavior:'instant'});}""")
      before=block.bounding_box()['y']
      flip('en',already_scrolled=True)
      assert abs(block.bounding_box()['y']-before)<=1,(width, before,block.bounding_box()['y'])
      # A deliberate wheel gesture cancels the in-flight restoration.
      page.mouse.move(width//2,height//2)
      previous=page.evaluate('scrollY')
      page.mouse.wheel(0,240)
      page.wait_for_function('y=>scrollY>y+50', arg=previous)
      page.wait_for_timeout(1700)
      assert page.evaluate('scrollY')>previous+50
      page.goto(origin+'/#library',wait_until='domcontentloaded')
      expect(page.locator('body')).to_have_attribute('data-site-page','library')
      # Unlike the reader, libraries should keep the current page coordinate.
      page.add_style_tag(content='#library{min-height:1400px} html[lang=mn] #library{border-top:35px solid transparent}')
      page.evaluate('scrollTo({top:220,behavior:"instant"})')
      flip('mn',already_scrolled=True)
      assert page.evaluate('scrollY')==220
      assert not errors,errors
      print(f'PASS {width}: top stays at zero, reading block stays put, manual scroll remains free',flush=True)
      context.close()
    browser.close()
