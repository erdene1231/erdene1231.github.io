"""Real pointer resize and accessible keyboard sizing in a Graph Studio dock."""
import functools
import http.server
import json
import os
import threading
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

ROOT=Path(__file__).resolve().parents[2]


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*_):
        pass


def run(browser,url,width):
    p=browser.new_page(viewport={'width':width,'height':980})
    p.context.route('**/*',lambda r:r.continue_() if r.request.url.startswith(url+'/') else r.abort())
    p.add_init_script("localStorage.setItem('erdene:site-language','en')")
    p.goto(url+'/graph-studio.html?studio=graph',wait_until='domcontentloaded')
    p.set_default_timeout(6500)
    dock=p.locator('.gs-inspector')
    if not dock.is_visible():p.locator('.gs-inspector-toggle').click()
    handle=dock.locator('[data-pane-splitter]')
    expect(handle).to_have_attribute('aria-label','Resize Layers and Properties')
    expect(handle).to_have_attribute('aria-orientation','horizontal')
    def sizes():
        return dock.evaluate("""el=>['.gs-layers-window','.gs-properties-window']
                           .map(s=>el.querySelector(s).getBoundingClientRect().height)""")
    def saved():
        return p.evaluate("localStorage.getItem('erdene.graph-studio.v2')")
    before=sizes();graph_before=saved()
    handle.scroll_into_view_if_needed()
    b=handle.bounding_box();x,y=b['x']+b['width']/2,b['y']+b['height']/2
    p.mouse.move(x,y);p.mouse.down();p.mouse.move(x,y+90,steps=8);p.mouse.up()
    dragged=sizes()
    assert dragged[0]>before[0]+55,(width,before,dragged)
    assert dragged[1]<before[1] or width<700,(width,before,dragged)
    expect(dock).to_have_attribute('data-layer-split','')
    assert saved()==graph_before
    handle.press('ArrowUp')
    keyboard=sizes();assert keyboard[0]<dragged[0]
    p.reload(wait_until='domcontentloaded')
    if not dock.is_visible():p.locator('.gs-inspector-toggle').click()
    expect(dock).to_have_attribute('data-layer-split','')
    assert abs(sizes()[0]-keyboard[0])<=2
    handle.dblclick()
    assert dock.get_attribute('data-layer-split') is None
    assert saved()==graph_before
    chart={'type':'diagram','kind':'graph','nodes':[],'edges':[],
      'artboard':{'width':320,'height':320,'heightUnits':100},
      'shapes':[{'type':'pie','x':22,'y':23,'w':54,'h':53,
                 'series':[{'label':f'Item {i+1}','value':i+1,'color':'#336699'} for i in range(10)]}]}
    p.locator('#gs-file').set_input_files({'name':'chart.json','mimeType':'application/json','buffer':json.dumps(chart).encode()})
    shape=p.locator('.gs-canvas g[data-shape="0"]')
    expect(shape).to_be_visible()
    shape.click(force=True)
    props=p.locator('.gs-properties-window')
    assert props.evaluate('e=>e.scrollHeight>e.clientHeight+100')
    props.evaluate('e=>e.scrollTop=250')
    top=props.evaluate('e=>e.scrollTop')
    assert top>100
    shape.click(force=True)
    expect(props.get_by_role('heading',name='Chart properties')).to_be_visible()
    assert abs(props.evaluate('e=>e.scrollTop')-top)<=1,(width,top,props.evaluate('e=>e.scrollTop'))
    p.close()


if __name__=='__main__':
    srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=ROOT))
    threading.Thread(target=srv.serve_forever,daemon=True).start()
    try:
        with sync_playwright() as pw:
            b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'),args=['--no-sandbox','--disable-dev-shm-usage'])
            for width in (1280,390):
                run(b,'http://127.0.0.1:'+str(srv.server_port),width)
    finally:
        srv.shutdown()
    print('Layer splitter pointer, keyboard, reload, reset and draft isolation passed at 1280px and 390px.')
