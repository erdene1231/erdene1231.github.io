"""Browser-level edge/vertex lists, zero-based merges, unfilled CP preview."""
import functools
import http.server
import json
import os
import threading
from pathlib import Path
from playwright.sync_api import expect, sync_playwright

ROOT=Path(__file__).resolve().parents[2]
SAMPLE='5\n1 2\n3 4'
A={'width':320,'height':320,'heightUnits':100}
BASE={'type':'diagram','kind':'graph','artboard':A,'nodes':[],'edges':[]}


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*_):
        pass


def run(browser,url):
    p=browser.new_page(viewport={'width':1380,'height':980})
    p.set_default_timeout(6000)
    p.context.route('**/*',lambda r:r.continue_() if r.request.url.startswith(url+'/') else r.abort())
    errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
    p.goto(url+'/graph-studio.html?studio=graph',wait_until='domcontentloaded')
    canvas=p.locator('.gs-canvas')
    saved=lambda:p.evaluate("JSON.parse(localStorage.getItem('erdene.graph-studio.v2'))")
    def open_doc(doc):
        p.locator('#gs-file').set_input_files({'name':'test.json','mimeType':'application/json','buffer':json.dumps(doc).encode()})
        p.wait_for_function('(doc)=>JSON.parse(localStorage.getItem("erdene.graph-studio.v2"))?.nodes[0]?.id===doc.nodes[0]?.id',arg=doc)
    open_doc(BASE)
    p.locator('#gs-edge-list-primary').click()
    modal=p.locator('#gs-edge-list-dialog');modal.locator('textarea').fill(SAMPLE)
    preview=modal.locator('svg.graph-artboard-view')
    expect(preview.locator('[data-node-id] .artboard-node-body[fill=none]')).to_have_count(5)
    expect(preview.locator('path.artboard-edge')).to_have_count(2)
    assert all(x>3 for x in preview.locator('path.artboard-edge').evaluate_all('els=>els.map(e=>e.getTotalLength())'))
    modal.locator('input[value=layer]').check()
    modal.locator('#gs-edge-list-open').click()
    expect(canvas.locator('[data-node] .gs-artboard-node[fill=none]')).to_have_count(5)
    expect(canvas.locator('path.gs-edge-line')).to_have_count(2)
    before=saved()
    assert 'groups' not in before
    body=canvas.locator('g[data-node="1"] .gs-artboard-node')
    pos=body.bounding_box()
    x,y=(pos['x']+pos['width']/2,pos['y']+pos['height']/2)
    p.mouse.move(x,y);p.mouse.down();p.mouse.move(x+28,y+22,steps=5);p.mouse.up()
    after=saved()
    assert after['nodes'][0]['x']!=before['nodes'][0]['x']
    assert after['nodes'][1:]==before['nodes'][1:]

    first={'id':'a','label':'1','x':23,'y':25,'size':38}
    last={'id':'b','label':'2','x':67,'y':64,'form':'rect','height':28,'radius':6,'size':54,
          'fill':'#223344','stroke':'#ccbbdd','strokeWidth':3.5,'labelSize':25}
    open_doc({**BASE,'nodes':[first,last],'edges':[['a','b']], 'layers':[{
      'name':'Graph only','indexBase':1,'members':[['node','a'],['node','b'],['edge',0]]
    }]})
    p.locator('g[data-node="a"] .gs-artboard-node').click()
    p.locator('[data-graph-topology] > summary').click()
    vertices=p.locator('[data-topology-list=vertices]')
    edges=p.locator('[data-topology-list=edges]')
    expect(vertices).to_have_value('1\n2')
    expect(edges).to_have_value('1 2')
    vertices.fill('1 root with text\n2 5')
    edges.fill('1 2 test weight')
    assert saved()['nodes'][0]['annotation']=='root with text' and saved()['nodes'][1]['annotation']=='5'
    assert saved()['edgeStyles'][0]['label']=='test weight'
    edges.fill('1 2 test weight\n2 7 4')
    edges.press('Control+Enter')
    expect(vertices).to_have_value('1 root with text\n2 5\n3\n4\n5\n6\n7')
    g=saved()
    assert g['edges'][-1]==['b',g['nodes'][-1]['id']]
    assert g['edgeStyles'][-1]['label']=='4'
    assert {k:g['nodes'][-1][k] for k in ('fill','stroke','strokeWidth','labelSize','form','height','radius','size')}=={k:last[k] for k in ('fill','stroke','strokeWidth','labelSize','form','height','radius','size')}

    p.locator('[data-layer-index-base]').select_option('0')
    assert saved()['layers'][0]['indexBase']==0
    expect(edges).to_have_value('0 1 test weight\n1 6 4')
    expect(vertices).to_have_value('0 root with text\n1 5\n2\n3\n4\n5\n6')
    # Exercise a live numeric slider with the keyboard, in the actual Properties window.
    slider=p.locator('.gs-properties-window [data-size-slider]').first
    expect(slider).to_be_visible()
    slider.focus();slider.press('End')
    assert not errors,errors
    p.close()


if __name__=='__main__':
    server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=ROOT))
    threading.Thread(target=server.serve_forever,daemon=True).start()
    try:
        with sync_playwright() as pw:
            browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'),args=['--no-sandbox','--disable-dev-shm-usage'])
            run(browser,'http://127.0.0.1:'+str(server.server_port))
            browser.close()
    finally:
        server.shutdown()
    print('Outline-only CP preview, exact topology text edits, appended edges, stable numbering and slider verified.')
