"""Open exact public tutorial drawings as independent local Studio documents."""
import functools
import http.server
import json
import os
from pathlib import Path
import runpy
import threading
from urllib.parse import parse_qs,urlparse
from playwright.sync_api import expect,sync_playwright
from graph_workbench_controls import workspace_popup

ROOT=Path(__file__).resolve().parents[2]
F=runpy.run_path(str(Path(__file__).with_name('graph-artboard-frames.py')))
SDK=F['SDK']
# The same native 31-node composition used for the published handbook lazy tree.
BOOK=runpy.run_path(str(ROOT/'tools/lazy_native_graph_delta.py'))['native_graph']('propagation')
KEY='erdene.graph-studio.v2'
PNG='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jC/QAAAAASUVORK5CYII='
FLAT={'type':'diagram','kind':'tree','key':'original-lesson-block','nodes':[{'id':'a','label':'A','x':15,'y':50},{'id':'b','label':'B','x':85,'y':50}],
      'edges':[['a','b']],'directed':True,'edgeStyles':[{'label':'13'}],'highlights':['a'],'caption':'Weighted tree'}
BOARD={**FLAT,'key':'proportional-lesson-block','kind':'graph','artboard':{'width':800,'height':600,'heightUnits':145,'font':'serif'},
       'shapes':[{'type':'image','x':15,'y':72,'w':10,'h':5,'src':PNG,'lockAspect':True,'alt':'Pixel'}],
       'groups':[{'kind':'graph','name':'Graph object','members':[['node','a'],['node','b'],['edge',0]]}],'caption':'Proportional scene'}
TABLE={'type':'diagram','kind':'dp','rows':[['a','a'],['2','3']],'gridPresentation':{'merges':[{'row':0,'col':0,'rowSpan':1,'colSpan':2}]}}
COLOR={**TABLE,'highlights':['0:0']}
SEG={'type':'diagram','kind':'dp','rows':[['2','3']],'segmentTree':{'version':1,'nodes':['5/0'],'path':[2],'changed':[]}}
DEF={'type':'diagram','kind':'tree','nodes':[{'id':'s','label':'Untouched'}],'edges':[]}

def setup(browser,base,lang,width):
    ctx=browser.new_context(viewport={'width':width,'height':850},has_touch=width<600,is_mobile=width<600)
    def route(r):
        if '@supabase/supabase-js' in r.request.url:r.fulfill(content_type='text/javascript',body=SDK)
        elif r.request.url.startswith(base):r.continue_()
        else:r.abort()
    ctx.route('**/*',route)
    row,_=F['fixture']()
    blocks=[FLAT,BOARD,TABLE,BOOK,COLOR,SEG]
    for body in [row['body'],row['body']['translations']['en']]:body['sections'][0]['blocks']=blocks
    ctx.add_init_script(f"window.testTutorials={json.dumps([row])};localStorage.setItem('erdene:site-language','{lang}');localStorage.setItem('erdene:tutorial-language','{lang}');")
    page=ctx.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    page.goto(base+'/#tutorial/'+row['body']['id'],wait_until='domcontentloaded')
    expected='Graph Studio-д харах' if lang=='mn' else 'View in Graph Studio'
    buttons=page.locator('#tutorial-content').get_by_role('button',name=expected,exact=True)
    expect(buttons).to_have_count(5)
    article=page.locator('#tutorial-content')
    expect(article.locator('.lesson-visual-frame').get_by_role('button',name=expected,exact=True)).to_have_count(5)
    expect(article.locator('.diagram-graph').get_by_role('button',name=expected,exact=True)).to_have_count(0)
    page.evaluate('(args)=>localStorage.setItem(args[0],JSON.stringify(args[1]))',[KEY,DEF])
    assert page.evaluate('Object.keys(localStorage).filter(k=>k.startsWith("erdene.graph-studio.v2.workspace.")).length')==0
    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
    for i,source in enumerate([FLAT,BOARD,TABLE,BOOK,COLOR]):
        if i==1:
            page.evaluate("window.oldOpen=window.open;window.open=()=>null")
            buttons.nth(i).click()
            bar=buttons.nth(i).locator('..');link=bar.get_by_role('link')
            expect(link).to_have_text('Хуулбарыг Graph Studio-д нээх' if lang=='mn' else 'Open the copy in Graph Studio')
            first=link.get_attribute('href');buttons.nth(i).click();assert link.get_attribute('href')==first
            page.evaluate('()=>{window.open=window.oldOpen}')
            with ctx.expect_page() as opened:link.click()
            child=opened.value
            child.wait_for_load_state()
            assert child.url==first,(child.url,first,child.title(),child.locator('body').inner_text()[:160])
            child.locator('.gs-canvas').wait_for(state='visible')
            assert child.evaluate('window.opener===null')
        else:child=workspace_popup(page,buttons.nth(i))
        scope=parse_qs(urlparse(child.url).query)
        assert set(scope)=={'workspace'}
        key=KEY+'.workspace.'+scope['workspace'][0]
        doc=child.evaluate('(k)=>JSON.parse(localStorage[k])',key)
        if i<2:
            reference={k:v for k,v in source.items() if k not in ['key','directed','edgeStyles']}
            reference['edgeStyles']=[{'label':'13','direction':'forward'}]
            assert doc==reference,(doc,reference)
            expect(child.locator('.gs-canvas [data-edge-label="0"] title')).to_have_text('13')
            if i==1:
                expect(child.locator('.gs-canvas [data-shape-type=image]')).to_have_count(1)
            else:
                if lang=='mn':
                    point=child.locator('.gs-canvas [data-node="a"] rect').evaluate('''el=>{
                        const r=el.getBoundingClientRect();
                        for(const [a,b] of [[.5,.25],[.25,.5],[.75,.5],[.5,.75]]) {
                            const x=r.left+a*r.width,y=r.top+b*r.height;
                            if(document.elementFromPoint(x,y)===el)return {x,y};
                        }
                        return null;
                    }''')
                    assert point
                    child.mouse.click(point['x'],point['y'])
                    child.get_by_label('Оройн текст',exact=True).fill('Copy only')
                    assert child.evaluate('(k)=>JSON.parse(localStorage[k]).nodes[0].label',key)=='Copy only'
        elif i==3:
            assert doc==BOOK
            expect(child.locator('.gs-canvas [data-node]')).to_have_count(31)
            assert F['export'](child)==BOOK
        else:
            assert doc['shapes'][0]['rows']==TABLE['rows'] and doc['shapes'][0]['merges']==[[0,0,1,2]]
            expect(child.locator('.gs-canvas [data-shape-type=table] [data-cell]')).to_have_count(3)
            if i==4:
                assert doc['shapes'][0]['cellHighlights']==['0,0']
                expect(child.locator('.gs-canvas [data-cell="0,0"]')).to_have_attribute('data-highlight','')
        assert child.evaluate('(k)=>JSON.parse(localStorage[k])',KEY)==DEF
        child.close()
    assert page.evaluate("window.testTutorials[0].body.sections[0].blocks[0]")==FLAT
    page.evaluate('''()=>{const put=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k.includes('.workspace.'))throw Error();return put.call(this,k,v)}}''')
    buttons.first.click()
    expect(buttons.first.locator('..').get_by_role('status')).to_contain_text('хадгалж чадсангүй' if lang=='mn' else 'Could not save')
    page.emulate_media(media='print')
    expect(buttons.first).to_be_hidden()
    assert not errors,errors
    ctx.close()

def main():
    server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(F['Quiet'],directory=ROOT));threading.Thread(target=server.serve_forever,daemon=True).start()
    try:
        with sync_playwright() as p:
            browser=p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'),args=['--no-sandbox','--disable-gpu'])
            for l,w in [('mn',1320),('en',390)]:setup(browser,'http://127.0.0.1:'+str(server.server_port),l,w)
            browser.close()
        print('PASS public lesson → independent Studio: MN/EN, 1320/390 px, tree/weighted edges, proportional board/image/groups, full handbook drawing, compatible table, mixed/blocked/error/print/guest paths')
    finally:server.shutdown();server.server_close()
if __name__=='__main__':main()
