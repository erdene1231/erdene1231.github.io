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
    p.goto(base+'/graph-studio.html?studio=graph',wait_until='domcontentloaded')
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

def data_graph():
    item=dict(label=r'Term $t_i$',value=4,color='#3578ad',labelSize=18.5,valueSize=23,valueText=r'$2^2$')
    other=dict(label=r'$\frac{1}{1+\frac{1}{1+\frac{1}{n}}}$',value=2,color='#1e8490')
    return dict(type='diagram',kind='graph',shapesOnly=True,nodes=[dict(id='1',label='1')],edges=[],shapes=[
        dict(type='table',x=2,y=2,w=38,h=32,rows=[[r'Cell $\frac{a}{b}$','covered'],[r'$\frac{longvariable+other}{denominator}$','12']],merges=[[0,0,1,2]],cellFontSizes={'0,0':22,'1,1':26}),
        dict(type='pie',x=2,y=44,w=46,h=48,series=[item,other]),
        dict(type='bar',x=51,y=44,w=46,h=48,series=[{**item,'value':-4},other])])

def check_data(host):
    expect(host.locator('.graph-math-label[data-math-ready=true]')).to_have_count(8,timeout=30000)
    def shape(kind):return host.locator('[data-shape-type='+kind+']')
    table=shape('table')
    expect(table.locator('[data-cell]')).to_have_count(3)
    expect(table.locator('[data-cell-text="0,0"]')).to_have_attribute('aria-label',r'Cell $\frac{a}{b}$')
    expect(table.locator('[data-cell-text="1,1"]')).to_have_text('12')
    # Small/narrow cells must retain the complete source, including the final $;
    # fitting is computed from actual TeX glyphs, not TeX command characters.
    auto=table.locator('[data-cell-text="1,0"]')
    expect(auto).to_have_attribute('aria-label',r'$\frac{longvariable+other}{denominator}$')
    assert auto.evaluate("""e=>{const box=e.parentNode.firstElementChild.getBoundingClientRect(),v=e.getBoundingClientRect();return v.width>0&&v.width<=box.width+.5&&v.height<=box.height+.5}""")
    font=lambda e:e.evaluate('e=>parseFloat(getComputedStyle(e).fontSize)')
    k=font(table.locator('[data-cell-text="0,0"]'))/22
    assert abs(font(table.locator('[data-cell-text="1,1"]'))-26*k)<.02
    for kind in ('pie','bar'):
        c=shape(kind)
        lab,val=c.locator('[data-series-label="0"]'),c.locator('[data-series-value="0"]')
        expect(lab).to_have_attribute('aria-label','Term $t_i$');expect(val).to_have_attribute('aria-label',r'$2^2$')
        expect(c.locator('[data-series-value="1"]')).to_have_text('2')
        assert abs(font(lab)-18.5*k)<.02 and abs(font(val)-23*k)<.02,(kind,k,font(lab),font(val))
        # Legends obey left and right anchors; fixed font size and numbers drive different concerns.
        expect(c.locator(('[data-sector="0"]' if kind=='pie' else '[data-bar="0"]')+' > title')).to_have_text('Term $t_i$: '+('4' if kind=='pie' else '-4')+' ($2^2$)')
        if kind=='pie':
            boxes=c.evaluate("""e=>[...e.querySelectorAll('[data-series-label="1"],[data-series-value="1"]')].map(n=>[n.getBoundingClientRect().left,n.getBoundingClientRect().right])""")
            assert boxes[0][1] <= boxes[1][0]+.8, boxes
    assert not host.locator('.graph-math-label a,.graph-math-label script,.graph-math-label foreignObject').count()

def examine_data(p,base):
    p.goto(base+'/graph-studio.html?studio=graph',wait_until='domcontentloaded')
    for board in (False,True):
        g=data_graph()
        if board:g['artboard']=dict(width=600,height=320)
        p.locator('#gs-file').set_input_files(dict(name='shapes.json',mimeType='application/json',buffer=json.dumps(g).encode()))
        check_data(p.locator('.gs-canvas'))
    p.goto(base+'/test-text-reader.html')
    p.evaluate("""async g=>{
      const {renderExtendedBlock}=await import('./tutorial-block-renderer.js');
      for(const board of [false,true]){
        const host=document.createElement('section');host.id=board?'art':'fluid';document.body.append(host);
        if(board)g.artboard={width:600,height:320};renderExtendedBlock(g,host,'en',{draftPreview:true});
      }
    }""",data_graph())
    for mode in ('fluid','art'):check_data(p.locator('#'+mode))

    # Public native array/DP → independent Studio retains math and every
    # original size. Never offer a copy that hides separate text/size runs.
    converted=p.evaluate(r"""async ()=>{
      const {appendTutorialGraphAction}=await import('./tutorial-graph-studio.js');
      const {graphWorkspaceScope}=await import('./graph-local-workspace.js');
      const block={type:'diagram',kind:'dp',rows:[['$a_i$','$a_i$'],['one','two']],gridPresentation:{
        merges:[{row:0,col:0,rowSpan:1,colSpan:2}],fontSizes:[{row:0,col:0,size:21},{row:0,col:1,size:21},{row:1,col:1,size:28}]}};
      window.open=()=>null;
      const host=document.createElement('section');document.body.append(host);
      appendTutorialGraphAction(host,block,'en');host.querySelector('button').click();
      const saved=JSON.parse(localStorage.getItem(graphWorkspaceScope(host.querySelector('a').href).key)).shapes[0];
      const blocked=[b=>b.gridPresentation.fontSizes[1].size=27,b=>b.gridPresentation.fontSizes.shift(),b=>b.rows[0][1]='B',
        b=>b.rows[1][0]='\\(x\\)',b=>b.rows[1][0]='$n',b=>b.highlights=['0:0'],b=>b.segmentTree={}];
      for(const change of blocked){
        const b=structuredClone(block),box=document.createElement('div');change(b);appendTutorialGraphAction(box,b,'en');
        if(box.querySelector('button'))throw Error('Lossy conversion offered: '+JSON.stringify(b));
      }
      return saved;
    }""")
    assert converted['cellFontSizes']=={'0,0':21,'0,1':21,'1,1':28} and converted['merges']==[[0,0,1,2]] and converted['rows'][0]==['$a_i$','$a_i$']
def main():
    srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=ROOT))
    threading.Thread(target=srv.serve_forever,daemon=True).start()
    try:
        with sync_playwright() as pw:
            b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'),args=['--no-sandbox','--disable-dev-shm-usage'])
            p=b.new_page(viewport={'width':1280,'height':880});errs=[];p.on('pageerror',lambda e:errs.append(str(e)))
            base='http://127.0.0.1:'+str(srv.server_port)
            p.route('**/*',lambda r:r.continue_() if r.request.url.startswith(base) else r.abort())
            examine(p,base);examine_data(p,base);assert not errs,errs;b.close()
        print('PASS: graph, table, pie and bar typography, auto-fit and legend anchors; both Studio modes and both reader modes render real TeX; fallbacks and layer/drag metadata preserved.')
    finally:srv.shutdown();srv.server_close()
if __name__=='__main__':main()
