"""End-to-end edit, persistence and reading of graph-edge Bézier points.

Run: CHROMIUM_PATH=/path/to/chromium python tests/browser/graph-edge-curve-points.py
"""
import functools
import http.server
import json
import math
import os
from pathlib import Path
import threading
from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[2]
KEY = 'erdene.graph-studio.v2'
STYLE = dict(direction='both', arrowhead='open', arrowSize=13, width=3, color='#8a31b9',
             label='weight = 8', labelSize=17, labelDx=12, labelDy=-18)
DOC = dict(type='diagram', kind='graph', nodes=[
    dict(id='a',label='A',x=12,y=28),dict(id='b',label='B',x=82,y=36),
    dict(id='c',label='C',x=62,y=72)],
    edges=[['a','b'],['b','c'],['c','b'],['c','c']],edgeStyles=[STYLE])


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


def run(browser, base, board):
    mac=os.getenv('GRAPH_TEST_MAC')=='1'
    primary,secondary=('Alt','Meta') if mac else ('Control','Alt')
    page=browser.new_page(viewport={'width':1360,'height':950})
    if mac:
        page.add_init_script("Object.defineProperty(Navigator.prototype,'platform',{get:()=> 'MacIntel'}); Object.defineProperty(Navigator.prototype,'userAgentData',{get:()=>({platform:'macOS'})});")
    errors=[]
    page.on('pageerror',lambda err:errors.append(str(err)))
    page.route('**/*',lambda route:route.continue_() if route.request.url.startswith(base+'/') else route.abort())
    fixture={**DOC,**({'artboard':{'width':640,'height':480,'heightUnits':160}} if board else {})}
    page.goto(base+'/graph-studio.html?studio=graph',wait_until='domcontentloaded')
    page.locator('#gs-file').set_input_files(dict(name='edge.json',mimeType='application/json',buffer=json.dumps(fixture).encode()))
    work=page.locator('.gs-workspace')
    canvas=work.locator('.gs-canvas')
    expect(canvas.locator('[data-node="a"]')).to_have_count(1)
    canvas.scroll_into_view_if_needed()
    if board:
        canvas.press('0')
    def data():
        return page.evaluate('key=>JSON.parse(localStorage.getItem(key))',KEY)
    def shape(index):
        return canvas.locator(f'[data-edge="{index}"] .gs-edge-hit')
    def sample(index,fracs):
        return shape(index).evaluate('''(el, ts)=>ts.map(t=>{
          const p=el.getPointAtLength(t*el.getTotalLength()).matrixTransform(el.getScreenCTM());return [p.x,p.y]
        })''',fracs)
    def pointer_point(i,part):
        selector=f'.gs-canvas [data-edge-anchor="{i}"][data-edge-part="{part}"]'
        # Fetch the replacement marker and read its position in one browser task.
        point=page.wait_for_function('''sel=>{
          const b=document.querySelector(sel)?.getBoundingClientRect();
          return b&&b.width&&b.height?[b.x+b.width/2,b.y+b.height/2]:null;
        }''',arg=selector).json_value()
        return tuple(point)
    def near(a,b,tol=.65):
        assert math.dist(a,b)<tol,(a,b,tol)
    def insert(i,fraction):
        target=work.locator('[data-edge-add-point]')
        target.click()
        page.mouse.click(*sample(i,[fraction])[0])
    def drag(i,part,delta,alt=False,paired=False):
        x,y=pointer_point(i,part)
        page.mouse.move(x,y)
        if alt or paired:page.keyboard.down(secondary if alt else primary)
        page.mouse.down()
        page.mouse.move(x+delta[0],y+delta[1],steps=7)
        page.mouse.up()
        if alt or paired:page.keyboard.up(secondary if alt else primary)
    def vector(center,tip):
        return (tip[0]-center[0],tip[1]-center[1])
    def diff(v,w):
        return math.atan2(v[0]*w[1]-v[1]*w[0],v[0]*w[0]+v[1]*w[1])
    def handles():
        o=pointer_point(0,'anchor')
        return [vector(o,pointer_point(0,k)) for k in ('in','out')]
    def pick(i):
        work.locator('select:has(option[value="e0"])').select_option('e'+str(i))
    # Shape-preserving split on a normal edge, a routed parallel edge and a self-loop.
    # Undo back to the original each time rather than leaving overlapping test decorations.
    marks=[j/20 for j in range(21)]
    for index,fraction in [(1,.38),(3,.43),(0,.34)]:
        pick(index)
        before=sample(index,marks);hit=sample(index,[fraction])[0]
        insert(index,fraction)
        expect(canvas.locator('[data-edge-anchor="0"][data-edge-part="anchor"]')).to_have_count(1)
        after=sample(index,marks)
        for a,b in zip(before,after):near(a,b,.7)
        near(pointer_point(0,'anchor'),hit,1.8)
        if index:
            canvas.press(primary+'+z')
            assert not any('curve' in style for style in data().get('edgeStyles',[]))
            for a,b in zip(before,sample(index,marks)):near(a,b)
    assert data()['edges']==DOC['edges'] and data()['nodes']==DOC['nodes']
    assert {k:v for k,v in data()['edgeStyles'][0].items() if k!='curve'}==STYLE

    # Alt-click a point to collapse its two controls; the point, endpoints
    # and edge styling stay put. Restoring handles participates in history.
    anchor=canvas.locator('[data-edge-anchor="0"][data-edge-part="anchor"]')
    before=data()['edgeStyles'][0]['curve']
    anchor.click(modifiers=[secondary])
    corner=data()['edgeStyles'][0]['curve']
    def position(p):
        return (p['t'],p['x'],p['y'])
    assert len(corner['points'])==1 and position(before['points'][0])==position(corner['points'][0])
    assert all(corner['points'][0][key]==0 for key in ('ix','iy','ox','oy'))
    expect(canvas.locator('[data-edge-part="in"],[data-edge-part="out"]')).to_have_count(0)
    work.locator('[data-edge-handles]').click()
    expect(canvas.locator('[data-edge-part="in"],[data-edge-part="out"]')).to_have_count(2)
    restored=data()['edgeStyles'][0]['curve']
    assert position(restored['points'][0])==position(corner['points'][0])
    canvas.press(primary+'+z');assert data()['edgeStyles'][0]['curve']==corner
    canvas.press(primary+'+Shift+z');assert data()['edgeStyles'][0]['curve']==restored
    pick(0);anchor.click()
    # Break symmetry with Alt; the next ordinary drag must preserve *that*
    # arbitrary angle and the existing opposite length, not snap back to 180°.
    a0,b0=handles()
    drag(0,'out',(10,32),alt=True)
    a1,b1=handles()
    near(a1,a0,.1)
    assert abs(diff(b0,b1))>.08
    drag(0,'in',(19,-24))
    a2,b2=handles()
    assert abs(diff(a1,a2))>.08
    assert abs(math.remainder(diff(a1,b1)-diff(a2,b2),2*math.pi))<.01
    assert abs(math.hypot(*b2)-math.hypot(*b1))<.2
    current_curve=data()['edgeStyles'][0]['curve']
    length=math.hypot(*b2)
    drag(0,'out',tuple(14*x/length for x in b2),paired=True)
    a3,b3=handles()
    for next_,prev in [(a3,a2),(b3,b2)]:assert abs(math.hypot(*next_)-math.hypot(*prev)-14)<1.5
    canvas.press(primary+'+z')
    assert data()['edgeStyles'][0]['curve']==current_curve
    pick(0);anchor.click()
    # Moving an anchor moves both handles as vectors, in zoomed artboard/screen coordinates.
    old=pointer_point(0,'anchor')
    drag(0,'anchor',(11,16))
    new=pointer_point(0,'anchor')
    near(vector(old,new),(11,16),1.75)
    for a,b in zip(handles(),(a2,b2)):near(a,b,.5)
    # Escape cancels a live handle drag (no draft/history mutation).
    checkpoint=data()
    x,y=pointer_point(0,'out')
    page.mouse.move(x,y);page.mouse.down()
    page.mouse.move(x-15,y+25,steps=4)
    page.keyboard.press('Escape');page.mouse.up()
    assert data()==checkpoint
    for a,b in zip(handles(),(a2,b2)):near(a,b,.5)
    # A second click inserts into the edited segment without changing its outline.
    before=sample(0,marks)
    insert(0,.77)
    expect(canvas.locator('[data-edge-part="anchor"]')).to_have_count(2)
    for a,b in zip(before,sample(0,marks)):near(a,b,.7)
    saved=data()
    assert len(saved['edgeStyles'][0]['curve']['points'])==2
    with page.expect_download() as download:
        page.locator('#gs-file-menu-toggle').click()
        page.locator('#gs-export').click()
    exported=json.loads(Path(download.value.path()).read_text())
    assert exported['edgeStyles'][0]==saved['edgeStyles'][0]

    # Real JSON import. Render again in a new Studio instance, without any
    # transient selection, and compare the effective SVG after the same camera reset.
    local_d=shape(0).get_attribute('d')
    page.locator('#gs-file').set_input_files(dict(name='curve-roundtrip.json',mimeType='application/json',buffer=json.dumps(exported).encode()))
    expect(shape(0)).to_have_attribute('d',local_d)
    pick(0)
    page.mouse.click(*pointer_point(1,'anchor'))
    work.locator('[data-edge-remove-point]').click()
    assert len(data()['edgeStyles'][0]['curve']['points'])==1
    canvas.press(primary+'+z')
    assert data()['edgeStyles'][0]==saved['edgeStyles'][0]
    canvas.press(primary+'+Shift+z')
    assert len(data()['edgeStyles'][0]['curve']['points'])==1
    pick(0)
    page.mouse.click(*pointer_point(0,'anchor'))
    work.locator('[data-edge-remove-point]').click()
    assert 'curve' not in data()['edgeStyles'][0]
    assert data()['edges']==DOC['edges']

    # Double-click shortcut and endpoint attachment: dragging the underlying
    # vertex follows its port without detaching the edited edge from topology.
    canvas.press('Escape')
    expect(work.locator('[data-edge-add-point]')).to_have_count(0)
    click=sample(0,[.31])[0]
    page.mouse.dblclick(*click)
    expect(canvas.locator('[data-edge-part="anchor"]')).to_have_count(1)
    edited=data()['edgeStyles'][0]['curve']
    tips=sample(0,[0,1])
    node=canvas.locator('[data-node="a"]').evaluate('''el=>{
      const p=new DOMPoint(0,0).matrixTransform(el.getScreenCTM());return [p.x,p.y]
    }''')
    x,y=node;page.mouse.move(x,y);page.mouse.down()
    page.mouse.move(x+19,y+16,steps=5);page.mouse.up()
    assert data()['edgeStyles'][0]['curve']==edited and data()['edges']==DOC['edges']
    moved=sample(0,[0,1])
    near(vector(tips[0],moved[0]),(19,16),5)
    near(tips[1],moved[1],4)
    # A graph object must allow drilling straight to its edge with double-click,
    # rather than requiring a first selection through the properties inspector.
    members=[['node','a'],['node','b'],['edge',0]]
    grouped={**fixture,'groups':[{'kind':'graph','name':'two vertices','members':members}]}
    page.locator('#gs-file').set_input_files(dict(name='grouped.json',mimeType='application/json',buffer=json.dumps(grouped).encode()))
    if board:canvas.press('0')
    page.mouse.dblclick(*sample(0,[.38])[0])
    expect(canvas.locator('[data-edge-part="anchor"]')).to_have_count(1,timeout=2000)
    assert data()['groups']==grouped['groups']
    # Verify the actual reader plus private library normalization preserve
    # anchor geometry. Reader never shows editing handles.
    page.add_style_tag(url=base+'/tutorial-blocks.css')
    page.evaluate('''async doc=>{
      const {splitGraphForLibrary,restoreTutorialGraph}=await import('/graph-format.js');
      const {renderExtendedBlock}=await import('/tutorial-block-renderer.js');
      const {document:stored,tutorialFields}=splitGraphForLibrary(doc);
      const result=restoreTutorialGraph(stored,tutorialFields);
      const root=document.createElement('article');root.id='curve-reader';document.body.replaceChildren(root);
      renderExtendedBlock(result,root,'en');
      if(JSON.stringify(result.edgeStyles[0].curve)!==JSON.stringify(doc.edgeStyles[0].curve))
        throw Error('Edge geometry lost on library round-trip');
    }''',exported)
    reader=page.locator('#curve-reader')
    expect(reader.locator('[data-edge-part]')).to_have_count(0)
    if board:
        expect(reader.locator('[data-graph-edge="0"] .artboard-edge')).to_have_attribute('d',local_d)
        expect(reader.locator('[data-graph-edge="0"] [data-arrow-end]')).to_have_count(2)
    else:
        # In the responsive renderer ordinary edges are usually <line>s. A
        # custom edge must instead paint a visible multi-cubic <path> after layout.
        page.wait_for_function("""()=>[...document.querySelectorAll('#curve-reader svg path')].some(p=>
          /C[^C]*C[^C]*C/.test(p.getAttribute('d')||'')&&p.getTotalLength()>10)""")
        expect(reader.get_by_text('weight = 8',exact=True)).to_be_visible()
    assert not errors,errors
    page.close()


def touch_run(browser,base,board=False):
    page=browser.new_page(viewport={'width':390,'height':844},has_touch=True,is_mobile=True)
    page.route('**/*',lambda r:r.continue_() if r.request.url.startswith(base+'/') else r.abort())
    page.goto(base+'/graph-studio.html?studio=graph',wait_until='domcontentloaded')
    fixture={**DOC,**({'artboard':{'width':400,'height':400,'heightUnits':100}} if board else {})}
    page.locator('#gs-file').set_input_files(dict(name='edge.json',mimeType='application/json',buffer=json.dumps(fixture).encode()))
    work=page.locator('.gs-workspace');canvas=work.locator('.gs-canvas')
    def tap_edge(fraction,scroll=True):
        el=canvas.locator('[data-edge="0"] .gs-edge-hit')
        if scroll:canvas.scroll_into_view_if_needed()
        point=el.evaluate('''(el,t)=>{const p=el.getPointAtLength(el.getTotalLength()*t).matrixTransform(el.getScreenCTM());
          return [p.x,p.y]}''',fraction)
        assert 0<=point[0]<390 and 0<=point[1]<844,point
        page.touchscreen.tap(*point)
    tap_edge(.31)
    add=work.locator('[data-edge-add-point]');expect(add).to_be_visible()
    # The inspector is below the phone viewport. The explicit placement
    # action must bring the canvas onscreen without help from this test.
    add.tap();tap_edge(.33,scroll=False)
    anchor=canvas.locator('[data-edge-part="anchor"]');expect(anchor).to_have_count(1)
    grip=canvas.locator('[data-edge-part="out"]')
    grip.scroll_into_view_if_needed();box=grip.bounding_box()
    x,y=box['x']+box['width']/2,box['y']+box['height']/2
    session=page.context.new_cdp_session(page)
    read=lambda:page.evaluate('k=>JSON.parse(localStorage.getItem(k)).edgeStyles[0].curve',KEY)
    old=read()
    for typ,pos in [('touchStart',(x,y)),('touchMove',(x+9,y+19)),('touchEnd',None)]:
        session.send('Input.dispatchTouchEvent',{'type':typ,'touchPoints':[{'x':pos[0],'y':pos[1],'id':1}] if pos else []})
    new=read()
    assert old!=new
    handles=work.locator('[data-edge-handles]')
    handles.tap()
    expect(anchor).to_have_count(1)
    expect(grip).to_have_count(0)
    corner=read()['points'][0]
    assert (corner['x'],corner['y'],corner['t'])==tuple(new['points'][0][k] for k in ('x','y','t'))
    handles.tap()
    expect(grip).to_have_count(1)
    work.locator('[data-edge-remove-point]').tap()
    expect(anchor).to_have_count(0,timeout=1250)
    assert read() is None
    page.close()


if __name__=='__main__':
    server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=ROOT))
    threading.Thread(target=server.serve_forever,daemon=True).start()
    try:
        with sync_playwright() as pw:
            browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'),args=['--no-sandbox','--disable-dev-shm-usage','--disable-gpu'])
            for fixed in (False, True):
                run(browser,'http://127.0.0.1:'+str(server.server_port),fixed)
            for fixed in (False, True):
                touch_run(browser,'http://127.0.0.1:'+str(server.server_port),fixed)
            browser.close()
        print('Edge handles, modifier gestures, legacy routes, history, JSON/library and readers verified.')
    finally:
        server.shutdown()
