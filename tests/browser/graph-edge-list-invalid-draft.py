"""Invalid edge-list edits are visible, non-mutating, and recoverable in the workbench."""
import json
import functools
import http.server
import os
import threading
from pathlib import Path
from playwright.sync_api import expect, sync_playwright

def run_with_browser(fn,*,touch=False,width=None):
    root=Path(__file__).resolve().parents[2]
    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self,*args):
            pass
    srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=root))
    thread=threading.Thread(target=srv.serve_forever,daemon=True)
    thread.start()
    base=f'http://127.0.0.1:{srv.server_port}'
    try:
        with sync_playwright() as p:
            browser=p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'),args=['--no-sandbox','--disable-dev-shm-usage'])
            viewport={'width':390,'height':844} if touch else {'width':1440,'height':980}
            if width is not None:viewport['width']=width
            page=browser.new_page(viewport=viewport,has_touch=touch,is_mobile=touch)
            page.set_default_timeout(6000)
            page.route('**/*',lambda r:r.continue_() if r.request.url.startswith(base+'/') else r.abort())
            errors=[]
            page.on('pageerror',lambda e:errors.append(str(e)))
            fn(page,base)
            assert not errors, errors
            browser.close()
    finally:
        srv.shutdown()
        srv.server_close()


DOC={
    'type':'diagram','kind':'graph','artboard':{'width':320,'height':320,'heightUnits':100},
    'nodes':[{'id':str(i),'label':str(i),'x':x,'y':y,'size':36}
             for i,x,y in [(1,27,30),(2,66,35),(3,40,58)]],
    'edges':[['1','2']],
    'layers':[{'name':'Graph','indexBase':1,'members':[['node','1'],['node','2'],['node','3'],['edge',0]]}],
}


def exercise(page,base):
    page.add_init_script("localStorage.setItem('erdene.graph-studio.v2',"+json.dumps(json.dumps(DOC))+");")
    page.goto(base+'/graph-studio.html?studio=graph',wait_until='domcontentloaded')
    page.locator('.gs-document:visible g[data-node="1"]').click()
    saved=lambda:page.evaluate("JSON.parse(localStorage.getItem('erdene.graph-studio.v2'))")
    page.locator('.gs-document:visible [data-graph-topology] > summary').click()
    edges=page.locator('.gs-document:visible [data-topology-list=edges]')
    expect(edges).to_have_value('1 2')
    committed=saved()
    invalid='1 2\n\n3 Z 77'
    edges.fill(invalid)
    edges.press('Tab')
    note=page.locator('.gs-document:visible .gs-topology-feedback:visible')
    expect(note).to_contain_text('Мөр 3')
    expect(note).to_contain_text('Жишээ')
    expect(edges).to_have_attribute('aria-invalid','true')
    assert edges.get_attribute('aria-describedby')==note.get_attribute('id')
    expect(edges).to_have_value(invalid)
    assert saved()==committed
    page.locator('.gs-document:visible g[data-node="2"]').click()
    expect(edges).to_have_value(invalid)
    expect(note).to_be_visible()
    edges.press('Escape')
    expect(edges).to_have_value('1 2')
    expect(note).to_have_count(0)
    assert saved()==committed
    edges.fill(invalid.replace('Z','7'))
    edges.press('Tab')
    expect(page.locator('.gs-document:visible g[data-node] .gs-artboard-node')).to_have_count(7)
    assert saved()['edgeStyles'][-1]['label']=='77'
    assert saved()['edges'][-1][0]=='3'


def additional_regressions(page,base):
    doc=json.loads(json.dumps(DOC))
    doc['nodes'].append({'id':'4','label':'4','x':86,'y':84,'size':20})
    doc['layers'].append({'name':'Second','members':[['node','4']]})
    page.add_init_script("localStorage.setItem('erdene.graph-studio.v2',"+json.dumps(json.dumps(doc))+");")
    page.goto(base+'/graph-studio.html?studio=graph',wait_until='domcontentloaded')
    work=page.locator('.gs-document:visible')
    work.locator('g[data-node="1"]').click()
    saved=lambda:page.evaluate("JSON.parse(localStorage.getItem('erdene.graph-studio.v2'))")
    graph_layer=work.locator('.gs-layer-select[title="Graph"]')
    second_layer=work.locator('.gs-layer-select[title="Second"]')
    expect(graph_layer).to_have_attribute('aria-current','true')
    before=saved()
    second_layer.press('Delete')
    second_layer.press('Backspace')
    assert saved()==before
    # Both paths present the same selected target and object count.
    confirmations=[]
    def confirm(dialog):
        confirmations.append(dialog.message)
        dialog.accept()
    page.on('dialog',confirm)
    graph_layer.press('Delete')
    assert 'Graph' in confirmations[-1] and '4' in confirmations[-1]
    expect(work.locator('g[data-node]')).to_have_count(1)
    work.locator('.gs-canvas').press('Control+z')
    expect(work.locator('g[data-node]')).to_have_count(4)
    work.locator('.gs-canvas').press('Control+Shift+z')
    expect(work.locator('g[data-node]')).to_have_count(1)
    work.locator('.gs-canvas').press('Control+z')
    expect(work.locator('g[data-node]')).to_have_count(4)
    work.locator('g[data-node="1"]').click()
    graph_layer.locator('..').locator('[data-row-action=delete]').click()
    assert confirmations[0]==confirmations[-1]
    expect(work.locator('g[data-node]')).to_have_count(1)
    work.locator('.gs-canvas').press('Control+z')
    expect(work.locator('g[data-node]')).to_have_count(4)
    work.locator('g[data-node="1"]').click()
    if work.locator('[data-graph-topology]').get_attribute('open') is None:
        work.locator('[data-graph-topology] > summary').click()
    work.locator('[data-layer-direction]').select_option('directed')
    work.locator('[data-mode-tool=edge]').click()
    work.locator('g[data-node="2"]').click()
    work.locator('g[data-node="3"]').click()
    assert saved()['edgeStyles'][-1]['direction']=='forward'
    expect(work.locator('.gs-foot [role=status]')).to_contain_text('2 → 3')
    work.locator('[data-tool-option=edge-direction]').select_option('reverse')
    work.locator('g[data-node="1"]').click()
    work.locator('g[data-node="3"]').click()
    assert saved()['edgeStyles'][-1]['direction']=='reverse'
    expect(work.locator('.gs-foot [role=status]')).to_contain_text('1 ← 3')
    assert saved()['edgeStyles'][0]['direction']=='forward'
    # Appending the same layer through Properties also inherits arrows.
    work.locator('[data-mode-tool=select]').click()
    work.locator('g[data-node="1"]').click()
    edge_list=work.locator('[data-topology-list=edges]')
    edge_list.fill(edge_list.input_value()+'\n3 2 17')
    edge_list.press('Tab')
    assert saved()['edgeStyles'][-1]['direction']=='forward'
    assert saved()['edgeStyles'][-1]['label']=='17'
    draft=saved()

    def upload(content):
        page.locator('#gs-file').set_input_files({'name':'test.json','mimeType':'application/json','buffer':content})
    banner=page.locator('#gs-json-error')
    count=page.locator('#gs-tabs [role=tab]').count()
    upload(b'{')
    expect(banner).to_contain_text('JSON')
    expect(banner).to_be_visible()
    assert banner.bounding_box()['height']>1
    upload(b'{"type":"diagram","kind":"graph","nodes":[]}')
    expect(banner).to_be_visible()
    expect(banner).to_contain_text('nodes ба edges')
    assert page.locator('#gs-tabs [role=tab]').count()==count
    assert saved()==draft
    valid=json.dumps(DOC).encode().ljust(100000)
    upload(valid+b' ')
    expect(banner).to_contain_text('100 000')
    assert page.locator('#gs-tabs [role=tab]').count()==count
    upload(valid)
    expect(page.locator('#gs-tabs [role=tab]')).to_have_count(count+1)
    expect(banner).to_be_hidden()
    assert saved()==draft


def mobile_layer_drag(page,base):
    doc=json.loads(json.dumps(DOC))
    doc['nodes'].append({'id':'4','label':'4','x':86,'y':84,'size':20})
    doc['layers'].append({'name':'Second','members':[['node','4']]})
    page.add_init_script("localStorage.setItem('erdene.graph-studio.v2',"+json.dumps(json.dumps(doc))+");")
    page.goto(base+'/graph-studio.html?studio=graph',wait_until='domcontentloaded')
    work=page.locator('.gs-document:visible')
    layers=work.locator('.gs-layers')
    if not work.locator('.gs-inspector').is_visible():
        work.locator('.gs-inspector-toggle').tap()
    if not layers.is_visible():
        work.locator('.gs-mobile-layers').tap()
    expect(layers).to_be_visible()
    if not layers.evaluate('node=>node.open'):
        layers.locator('summary').tap()
    work.get_by_role('separator').first.press('End')
    graph_row=layers.locator('.gs-layer-row:has(.gs-layer-select[title="Graph"])')
    second_row=layers.locator('.gs-layer-row:has(.gs-layer-select[title="Second"])')
    grip=graph_row.locator('[data-layer-drag-grip]')
    expect(grip).to_have_css('touch-action','none')
    assert graph_row.locator('.gs-layer-select').evaluate("e=>getComputedStyle(e).touchAction")!='none'
    grip.scroll_into_view_if_needed()
    cdp=page.context.new_cdp_session(page)
    def touch(kind,x=None,y=None):
      cdp.send('Input.dispatchTouchEvent',{'type':kind,'touchPoints':[] if x is None else [{'x':x,'y':y,'id':1}]})
    rect=grip.bounding_box()
    x=round(rect['x']+rect['width']/2);y=round(rect['y']+rect['height']/2)
    touch('touchStart',x,y)
    touch('touchMove',x,y-12)
    expect(layers.locator('.gs-layer-list')).to_have_attribute('data-layer-dragging','')
    other=second_row.bounding_box()
    to=round(other['y']+other['height']*.2)
    touch('touchMove',x,to)
    expect(second_row).to_have_attribute('data-layer-drop','above')
    touch('touchEnd')
    order=lambda:layers.locator('.gs-layer-select').evaluate_all('els=>els.map(el=>el.title)')
    assert order()==['Graph','Second'],order()
    graph_row.locator('.gs-layer-select').press('Alt+ArrowDown')
    assert order()==['Second','Graph'],order()
    graph_row.locator('.gs-layer-select').press('Alt+ArrowUp')
    assert order()==['Graph','Second'],order()


def tab_and_layer_labels(page,base):
    doc=json.loads(json.dumps(DOC))
    doc['nodes'].append({'id':'4','label':'1','x':86,'y':84,'size':20})
    doc['layers'].append({'name':'Second','members':[['node','4']]})
    page.add_init_script("localStorage.setItem('erdene.graph-studio.v2',"+json.dumps(json.dumps(doc))+");")
    page.goto(base+'/graph-studio.html?studio=graph',wait_until='domcontentloaded')
    work=page.locator('.gs-document:visible')
    selector=work.locator('.gs-properties-window select').first
    expect(selector.locator('option[value=n0]')).to_have_text('Орой · 1 · Graph')
    expect(selector.locator('option[value=n3]')).to_have_text('Орой · 1 · Second')
    tabbar=page.locator('#gs-tabs')
    page.locator('#gs-tab-new').click()
    new_graph=page.locator('#gs-template-dialog')
    new_graph.locator('#gs-template-apply').click()
    tabs=tabbar.get_by_role('tab')
    expect(tabs).to_have_count(2)
    expect(tabs.nth(1)).to_have_attribute('title','Граф 2 · Ноорог')
    page.locator('#gs-tab-new').click()
    new_graph.locator('#gs-template-grid button').nth(2).click()
    name=new_graph.locator('#gs-template-grid button').nth(2).locator('strong').inner_text()
    new_graph.locator('#gs-template-apply').click()
    expect(tabs).to_have_count(3)
    expect(tabs.nth(2)).to_have_attribute('title',name+' · 3 · Ноорог')
    target=tabs.nth(1).get_attribute('id').split('-')[-1]
    page.locator('#gs-tab-x-'+target).click()
    dialog=page.locator('#gs-tab-close-dialog[open]')
    expect(dialog).to_contain_text('Граф 2')
    expect(tabs.nth(2)).to_have_attribute('aria-selected','true')
    page.keyboard.press('Escape')
    expect(dialog).to_have_count(0)
    expect(tabs.nth(2)).to_have_attribute('aria-selected','true')
    page.locator('#gs-tab-x-'+target).click()
    dialog.locator('#gs-tab-close-discard').click()
    expect(tabs).to_have_count(2)
    expect(tabs.nth(1)).to_have_attribute('title',name+' · 3 · Ноорог')
    expect(tabs.nth(1)).to_have_attribute('aria-selected','true')
    page.locator('#gs-file').set_input_files({'name':'test.json','mimeType':'application/json','buffer':json.dumps(DOC).encode()})
    expect(tabs.nth(2)).to_have_attribute('title','Граф 4 · JSON-оос')
    page.locator('#gs-file-menu-toggle').click()
    with page.expect_download():
        page.locator('#gs-export').click()
    expect(tabs.nth(2)).to_have_attribute('title','Граф 4 · JSON татсан')
    work.locator('[data-mode-tool=node]').click()
    work.locator('.gs-canvas').press('Enter')
    expect(tabs.nth(2)).to_have_attribute('title','Граф 4 · JSON хуучирсан')


def viewbar_icons(page,base):
    page.goto(base+'/graph-studio.html?studio=graph',wait_until='domcontentloaded')
    host=page.locator('.gs-document:visible')
    def control(name):
        return host.locator(f'[data-view-icon="{name}"]')
    fit,width,grid,snap=[control(name) for name in ('fitCanvas','fitWidth','grid','magnet')]
    for icon in [fit,width,grid,snap]:
        expect(icon).to_be_visible()
        svg=icon.locator('svg')
        expect(svg).to_have_attribute('aria-hidden','true')
        assert svg.bounding_box()['width']>=15
        assert icon.inner_text()==''
        assert icon.get_attribute('title') and icon.get_attribute('aria-label')
        if page.evaluate("matchMedia('(pointer:coarse)').matches"):
            box=icon.bounding_box()
            assert box['width']>=44 and box['height']>=44,box
    expect(fit).to_have_attribute('aria-label','Самбарыг бүхэлд нь багтаах')
    language=page.locator('#site-language')
    language.select_option('en')
    expect(fit).to_have_attribute('aria-label','Fit the entire canvas')
    expect(width).to_have_attribute('title','Fit canvas width')
    expect(snap).to_have_attribute('aria-label','Snap to grid')
    expect(grid).to_have_attribute('title','Coordinate grid at 5-unit intervals')
    expect(grid).to_have_attribute('aria-pressed','true')
    grid.press('Space')
    expect(grid).to_have_attribute('aria-pressed','false')
    snap.click()
    expect(snap).to_have_attribute('aria-pressed','true')
    expect(grid).to_have_attribute('aria-pressed','true')
    grid.click()
    expect(grid).to_have_attribute('aria-pressed','false')
    expect(snap).to_have_attribute('aria-pressed','false')
    width.click()
    scale=host.locator('.gs-world')
    expect(scale).to_have_attribute('transform','translate(0 0) scale(1)')
    zoom_out=host.get_by_role('button',name='Zoom out',exact=True)
    zoom_out.click()
    prior=scale.get_attribute('transform')
    fit.click()
    assert scale.get_attribute('transform')!=prior


if __name__=='__main__':
    run_with_browser(exercise)
    print('Visible error on Tab, draft through re-render, Escape, and corrected numeric endpoint: PASS')
    run_with_browser(additional_regressions)
    print('Layer keyboard/icon guard, Undo/Redo, edge direction and JSON validation: PASS')
    run_with_browser(mobile_layer_drag,touch=True)
    print('390px mobile layer handle trusted touch and Alt+Up/Down: PASS')
    run_with_browser(tab_and_layer_labels)
    print('Numbered/template tabs, JSON provenance, cancel/discard inactive tabs and disambiguated vertices: PASS')
    run_with_browser(viewbar_icons)
    run_with_browser(viewbar_icons,touch=True,width=1200)
    print('Four viewbar SVG buttons, localized tooltips, keyboard, state, zoom and coarse targets: PASS')
