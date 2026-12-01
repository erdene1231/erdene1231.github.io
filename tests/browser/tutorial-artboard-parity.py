"""Offline reader-route geometry proof for a published artboard review.

Usage:
  TUTORIAL_PUBLIC_SNAPSHOT=/tmp/public.json CHROMIUM_PATH=/usr/bin/chromium \
    python tests/browser/tutorial-artboard-parity.py

The guest SDK in this test serves only the anonymous local snapshot. No remote
requests or writes are permitted. Baseline static files come from Git HEAD (use
ARTBOARD_BASE_REF to select the known pre-change ref after committing).
"""
import copy
import functools
import http.server
import json
import os
from pathlib import Path
import subprocess
import threading
from urllib.parse import unquote, urlparse

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[2]
SDK = """export function createClient(){return {
 auth:{getSession:async()=>({data:{session:null}}),onAuthStateChange:()=>{}},
 rpc:async name=>({data:name==='get_tutorials'?window.auditRows:
  name==='get_catalog'?{problems:[],knownIds:[]}:name==='is_admin'?false:[]})
};}"""


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


def at_path(obj, path):
    for key in path:
        obj = obj[key]
    return obj


def plan(snapshot):
    return json.loads(subprocess.check_output(
        ['node', 'tools/tutorial-artboard-inventory.mjs', snapshot], cwd=ROOT))


def prepare(snapshot):
    review = plan(snapshot)
    old = {r['body']['id']: r for r in json.loads(Path(snapshot).read_text())}
    new = {}
    tests = {}
    for item in review['plans']:
        ident = item['id']
        assert old[ident]['revision'] == item['revision']
        new[ident] = copy.deepcopy(old[ident])
        tests[ident] = item['positions']
        for pos in item['positions']:
            path = pos['path']
            assert at_path(new[ident]['body'], path) == pos['before']
            at_path(new[ident]['body'], path[:-1])[path[-1]] = pos['after']
    # The legacy-responsive fallback and compact native grid deliberately do
    # not change format. Test a localized representative of each on the reader
    # as well (choose a simple graph, semantic grid below/in range, and old DP).
    wanted = {'responsive', 'legacy-grid', 'compact-below', 'compact-range'}
    for ident, row in old.items():
        for section, s in enumerate(row['body']['sections']):
            for index, block in enumerate(s['blocks']):
                if block.get('type') != 'diagram':
                    continue
                board = block.get('artboard')
                if block.get('lessonGrid') and board:
                    kind = 'compact-below' if 100 * board['height'] / board['width'] < 50 else 'compact-range'
                elif not board and block.get('kind') in ('array', 'dp'):
                    kind = 'legacy-grid'
                elif not board and block.get('kind') in ('graph', 'tree') and block.get('nodes') and not block.get('segmentTree'):
                    kind = 'responsive'
                else:
                    continue
                if kind not in wanted:
                    continue
                enpath = ['translations', 'en', 'sections', section, 'blocks', index]
                try:
                    en = at_path(row['body'], enpath)
                    if en.get('type') != 'diagram' or en.get('kind') != block['kind']:
                        continue
                except (IndexError, KeyError):
                    continue
                wanted.remove(kind)
                if ident not in new:
                    new[ident] = copy.deepcopy(row)
                tests.setdefault(ident, []).extend([
                    {'path': ['sections', section, 'blocks', index], 'kind': kind,
                     'before': block, 'after': block},
                    {'path': enpath, 'kind': kind, 'before': en, 'after': en}
                ])
    assert not wanted, wanted
    # Keep every prerequisite/related lesson available to the catalog validator.
    return old, {ident:new.get(ident,row) for ident,row in old.items()}, tests


# Measure actual CSS-visible coordinates, relative to the drawing's top-left
# (the surrounding lesson naturally becomes taller when blank padding is added).
# SVG path samples cover curves/arrows as well as their bounding rectangles.
# MathJax's own internal generated IDs are not semantic geometry.
MEASURE = """root=>{
 const frame=root.getBoundingClientRect(),svg=root.matches('svg');
 const css=el=>{const s=getComputedStyle(el);return [s.fill,s.stroke,s.strokeWidth,s.color,s.fontSize,s.fontFamily]};
 const rect=el=>{const r=el.getBoundingClientRect();return [r.x-frame.x,r.y-frame.y,r.width,r.height]};
 const items=svg?[...root.querySelectorAll('path,line,polyline,polygon,ellipse,circle,rect,image,text,g.graph-math-label')]
   .filter(el=>!el.closest('defs')&&(!el.closest('.graph-math-label')||el.matches('.graph-math-label')))
   :root.matches('.diagram-grid-wrap')?[...root.querySelectorAll('td,th')]:
   [...root.querySelectorAll('.diagram-node,.graph-annotation,.graph-edge-label,:scope > svg line,:scope > svg path,:scope > svg polygon,:scope > svg polyline')];
 return {size:[frame.width,frame.height],math:root.querySelectorAll('.graph-math-label,mjx-container').length,items:items.map(el=>{
   const samples=[];
   if(svg&&el.localName==='path'){
     const m=el.getScreenCTM(),len=el.getTotalLength();
     for(const f of [0,.25,.5,.75,1]){const p=el.getPointAtLength(len*f).matrixTransform(m);samples.push(p.x-frame.x,p.y-frame.y);}
   }
   return {tag:el.localName,rect:rect(el),samples,style:css(el),
     text:el.getAttribute('aria-label')??(el.matches('text,g.graph-math-label,.diagram-node,.graph-annotation,.graph-edge-label,td,th')?el.textContent:'')};
 })};
}"""


def figure(page, slug, pos, row):
    path = pos['path']
    section, index = path[-3], path[-1]
    block = pos['before']
    part = page.locator(f'#tutorial-{slug}-{section}')
    section_blocks = at_path(row['body'], path[:-1])
    # The snapshot's native lesson grids render as compact figures. The
    # candidate mappings in this review have no semantic table projection.
    rank = sum(b.get('type') == 'diagram' for b in section_blocks[:index])
    fig = part.locator(':scope > figure.tutorial-diagram').nth(rank)
    expect(fig).to_have_attribute('aria-label', block.get('caption', block['kind']), timeout=30000)
    if pos['kind'] in ('exact', 'padded'):
        draw = fig.locator(':scope > svg.graph-artboard-view')
    elif pos['kind'] == 'responsive':
        draw = fig.locator('.diagram-graph')
    else:
        draw = fig.locator('.diagram-grid-wrap')
    expect(draw).to_be_attached()
    draw.evaluate("""async el=>{
      await document.fonts.ready;
      await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
    }""")
    page.wait_for_function("""el=>Array.from(el.querySelectorAll('.graph-math-label')).every(
      n=>n.dataset.mathReady==='true')""", arg=draw.element_handle(), timeout=30000)
    return draw


def close_numbers(a, b, message, tolerance=.15):
    assert len(a) == len(b) and all(abs(v-w) <= tolerance for v, w in zip(a,b)), (message, a,b)


def compare(a, b, pos, context):
    close_numbers(a['size'][:1], b['size'][:1], (context,'width'))
    if pos['kind'] == 'padded':
        expected = b['size'][0] * pos['heightUnits'] / 100
        close_numbers([expected], b['size'][1:], (context,'new aspect'))
        assert a['size'][1] < b['size'][1], context
    else:
        close_numbers(a['size'], b['size'], (context,'frame'))
    assert a['math'] == b['math'], (context,'math count',a['math'],b['math'])
    assert len(a['items']) == len(b['items']), (context,'item count',len(a['items']),len(b['items']))
    for i,(old,new) in enumerate(zip(a['items'], b['items'])):
        assert (old['tag'],old['text'],old['style']) == (new['tag'],new['text'],new['style']), (context,'style/content',i)
        close_numbers(old['rect'], new['rect'], (context,'object',i))
        close_numbers(old['samples'], new['samples'], (context,'curve',i))
    return len(a['items']), a['math'], max(
        (abs(v-w) for old,new in zip(a['items'],b['items'])
         for key in ('rect','samples') for v,w in zip(old[key],new[key])), default=0)


def main():
    snapshot = os.environ['TUTORIAL_PUBLIC_SNAPSHOT']
    old_rows, new_rows, tests = prepare(snapshot)
    server = http.server.ThreadingHTTPServer(('127.0.0.1',0), functools.partial(Quiet, directory=ROOT))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    base = f'http://127.0.0.1:{server.server_port}'
    old_files = {}
    ref = os.getenv('ARTBOARD_BASE_REF','HEAD')

    def route(r, old):
        url = r.request.url
        if '@supabase/supabase-js' in url:
            return r.fulfill(content_type='text/javascript', body=SDK)
        if r.request.method != 'GET' or not url.startswith(base+'/'):
            return r.abort()
        file = unquote(urlparse(url).path).lstrip('/') or 'index.html'
        if old and '/' not in file and file.endswith(('.js','.css','.html')):
            if file not in old_files:
                old_files[file]=subprocess.check_output(['git','show',ref+':'+file], cwd=ROOT)
            return r.fulfill(content_type={'js':'text/javascript','css':'text/css','html':'text/html'}[file.rsplit('.',1)[1]], body=old_files[file])
        return r.continue_()

    def route_for(baseline):
        # Playwright gives a 2-argument handler the Request as argument two;
        # don't use a defaulted second argument to capture this boolean.
        def handle(r):
            return route(r,baseline)
        return handle

    counts={}
    observations=math=0
    maximum=0
    try:
        with sync_playwright() as pw:
            browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/usr/bin/chromium'),args=['--no-sandbox','--disable-dev-shm-usage'])
            for width in (1280,390):
                for language in ('mn','en'):
                    pages=[]
                    for rows,baseline in ((old_rows,True),(new_rows,False)):
                        context=browser.new_context(viewport={'width':width,'height':870},has_touch=width<500,is_mobile=width<500,service_workers='block')
                        context.route('**/*',route_for(baseline))
                        context.add_init_script("localStorage.setItem('erdene:site-language','"+language+"');localStorage.setItem('erdene:tutorial-language','"+language+"');")
                        # Feed the complete guest catalog so the actual
                        # reader router, language and rendering paths are exercised.
                        context.add_init_script('window.auditRows='+json.dumps(list(rows.values()),ensure_ascii=False))
                        pages.append(context.new_page())
                    old,new=pages
                    for slug,ops in tests.items():
                        for index,page in enumerate(pages):
                            page.goto(base+'/#tutorial/'+slug,wait_until='domcontentloaded')
                            try:
                                expect(page.locator('#tutorial-content')).to_have_attribute('lang',language,timeout=15000)
                            except AssertionError:
                                diagnostic=page.evaluate("""async()=>{const {validateTutorial}=await import('/tutorial-model.js?v=150');return window.auditRows.flatMap(r=>{try{validateTutorial(r.body);return []}catch(e){return [r.body.id+': '+e.message]}})}""")
                                raise AssertionError((width,language,slug,'baseline' if index==0 else 'candidate', diagnostic, page.locator('#tutorial-message').text_content())) from None
                            expect(page.locator('#tutorial-content')).to_have_attribute('aria-busy','false',timeout=30000)
                        for pos in ops:
                            if (pos['path'][0]=='translations') != (language=='en'):
                                continue
                            before=figure(old,slug,pos,old_rows[slug])
                            after=figure(new,slug,pos,new_rows[slug])
                            for theme in ('light','dark'):
                                for page in pages:
                                    page.evaluate('(v)=>document.documentElement.dataset.theme=v',theme)
                                label=(width,language,slug,pos['path'],pos['kind'],theme)
                                try:
                                    a,b=before.evaluate(MEASURE),after.evaluate(MEASURE)
                                    observed,formulae,delta=compare(a,b,pos,label)
                                    observations+=observed;math+=formulae;maximum=max(maximum,delta)
                                    counts[(pos['kind'],width)]=counts.get((pos['kind'],width),0)+1
                                except AssertionError:
                                    if output:=os.getenv('ARTBOARD_PARITY_SCREENSHOTS'):
                                        dest=Path(output);dest.mkdir(parents=True,exist_ok=True)
                                        for element,prefix in ((before,'old'),(after,'new')):
                                            element.screenshot(path=dest/f'{prefix}-{slug}-{language}-{width}-{theme}.png')
                                    raise
                    print('PASS',width,language,'reader geometry so far:',observations,'observations;',math,'formula checks;',maximum,'max CSS px delta',flush=True)
                    for page in pages:page.context.close()
            browser.close()
        print('PASS: actual reader route; comparison counts',counts,'object observations',observations,
              'formula checks',math,'maximum CSS pixel geometry delta',maximum)
    finally:
        server.shutdown();server.server_close()


if __name__=='__main__':
    main()
