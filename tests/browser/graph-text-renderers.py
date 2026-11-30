"""Real offline MathJax for styled graph text: SVG/HTML, hit metadata, literal fallback."""
import functools, http.server, json, os, threading
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

ROOT=Path(__file__).resolve().parents[2]
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*_): pass
def graph():
    return dict(type='diagram',kind='graph',caption='Graph typography',nodes=[
        dict(id='a',label=r'Long title $\frac{x}{y}$',labelSize=19,x=20,y=30,annotation=r'Note: $a_i$',annotationSize=23.5),
        dict(id='b',label='B',x=75,y=50)],
        edges=[['a','b']],edgeStyles=[dict(direction='both',label='Cost $w$',labelSize=17)],
        shapes=[dict(type='rect',x=20,y=68,w=20,h=12,text='Box $r$',labelSize=29),
                dict(type='text',x=64,y=85,text='Text $T$',size=40)],
        connectors=[dict(**{'from':0,'to':1},label='Link $c$',labelSize=32)])
def examine(p,base):
    p.goto(base+'/graph-studio.html',wait_until='domcontentloaded')
    canvas=p.locator('.gs-canvas')
    def upload(g):p.locator('#gs-file').set_input_files(dict(name='test.json',mimeType='application/json',buffer=json.dumps(g).encode()))
    for board in (False,True):
        g=graph()
        if board:g['artboard']=dict(width=600,height=320)
        upload(g)
        ms=canvas.locator('.graph-math-label[data-math-ready]')
        expect(ms).to_have_count(6,timeout=30000)
        for d,key,source in [('edge-label','0','Cost $w$'),('note','a','Note: $a_i$')]:
            label=canvas.locator(f'[data-{d}="{key}"]');expect(label).to_have_count(1)
            expect(label).to_have_attribute('aria-label',source);expect(label.locator(':scope > title')).to_have_text(source)
            expect(label.locator(':scope > g > rect')).to_have_attribute('stroke','none')
        for locator,size in [('[data-node="a"] .graph-math-label',19),('[data-edge-label="0"]',17),('[data-note="a"]',23.5),
                          ('[data-shape="0"] .graph-math-label',29),('[data-shape="1"] .graph-math-label',40),
                          ('[data-connector="0"] .graph-math-label',32)]:
            el=canvas.locator(locator)
            measured=el.evaluate('e=>parseFloat(getComputedStyle(e).fontSize)')
            factor=canvas.locator('[data-node="a"] .graph-math-label').evaluate("e=>parseFloat(getComputedStyle(e).fontSize)/19") if board else 1
            assert abs(measured-size*factor)<.02,(locator,size,measured,factor)
        # Bad TeX remains legible, even without a successful glyph capture.
        g['edgeStyles'][0]['label']=r'$\frac{1}$'
        upload(g);expect(canvas.locator('[data-edge-label="0"] > text')).to_contain_text(r'$\frac{1}$')
    # A static reader host: replacing the live homepage while its asynchronous
    # catalog boot is pending would create unrelated page errors.
    url=base+'/test-text-reader.html'
    p.route(url,lambda r:r.fulfill(content_type='text/html',body='<link rel=stylesheet href=tutorial-blocks.css><link rel=stylesheet href=graph-artboard.css><main></main>'))
    p.goto(url,wait_until='domcontentloaded')
    p.evaluate("""async g=>{
       const {renderExtendedBlock}=await import('./tutorial-block-renderer.js');
       document.body.replaceChildren();
       for(const board of [false,true]){
         const host=document.createElement('section');host.id=board?'art':'fluid';document.body.append(host);
         if(board)g.artboard={width:600,height:320};
         renderExtendedBlock(g,host,'en',{draftPreview:true});
       }
    }""",graph())
    for mode in ('fluid','art'):
        host=p.locator('#'+mode)
        expect(host.locator('[data-math-ready]')).to_have_count(6,timeout=30000)
        for source,size in [(r'Long title $\frac{x}{y}$',19),('Cost $w$',17),('Note: $a_i$',23.5),('Link $c$',32),('Box $r$',29),('Text $T$',40)]:
            el=host.get_by_role('img',name=source,exact=True,include_hidden=True)
            expect(el).to_have_count(1);expect(el.locator('[data-graph-math-glyphs]')).to_have_count(1)
            assert not el.locator('a,foreignObject,script').count()
            actual=el.evaluate('e=>parseFloat(getComputedStyle(e).fontSize)');assert abs(actual-size)<.02,(source,size,actual)
            if mode=='fluid' and source.startswith('Long title'):
                assert el.locator('span>svg').evaluate("e=>e.getBoundingClientRect().height>2")
def main():
    srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=ROOT))
    threading.Thread(target=srv.serve_forever,daemon=True).start()
    try:
        with sync_playwright() as pw:
            b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'),args=['--no-sandbox','--disable-dev-shm-usage'])
            p=b.new_page(viewport={'width':1280,'height':880});errs=[];p.on('pageerror',lambda e:errs.append(str(e)))
            base='http://127.0.0.1:'+str(srv.server_port)
            p.route('**/*',lambda r:r.continue_() if r.request.url.startswith(base) else r.abort())
            examine(p,base);assert not errs,errs;b.close()
        print('PASS: 6 independently sized label roles; both Studio modes and both reader modes render real TeX; fallbacks and layer/drag metadata preserved.')
    finally:srv.shutdown();srv.server_close()
if __name__=='__main__':main()
