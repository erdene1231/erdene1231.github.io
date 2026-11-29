"""Compare native reader and study startup using bundled lessons and real MathJax.
For a comparison, point --root at an unmodified checkout and pass --baseline.
No external requests, authentication, fixture MathJax or database access.
"""
import argparse, functools, http.server, json, os, pathlib, threading
from playwright.sync_api import sync_playwright

ap=argparse.ArgumentParser()
ap.add_argument('--root', type=pathlib.Path, default=pathlib.Path(__file__).resolve().parents[2])
ap.add_argument('--baseline',action='store_true')
args=ap.parse_args()
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*args): pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(args.root)))
threading.Thread(target=server.serve_forever,daemon=True).start()
base=f'http://127.0.0.1:{server.server_port}'
def local_only(route):
    if not route.request.url.startswith(base): return route.abort()
    if '/config.js' in route.request.url: return route.fulfill(content_type='text/javascript', body='window.THINK_CP_CONFIG={};')
    return route.continue_()
def math_items(page):
    return page.evaluate("""()=>{const items=Array.from(MathJax.startup.document.math);return {live:items.filter(x=>x.typesetRoot?.isConnected).length,detached:items.filter(x=>x.typesetRoot&&!x.typesetRoot.isConnected).length};}""")
out={}
try:
 with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_EXECUTABLE','/usr/bin/chromium'),args=['--no-sandbox'])
    for renderer in ['SVG','CHTML']:
        page=browser.new_page(viewport={'width':393, 'height':850})
        page.add_init_script('localStorage.setItem("MathJax-Menu-Settings",'+json.dumps(json.dumps({'renderer':renderer})) +');')
        requests=[]
        page.on('request',lambda r:requests.append(r.url.split(base+'/')[1].split('?')[0]) if r.url.startswith(base+'/vendor/mathjax/') else None)
        errors=[];page.on('pageerror',lambda error:errors.append(str(error)));page.route('**/*',local_only)
        page.goto(base+'/index.html#library',wait_until='networkidle')
        page.wait_for_function('document.querySelector("#tutorial-category").options.length>1')
        page.wait_for_load_state('networkidle')
        if args.baseline:page.wait_for_function("document.querySelector('#tutorial-grid mjx-container')!==null")
        initial={'hiddenCards':page.locator('#tutorial-grid .tutorial-card').count(),'mathAssets':len(requests),'mathBodyBytes':sum((args.root/url).stat().st_size for url in requests)}
        if not args.baseline:assert initial=={'hiddenCards':0,'mathAssets':0,'mathBodyBytes':0},initial
        samples=[]
        for lesson in ['binary-search','dynamic-programming','binary-search']:
            page.evaluate('lesson=>location.hash="#tutorial/"+lesson',lesson)
            page.wait_for_function("""id=>document.querySelector('#tutorial-content section')?.id.startsWith('tutorial-'+id+'-')&&document.querySelector('#tutorial-content').getAttribute('aria-busy')==='false'&&document.querySelectorAll('#tutorial-content mjx-container').length>30""",arg=lesson)
            stats=math_items(page)
            assert page.locator('#tutorial-content [data-mjx-error],#tutorial-content mjx-merror').count()==0
            if not args.baseline:assert stats['detached']==0,stats
            samples.append({'lesson':lesson,'output':page.locator('#tutorial-content mjx-container').count(),**stats})
        # Isolate output width from the editor; use the native rendering API and stylesheet.
        cases=page.evaluate(r"""async()=>{const path=performance.getEntriesByType('resource').find(x=>/\/tutorials\.js\?/.test(x.name)).name;
            const {typeset}=await import(path),wrap=document.createElement('article');wrap.className='tutorial-content';wrap.style.width='275px';document.body.append(wrap);
            const p=document.createElement('p');p.textContent='$x$ and $'+('x_1+'.repeat(40))+'x_2$';wrap.append(p);await typeset([wrap]);
            const short=p.querySelector('mjx-container'),wide=p.querySelectorAll('mjx-container')[1];return {shortScroll:short.classList.contains('inline-math-scroll'),wideScroll:wide.classList.contains('inline-math-scroll'),overflow:wide.scrollWidth-wide.clientWidth};}""")
        if not args.baseline: assert not cases['shortScroll'] and cases['wideScroll'] and cases['overflow']>0,cases
        geo=json.loads((args.root/'audit/contextual-mn-editorial/geometry.json').read_text())['body']
        tex=[b['tex'] for b in geo['sections'][3]['blocks'] if b['type']=='math']
        gaps=page.evaluate(r"""async tex=>{const path=performance.getEntriesByType('resource').find(x=>/\/tutorials\.js\?/.test(x.name)).name;
            const {typeset}=await import(path),wrap=document.createElement('article');wrap.className='tutorial-content';document.body.append(wrap);
            for(const t of tex){const e=document.createElement('div');e.textContent='$$'+t+'$$';wrap.append(e);}await typeset([wrap]);
            return [...wrap.children].map(e=>{const svg=e.querySelector('mjx-container[jax="SVG"]'),subs=[...e.querySelectorAll(svg?'g[data-mml-node="msub"]':'mjx-msub')], [x,y]=subs.slice(-2);
            return y.querySelector(svg?'g[data-mml-node="mi"]':'mjx-mi').getBoundingClientRect().left-x.getBoundingClientRect().right;});}""",[tex[0],tex[2]])
        assert min(gaps)>=(0.01 if renderer=='SVG' else 0),gaps
        page.evaluate('location.hash="#tutorials"')
        page.wait_for_selector('.tutorial-card')
        assert int(page.locator('#tutorial-count').inner_text().split('/')[0].strip())==page.locator('.tutorial-card').count()
        assert not errors,errors
        out[renderer]={'initialLibrary':initial,'routeSequence':samples,'inline':cases,'geometryGlyphGapsPx':gaps,'errors':errors}
        page.close()
    # Block a real renderer startup on a tutorial, then navigate to an unrelated
    # native statement and open its editorial. Prose must paint before release.
    page=browser.new_page(viewport={'width':980,'height':800})
    entry=next(p for p in json.loads((args.root/'audit/PART04-REVIEWED-NEW-TASKS.json').read_text()) if p.get('statement') and p.get('editorial'))
    problem={**entry,'id':'check-raw','number':1}
    held=[]; counts={'core':0};errors=[]
    def pending(route):
        url=route.request.url
        if url.startswith(base+'/vendor/mathjax/tex-svg.js'):
            counts['core']+=1
            if counts['core']==1:held.append(route);return
        if url.startswith(base+'/problems.json'):
            return route.fulfill(content_type='application/json',body=json.dumps({'problems':[problem],'knownIds':[problem['id']]}))
        return local_only(route)
    page.on('pageerror',lambda error:errors.append(str(error)));page.route('**/*',pending)
    page.goto(base+'/index.html#tutorial/binary-search',wait_until='domcontentloaded')
    page.wait_for_selector('#tutorial-content section')
    for _ in range(100):
        if held:break
        page.wait_for_timeout(30)
    assert held
    page.evaluate("location.hash='#problem/check-raw'")
    page.wait_for_selector('#problem-statement select')
    page.locator('#problem-editorial summary').click()
    page.wait_for_selector('#problem-editorial select')
    docs=['#problem-statement','#problem-editorial']
    visible=[page.locator(root+' article section').count() for root in docs]
    if not args.baseline:assert all(visible),visible
    for root in docs:page.locator(root+' select').select_option('en')
    held[0].fulfill(content_type='text/javascript',body=(args.root/'vendor/mathjax/tex-svg.js').read_bytes())
    for root in docs:
        page.wait_for_selector(root+' article mjx-container')
        assert page.locator(root+' article').get_attribute('lang')==('en' if root=='#problem-statement' else 'mn')
        assert page.locator(root+' [data-mjx-error],'+root+' mjx-merror').count()==0
    assert counts['core']==1 and not errors,(counts,errors)
    out['pendingNativeDocuments']={'sectionsBeforeRelease':visible,'englishStatementAndMongolianEditorialFallbackRendered':True,'coreRequests':counts['core']}
    page.close()
    if not args.baseline:
        page=browser.new_page()
        attempts=[]
        def interrupt_safe(route):
            if route.request.url.startswith(base+'/vendor/mathjax/ui/safe.js'):
                attempts.append(True)
                if len(attempts)==1:return route.fulfill(status=503,body='fixture: unavailable')
            return local_only(route)
        page.route('**/*',interrupt_safe)
        page.goto(base+'/index.html#tutorial/binary-search',wait_until='domcontentloaded')
        page.locator('#tutorial-math-retry').wait_for(state='visible')
        assert page.locator('#tutorial-content section').count()>0 and page.locator('#tutorial-content mjx-container').count()==0
        page.locator('#tutorial-math-retry').click()
        page.wait_for_function("document.querySelectorAll('#tutorial-content mjx-container').length===155 && document.querySelector('#tutorial-content').getAttribute('aria-busy')==='false'")
        assert len(attempts)==2 and page.locator('#tutorial-math-retry').is_hidden()
        out['safeDependencyFailure']={'rawReadable':True,'retryRestoredFormulaCount':155,'attempts':2}
        page.close()
    browser.close()
finally: server.shutdown()
print(json.dumps(out,indent=2))
