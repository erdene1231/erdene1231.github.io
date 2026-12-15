"""Real Studio route and tutorial reader; height values 50, 100, 200, 275 and 1000."""
import functools
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
import math
import os
from pathlib import Path
import threading
from playwright.sync_api import expect,sync_playwright
from graph_workbench_controls import board,inspector

ROOT=Path(__file__).resolve().parents[2]
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*_):pass
SDK="""export function createClient(){return {
 auth:{getSession:async()=>({data:{session:null}}),onAuthStateChange:()=>{}},
 rpc:async name=>({data:name==='get_tutorials'?window.testTutorials:
 name==='get_catalog'?{problems:[],knownIds:[]}:name==='is_admin'?false:[]})
};}"""
KEY='erdene.graph-studio.v2'
HEIGHTS=(50,100,200,275,1000)

def scene(height):
    y=lambda visible:visible*100/height
    if height==50: # Keep this deliberately short demo within its own extent.
        y=lambda visible:visible
    return dict(type='diagram',kind='graph',artboard=dict(width=800,height=480,heightUnits=height,font="serif",fontSize=22),
       nodes=[dict(id='1',label='A',x=25,y=y(25)),dict(id='2',label='B',x=70,y=y(68),annotation='second')],
       edges=[['1','2']],
       shapes=[dict(type='rect',x=12,y=y(30),w=30,h=y(1)),
           dict(type='bar',x=45,y=y(27),w=36,h=y(2),series=[dict(label='original series',color='#257755',value=10)]),
           dict(type='path',closed=False,points=[dict(x=20,y=y(72),ox=25,oy=y(78)),dict(x=35,y=y(75))])])

def update(field,value):
    field.fill(str(value));field.press('Tab')

def stored(page):
    return page.evaluate("k=>JSON.parse(localStorage.getItem(k))",KEY)

def pin_xy(locator):
    return locator.evaluate("g=>[g.transform.baseVal.getItem(0).matrix.e,g.transform.baseVal.getItem(0).matrix.f]")

def export(page):
    with page.expect_download() as event:
        page.locator('#gs-file-menu-toggle').click();page.locator('#gs-export').click()
    return json.loads(Path(event.value.path()).read_text())

def new_sample(page,base,width,lang):
    page.goto(base+'/graph-studio.html?studio=graph',wait_until='domcontentloaded')
    work=page.locator('#gs-app .gs-workspace');canvas=work.locator('.gs-canvas')
    expect(canvas).to_have_attribute('data-canvas-height','100')
    bbox=canvas.bounding_box();frame=canvas.locator('.gs-coordinate-box').bounding_box()
    assert math.isclose(frame['height']/frame['width'],1,abs_tol=.002)
    assert (frame['x']>=bbox['x']-1 and frame['x']+frame['width']<=bbox['x']+bbox['width']+1
        and frame['y']>=bbox['y']-1 and frame['y']+frame['height']<=bbox['y']+bbox['height']+1),(bbox,frame)
    body=canvas.locator('.gs-node .gs-artboard-node').first
    label=canvas.locator('.gs-node text').first
    assert body.bounding_box()['width']>=32,body.bounding_box()
    assert label.bounding_box()['height']>=11,label.bounding_box()
    for theme in ('light','dark'):
        page.evaluate('v=>document.documentElement.dataset.theme=v',theme)
        assert body.evaluate('e=>getComputedStyle(e).fill')=='rgb(233, 240, 246)'
        assert label.evaluate('e=>getComputedStyle(e).fill')=='rgb(21, 33, 50)'
        if out:=os.getenv('ARTBOARD_SCREENSHOTS'):
            dest=Path(out);dest.mkdir(parents=True,exist_ok=True)
            page.screenshot(path=dest/f'new-canvas-{lang}-{width}-{theme}.png',animations='disabled')


def editor(page,base,lang):
    p=page
    p.add_init_script(f"localStorage.setItem({json.dumps(KEY)},JSON.stringify({json.dumps(scene(100))}));")
    p.goto(base+'/graph-studio.html?studio=graph',wait_until='domcontentloaded')
    work=p.locator('#gs-app .gs-workspace');canvas=work.locator('.gs-canvas')
    pick=work.locator('.gs-inspector select').first
    ht=work.locator('[data-canvas-height-input]');frame=canvas.locator('.gs-coordinate-box')
    wide=work.get_by_role('button',name='Fit canvas width' if lang=='en' else 'Самбарыг өргөнөөр багтаах',exact=True)
    fit=work.get_by_role('button',name='Fit the whole graph on the canvas' if lang=='en' else 'Графыг бүхэлд нь багтаах',exact=True)
    board(work);expect(ht).to_have_value('100');expect(ht).to_have_attribute('min','50');expect(ht).to_have_attribute('max','1000')
    a=canvas.locator('[data-node="1"]')
    scale_before=pin_xy(a)
    frame_width=float(frame.get_attribute('width'))
    update(ht,275);expect(canvas).to_have_attribute('data-canvas-height','275')
    assert float(frame.get_attribute('width'))==frame_width
    assert math.isclose(float(frame.get_attribute('height'))/frame_width,2.75)
    assert all(abs(a-b)<.005 for a,b in zip(pin_xy(a),scale_before))
    assert math.isclose(stored(p)['shapes'][0]['h']*2.75,1,abs_tol=1e-5)
    expect(canvas.locator('.gs-coordinate-bounds>text').last).to_have_text('100, 275')

    pick.select_option('n1')
    y=work.locator('.gs-inspector .gs-coordinates label').nth(1).locator('input')
    expect(y).to_have_value('68');expect(y).to_have_attribute('max','275')
    update(y,201.23)
    assert abs(stored(p)['nodes'][1]['y']*2.75-201.23)<.00001
    pick.select_option('s1')
    series=work.get_by_label('Series label 1' if lang=='en' else 'Ангилал 1', exact=True)
    if not series.count():series=work.locator('.gs-series-row input[type=text]').first
    update(series,'renamed')
    assert stored(p)['shapes'][1]['series'][0]['label']=='renamed'
    pick.select_option('s2')
    anchor_y=work.locator('.gs-path-edit .gs-coordinates label').nth(1).locator('input')
    expect(anchor_y).to_have_value('72');expect(anchor_y).to_have_attribute('max','275')

    board(work);before=stored(p)
    update(ht,100)
    expect(ht).to_have_value('275')
    expect(work.locator('.gs-status')).to_contain_text('cut off' if lang=='en' else 'тасрах')
    assert before==stored(p)
    update(ht,1000);expect(canvas).to_have_attribute('data-canvas-height','1000')
    assert math.isclose(stored(p)['nodes'][1]['y']*10,201.23,abs_tol=.00001)
    expect(canvas.locator('.gs-coordinate-bounds>text').last).to_have_text('100, 1000')
    fit.click()
    r=frame.bounding_box();view=canvas.bounding_box()
    assert r['y']>=view['y']-1 and r['y']+r['height']<=view['y']+view['height']+1,(r,view)
    wide.click()
    full=frame.evaluate('e=>e.getBoundingClientRect().toJSON()')
    assert abs(full['width']-frame_width)<.15 and full['height']>view['height']*2,(full,view,frame_width)
    # At the natural width, dragging around the top gives input in real units
    # rather than changing the percentage/reference frame.
    a.click()
    grab=canvas.locator('[data-node="1"]')
    p.evaluate('window.scrollTo(0,0)')
    grab.scroll_into_view_if_needed()
    box=grab.bounding_box();x=box['x']+box['width']/2;y=box['y']+box['height']/2
    hit=p.evaluate("([x,y])=>document.elementFromPoint(x,y)?.closest('[data-node]')?.dataset.node",[x,y])
    assert hit=='1',(hit,box,canvas.bounding_box())
    p.mouse.move(x,y);p.mouse.down();p.mouse.move(x,y+40,steps=5);p.mouse.up()
    actual=stored(p)['nodes'][0]['y']*10
    assert math.isclose(actual,25+40*100/full['width'],abs_tol=.03),(actual,full)
    # Resizing canvas and moving artwork each remain one atomic undo.
    work.get_by_role('button',name='Undo' if lang=='en' else 'Буцаах',exact=True).click()
    assert abs(stored(p)['nodes'][0]['y']*10-25)<.00001

def short_editor(page,base,lang):
    work=page.locator('#gs-app .gs-workspace');canvas=work.locator('.gs-canvas')
    page.locator('#gs-file').set_input_files(dict(name='short.json',mimeType='application/json',buffer=json.dumps(scene(50)).encode()))
    board(work)
    ht=work.locator('[data-canvas-height-input]');frame=canvas.locator('.gs-coordinate-box')
    expect(ht).to_have_value('50')
    expect(canvas).to_have_attribute('data-canvas-height','50')
    assert math.isclose(float(frame.get_attribute('height'))/float(frame.get_attribute('width')),.5)
    face=canvas.locator('[data-node="1"] text').evaluate("el=>[getComputedStyle(el).fontFamily,getComputedStyle(el).fontSize]")
    assert 'Times New Roman' in face[0]
    for height in (100,200,1000,50):
        update(ht,height)
        expect(canvas).to_have_attribute('data-canvas-height',str(height))
        assert math.isclose(float(frame.get_attribute('height'))/float(frame.get_attribute('width')),height/100)
        doc=export(page)
        assert doc['artboard']['heightUnits']==height
        assert doc['artboard']['fontSize']==22 and doc['artboard']['font']=='serif'
        assert canvas.locator('[data-node="1"] text').evaluate("el=>[getComputedStyle(el).fontFamily,getComputedStyle(el).fontSize]")==face
    for height in (49,1001):
        update(ht,height)
        expect(ht).to_have_value('50')
        assert export(page)['artboard']['heightUnits']==50
    assert work.get_by_label('Fixed-aspect artboard' if lang=='en' else 'Тогтмол харьцаатай самбар',exact=True).count()==0
    exported=export(page)
    assert exported['artboard']['heightUnits']==50
    assert exported['artboard']['width']==800
    assert exported['nodes'][1]['annotation']=='second'

def legacy_editor(page,base,lang):
    # Opening a fixed design board reports its actual 100:60 canvas without
    # writing back or modifying the legacy geometry and typography.
    legacy=scene(50)
    del legacy['artboard']['heightUnits']
    page.locator('#gs-file').set_input_files(dict(name='legacy.json',mimeType='application/json',buffer=json.dumps(legacy).encode()))
    work=page.locator('#gs-app .gs-workspace');canvas=work.locator('.gs-canvas')
    board(work);ht=work.locator('[data-canvas-height-input]');frame=canvas.locator('.gs-coordinate-box')
    expect(ht).to_have_value('60')
    assert math.isclose(float(frame.get_attribute('height'))/float(frame.get_attribute('width')),.6)
    assert export(page)==legacy
    before=pin_xy(canvas.locator('[data-node="1"]'))
    update(ht,100)
    expect(ht).to_have_value('100')
    after=export(page)
    assert after['artboard']['heightUnits']==100
    assert after['artboard']['fontSize']==legacy['artboard']['fontSize']
    assert after['artboard']['font']==legacy['artboard']['font']
    assert all(abs(a-b)<.001 for a,b in zip(before,pin_xy(canvas.locator('[data-node="1"]'))))
    work.get_by_role('button',name='Undo' if lang=='en' else 'Буцаах',exact=True).click()
    assert export(page)==legacy


def legacy_padding(page,lang):
    legacy=scene(50)
    legacy['artboard'].update(width=1600,height=160)
    del legacy['artboard']['heightUnits']
    page.locator('#gs-file').set_input_files(dict(name='legacy-wide.json',mimeType='application/json',buffer=json.dumps(legacy).encode()))
    work=page.locator('#gs-app .gs-workspace');canvas=work.locator('.gs-canvas');board(work)
    ht=work.locator('[data-canvas-height-input]')
    expect(ht).to_have_value('')
    expect(work.locator('[data-legacy-canvas-height]')).to_have_text('10')
    expect(canvas).to_have_attribute('data-canvas-height','10')
    assert export(page)==legacy
    update(ht,50);expect(ht).to_have_value('50')
    padded=export(page)
    assert padded['artboard']['heightUnits']==50
    for before,after in zip(legacy['nodes'],padded['nodes']):
        assert math.isclose(before['y']*160,after['y']*800,abs_tol=.001)
    assert math.isclose(legacy['shapes'][0]['h']*160,padded['shapes'][0]['h']*800)
    assert math.isclose(legacy['shapes'][2]['points'][0]['oy']*160,padded['shapes'][2]['points'][0]['oy']*800)
    assert padded['artboard']['width']==1600
    work.get_by_role('button',name='Undo' if lang=='en' else 'Буцаах',exact=True).click()
    assert export(page)==legacy


def reader(page,base):
    b=dict(id='canvas-height-qa',title='Canvas height',summary='Scene',category='Graph',levelKey='advanced',
           level='Advanced',order=1,sections=[dict(key='scenes',title='Scenes',blocks=[scene(y) for y in HEIGHTS])])
    b['translations']={'en':{'title':b['title'],'summary':b['summary'],'sections':b['sections']}}
    page.add_init_script('window.testTutorials='+json.dumps([dict(body=b,revision=1,published=True)])+';')
    page.goto(base+'/#tutorial/canvas-height-qa',wait_until='domcontentloaded')
    figs=page.locator('#tutorial-content svg.graph-artboard-view')
    expect(figs).to_have_count(len(HEIGHTS))
    widths=[]
    for i,units in enumerate(HEIGHTS):
        svg=figs.nth(i)
        expect(svg).to_have_attribute('data-canvas-height',str(units))
        expect(svg).to_have_attribute('viewBox',f'0 0 800 {800*units//100}')
        box=svg.bounding_box();widths.append(box['width'])
        assert math.isclose(box['height']/box['width'],units/100,abs_tol=.002),(box,units)
    assert max(widths)-min(widths)<.25,widths
    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')

def run():
    server=ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=ROOT))
    threading.Thread(target=server.serve_forever,daemon=True).start()
    base=f'http://127.0.0.1:{server.server_port}'
    try:
        with sync_playwright() as pw:
            b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'),args=['--no-sandbox','--disable-gpu'])
            for lang,width in [('mn',390),('en',1320)]:
                p=b.new_page(viewport=dict(width=width,height=860),accept_downloads=True)
                errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
                def route(r):
                    if '@supabase/supabase-js' in r.request.url:r.fulfill(content_type='text/javascript',body=SDK)
                    elif r.request.url.startswith(base):r.continue_()
                    else:r.abort()
                p.route('**/*',route)
                p.add_init_script(f"localStorage.setItem('erdene:site-language','{lang}');localStorage.setItem('erdene:tutorial-language','{lang}');")
                new_sample(p,base,width,lang);editor(p,base,lang);short_editor(p,base,lang);legacy_editor(p,base,lang);legacy_padding(p,lang);reader(p,base)
                assert not errors,errors;p.close()
            b.close()
        print('PASS fixed-width heights 50/100/200/275/1000; new sample legibility, legacy 100:60/padded 100:10, preserved scene thin shape, real Y edits, chart/path inspector, guarded shrink, Fit, drag/Undo, full-width tutorial SVG at 390/1320px.')
    finally:
        server.shutdown();server.server_close()

if __name__=='__main__':run()
