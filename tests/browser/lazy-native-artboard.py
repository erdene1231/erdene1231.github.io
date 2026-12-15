"""Exact four handbook figures through the native reader and Graph Studio.

Optional LAZY_ARTBOARD_CANDIDATE points at an offline candidate of the complete
current lesson. By default generate all four graphs from the narrow fixture.
"""
import functools
import http.server
import json
import math
import os
from pathlib import Path
import sys
import threading
from playwright.sync_api import expect, sync_playwright
from graph_workbench_controls import advanced, inspector, board

ROOT=Path(__file__).resolve().parents[2]
sys.path.insert(0,str(ROOT/'tools'))
from lazy_native_graph_delta import native_graph

KINDS=('query','initial','update','propagation')
SDK="""export function createClient(){return {
 auth:{getSession:async()=>({data:{session:null}}),onAuthStateChange:()=>{}},
 rpc:async name=>({data:name==='get_tutorials'?window.auditRows:
  name==='get_catalog'?{problems:[],knownIds:[]}:name==='is_admin'?false:[]})
};}"""


def fixture():
    if path:=os.getenv('LAZY_ARTBOARD_CANDIDATE'):
        row=json.loads(Path(path).read_text())
        return {'body':row.get('body',row),'revision':row.get('revision',11)}
    graphs=[native_graph(k) for k in KINDS]
    body={
        'id':'lazy-segment-tree','title':'Хойшлуулсан шинэчлэлт','summary':'Модны төлөв.',
        'category':'Өгөгдлийн бүтэц','level':'Ахисан','levelKey':'advanced','order':24,
        'sections':[{'key':'lazy','title':'Хойшлуулсан шинэчлэлт','blocks':graphs}],
        'translations':{'en':{'title':'Lazy propagation','summary':'Tree states.',
            'sections':[{'key':'lazy','title':'Lazy propagation','blocks':graphs}]}}
    }
    return {'body':body,'revision':11}


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*_): pass


def audit_reader(page,base,lang):
    page.goto(base+'/#tutorial/lazy-segment-tree',wait_until='domcontentloaded')
    figs=page.locator('#tutorial-content .tutorial-artboard')
    expect(figs).to_have_count(4)
    expect(page.locator('#tutorial-content')).to_have_attribute('lang',lang)
    expect(page.locator('#tutorial-content .segment-tree-figure')).to_have_count(0)
    for width in (1320,390):
        page.set_viewport_size({'width':width,'height':930})
        for theme in ('light','dark'):
            page.evaluate('(v)=>document.documentElement.dataset.theme=v',theme)
            for i,kind in enumerate(KINDS):
                fig=figs.nth(i)
                svg=fig.locator(':scope > svg[role=img]')
                expect(fig.locator('button,figcaption,.stf-hint,.stf-details')).to_have_count(0)
                expect(svg.locator('g[data-node-id] circle')).to_have_count(15)
                expect(svg.locator('g[data-node-id] rect')).to_have_count(16)
                expect(svg.locator('g[data-graph-edge]')).to_have_count(30)
                expect(svg.locator('.artboard-arrow[fill=none]')).to_have_count([9,0,9,5][i])
                expect(svg.locator('.graph-shape[data-shape-type=brace]')).to_have_count(0 if kind=='initial' else 1)
                expect(svg.locator('.graph-shape text[font-style=italic]')).to_have_count(0 if kind=='initial' else 2)
                expect(svg.locator('.graph-shape[data-shape-type=rect]')).to_have_count(1 if kind=='propagation' else 0)
                expect(svg.locator('[data-node-id="1"] text')).to_have_text(['72','72/0','90/0','90/0'][i])
                expect(svg.locator('[data-node-id="21"] text')).to_have_text('7' if i<2 else '9')
                expect(svg.locator('desc')).to_contain_text('21: '+('7' if i<2 else '9'))
                result=svg.evaluate("""s=>{
                  const b=s.getBoundingClientRect(),a=[...s.querySelectorAll('g[data-node-id] rect')].map(n=>n.getBoundingClientRect());
                  const fills=[...s.querySelectorAll('.artboard-node-body')].map(n=>getComputedStyle(n).fill);
                  return {ratio:b.width/b.height,aspect:a[0].width/a[0].height, gap:Math.max(...a.slice(1).map((r,i)=>Math.abs(r.left-a[i].right))),
                    paper:getComputedStyle(s).backgroundColor,gray:fills.filter(f=>f==='rgb(189, 189, 189)').length};}""")
                assert abs(result['ratio']-989/(527 if kind=='initial' else 571))<.005,result
                assert abs(result['aspect']-1)<.01,result
                assert result['gap']<.05,result
                assert result['gray']==[4,0,4,2][i]
                assert result['paper']==('rgb(255, 255, 255)' if theme=='light' else 'rgb(26, 32, 38)')
                assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
                if out:=os.getenv('ARTBOARD_SCREENSHOTS'):
                    dest=Path(out);dest.mkdir(parents=True,exist_ok=True)
                    svg.screenshot(path=dest/f'lazy-native-{kind}-{lang}-{width}-{theme}.png',animations='disabled')


def edit_number(scope,label,value):
    control=scope.get_by_label(label,exact=True)
    control.fill(str(value));control.press('Tab')


def audit_studio(page,base):
    page.goto(base+'/graph-studio.html?studio=graph',wait_until='domcontentloaded')
    expected=native_graph('update')
    page.locator('#gs-file').set_input_files({'name':'book-figure.json','mimeType':'application/json','buffer':json.dumps(expected).encode()})
    scope=page.locator('.gs-workspace')
    canvas=scope.locator('.gs-canvas')
    expect(canvas.locator('[data-node]')).to_have_count(31)
    expect(canvas.locator('[data-edge]')).to_have_count(30)
    expect(canvas.locator('[data-shape-type=brace]')).to_have_count(1)
    expect(canvas.locator('[data-shape-type=text] text[font-style=italic]')).to_have_count(2)
    expect(canvas.locator('[data-node="21"] rect.gs-artboard-node')).to_be_visible()
    expect(canvas.locator('[data-node="1"] circle.gs-artboard-node')).to_be_visible()
    inspector(scope)
    picker=scope.get_by_label('Засах элемент',exact=True)
    picker.select_option('n0')
    current=float(canvas.locator('[data-node="1"] circle').get_attribute('r'))
    advanced(scope,'node')
    edit_number(scope,'Оройн хэмжээ (px)',64)
    after=float(canvas.locator('[data-node="1"] circle').get_attribute('r'))
    assert math.isclose(after/current,64/87,rel_tol=.0001)
    scope.get_by_label('Оройн дүрс',exact=True).select_option('square')
    expect(canvas.locator('[data-node="1"] rect.gs-artboard-node')).to_have_count(1)
    scope.get_by_role('button',name='Буцаах',exact=True).click()
    expect(canvas.locator('[data-node="1"] circle.gs-artboard-node')).to_have_count(1)
    scope.get_by_role('button',name='Буцаах',exact=True).click()
    picker.select_option('e0')
    advanced(scope,'edge')
    scope.get_by_label('Сумны үзүүр',exact=True).select_option('solid')
    arrow=canvas.locator('[data-edge="0"] [data-arrow-end]')
    expect(arrow).to_have_attribute('fill','#ed130e')
    scope.get_by_role('button',name='Буцаах',exact=True).click()
    expect(arrow).to_have_attribute('fill','none')
    picker.select_option('s0')
    advanced(scope,'shape')
    edit_number(scope,'Хаалтын гүн (px)',12)
    scope.get_by_role('button',name='Буцаах',exact=True).click()
    board(scope)
    height=scope.locator('[data-canvas-height-input]')
    assert math.isclose(float(height.input_value()),100*571/989)
    before=canvas.locator('[data-node="1"] circle').get_attribute('r')
    edit_number(scope,'Самбарын өндөр (нэгж)',100)
    assert abs(canvas.locator('.gs-artboard-paper').evaluate('(e)=>e.width.baseVal.value/e.height.baseVal.value')-1)<.01
    assert canvas.locator('[data-node="1"] circle').get_attribute('r')==before
    assert scope.get_by_label('Самбарын өргөн (px)',exact=True).count()==0
    scope.get_by_role('button',name='Буцаах',exact=True).click()
    with page.expect_download() as event:
        page.locator('#gs-file-menu-toggle').click()
        page.get_by_role('button',name='JSON татах',exact=True).click()
    assert json.loads(Path(event.value.path()).read_text())==expected
    page.reload()
    expect(canvas.locator('[data-node]')).to_have_count(31)
    expect(canvas.locator('[data-shape-type=brace]')).to_have_count(1)



def audit_tutorial_author(page,base):
    page.route('**/app.js?v=*',lambda r:r.fulfill(content_type='text/javascript',body=''))
    page.goto(base+'/',wait_until='domcontentloaded')
    page.evaluate(r'''async graph=>{
      const {mountBlockEditor}=await import('/tutorial-block-editor.js');
      const {renderExtendedBlock}=await import('/tutorial-block-renderer.js');
      window.sections=[{key:'lazy',title:'Native graph draft',blocks:[{...graph,key:'diagram',retained:'opaque'}]}];
      const root=document.createElement('div'),preview=document.createElement('article');preview.id='artboard-test-preview';
      document.body.replaceChildren(root,preview);
      const draw=()=>{preview.replaceChildren();renderExtendedBlock(sections[0].blocks[0],preview,'mn');};
      const edition=mountBlockEditor(root,sections,{changed:draw,locked:()=>false});draw();
    }''',native_graph('update'))
    page.locator('[data-open-graph-studio]').click()
    dialog=page.locator('dialog.gs-dialog')
    inspector(dialog)
    picker=dialog.get_by_label('Засах элемент',exact=True)
    picker.select_option('n0')
    advanced(dialog,'node')
    edit_number(dialog,'Оройн хэмжээ (px)',90)
    dialog.get_by_role('button',name='Хэрэглэх',exact=True).click()
    expect(dialog).to_have_count(0)
    preview=page.locator('#artboard-test-preview')
    expect(preview.locator('[data-node-id="1"] circle')).to_have_attribute('r','45')
    assert page.evaluate("sections[0].blocks[0].artboard.width===989 && sections[0].blocks[0].key==='diagram' && sections[0].blocks[0].retained==='opaque'")
    expect(preview.locator('.artboard-arrow')).to_have_count(9)
    page.get_by_role('button',name='↶ Undo',exact=True).click()
    expect(preview.locator('[data-node-id="1"] circle')).to_have_attribute('r','43.5')

def main():
    server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=ROOT))
    threading.Thread(target=server.serve_forever,daemon=True).start()
    base=f'http://127.0.0.1:{server.server_port}'; data=fixture()
    try:
        with sync_playwright() as pw:
            b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'),args=['--no-sandbox','--disable-gpu'])
            for lang in ('mn','en'):
                page=b.new_page(viewport={'width':1320,'height':930},accept_downloads=True)
                errors=[]; page.on('pageerror',lambda e:errors.append(e.stack or str(e)))
                def route(r):
                    if '@supabase/supabase-js' in r.request.url:r.fulfill(content_type='text/javascript',body=SDK)
                    elif r.request.url.startswith(base):r.continue_()
                    else:r.abort()
                page.route('**/*',route)
                page.add_init_script(f"window.auditRows={json.dumps([data],ensure_ascii=False)};localStorage.setItem('erdene:site-language','{lang}');localStorage.setItem('erdene:tutorial-language','{lang}');")
                audit_reader(page,base,lang)
                if lang=='mn':
                    audit_studio(page,base)
                    audit_tutorial_author(page,base)
                assert not errors,errors
                page.close()
            b.close()
        print('PASS: four exact static Graph Studio figures through public reader + editable Studio, mobile/desktop, bilingual, light/dark.')
    finally:
        server.shutdown();server.server_close()

if __name__=='__main__':main()
