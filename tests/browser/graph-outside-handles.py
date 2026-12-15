"""Real Graph Studio pasteboard handles, linked geometry and document round trips."""
import functools, http.server, json, math, os, threading
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

ROOT=Path(__file__).resolve().parents[2]
KEY='erdene.graph-studio.v2'
FIXTURE=dict(type='diagram',kind='graph',nodes=[dict(id='a',label='A',x=29,y=30),dict(id='b',label='B',x=82,y=40)],
             edges=[['a','b']],shapes=[dict(type='path',points=[dict(x=35,y=65,ix=26,iy=70,ox=45,oy=55),dict(x=72,y=68,ix=51,iy=58)])],
             artboard=dict(width=640,height=480,heightUnits=100))

class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*args): pass

def check(browser,base):
    page=browser.new_page(viewport={'width':1360,'height':950})
    page.route('**/*',lambda r:r.continue_() if r.request.url.startswith(base) else r.abort())
    page.add_init_script(f"""if(!sessionStorage.getItem('outside-loaded')){{localStorage.setItem({json.dumps(KEY)},{json.dumps(json.dumps(FIXTURE))});sessionStorage.setItem('outside-loaded','1');}}""")
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.goto(base+'/graph-studio.html?studio=graph')
    work=page.locator('.gs-workspace:visible')
    canvas=work.locator('.gs-canvas')
    canvas.press('0')
    def data():return page.evaluate('key=>JSON.parse(localStorage.getItem(key))',KEY)
    def center(locator):
        mark=locator.bounding_box()
        return mark['x']+mark['width']/2,mark['y']+mark['height']/2
    def point(x,y):
        box=canvas.locator('.gs-coordinate-box').bounding_box()
        return box['x']+box['width']*x/100,box['y']+box['height']*y/100
    def drag(locator,end):
        page.mouse.move(*center(locator)); page.keyboard.down('Alt'); page.mouse.down()
        page.mouse.move(*end,steps=8); page.mouse.up();page.keyboard.up('Alt')
    path=canvas.locator('g[data-shape-type=path][data-shape]')
    work.get_by_label('Засах элемент').select_option(label='Вектор зам 1')
    out=canvas.locator('[data-shape="0"][data-shape-handle="out:0"]')
    expect(out).to_be_visible()
    assert path.get_attribute('clip-path').startswith('url(#gs-path-board-')
    before=data()['shapes'][0]['points'][0]
    drag(out,point(-4,60))
    first=data()['shapes'][0]['points'][0]
    assert first['ox']<0 and first['x']==before['x'] and first['y']==before['y'],first
    assert center(out)[0]<point(0,0)[0]
    assert out.evaluate('e=>{const r=e.getBoundingClientRect();return document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)===e}')
    drag(out,point(-2,63))
    again=data()['shapes'][0]['points'][0]
    assert again['ox']<0 and again['oy']>first['oy'],again
    canvas.press('Control+z')
    assert data()['shapes'][0]['points'][0]==first
    canvas.press('Control+Shift+z')
    assert data()['shapes'][0]['points'][0]==again
    page.reload()
    assert data()['shapes'][0]['points'][0]==again
    canvas.press('0')

    # Arm insertion, add a breakpoint and select its outgoing control.
    work.locator('select:has(option[value="e0"])').select_option('e0')
    work.locator('[data-edge-add-point]').click()
    canvas.press('Enter')
    anchor=canvas.locator('[data-edge-anchor="0"][data-edge-part="anchor"]')
    expect(anchor).to_be_visible()
    controls=canvas.locator('[data-edge-anchor="0"][data-edge-part="out"]')
    expect(controls).to_be_visible()
    previous=data()['edgeStyles'][0]['curve']['points'][0]
    target=point(-4,23)
    drag(controls,target)
    assert math.dist(center(controls),target)<2.5,(center(controls),target)
    current=data()['edgeStyles'][0]['curve']['points'][0]
    for name in ['t','x','y','ix','iy']:assert previous[name]==current[name],(name,previous,current)
    assert previous['ox']!=current['ox']
    assert not errors,errors
    page.close()
    print('PASS: drag and re-edit outside artwork, retain path anchor, undo/redo, reload, edge breakpoint follows pointer')

server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=ROOT))
threading.Thread(target=server.serve_forever,daemon=True).start()
try:
    with sync_playwright() as p:
        browser=p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH') or '/tmp/gs-chromium')
        check(browser,f'http://127.0.0.1:{server.server_port}')
        browser.close()
finally:server.shutdown()
