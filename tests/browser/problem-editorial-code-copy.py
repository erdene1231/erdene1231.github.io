"""Public problem route: icon-only editorial Copy preserves complete literal code."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
import os
from pathlib import Path
from threading import Thread

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[2]
BASE_PROBLEM = next(p for p in json.loads((ROOT/'problems.json').read_text())['problems'] if p['id']=='cses-1625')
ID = BASE_PROBLEM['id']
PROBLEM = {**BASE_PROBLEM, 'hasStatement':False, 'hasEditorial':True, 'revision':67}
CODE = ('\n#include <bits/stdc++.h>\n\n'
        'int main() {\n\t// Харьцуулах тэмдэгтүүд: $...$, <>&, 😀.  \n'
        + ''.join(f'\t// {i:03}: '+ 'overflow must scroll; ' * 10 + '\n' for i in range(85))
        + '\treturn 0;  \n}\n\n')
EDITION = {'title':'Editorial clipboard fixture',
           'sections':[{'title':'Code', 'blocks':[{'type':'code','language':'C++17','text':CODE}]}]}
DOC = {'id':'editorial-clipboard','levelKey':'intermediate','order':1,'category':'Problem editorial',
       **EDITION,'translations':{'en':EDITION}}
SDK = """
export function createClient(){
  return {
    auth:{getSession:async()=>({data:{session:null}}),onAuthStateChange(){}},
    async rpc(name) {
      if(name==='get_catalog')return {data:{problems:[window.problem],knownIds:[window.problem.id]}};
      if(name==='get_problem_editorial')return {data:{body:window.editorial,revision:1,problemRevision:window.problem.revision}};
      return {data:name==='is_admin'?false:[]};
    }
  };
}"""

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args): pass

def exercise(browser,origin,width,lang,theme):
    phone = width < 500
    context = browser.new_context(viewport={'width':width,'height':860},permissions=['clipboard-read','clipboard-write'],
                                  is_mobile=phone,has_touch=phone,color_scheme=theme)
    page = context.new_page()
    errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    page.add_init_script(f'localStorage.setItem("erdene:site-language",{json.dumps(lang)});localStorage.setItem("erdene-club:theme",{json.dumps(theme)});'
                         + 'window.problem='+json.dumps(PROBLEM)+';window.editorial='+json.dumps(DOC)+';')
    def route(r):
        url = r.request.url
        if '@supabase/supabase-js' in url:r.fulfill(content_type='text/javascript',body=SDK)
        elif url.startswith(origin+'/config.js'):
            r.fulfill(content_type='text/javascript',body='window.THINK_CP_CONFIG={supabaseUrl:"https://fixture.invalid",supabaseKey:"fixture"};')
        elif not url.startswith(origin+'/'):r.abort()
        else:r.continue_()
    page.route('**/*',route)
    page.goto(origin+'/index.html#problem/'+ID,wait_until='domcontentloaded')
    root = page.locator('#problem-editorial')
    root.locator('summary').click()
    block = root.locator('.tutorial-code')
    label = 'Copy code' if lang=='en' else 'Код хуулах'
    copied = 'Copied.' if lang=='en' else 'Хуулагдлаа.'
    btn=block.get_by_role('button',name=label,exact=True)
    expect(btn).to_have_attribute('title',label)
    expect(btn).to_have_text('')
    expect(btn.locator('svg')).to_have_attribute('aria-hidden','true')
    expect(page.locator('html')).to_have_attribute('data-theme',theme)
    viewport=block.locator('pre')
    assert viewport.evaluate('e=>e.scrollWidth>e.clientWidth&&e.scrollHeight>e.clientHeight&&(e.scrollLeft=40)>0&&e.scrollLeft>0')
    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
    box=btn.bounding_box()
    assert box and box['width']==box['height'] and box['width']>=(44 if phone else 34),box
    glyph=btn.locator('path')
    initial=glyph.get_attribute('d')
    if phone:btn.tap()
    else:btn.focus();btn.press('Enter')
    expect(btn).to_have_attribute('data-copied','')
    expect(btn).to_have_attribute('title',copied)
    expect(btn).to_have_attribute('aria-label',label)
    expect(block.get_by_role('status')).to_have_text(copied)
    assert glyph.get_attribute('d')!=initial
    assert page.evaluate('navigator.clipboard.readText()')==CODE
    expect(btn).to_have_attribute('title',label,timeout=3000)
    expect(glyph).to_have_attribute('d',initial)
    page.evaluate('Object.defineProperty(navigator,"clipboard",{configurable:true,value:{writeText:async()=>{throw new Error("Clipboard denied")}}})')
    btn.click()
    expect(block.get_by_role('status')).to_have_attribute('data-error','')
    assert btn.get_attribute('data-copied') is None
    assert not errors,errors
    print(f'PASS {width}px {theme}/{lang}: icon, tooltip, accessible name, copied check, failure state and exact {len(CODE)}-character clipboard',flush=True)
    context.close()

if __name__=='__main__':
    with ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=ROOT)) as server,sync_playwright() as p:
        Thread(target=server.serve_forever,daemon=True).start()
        browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/usr/bin/chromium'),args=['--no-sandbox','--disable-dev-shm-usage'])
        for width,lang,theme in [(1440,'en','dark'),(390,'mn','light')]:
            exercise(browser,'http://127.0.0.1:'+str(server.server_port),width,lang,theme)
        browser.close()
        server.shutdown()
