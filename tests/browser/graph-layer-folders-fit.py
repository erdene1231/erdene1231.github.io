"""Standalone graph workbench: real pointer and keyboard regression."""
import functools
import http.server
import json
import math
import os
import threading
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[2]
PICK = '.gs-layer-select'
ART = {'width': 320, 'height': 320, 'heightUnits': 100}
BASE = {'type': 'diagram', 'kind': 'graph', 'nodes': [], 'edges': [], 'artboard': ART}
RECT = {'type': 'rect', 'x': 15, 'y': 15, 'w': 14, 'h': 14, 'text': 'A', 'labelSize': 20}
RECT2 = {**RECT, 'x': 60, 'y': 35, 'text': 'B'}
PATH = {'type': 'path', 'closed': False, 'points': [{'x': 50, 'y': 50, 'ix': 30, 'iy': 50, 'ox': 60, 'oy': 50},
                                                     {'x': 75, 'y': 75, 'ix': 65, 'iy': 75}]}
NODE = lambda i, x, y, size: {'id': i, 'label': i, 'x': x, 'y': y, 'size': size, 'labelSize': 16}


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


def center(item):
    r = item.bounding_box()
    return r['x']+r['width']/2, r['y']+r['height']/2


def drag(p, item, dx, dy, keys=()):
    x, y = center(item)
    p.mouse.move(x, y)
    for key in keys:
        p.keyboard.down(key)
    p.mouse.down()
    p.mouse.move(x+dx, y+dy, steps=5)
    p.mouse.up()
    for key in reversed(keys):
        p.keyboard.up(key)


def run(browser, url):
    with browser.new_context(viewport={'width': 1380, 'height': 980}) as context:
        context.route('**/*', lambda r: r.continue_() if r.request.url.startswith(url+'/') else r.abort())
        context.add_init_script("localStorage.setItem('erdene:site-language','en')")
        p = context.new_page()
        p.set_default_timeout(4500)
        errors = []
        p.on('pageerror', lambda e: errors.append(str(e)))
        p.on('dialog', lambda d: d.accept())
        p.goto(url+'/graph-studio.html', wait_until='domcontentloaded')
        canvas = p.locator('.gs-canvas')
        shape = lambda i: canvas.locator(f'g[data-shape="{i}"] .graph-shape-body').first
        row = lambda i: p.locator(f'{PICK}[data-layer-type="layer"][data-layer-id="{i}"]')
        saved = lambda: p.evaluate("JSON.parse(localStorage.getItem('erdene.graph-studio.v2'))")
        tools = lambda name: p.locator(f'[data-layer-action="{name}"]')

        icon=tools('new')
        expect(icon.locator('svg[aria-hidden="true"]')).to_have_count(1)
        expect(icon).to_have_attribute('aria-label','New layer')
        expect(icon).to_have_attribute('title','New layer')
        assert icon.bounding_box()['width'] <= 34

        def open_doc(doc):
            p.locator('#gs-file').set_input_files({'name':'fixture.json','mimeType':'application/json','buffer':json.dumps(doc).encode()})
            p.wait_for_function('(doc)=>localStorage.getItem("erdene.graph-studio.v2")!==null && JSON.parse(localStorage.getItem("erdene.graph-studio.v2")).nodes.length===doc.nodes.length && (JSON.parse(localStorage.getItem("erdene.graph-studio.v2")).shapes?.length??0)===(doc.shapes?.length??0)', arg=doc)

        p.locator('#gs-file-menu-toggle').click()
        p.locator('#gs-blank-canvas').click()
        expect(canvas).to_have_attribute('data-canvas-height','100')
        assert saved()['nodes']==[] and saved()['edges']==[]
        expect(p.locator('.gs-count')).to_have_text('0 vertices · 0 edges')
        expect(p.locator('.gs-viewbar').get_by_role('button',name='Fit the entire canvas')).to_be_visible()
        if os.getenv('AUDIT_STUDIO_LOCALE'):
            missing=p.locator('body').evaluate(r'''body=>[...body.querySelectorAll('main *')]
                .filter(el=>el.getBoundingClientRect().width && el.getBoundingClientRect().height &&
                   getComputedStyle(el).visibility==='visible'&&!el.matches('option')&&!el.closest('svg,[data-site-no-translate]'))
                .flatMap(el=>[...Array.from(el.childNodes).filter(n=>n.nodeType===3).map(n=>n.textContent),
                 ...['title','aria-label','aria-description','placeholder'].map(k=>el.getAttribute(k)||'')])
                .map(s=>s.trim()).filter(s=>/\p{Script=Cyrillic}/u.test(s))''')
            print('Visible default English locale audit:', sorted(set(missing)))
        toggle=p.locator('[data-show-canvas-grid]')
        expect(canvas.locator('[data-board-grid="minor"]')).to_be_visible()
        toggle.click()
        expect(canvas.locator('[data-board-grid="minor"]')).not_to_be_visible()
        toggle.click()
        expect(canvas.locator('[data-board-grid="minor"]')).to_be_visible()

        open_doc({**BASE,'nodes':[NODE('1',35,30,30)]})
        canvas.locator('g[data-node="1"]').click()
        canvas.press('Delete')
        assert saved()['nodes']==[]
        canvas.press('Control+z')
        assert len(saved()['nodes'])==1
        open_doc({**BASE,'shapes':[RECT,RECT2],'layers':[{'name':'A','members':[['shape',0]]},{'name':'B','members':[['shape',1]]}]})
        expect(p.locator('.gs-count')).to_have_text('0 vertices · 0 edges · 2 shapes')
        row(0).click()
        row(1).click(modifiers=['Control'])
        tools('group-layers').click()
        f=saved()
        assert f['layers'][0].get('folder') is not None and f['layers'][0]['folder']==f['layers'][1].get('folder'), (f, errors, p.locator('.gs-status').inner_text())
        expect(row(1)).to_have_count(0)
        drag(p,shape(0),20,13)
        moved=saved()
        assert moved['shapes'][0]['x']>f['shapes'][0]['x']
        assert math.isclose(moved['shapes'][0]['x']-f['shapes'][0]['x'],moved['shapes'][1]['x']-f['shapes'][1]['x'],abs_tol=.01)
        p.mouse.dblclick(*center(shape(0)))
        expect(row(1)).to_be_visible()
        drag(p,shape(0),16,10)
        opened=saved()
        assert opened['shapes'][0]['x']>moved['shapes'][0]['x'] and opened['shapes'][1]==moved['shapes'][1]
        row(0).click()
        tools('delete').click()
        assert len(saved()['shapes'])==1 and len(saved()['layers'])==1
        tools('clear').click()
        assert saved()['nodes']==[] and 'shapes' not in saved() and 'layers' not in saved()
        canvas.press('Control+z')
        assert len(saved()['shapes'])==1

        open_doc({**BASE,'shapes':[PATH]})
        shape(0).click(position={'x':30,'y':30},force=True)
        if not canvas.locator('[data-shape-handle="out:0"]').count():
            p.locator(f'{PICK}[data-layer-type="shape"]').click()
        h=canvas.locator('[data-shape-handle="out:0"]')
        drag(p,h,20,0,('Control',))
        point=saved()['shapes'][0]['points'][0]
        assert point['ox']>60 and math.isclose(point['ox']-60,30-point['ix'],abs_tol=.04),point

        open_doc({**BASE,'shapes':[RECT,{**RECT2,'y':76}],'nodes':[NODE('1',23,30,34),NODE('2',55,62,42)],
                  'edges':[['1','2']],'edgeStyles':[{'direction':'forward','arrowSize':12,'label':'E','labelSize':16}]})
        original_width=float(shape(0).get_attribute('width'))
        height=p.locator('[data-canvas-height-input]')
        height.fill('95');height.dispatch_event('change')
        assert saved()['artboard']['heightUnits']==95 and 'contentScale' not in saved()['artboard']
        height.fill('30');height.dispatch_event('change')
        assert saved()['artboard']['heightUnits']==30 and math.isclose(saved()['artboard']['contentScale'],30/95)
        assert math.isclose(float(shape(0).get_attribute('width'))/original_width,30/95,rel_tol=.002)
        p.reload(wait_until='domcontentloaded')
        expect(canvas).to_have_attribute('data-canvas-height','30')
        expect(canvas.locator('g[data-node="1"]')).to_have_count(1)

        # Author two vertices: both belong to a single Graph layer, while
        # standalone insertions get distinct paint layers ordered front-to-back.
        open_doc(BASE)
        board_box=canvas.locator('.gs-coordinate-box').bounding_box()
        bx,by,bw,bh=(board_box[k] for k in ('x','y','width','height'))
        p.locator('[data-mode-tool="node"]').click()
        p.mouse.click(bx+bw*.27,by+bh*.25)
        p.mouse.click(bx+bw*.62,by+bh*.60)
        two=saved()
        assert two['layers'][0]['members']==[['node','1'],['node','2']]
        p.locator('[data-mode-tool="edge"]').click()
        canvas.locator('g[data-node="1"]').click()
        canvas.locator('g[data-node="2"]').click()
        assert saved()['layers'][0]['members'][-1]==['edge',0]
        canvas.press('t')
        p.mouse.click(bx+bw*.27,by+bh*.25)
        assert saved()['layers'][-1]['members']==[['shape',0]]
        front=canvas.locator('.gs-scene > [data-scene-layer]')
        assert front.evaluate_all("a=>a.map(x=>x.dataset.sceneLayer)")==['layer:0','layer:1']
        row(1).locator('..').locator('[data-layer-shift="-1"]').click()
        assert saved()['layers'][0]['members']==[['shape',0]]
        assert front.last.locator('g[data-node]').count()==2

        doc={**BASE,'nodes':[NODE('1',20,25,30),NODE('2',60,62,42)],'edges':[['1','2']],
            'edgeStyles':[{'direction':'forward','label':'weight','labelSize':18,'arrowSize':12}],
            'layers':[{'name':'Graph','members':[['node','1'],['node','2'],['edge',0]]}]}
        open_doc(doc)
        row(0).click()
        p.locator('[data-mode-tool="node"]').click()
        b=canvas.locator('.gs-coordinate-box').bounding_box()
        p.mouse.click(b['x']+b['width']*.76,b['y']+b['height']*.50)
        assert saved()['nodes'][-1]['size']==42
        canvas.press('Control+z')
        p.locator('[data-mode-tool="select"]').click()
        n1=canvas.locator('g[data-node="1"]')
        n1.click(modifiers=['Control','Shift'])
        expect(canvas.locator('g[data-node].gs-active')).to_have_count(2)
        expect(canvas.locator('g[data-edge].gs-active')).to_have_count(0)
        drag(p,canvas.locator('[data-node-resize="1"]'),12,12)
        after=saved()
        ratio=after['nodes'][0]['size']/30
        assert ratio>1 and math.isclose(after['nodes'][1]['size']/42,ratio,rel_tol=.002)
        n1.click(modifiers=['Control'])
        handle=lambda tag: canvas.locator(f'[data-object-resize-handle="{tag}"]')
        e=handle('e')
        expect(e).to_be_visible()
        drag(p,e,17,0)
        stretched=saved()
        assert stretched['nodes'][1]['x']>after['nodes'][1]['x'] and stretched['nodes'][1]['size']==after['nodes'][1]['size']
        n1.click(modifiers=['Control','Alt'])
        expect(e).to_have_count(0)
        drag(p,handle('se'),23,21)
        uniform=saved()
        ratio=uniform['nodes'][0]['size']/stretched['nodes'][0]['size']
        assert ratio>1, (uniform,stretched,errors)
        assert math.isclose(uniform['nodes'][1]['size']/stretched['nodes'][1]['size'],ratio,rel_tol=.002)
        assert math.isclose(uniform['edgeStyles'][0]['arrowSize']/stretched['edgeStyles'][0]['arrowSize'],ratio,rel_tol=.002)
        assert math.isclose(uniform['edgeStyles'][0]['labelSize']/stretched['edgeStyles'][0]['labelSize'],ratio,rel_tol=.002)

        open_doc({**BASE,'shapes':[RECT]})
        shape(0).click(modifiers=['Control','Alt'],force=True)
        drag(p,handle('se'),20,20)
        item=saved()['shapes'][0]
        assert item['visualScale']>1 and math.isclose(item['w']/RECT['w'],item['visualScale'],rel_tol=.002)
        assert math.isclose(item['h']/RECT['h'],item['visualScale'],rel_tol=.002)
        # Choosing a shape before drawing a vertex starts a second topology.
        # The Edge tool merges its two graph layers; connectors group differently.
        two_graphs={**BASE,'nodes':[NODE('1',23,24,30)],'shapes':[RECT2],
          'layers':[{'name':'Graph A','members':[['node','1']]},{'name':'Box','members':[['shape',0]]}]}
        open_doc(two_graphs)
        expect(p.locator('.gs-layers-window .gs-layers')).to_be_visible()
        expect(p.locator('.gs-properties-window .gs-ins-body')).to_be_visible()
        row(1).click()
        p.locator('[data-mode-tool="node"]').click()
        b=canvas.locator('.gs-coordinate-box').bounding_box()
        p.mouse.click(b['x']+b['width']*.77,b['y']+b['height']*.62)
        assert saved()['layers'][2]['members']==[['node','2']]
        p.locator('[data-mode-tool="edge"]').click()
        canvas.locator('g[data-node="1"]').click()
        canvas.locator('g[data-node="2"]').click()
        merged=saved()
        assert len(merged['layers'])==2 and merged['layers'][1]['members']==[['node','1'],['node','2'],['edge',0]]
        canvas.press('Control+z')
        assert len(saved()['layers'])==3 and saved()['edges']==[]
        open_doc({**BASE,'shapes':[RECT,RECT2]})
        control=p.locator('[data-mode-tool="connector"]')
        if not control.is_visible():
            control.locator('xpath=ancestor::details[1]/summary').click()
        control.click()
        p.mouse.click(*center(shape(0)))
        p.mouse.click(*center(shape(1)))
        linked=saved()
        assert [x['members'] for x in linked['layers']]==[[['shape',0]],[['shape',1]],[['connector',0]]]
        assert len({x['folder'] for x in linked['layers']})==1
        p.locator('[data-layer-folder-toggle]').click()
        row(0).click()
        canvas.press('Delete')
        assert len(saved()['shapes'])==1 and len(saved()['layers'])==1 and 'connectors' not in saved()
        canvas.press('Control+z')
        assert saved()==linked
        canvas.press('Control+z')
        assert 'connectors' not in saved()
        assert not errors,errors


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
    print('Graph layer folders, pen handles, grid, locale, blank/clear and fit passed.')
