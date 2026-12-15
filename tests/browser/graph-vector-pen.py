"""Exercise Pen and direct geometry editing through Graph Studio's public route."""
import functools, http.server, json, math, os, re, threading
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
ROOT=Path(__file__).resolve().parents[2]
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*args): pass
def run(browser,base,mobile):
    page=browser.new_page(viewport={'width':390 if mobile else 1360,'height':860},is_mobile=mobile,has_touch=mobile)
    page.route('**/*',lambda r:r.continue_() if r.request.url.startswith(base) else r.abort())
    page.set_default_timeout(8000)
    bad=[];page.on('pageerror',lambda e:bad.append(str(e)))
    page.goto(base+'/graph-studio.html?studio=graph')
    scope=page.locator('.gs-workspace'); canvas=scope.locator('.gs-canvas')
    pen=scope.locator('[data-pen-action=finish]');expect(pen).to_be_hidden()
    def choose(name):
        scope.locator('.gs-shape-menu summary').click()
        scope.get_by_role('button',name=name,exact=True).click()
    def coords(x,y):
        f=canvas.locator('.gs-coordinate-box').bounding_box()
        return f['x']+f['width']*x/100,f['y']+f['height']*y/100
    def tap(x,y): (page.touchscreen.tap if mobile else page.mouse.click)(*coords(x,y))
    def drag(x,y,ex,ey,alt=False):
        if alt:page.keyboard.down('Alt')
        try:
            page.mouse.move(*coords(x,y));page.mouse.down();page.mouse.move(*coords(ex,ey),steps=5);page.mouse.up()
        finally:
            if alt:page.keyboard.up('Alt')
    def data():
        with page.expect_download() as d:
            page.locator('#gs-file-menu-toggle').click()
            page.get_by_role('button',name='JSON татах',exact=True).click()
        return json.loads(Path(d.value.path()).read_text())
    choose('✒ Үзэг');tap(10,15);drag(30,20,42,28);tap(50,55)
    expect(pen).to_be_enabled()
    expect(canvas.locator('.gs-pen-preview path').first).to_have_attribute('d',re.compile('C '))
    tap(10,15)
    shapes=canvas.locator('g[data-shape-type=path][data-shape]')
    expect(shapes).to_have_count(1);expect(pen).to_be_hidden()
    g=data();s=g['shapes'][0]
    assert s['closed'] and len(s['points'])==3 and 'ix' in s['points'][1] and 'ox' in s['points'][1],s
    # Convert the first anchor of an already closed path in place.
    # Alt on a handle remains an independent drag. Alt-click on the anchor
    # itself switches between handles and a corner. Touch uses Properties.
    first=canvas.locator('[data-shape="0"][data-shape-handle="anchor:0"]')
    def toggle(adding):
        if mobile:
            scope.get_by_role('button',name='Бариул нэмэх' if adding else 'Бариул арилгах',exact=True).tap()
        else:
            first.click(modifiers=['Alt'])
    original=data()['shapes'][0]
    toggle(True)
    converted=data()['shapes'][0]
    a=converted['points'][0]
    assert 'ix' in a and 'ox' in a, a
    assert (a['x'],a['y'])==(original['points'][0]['x'],original['points'][0]['y'])
    assert converted['points'][1:]==original['points'][1:] and converted['closed']
    toggle(False)
    assert data()['shapes'][0]==original
    canvas.press('Control+z');assert data()['shapes'][0]==converted
    canvas.press('Control+Shift+z');assert data()['shapes'][0]==original
    # Direct anchor move, independent tangent edit and insertion/removal.
    a=s['points'][1];drag(a['x'],a['y'],a['x']+4,a['y']+3)
    g=data();p=g['shapes'][0]['points'][1];assert p['x']>a['x']+3 and p['y']>a['y']+2
    drag(p['ox'],p['oy'],p['ox']+3,p['oy']-2)
    scope.get_by_label('Тулгуур цэг',exact=True).select_option('0')
    anchor_x=scope.get_by_label('Тулгуур X',exact=True)
    anchor_x.fill('13.2');anchor_x.press('Tab')
    assert abs(data()['shapes'][0]['points'][0]['x']-13.2)<.01
    scope.get_by_role('button',name='Дунд цэг нэмэх',exact=True).click()
    assert len(data()['shapes'][0]['points'])==4
    scope.get_by_role('button',name='Цэг хасах',exact=True).click()
    assert len(data()['shapes'][0]['points'])==3
    # Click along the closing segment away from its midpoint, leaving existing
    # anchors and the path silhouette in place. This works by touch too.
    original=data()['shapes'][0]
    a,b=original['points'][-1],original['points'][0]
    def line_at(t):return ((1-t)*a['x']+t*b['x'],(1-t)*a['y']+t*b['y'])
    place=scope.get_by_role('button',name='Самбар дээр цэг нэмэх',exact=True)
    place.click();expect(place).to_have_attribute('aria-pressed','true')
    x,y=line_at(.21)
    sx,sy=coords(x,y)
    assert 0<=sx<page.viewport_size['width'] and 0<=sy<page.viewport_size['height'],(sx,sy)
    tap(x,y)
    new=data()['shapes'][0]
    assert new['closed'] and len(new['points'])==4
    n=new['points'][-1];assert abs(n['x']-x)<1 and abs(n['y']-y)<1 and 'ix' in n and 'ox' in n
    expect(place).to_have_attribute('aria-pressed','false')
    canvas.press('Delete'); assert len(data()['shapes'][0]['points'])==3
    canvas.press('Control+z'); assert len(data()['shapes'][0]['points'])==4
    canvas.press('Control+Shift+z'); assert len(data()['shapes'][0]['points'])==3
    if not mobile:
        x,y=line_at(.32)
        page.mouse.dblclick(*coords(x,y))
        assert len(data()['shapes'][0]['points'])==4
        canvas.press('Delete');assert len(data()['shapes'][0]['points'])==3
    choose('✒ Үзэг');tap(66,10);tap(72,32);tap(80,50);canvas.press('Backspace');canvas.press('Enter')
    assert len(data()['shapes'][1]['points'])==2 and not data()['shapes'][1]['closed']
    choose('✒ Үзэг');tap(12,30);canvas.press('Escape');expect(shapes).to_have_count(2)
    choose('+ Зууван');drag(56,65,78,89)
    choose('+ Гурвалжин');drag(80,69,98,88)
    expect(shapes).to_have_count(4);g=data()
    assert [len(s['points']) for s in g['shapes']]==[3,2,4,3]
    canvas.press('Control+z');expect(shapes).to_have_count(3)
    canvas.press('Control+Shift+z');expect(shapes).to_have_count(4)
    page.locator('#gs-file').set_input_files({'name':'paths.json','mimeType':'application/json','buffer':json.dumps(g).encode()})
    assert data()['shapes']==g['shapes']
    # Pen closure happens on release, preview first; cancelling the gesture
    # preserves all anchors and clears its tentative controls.
    choose('✒ Үзэг');tap(16,25);tap(53,15);tap(23,71)
    CdP=page.context.new_cdp_session(page) if mobile else None
    def touch(kind,point=None):
        CdP.send('Input.dispatchTouchEvent',{'type':kind,'touchPoints':[] if point is None else [{'x':point[0],'y':point[1]}]})
    def begin_close():
        start=coords(16,25);end=coords(28,28)
        if mobile:
            touch('touchStart',(start[0]+12,start[1]));touch('touchMove',end)
        else:
            page.mouse.move(*start);page.mouse.down();page.mouse.move(*end,steps=4)
        expect(canvas.locator('[data-pen-closing] [data-pen-closing-segment]')).to_have_attribute('d',re.compile('C '))
        expect(shapes).to_have_count(4)
    begin_close()
    if mobile:touch('touchCancel')
    else:canvas.press('Escape');page.mouse.up()
    expect(canvas.locator('[data-pen-closing]')).to_have_count(0)
    expect(shapes).to_have_count(4)
    begin_close()
    if mobile:touch('touchEnd')
    else:page.mouse.up()
    expect(shapes).to_have_count(5);expect(pen).to_be_hidden()
    expect(scope.get_by_label('Тулгуур цэг',exact=True)).to_have_value('0')
    expect(canvas.locator('[data-path-anchor-active]')).to_have_count(3)
    def select_joined():
        picker=scope.get_by_label('Засах элемент',exact=True)
        if not picker.is_visible():scope.locator('.gs-inspector-toggle').click()
        picker.select_option('s4')
    canvas.press('Control+z');expect(shapes).to_have_count(4)
    canvas.press('Control+Shift+z');expect(shapes).to_have_count(5)
    select_joined()
    joined=data()['shapes'][4]
    p=joined['points'][0]
    assert joined['closed'] and len(joined['points'])==3 and p['linked'] is True
    assert abs(p['x']-16)<.6 and abs(p['y']-25)<.6
    expect(shapes.nth(4).locator('.graph-shape-body')).to_have_attribute('d',re.compile('C .*C .*Z$'))
    def actual(q):
        f=canvas.locator('.gs-coordinate-box').evaluate('(e)=>{const b=e.getBBox(),m=e.getScreenCTM();return {width:b.width*Math.hypot(m.a,m.b),height:b.height*Math.hypot(m.c,m.d)};}')
        def orient(k):return math.atan2((q[k+'y']-q['y'])*f['height'],(q[k+'x']-q['x'])*f['width'])
        return math.degrees(orient('i')-orient('o'))%360
    assert abs(actual(p)-180)<.01
    # Lock a non-opposite angle, drag either handle without changing that
    # angle, and retain the settings through JSON.
    angle=scope.get_by_label('Бариул хоорондын өнцөг (°)',exact=True)
    angle.fill('113.75');angle.press('Tab')
    p=data()['shapes'][4]['points'][0];assert abs(actual(p)-113.75)<.01
    drag(p['ox'],p['oy'],p['x']+7,p['y']-8)
    p=data()['shapes'][4]['points'][0];assert abs(actual(p)-113.75)<.01
    drag(p['ix'],p['iy'],p['x']+4,p['y']+7)
    p=data()['shapes'][4]['points'][0];assert abs(actual(p)-113.75)<.01
    lock=scope.get_by_label('Бариулын өнцгийг түгжих',exact=True)
    lock.uncheck()
    p=data()['shapes'][4]['points'][0]
    drag(p['ox'],p['oy'],p['x']+6,p['y']+3,alt=True)
    q=data()['shapes'][4]['points'][0]
    assert 'linked' not in q and q['ix']==p['ix'] and q['iy']==p['iy'] and abs(actual(q)-113.75)>1
    drag(q['ox'],q['oy'],q['x']+8,q['y']-4)
    after=data()['shapes'][4]['points'][0]
    assert abs(actual(after)-actual(q))<.02 and (after['ix'],after['iy'])!=(q['ix'],q['iy'])
    scope.get_by_role('button',name='Одоогийн өнцгөөр түгжих',exact=True).click()
    exported=data();q=exported['shapes'][4]['points'][0];assert abs(q['handleAngle']-actual(q))<.01
    page.locator('#gs-file').set_input_files({'name':'handle-lock.json','mimeType':'application/json','buffer':json.dumps(exported).encode()})
    assert data()['shapes'][4]==exported['shapes'][4]
    select_joined()
    expect(lock).to_be_checked()
    scope.get_by_role('button',name='Бариул арилгах',exact=True).click()
    expect(canvas.locator('[data-shape="4"][data-shape-handle="in:0"]')).to_have_count(0)
    scope.get_by_role('button',name='Бариул нэмэх',exact=True).click()
    expect(canvas.locator('[data-shape="4"][data-shape-handle="in:0"]')).to_have_count(1)
    assert abs(actual(data()['shapes'][4]['points'][0])-180)<.01
    page.evaluate('''async doc=>{
      const {renderExtendedBlock}=await import('/tutorial-block-renderer.js');
      const root=document.createElement('main');document.body.replaceChildren(root);
      for(const [id,variant] of [['responsive',{...doc,shapesOnly:true}],['fixed',{...doc,artboard:{width:600,height:350}}]]){
        const host=document.createElement('article');host.id=id;root.append(host);renderExtendedBlock(variant,host);
      }
    }''',g)
    for reader in ['#responsive','#fixed']:
        bodies=page.locator(reader+' [data-shape-type="path"] .graph-shape-body')
        expect(bodies).to_have_count(4)
        for i in [0,2]:expect(bodies.nth(i)).to_have_attribute('d',re.compile('C '))
        for i in [0,2,3]:expect(bodies.nth(i)).to_have_attribute('d',re.compile('Z$'))
    assert not bad,bad
    page.close()
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(ROOT)))
threading.Thread(target=server.serve_forever,daemon=True).start()
try:
    with sync_playwright() as p:
        browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/usr/bin/chromium'),args=['--no-sandbox'])
        for size in [False,True]:run(browser,'http://127.0.0.1:'+str(server.server_port),size)
        print('Pen drawing, Bézier edits, closure and cancellation, arbitrary angle locking, presets, undo/redo and JSON verified at 1360px and 390px')
        browser.close()
finally:server.shutdown()
