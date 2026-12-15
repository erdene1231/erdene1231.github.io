"""Create, move, hide and renumber mixed connectors through the real editor and both readers."""
import functools
import http.server
import json
import math
import os
import threading
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

ROOT=Path(__file__).resolve().parents[2]
SDK="""export function createClient(){return {
 auth:{getSession:async()=>({data:{session:null}}),onAuthStateChange:()=>{}},
 rpc:async name=>({data:name==='get_tutorials'?window.testTutorials:
 name==='get_catalog'?{problems:[],knownIds:[]}:name==='is_admin'?false:[]})
};}"""
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*_):pass

def fixture():
    return dict(type='diagram',kind='graph',
      nodes=[dict(id='0',label='A',form='rect',size=58,height=42,radius=12,x=20,y=28),
        dict(id='7',label='B',form='circle',size=54,x=65,y=77),
        dict(id='10',label='C',x=90,y=69)],
      edges=[['7','10']],
      shapes=[
        dict(type='bar',x=60,y=12,w=30,h=28,series=[dict(label='Sequence',value=8,color='#255be5')]),
        dict(type='path',points=[dict(x=21,y=60),dict(x=39,y=68),dict(x=22,y=84)],closed=True,fill='#4466bb')
      ])

def save(page):
    with page.expect_download() as d:
        page.locator('#gs-file-menu-toggle').click()
        page.locator('#gs-export').click()
    return json.loads(Path(d.value.path()).read_text())

def visible_keys(work):
    return work.locator('.gs-canvas [data-connector]').evaluate_all("els=>els.map(e=>+e.dataset.connector)")

def edit(page,base):
    g=fixture()
    page.goto(base+'/graph-studio.html?studio=graph',wait_until='domcontentloaded')
    page.locator('#gs-file').set_input_files(dict(name='mixed.json',mimeType='application/json',buffer=json.dumps(g).encode()))
    work=page.locator('.gs-workspace');stage=work.locator('.gs-canvas')
    tool=work.locator('[data-mode-tool=connector]')
    picker=work.locator('.gs-inspector select').first
    tool.click();stage.locator('[data-node="0"]').click()
    expect(stage.locator('[data-node="0"]')).to_have_class('gs-node gs-active')
    # A node-pair is still not allowed to become a decorative link, and
    # keyboard selection remains available without going through the canvas.
    picker.select_option('n2');expect(work.locator('.gs-status')).to_contain_text('+ Edge')
    picker.select_option('s0')
    tool.click();picker.select_option('s1');stage.locator('[data-node="7"]').click()
    tool.click();picker.select_option('s0');picker.select_option('s1')
    g=save(page)
    assert [(c['from'],c['to']) for c in g['connectors']]==[('0',0),(1,'7'),(0,1)]
    assert g['edges']==[['7','10']]
    assert visible_keys(work)==[0,1,2]
    # A path never drifts away from its node during a drag.
    body=stage.locator('[data-connector="1"] .graph-connector-body')
    old=body.get_attribute('d')
    n=stage.locator('[data-node="7"]')
    r=n.bounding_box();x=r['x']+r['width']/2;y=r['y']+r['height']/2
    page.mouse.move(x,y);page.mouse.down();page.mouse.move(x+33,y+7,steps=7);page.mouse.up()
    assert body.get_attribute('d')!=old
    work.get_by_role('button',name='Undo',exact=True).click()
    assert save(page)==g

    work.locator('.gs-board-options').click() if work.locator('.gs-board-options').is_visible() else None
    work.locator('[data-shapes-only]').check()
    assert visible_keys(work)==[2] and save(page)['connectors']==g['connectors']
    opts=picker.locator('option').evaluate_all("elements=>elements.map(e=>e.value)")
    assert 'c0' not in opts and 'c1' not in opts and 'c2' in opts and 'n0' not in opts
    work.locator('[data-shapes-only]').uncheck()
    assert visible_keys(work)==[0,1,2]

    # Delete the vertex at connector 0 and explicitly-selected connector 1
    # in one transaction. Ungrouped connector 2 must stay intact.
    work.locator('.gs-toolbar .gs-toolgroup[data-toolgroup=edit] button').get_by_text('Multi-select',exact=True).click()
    work.locator('input[data-selection-key=n0]').check()
    work.locator('input[data-selection-key=c1]').check()
    work.locator('.gs-inspector .gs-danger').click()
    reduced=save(page)
    assert reduced['connectors']==[g['connectors'][2]]
    assert reduced['edges']==[['1','2']] and [n['id'] for n in reduced['nodes']]==['1','2']
    work.get_by_role('button',name='Undo',exact=True).click()
    assert save(page)==g
    return g

def reader(page,base,g):
    fixed={**g,'artboard':dict(width=960,height=540)}
    body=dict(id='mixed-connectors-proof',title='Mixed connectors',summary='Test',category='Graph',levelKey='advanced',
      level='Advanced',order=1,sections=[dict(key='shape',title='Mixed',blocks=[g,fixed,{**g,'shapesOnly':True},{**fixed,'shapesOnly':True}])])
    page.add_init_script('window.testTutorials='+json.dumps([dict(body=body,revision=1)])+';')
    page.goto(base+'/#tutorial/mixed-connectors-proof',wait_until='domcontentloaded')
    figs=page.locator('#tutorial-content .tutorial-diagram')
    expect(figs).to_have_count(4)
    for width in (1320,390):
        page.set_viewport_size(dict(width=width,height=900))
        for i,fig in enumerate(figs.all()):
            keys=fig.locator('[data-connector]').evaluate_all("els=>els.map(e=>+e.dataset.connector)")
            assert keys==([0,1,2] if i<2 else [2]),(i,width,keys)
            if i>=2:continue
            point=fig.locator('[data-connector="1"] .graph-connector-body')
            radius=point.evaluate("""
              p=>{
                const tip=p.getPointAtLength(p.getTotalLength()).matrixTransform(p.getScreenCTM());
                const figure=p.closest('figure'),n=figure.querySelector('[data-node-id="7"]');
                const rect=n.getBoundingClientRect(),cx=(rect.left+rect.right)/2,cy=(rect.top+rect.bottom)/2;
                const rx=rect.width/2,ry=rect.height/2;
                return Math.hypot((tip.x-cx)/rx,(tip.y-cy)/ry);
              }
            """)
            assert math.isclose(radius,1,abs_tol=.045),(i,width,radius)

def run():
    server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=ROOT))
    threading.Thread(target=server.serve_forever,daemon=True).start()
    base=f'http://127.0.0.1:{server.server_port}'
    try:
        with sync_playwright() as pw:
            b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'),args=['--no-sandbox','--disable-gpu'])
            p=b.new_page(viewport=dict(width=1320,height=900),accept_downloads=True)
            errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
            def route(r):
                if '@supabase/supabase-js' in r.request.url:r.fulfill(content_type='text/javascript',body=SDK)
                elif r.request.url.startswith(base):r.continue_()
                else:r.abort()
            p.route('**/*',route);p.add_init_script("localStorage.setItem('erdene:site-language','en');")
            g=edit(p,base);reader(p,base,g);assert not errors,errors
            b.close()
        print('PASS mixed chart/path/vertex connector creation, movement, hide, multidelete/renumber + Undo; native responsive and fixed readers at 390 and 1320px.')
    finally:server.shutdown();server.server_close()

if __name__=='__main__':run()
