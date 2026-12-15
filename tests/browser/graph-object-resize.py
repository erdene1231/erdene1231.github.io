"""Native pointer/keyboard/touch-available object transforms, including Béziers."""
import functools
import http.server
import json
import os
from pathlib import Path
import threading
from playwright.sync_api import expect, sync_playwright

ROOT=Path(__file__).resolve().parents[2]
DOC={'type':'diagram','kind':'graph',
     'artboard':{'width':760,'height':430,'heightUnits':360},
     'nodes':[{'id':'a','label':'alpha','x':24,'y':30,'form':'rect','radius':10,'size':52,'height':32},
              {'id':'b','label':'beta','x':39,'y':47,'size':43},{'id':'c','label':'gamma','x':80,'y':49}],
     'edges':[['a','b'],['b','c']],'edgeStyles':[{'label':'w','width':3.4,'arrowhead':'open','arrowSize':18,'direction':'both'}],
     'shapes':[{'type':'rect','x':17,'y':13,'w':18,'h':10,'stroke':'#4266a8','fill':'#dbedff','width':2.7,'radius':12,'text':'rectangle','textColor':'#234155'},
       {'type':'path','closed':True,'fill':'#3c7f68','stroke':'#003f37','width':3.1,'dash':'dot','points':[
        {'x':51,'y':16,'ix':45,'iy':18,'ox':52,'oy':13,'linked':True,'handleAngle':241},{'x':68,'y':17,'ix':65,'iy':13},
        {'x':70,'y':26},{'x':51,'y':26}]},
       {'type':'path','closed':False,'stroke':'#6b59f0','width':2.9,'points':[
        {'x':58,'y':38,'ox':64,'oy':29},{'x':67,'y':40,'ix':70,'iy':35,'ox':62,'oy':45,'linked':True,'handleAngle':182},{'x':78,'y':43,'ix':75,'iy':47}]},
       {'type':'table','x':15,'y':46,'w':12,'h':3.4,'rows':[['a','b'],['c','d']],'merges':[[0,0,1,2]]},
       {'type':'text','x':53,'y':56,'text':'unchanged type size','size':22}],
     'groups':[[['node','a'],['node','b'],['edge',0],['shape',3],['shape',4]]],
     'connectors':[{'from':'a','to':3,'width':4.2,'arrowSize':17,'direction':'both','arrowhead':'open','label':'follows'}]}
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*a):pass

def main():
    mac=os.getenv('GRAPH_TEST_MAC')=='1'
    primary,secondary=('Alt','Meta') if mac else ('Control','Alt')
    server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=ROOT))
    threading.Thread(target=server.serve_forever,daemon=True).start()
    base='http://127.0.0.1:'+str(server.server_port)
    try:
        with sync_playwright() as pw:
            browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'),args=['--no-sandbox','--disable-gpu','--disable-dev-shm-usage'])
            page=browser.new_page(viewport={'width':1380,'height':950})
            page.set_default_timeout(6000)
            page.route('**/*',lambda r:r.continue_() if r.request.url.startswith(base) else r.abort())
            page.add_init_script("if(!localStorage.getItem('erdene.graph-studio.v2'))localStorage.setItem('erdene.graph-studio.v2',"+json.dumps(json.dumps(DOC))+");")
            errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
            if mac:
                page.add_init_script("Object.defineProperty(Navigator.prototype,'platform',{get:()=> 'MacIntel'}); Object.defineProperty(Navigator.prototype,'userAgentData',{get:()=>({platform:'macOS'})});")
            page.goto(base+'/graph-studio.html?studio=graph')
            work=page.locator('.gs-workspace');canvas=work.locator('.gs-canvas')
            expect(canvas.locator('[data-shape]')).to_have_count(5)
            def btn(s):return work.get_by_role('button',name=s,exact=True)
            def read():return page.evaluate("JSON.parse(localStorage.getItem('erdene.graph-studio.v2'))")
            def nd():
                b=canvas.locator('.gs-coordinate-box').bounding_box();return(b['width']/100,b['height']/100)
            def loc(x,y):
                b=canvas.locator('.gs-coordinate-box').bounding_box();return(b['x']+b['width']*x/100,b['y']+b['height']*y/100)
            def point_on_path(index):
                return tuple(canvas.locator(f'[data-shape="{index}"] path.graph-shape-body').evaluate("""el=>{
                    const point=el.getPointAtLength(el.getTotalLength()*.42).matrixTransform(el.getScreenCTM());return [point.x,point.y]
                }"""))
            def with_click(xy,keys):
                for k in keys:page.keyboard.down(k)
                page.mouse.click(*xy)
                for k in reversed(keys):page.keyboard.up(k)
            def handle(k):return canvas.locator(f'[data-object-resize-handle="{k}"]')
            def grip(k,dx,dy,cancel=False):
                b=handle(k).bounding_box();x=b['x']+b['width']/2;y=b['y']+b['height']/2
                mx,my=nd()
                page.mouse.move(x,y);page.mouse.down();page.mouse.move(x+dx*mx,y+dy*my,steps=7)
                if cancel:page.keyboard.press('Escape')
                page.mouse.up()
            def near(a,b,limit=.15):assert abs(a-b)<=limit,(a,b)
            canvas.scroll_into_view_if_needed()
            btn('Самбарыг бүхэлд нь багтаах').click()
            # Ordinary rectangle retains native edit grips; Ctrl enters free.
            page.mouse.click(*loc(24,18))
            expect(canvas.locator('[data-object-resize-handle]')).to_have_count(0)
            expect(canvas.locator('circle[data-shape-handle]')).to_have_count(4)
            with_click(loc(24,18),[primary])
            expect(canvas.locator('[data-object-resize-handle]')).to_have_count(8)
            grip('e',7,6)
            rect=read()['shapes'][0]
            near(rect['w'],DOC['shapes'][0]['w']+7);near(rect['h'],DOC['shapes'][0]['h'])
            assert {k:v for k,v in rect.items() if k!='w'}=={k:v for k,v in DOC['shapes'][0].items() if k!='w'}
            btn('Буцаах').click();assert read()==DOC
            with_click(loc(24,18),[primary,secondary])
            expect(canvas.locator('[data-object-resize-handle]')).to_have_count(4)
            grip('se',5,6)
            rect=read()['shapes'][0]
            near(rect['w']/18,rect['h']/10,.0002)
            assert rect['w']>18 and rect['h']>10
            btn('Буцаах').click();assert read()==DOC
            # Free closed and proportional open Path without changing px styling.
            with_click(loc(56,20),[primary])
            expect(canvas.locator('[data-object-resize-handle]')).to_have_count(8)
            grip('e',5,7)
            path=read()['shapes'][1];old=DOC['shapes'][1]
            for k in ('stroke','width','dash','fill','closed'):assert path[k]==old[k]
            ratio=(path['points'][2]['x']-45)/(70-45)
            for k in ('x','ox','ix'):
                near(path['points'][0][k],45+(old['points'][0][k]-45)*ratio)
            for k in ('y','oy','iy'):near(path['points'][0][k],old['points'][0][k])
            assert path['points'][0]['linked'] and path['points'][0]['handleAngle']!=old['points'][0]['handleAngle']
            btn('Буцаах').click();assert read()==DOC
            with_click(point_on_path(2),[primary,secondary])
            expect(canvas.locator('[data-object-resize-handle]')).to_have_count(4)
            grip('se',6,7)
            curve=read()['shapes'][2];old=DOC['shapes'][2];n=curve['points'][1];p=old['points'][1]
            scale=(curve['points'][2]['x']-58)/(78-58)
            near(n['x'],58+(p['x']-58)*scale);near(n['ix'],58+(p['ix']-58)*scale);near(n['ox'],58+(p['ox']-58)*scale)
            near(n['y'],29+(p['y']-29)*scale);near(n['iy'],29+(p['iy']-29)*scale);near(n['oy'],29+(p['oy']-29)*scale)
            assert curve['closed'] is False and curve['width']==old['width'] and n['handleAngle']==p['handleAngle']
            btn('Буцаах').click();assert read()==DOC
            # Activating resize from a node scopes it to the graph topology.
            with_click(loc(24,30),[primary])
            expect(canvas.locator('[data-object-resize-handle]')).to_have_count(8)
            grip('se',8,5)
            out=read();assert out['nodes'][1]['size']==43 and out['nodes'][0]['radius']==10 and out['nodes'][0]['x']>24
            assert out['shapes'][4]==DOC['shapes'][4]
            assert out['shapes'][3]['rows']==DOC['shapes'][3]['rows'] and out['shapes'][3]['merges']==DOC['shapes'][3]['merges']
            assert out['edgeStyles']==DOC['edgeStyles'] and out['connectors']==DOC['connectors']
            btn('Буцаах').click();assert read()==DOC
            with_click(loc(24,18),[primary])
            grip('se',3,7,cancel=True)
            assert read()==DOC
            expect(btn('Буцаах')).to_be_disabled()
            # Group modifier remains additive while Multi is on.
            btn('Олон сонгох').click()
            expect(work.locator('[data-selection-key="s0"]')).to_be_checked()
            with_click(loc(56,20),[primary])
            expect(work.locator('[data-selection-key="s0"]')).to_be_checked()
            expect(work.locator('[data-selection-key="s1"]')).to_be_checked()
            with_click(loc(56,20),[primary])
            expect(work.locator('[data-selection-key="s1"]')).not_to_be_checked()
            # The same mode is reachable with normal taps/pointers.
            btn('Олон сонгох').click()
            page.mouse.click(*loc(24,18))
            page.get_by_label('Хэмжээ өөрчлөх хэлбэр',exact=True).select_option('aspect')
            expect(canvas.locator('[data-object-resize-handle]')).to_have_count(4)
            assert not errors,errors
            browser.close()
            print('PASS: original selection handles, Ctrl sides/corners, Ctrl+Alt ratio, open/closed tall linked Path, graph-layer topology, Undo/cancel, Multi and accessible resize picker')
    finally:
        server.shutdown();server.server_close()
if __name__=='__main__':main()
