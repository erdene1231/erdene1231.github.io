"""Offline real-reader parity for the exact historical public v154 cohort.

First obtain isolated SQL reader fixtures using:
  TUTORIAL_PUBLIC_SNAPSHOT=/tmp/public.json \
  PUBLIC_DUAL_READER_BROWSER_FIXTURE=/tmp/reader-fixture.json \
  node tests/tutorial-dual-reader-public-audit.mjs

Then, with the same PUBLIC_DUAL_READER_BROWSER_FIXTURE and CHROMIUM_PATH:
  python tests/browser/tutorial-dual-reader-public-parity.py

The temporary fixture is never tracked. It contains only historical public
data and simulated on-disk reader responses. All browser network traffic is
localhost, with a read-only Supabase transport replacement. Header selection
is checked by real reader routes; SDK HTTP/CORS is separately tested.
"""
import functools
import gzip
import http.server
import json
import os
from pathlib import Path
import subprocess
import threading
from urllib.parse import unquote, urlparse

from playwright.sync_api import expect, sync_playwright
import runpy


ROOT = Path(__file__).resolve().parents[2]
OLD_REF = 'a91afab06861d21787b32ef66a10dfbb058d50e8'
SDK = """export function createClient(){return {
 auth:{getSession:async()=>({data:{session:null}}),onAuthStateChange:()=>{}},
 rpc(name,args={}){
  let headers={};
  const query={setHeader(k,v){headers[k.toLowerCase()]=v;return query;},then(resolve,reject){
   const canonical=headers['x-erdene-tutorial-reader']==='canonical-v1';
   window.readerModes.push({name,canonical});
   const rows=canonical?window.auditRows.canonical:window.auditRows.legacy;
   const data=name==='get_tutorials'?rows:name==='get_catalog'?{problems:[],knownIds:[]}:
     name==='is_admin'?false:name==='get_published_tutorial'?rows.find(r=>r.body.id===args.p_id)||null:[];
   return Promise.resolve({data,error:null}).then(resolve,reject);
  }};
  return query;
 }};}"""


RENDER_TABLES = """async ({blocks,lang})=>{
 const {renderBlock,typeset}=await import('/tutorials.js');
 const root=document.createElement('article');root.className='tutorial-content';
 root.style.cssText='margin:0 auto;width:calc(100% - 40px)';
 document.body.replaceChildren(root);
 for(const block of blocks){const section=document.createElement('section');root.append(section);renderBlock(block,section,lang);}
 const tables=[...root.querySelectorAll('.tutorial-table-wrap')];
 const raw=tables.map(t=>t.outerHTML);
 await typeset(tables);await document.fonts.ready;
 return raw;
}"""
MEASURE_TABLES = """theme=>{
 document.documentElement.dataset.theme=theme;
 return [...document.querySelectorAll('.tutorial-table-wrap')].map(t=>{
  const origin=t.getBoundingClientRect(),cells=[...t.querySelectorAll('th,td')];
  return {math:t.querySelectorAll('mjx-container').length,cells:cells.map(c=>{
    const r=c.getBoundingClientRect(),s=getComputedStyle(c);
    return {box:[r.x-origin.x,r.y-origin.y,r.width,r.height],
      style:[s.color,s.backgroundColor,s.borderColor,s.fontSize,s.fontFamily]};
  })};
 });
}"""


def main():
    fixture = json.loads(Path(os.environ['PUBLIC_DUAL_READER_BROWSER_FIXTURE']).read_text())
    original = {r['body']['id']: r for r in fixture['source']}
    legacy = {r['body']['id']: r for r in fixture['legacy']}
    canonical = {r['body']['id']: r for r in fixture['canonical']}
    assert len(original) == len(legacy) == len(canonical) == 76
    assert all(legacy[k]['body'] == r['body'] for k, r in original.items())
    review = json.load(gzip.open(ROOT/'audit/tutorial-dual-reader/dual-reader-review.json.gz'))
    plans = {p['id']: p for p in review['plans']}
    at = runpy.run_path(str(ROOT/'tests/browser/tutorial-artboard-parity.py'),run_name='parity')
    tables = []
    boards = {}
    for slug, plan in plans.items():
        assert legacy[slug]['revision'] == canonical[slug]['revision'] == plan['revision'] + 1
        for pos in plan['positions']:
            assert at['at_path'](legacy[slug]['body'], pos['path']) == pos['before']
            assert at['at_path'](canonical[slug]['body'], pos['path']) == pos['after']
            if pos['before']['type'] == 'table':
                tables.append(pos)
            else:
                # The source audit distinguishes exact and padded height
                # geometry. The merged artifact's kind is simply artboard.
                geometry = ('exact' if pos['after']['artboard']['heightUnits'] ==
                    100 * pos['before']['artboard']['height'] / pos['before']['artboard']['width'] else 'padded')
                boards.setdefault(slug, []).append({
                    **pos, 'kind': geometry, 'heightUnits': pos['after']['artboard']['heightUnits']})
    assert len(tables) == 376 and sum(map(len,boards.values())) == 28 and len(boards) == 6

    server = http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(at['Quiet'],directory=ROOT))
    threading.Thread(target=server.serve_forever,daemon=True).start()
    base=f'http://127.0.0.1:{server.server_port}'
    old_files={}

    def router(old, render_only):
        def route(r):
            url=r.request.url
            if url=='https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm':
                return r.fulfill(content_type='text/javascript',body=SDK)
            if r.request.method!='GET' or not url.startswith(base+'/'):
                return r.abort()
            file=unquote(urlparse(url).path).lstrip('/') or 'index.html'
            if render_only and file=='app.js':
                return r.fulfill(content_type='text/javascript',body='')
            if old and '/' not in file and file.endswith(('.js','.css','.html')):
                if file not in old_files:
                    old_files[file]=subprocess.check_output(['git','show',OLD_REF+':'+file],cwd=ROOT)
                mime={'js':'text/javascript','css':'text/css','html':'text/html'}[file.rsplit('.',1)[1]]
                return r.fulfill(content_type=mime,body=old_files[file])
            return r.continue_()
        return route

    metrics={'artboardComparisons':0,'artboardObjects':0,'artboardFormulae':0,'artboardMaxDeltaPx':0,
             'tableComparisons':0,'tableCells':0,'tableFormulae':0,'tableMaxDeltaPx':0,
             'negotiatedRouteChecks':0}
    try:
        with sync_playwright() as pw:
            browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/usr/bin/chromium'),
                args=['--no-sandbox','--disable-dev-shm-usage'])
            for width in (1280,390):
                for lang in ('mn','en'):
                    def make_pages(render_only):
                        pages=[]
                        for old in (True,False):
                            context=browser.new_context(viewport={'width':width,'height':870},
                                has_touch=width<500,is_mobile=width<500,service_workers='block')
                            context.route('**/*',router(old,render_only))
                            context.add_init_script(
                                f"localStorage.setItem('erdene:site-language','{lang}');"
                                f"localStorage.setItem('erdene:tutorial-language','{lang}');")
                            context.add_init_script('window.readerModes=[];window.auditRows='+json.dumps(
                                {'legacy':fixture['legacy'],'canonical':fixture['canonical']},ensure_ascii=False))
                            pages.append(context.new_page())
                        return pages
                    pages=make_pages(False)
                    for slug, positions in boards.items():
                        for index,p in enumerate(pages):
                            p.goto(base+'/#tutorial/'+slug,wait_until='domcontentloaded')
                            expect(p.locator('#tutorial-content')).to_have_attribute('lang',lang,timeout=30000)
                            expect(p.locator('#tutorial-content')).to_have_attribute('aria-busy','false',timeout=30000)
                            assert p.evaluate("window.readerModes.some(r=>r.name==='get_tutorials'&&r.canonical===%s)" %
                                             ('true' if index else 'false'))
                            metrics['negotiatedRouteChecks']+=1
                        for pos in positions:
                            if (pos['path'][0]=='translations')!=(lang=='en'):
                                continue
                            # Semantic table conversions still render as tables,
                            # so the original body's diagram rank remains exact.
                            a,b=[at['figure'](p,slug,pos,original[slug]) for p in pages]
                            for theme in ('light','dark'):
                                for p in pages:p.evaluate('(theme)=>document.documentElement.dataset.theme=theme',theme)
                                observed,math,delta=at['compare'](a.evaluate(at['MEASURE']),b.evaluate(at['MEASURE']),pos,
                                    (width,lang,slug,pos['path'],theme))
                                metrics['artboardComparisons']+=1;metrics['artboardObjects']+=observed
                                metrics['artboardFormulae']+=math;metrics['artboardMaxDeltaPx']=max(metrics['artboardMaxDeltaPx'],delta)
                    for p in pages:p.context.close()
                    # All semantic tables exercise the same real renderer, in
                    # small batches so no artificial single giant article.
                    old,new=make_pages(True)
                    for p in (old,new):p.goto(base+'/index.html',wait_until='domcontentloaded')
                    localized=[p for p in tables if (p['path'][0]=='translations')==(lang=='en')]
                    for start in range(0,len(localized),12):
                        batch=localized[start:start+12]
                        a=old.evaluate(RENDER_TABLES,{'blocks':[p['before'] for p in batch],'lang':lang})
                        b=new.evaluate(RENDER_TABLES,{'blocks':[p['after'] for p in batch],'lang':lang})
                        assert a==b and len(a)==len(batch),(width,lang,start,'raw semantic table parity')
                        for theme in ('light','dark'):
                            a,b=[p.evaluate(MEASURE_TABLES,theme) for p in (old,new)]
                            for x,y in zip(a,b):
                                assert x['math']==y['math'] and len(x['cells'])==len(y['cells'])
                                metrics['tableComparisons']+=1;metrics['tableCells']+=len(x['cells'])
                                metrics['tableFormulae']+=x['math']
                                for u,v in zip(x['cells'],y['cells']):
                                    assert u['style']==v['style'],(width,lang,start,theme)
                                    delta=max(abs(n-m) for n,m in zip(u['box'],v['box']))
                                    assert delta<=.1,(width,lang,start,theme,delta)
                                    metrics['tableMaxDeltaPx']=max(metrics['tableMaxDeltaPx'],delta)
                    for p in (old,new):p.context.close()
                    print('PASS',width,lang,metrics,flush=True)
            browser.close()
    finally:
        server.shutdown();server.server_close()
    assert metrics['artboardComparisons']==28*4 and metrics['tableComparisons']==376*4
    print(json.dumps({'status':'PASS','legacyRef':OLD_REF,'workingBaseRef':subprocess.check_output(
        ['git','rev-parse','HEAD'],cwd=ROOT,text=True).strip(),'publicOnly':True,**metrics},indent=2))


if __name__=='__main__':
    main()
