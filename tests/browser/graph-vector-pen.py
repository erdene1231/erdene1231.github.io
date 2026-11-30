"""Exercise Pen and direct geometry editing through Graph Studio's public route."""
import functools, http.server, json, os, re, threading
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
ROOT=Path(__file__).resolve().parents[2]
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*args): pass
def run(browser,base,mobile):
    page=browser.new_page(viewport={'width':390 if mobile else 1360,'height':860},is_mobile=mobile,has_touch=mobile)
    page.route('**/*',lambda r:r.continue_() if r.request.url.startswith(base) else r.abort())
    bad=[];page.on('pageerror',lambda e:bad.append(str(e)))
    page.goto(base+'/graph-studio.html')
    scope=page.locator('.gs-workspace'); canvas=scope.locator('.gs-canvas')
    pen=scope.locator('[data-pen-action=finish]');expect(pen).to_be_hidden()
    def choose(name):
        scope.locator('.gs-shape-menu summary').click()
        scope.get_by_role('button',name=name,exact=True).click()
    def coords(x,y):
        f=canvas.locator('.gs-coordinate-box').bounding_box()
        return f['x']+f['width']*x/100,f['y']+f['height']*y/100
    def tap(x,y): (page.touchscreen.tap if mobile else page.mouse.click)(*coords(x,y))
    def drag(x,y,ex,ey):
        page.mouse.move(*coords(x,y));page.mouse.down();page.mouse.move(*coords(ex,ey),steps=5);page.mouse.up()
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
    # Direct anchor move, independent tangent edit and insertion/removal.
    a=s['points'][1];drag(a['x'],a['y'],a['x']+4,a['y']+3)
    g=data();p=g['shapes'][0]['points'][1];assert p['x']>a['x']+3 and p['y']>a['y']+2
    drag(p['ox'],p['oy'],p['ox']+3,p['oy']-2)
    scope.get_by_label('Тулгуур цэг',exact=True).select_option('0')
    anchor_x=scope.get_by_label('Тулгуур X',exact=True)
    anchor_x.fill('13.2');anchor_x.press('Tab')
    assert abs(data()['shapes'][0]['points'][0]['x']-13.2)<.01
    scope.get_by_role('button',name='Цэг нэмэх',exact=True).click()
    assert len(data()['shapes'][0]['points'])==4
    scope.get_by_role('button',name='Цэг хасах',exact=True).click()
    assert len(data()['shapes'][0]['points'])==3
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
        print('Pen drawing, Bézier edits, native presets, undo/redo and JSON round-trip verified at 1360px and 390px')
        browser.close()
finally:server.shutdown()
