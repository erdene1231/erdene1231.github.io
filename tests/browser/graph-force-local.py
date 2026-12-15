"""Force layout through the public Graph Studio: local drafts only, real mouse/touch.

Run: CHROMIUM_PATH=/tmp/chromium python3 tests/browser/graph-force-local.py
"""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
import math
import os
from pathlib import Path
from threading import Thread
from playwright.sync_api import expect,sync_playwright
from graph_workbench_controls import layout,inspector

ROOT=Path(__file__).resolve().parents[2]
KEY='erdene.graph-studio.v2'
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*_):pass


def source(height, fixed=True):
    return dict(type='diagram',kind='graph',artboard=dict(width=800,height=480,heightUnits=height,font='sans',fontSize=16),
        nodes=[dict(id='1',label='A',x=15,y=24,**({'fixed':True} if fixed else {})),
               dict(id='2',label='B',x=46,y=24),dict(id='3',label='C',x=77,y=24),dict(id='4',label='Remote',x=76,y=90)],
        edges=[['1','2'],['2','3']],edgeStyles=[dict(label='8',direction='both',color='#2855a4')])


def stored(page):return page.evaluate('key=>JSON.parse(localStorage.getItem(key))',KEY)
def vertex(doc,id):return next(n for n in doc['nodes'] if n['id']==str(id))
def xy(doc,id):return tuple(vertex(doc,id)[k] for k in ('x','y'))


def upload(page,doc):
    page.locator('#gs-file').set_input_files(dict(name='local-force-qa.json',mimeType='application/json',buffer=json.dumps(doc).encode()))
    assert stored(page)==doc


def export(page):
    with page.expect_download() as ev:
        page.locator('#gs-file-menu-toggle').click();page.locator('#gs-export').click()
    return json.loads(Path(ev.value.path()).read_text())


def exercise(browser,base,width,lang,theme):
    touch=width<700
    page=browser.new_page(viewport={'width':width,'height':920},has_touch=touch,accept_downloads=True)
    page.route('**/*',lambda r:r.continue_() if r.request.url.startswith(base+'/') else r.abort())
    page.add_init_script(f"localStorage.setItem('erdene:site-language','{lang}');localStorage.setItem('erdene-club:theme','{theme}');")
    errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    page.goto(base+'/graph-studio.html?studio=graph',wait_until='domcontentloaded')
    work=page.locator('.gs-workspace');canvas=work.locator('.gs-canvas');box=canvas.locator('.gs-coordinate-box')
    at=lambda id:canvas.locator(f'[data-node="{id}"]')
    ctrl=lambda:work.locator('[data-force-pin]')
    lock_name='Lock' if lang=='en' else 'Түгжих'
    float_name='Float' if lang=='en' else 'Хөвүүлэх'
    force=work.get_by_role('button',name='Force',exact=True)
    def wait():expect(work).not_to_have_attribute('data-force-running','true',timeout=8000)
    def toggle_force():
        layout(work);force.click();wait()
        if work.locator('.gs-layout-menu').get_attribute('open') is not None:work.locator('.gs-layout-menu summary').click()
    def click_vertex(id,double=False):
        at(id).scroll_into_view_if_needed()
        x,y=at(id).evaluate('e=>{const p=new DOMPoint().matrixTransform(e.getScreenCTM());return [p.x,p.y]}')
        if touch:
            page.touchscreen.tap(x,y)
            if double:page.touchscreen.tap(x,y)
        elif double:page.mouse.dblclick(x,y)
        else:page.mouse.click(x,y)
    def drag(id,dx,dy):
        at(id).scroll_into_view_if_needed()
        x,y=at(id).evaluate('e=>{const p=new DOMPoint().matrixTransform(e.getScreenCTM());return [p.x,p.y]}')
        if touch:
            session=page.context.new_cdp_session(page)
            session.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'x':x,'y':y}]})
            for i in range(1,11):
                session.send('Input.dispatchTouchEvent',{'type':'touchMove','touchPoints':[{'x':x+dx*i/10,'y':y+dy*i/10}]})
                page.wait_for_timeout(22)
            page.wait_for_timeout(160)
            session.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]})
            session.detach()
        else:
            page.mouse.move(x,y);page.mouse.down()
            for i in range(1,11):
                page.mouse.move(x+dx*i/10,y+dy*i/10);page.wait_for_timeout(22)
            page.wait_for_timeout(160);page.mouse.up()
    def undo():canvas.press('Control+z');wait()
    def redo():canvas.press('Control+Shift+z');wait()
    def pin_assert(id,on):
        if on:expect(at(id)).to_have_attribute('data-force-fixed','true')
        else:expect(at(id)).not_to_have_attribute('data-force-fixed','true')

    # Force starts exactly where pinned/legacy vertices are and doesn't spread
    # remote components around the board. Both board sizes are real artboards.
    for height in (50,100):
        initial=source(height)
        upload(page,initial);pin_assert(1,True);pin_assert(2,False)
        toggle_force()
        settled=stored(page)
        assert xy(settled,1)==xy(initial,1) and xy(settled,4)==xy(initial,4),(height,initial,settled)
        assert settled['edges']==initial['edges'] and settled['edgeStyles']==initial['edgeStyles']
        # First click is selection only, not pinning.
        click_vertex(2);pin_assert(2,False)
        expect(ctrl()).to_have_text(lock_name)
        expect(ctrl()).to_have_attribute('aria-pressed','false')
        # Do not let the single-click test be counted as the first tap in the
        # deliberate double-click. Tap granularity follows actual pointer timing.
        page.wait_for_timeout(550)
        click_vertex(2,True);pin_assert(2,True);wait()
        expect(ctrl()).to_have_text(float_name)
        locked=stored(page);assert vertex(locked,2)['fixed'] is True
        undo();pin_assert(2,False);assert stored(page)==settled
        redo();pin_assert(2,True);assert stored(page)==locked
        # One click of Properties changes the same flag, not a different state.
        click_vertex(2);page.wait_for_timeout(550);inspector(work)
        ctrl().click();pin_assert(2,False);wait()
        expect(ctrl()).to_have_text(lock_name)
        floated=stored(page);assert 'fixed' not in vertex(floated,2)
        undo();pin_assert(2,True);assert stored(page)==locked
        redo();pin_assert(2,False);assert stored(page)==floated
        # Drag a floating middle vertex away from its neighbor. It remains
        # floating when released; the other floating vertex responds smoothly.
        click_vertex(2);page.wait_for_timeout(550)
        prev=stored(page);drag(2,-20,24);wait()
        after=stored(page);pin_assert(2,False);pin_assert(1,True)
        assert xy(after,1)==xy(prev,1) and xy(after,4)==xy(prev,4),(prev,after)
        assert math.dist(xy(after,2),xy(prev,2))>.1 and math.dist(xy(after,3),xy(prev,3))>.1,(prev,after)
        assert all(0<=n['x']<=100 and 0<=n['y']<=100 for n in after['nodes'])
        undo();assert stored(page)==prev
        redo();assert stored(page)==after
        # Toggling Force off and reopening the local draft preserves explicit
        # locks and positions. Export/import preserves the native flag too.
        toggle_force();pin_assert(1,True);pin_assert(2,False)
        assert export(page)==after
        page.reload(wait_until='domcontentloaded');expect(at(1)).to_have_count(1)
        pin_assert(1,True);pin_assert(2,False);assert export(page)==after
        upload(page,after);pin_assert(1,True);pin_assert(2,False)
    # Locking an ordinary layer protects its vertex during Force without
    # converting the layer lock into a persistent per-vertex Force pin.
    protected=source(50,False)
    protected['layers']=[dict(name='Protected',locked=True,members=[['node','1']]),
                         dict(name='Editable',members=[['node','2'],['node','3'],['node','4'],['edge',0],['edge',1]])]
    upload(page,protected);toggle_force()
    assert xy(stored(page),1)==xy(protected,1)
    pin_assert(1,False)
    click_vertex(1,True)
    assert xy(stored(page),1)==xy(protected,1) and 'fixed' not in vertex(stored(page),1)
    toggle_force()
    assert not errors,errors
    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
    print(f'PASS {width}px {lang} {theme}: click and double-click/tap, Float control, pinned neighbor immobility, temporary drag, remote component, save/reopen/export, Undo/Redo, heights 50/100.')
    page.close()

if __name__=='__main__':
    server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=ROOT))
    Thread(target=server.serve_forever,daemon=True).start()
    try:
        with sync_playwright() as pw:
            b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'),args=['--no-sandbox','--disable-dev-shm-usage'])
            for args in [(1280,'en','light'),(390,'mn','dark')]:exercise(b,f'http://127.0.0.1:{server.server_port}',*args)
            b.close()
    finally:server.shutdown();server.server_close()
