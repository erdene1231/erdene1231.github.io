"""Measure the exact Stick Lengths statement through the public problem route.

Uses committed problem content and local MathJax; only Supabase is stubbed.
Override the Playwright Chromium executable with CHROMIUM_PATH.
"""
import functools
import http.server
import json
import os
import re
import threading
from pathlib import Path
from playwright.sync_api import expect, sync_playwright

ROOT=Path(__file__).resolve().parents[2]
ID='cses-1074'
PATCH=next(x for x in json.loads((ROOT/'audit/cses-statements/statement-patches-09.json').read_text()) if x['id']==ID)
CATALOG=next(x for x in json.loads((ROOT/'problems.json').read_text())['problems'] if x['id']==ID)
POOL=[{**CATALOG, 'hasStatement': True, 'revision': 8}]
TUTORIALS=re.search(r"from '(\./tutorials\.js\?v=\d+)'", (ROOT/'problem-statement.js').read_text())[1]
SDK="""
export function createClient(){
  return {auth:{getSession:async()=>({data:{session:null}}),onAuthStateChange(){}},
    from(){return {select:()=>({eq:()=>({maybeSingle:async()=>({data:{body:window.body,revision:8}})})})};},
    async rpc(name){if(name==='get_catalog')return {data:{problems:window.pool,knownIds:window.pool.map(p=>p.id)}};
      return {data:[]};}};
}
"""

class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*args):pass

# A zero-height inline-block marks the real prose baseline. SVG glyph units
# originate on y=0; the isolated CHTML baseline probe is laid out in mjx-math,
# not its wrapper, so a CSS inline-block offset cannot falsely pass.
MEASURE_BASELINE="""e=>{
    const marker=()=>{const m=document.createElement('span');m.style.cssText='display:inline-block;width:0;height:0;vertical-align:baseline';return m;};
    const probe=marker(),inner=e.querySelector(':scope>svg,:scope>mjx-math');e.after(probe);
    const prose=probe.getBoundingClientRect().bottom;
    let math;
    if(inner.matches('svg'))math=inner.getScreenCTM().f;
    else {const internal=marker();inner.append(internal);math=internal.getBoundingClientRect().bottom;internal.remove();}
    probe.remove();return math-prose;
}"""

TEST_BLOCKS=r"""async module=>{
  const {typeset}=await import(module);
  const sec=document.createElement('section');sec.id='baseline-extras';
  const row=document.createElement('p');row.textContent='Эхний $\frac{p_1}{n}$ дараагийн.';
  const full=document.createElement('div');full.className='tutorial-math';full.textContent='$$\frac{p_1}{n}$$';
  const long=document.createElement('p');long.textContent='Эхний $'+'a_i+b_i+c_i+'.repeat(24)+'x$ дараагийн.';
  sec.append(row,full,long);document.querySelector('#problem-statement article>div').append(sec);
  await typeset([sec]);
}"""

def run(browser,base,renderer,width,theme,unfixed=False):
    page=browser.new_page(viewport={'width':width,'height':950},color_scheme=theme)
    settings=json.dumps({'renderer':renderer})
    page.add_init_script('localStorage.setItem("MathJax-Menu-Settings",'+json.dumps(settings)+');window.pool='+json.dumps(POOL)
                         +';window.body='+json.dumps({k:PATCH[k] for k in ('statement','statementProvenance')}))
    errors=[];page.on('pageerror',lambda err:errors.append(str(err)))
    def route(r):
        url=r.request.url
        if '@supabase/supabase-js' in url:
            return r.fulfill(content_type='text/javascript',body=SDK)
        if url.startswith(base+'/config.js'):
            return r.fulfill(content_type='text/javascript',body='window.THINK_CP_CONFIG={supabaseUrl:"https://fixture.invalid",supabaseKey:"fixture",problemBackendVersion:32,problemStatementStorage:"catalog-inline-v1"};')
        if unfixed and url.startswith(base+'/tutorial-blocks.css'):
            css=(ROOT/'tutorial-blocks.css').read_text().replace('overflow:visible;vertical-align:baseline;','overflow:visible;vertical-align:middle;')
            return r.fulfill(content_type='text/css',body=css)
        if not url.startswith(base):return r.abort()
        return r.continue_()
    page.route('**/*',route)
    page.goto(base+'/index.html#problem/'+ID,wait_until='domcontentloaded')
    page.evaluate('(theme)=>document.documentElement.dataset.theme=theme',theme)
    statement=page.locator('#problem-statement');language=statement.locator('select');article=statement.locator('article')
    expect(language).to_be_visible(timeout=15000)
    metrics={}
    for lang in ('mn','en'):
        if lang=='en' and unfixed:break
        language.select_option(lang);expect(article).to_have_attribute('lang',lang)
        content=article.locator('section').first
        if lang=='mn':
            expect(content).to_contain_text('Ялгаатай урттай байж болох')
        math=article.locator(f'section:nth-child(-n+2) p mjx-container[jax="{renderer}"]')
        expect(math).to_have_count(3,timeout=18000)
        page.evaluate('document.fonts.ready')
        deltas=[round(e.evaluate(MEASURE_BASELINE),3) for e in math.all()]
        metrics[lang]=deltas
        if unfixed:
            assert (min(deltas)>1.4 if renderer=='SVG' else max(map(abs,deltas))>1.4),(renderer,width,theme,deltas)
        else:
            assert max(map(abs,deltas))<.4,(renderer,width,theme,deltas)
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'),(renderer,width,theme,lang)
    if not unfixed:
        page.evaluate(TEST_BLOCKS,TUTORIALS)
        sec=page.locator('#baseline-extras')
        frac=sec.locator('p:first-child mjx-container')
        expect(frac).to_have_attribute('jax',renderer)
        assert abs(frac.evaluate(MEASURE_BASELINE))<.4
        glyph_height="e=>e.querySelector(':scope>svg,:scope>mjx-math').getBoundingClientRect().height"
        assert frac.evaluate(glyph_height)>math.first.evaluate(glyph_height)*1.5
        assert frac.evaluate("e=>getComputedStyle(e).overflowY")== 'visible'
        display=sec.locator('.tutorial-math mjx-container')
        expect(display).to_have_attribute('display','true')
        assert display.evaluate("e=>getComputedStyle(e).display")== 'block'
        long=sec.locator('p:last-child mjx-container')
        expect(long).to_have_class(re.compile(r"\binline-math-scroll\b"))
        assert long.evaluate("e=>e.classList.contains('inline-math-scroll')&&e.scrollWidth>e.clientWidth")
        assert long.evaluate("e=>{e.scrollLeft=e.scrollWidth;return e.scrollLeft>0;}")
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
    assert page.evaluate('localStorage.getItem("MathJax-Menu-Settings")')==settings
    assert not errors,errors
    print(f'{renderer} {width} {theme} {"before" if unfixed else "after"}: baseline deltas {metrics}',flush=True)
    page.close()

def main():
    server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=ROOT))
    threading.Thread(target=server.serve_forever,daemon=True).start()
    base=f'http://127.0.0.1:{server.server_port}'
    try:
        with sync_playwright() as p:
            browser=p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'),args=['--no-sandbox','--disable-dev-shm-usage'])
            for backend in ('SVG','CHTML'):
                run(browser,base,backend,1280,'dark',unfixed=True)
                for width,theme in ((1280,'dark'),(390,'light')):
                    run(browser,base,backend,width,theme)
            browser.close()
    finally:server.shutdown()

if __name__=='__main__':main()
