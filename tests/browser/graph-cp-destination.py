"""CP destinations: separate local scope vs native layer in both existing dialogs."""
import functools
import http.server
import json
import os
from pathlib import Path
import threading
from urllib.parse import parse_qs, urlparse
from playwright.sync_api import expect,sync_playwright
from graph_workbench_controls import expand,workspace_popup,inspector

ROOT=Path(__file__).resolve().parents[2]
KEY='erdene.graph-studio.v2'
ORIGINAL={'type':'diagram','kind':'graph','nodes':[{'id':'old','label':'Keep this','x':21,'y':42}], 'edges':[]}
SAMPLE='4 4\n1 2 1\n2 3 2\n3 4 1\n4 1 2'
WEIGHTS=['1','2','1','2']
SDK="export function createClient(){return {auth:{getSession:async()=>({data:{session:null}}),onAuthStateChange(){}}};}"
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*_):pass

def doc(page,key=KEY):
    return page.evaluate('(k)=>JSON.parse(localStorage.getItem(k))',key)

def check_child(launch,action):
    child=workspace_popup(launch,action)
    params=parse_qs(urlparse(child.url).query)
    assert set(params)=={'workspace'} and len(params['workspace'][0])==36
    scoped=KEY+'.workspace.'+params['workspace'][0]
    assert doc(child)==ORIGINAL
    assert [s['label'] for s in doc(child,scoped)['edgeStyles']]==WEIGHTS
    expect(child.locator('.gs-canvas [data-edge]')).to_have_count(4)
    expect(child.locator('.gs-canvas [data-node="old"]')).to_have_count(0)
    child.locator('.gs-canvas [data-node="1"] :is(rect,circle)').first.click()
    child.get_by_label('Оройн текст',exact=True).fill('Separate edit')
    assert doc(child,scoped)['nodes'][0]['label']=='Separate edit' and doc(child)==ORIGINAL
    child.reload()
    expect(child.locator('.gs-canvas [data-edge-label="1"] title')).to_have_text('2')
    expect(child.locator('.gs-canvas [data-node="1"] title')).to_have_text('Separate edit')
    child.close()
    return scoped

def modal_header(page):
    page.locator('#gs-edge-list-primary').click()
    return page.locator('#gs-edge-list-dialog')

def modal_gallery(page):
    page.locator('.gs-insert-launch').click()
    gallery=page.locator('dialog.gs-insert-dialog')
    gallery.locator('[data-insert-category=graph]').click()
    gallery.locator('[data-insert-item=graph-import]').click()
    gallery.locator('.gs-insert-footer .gs-primary').click()
    return page.locator('dialog.gs-graph-insert-dialog')

def add(scene,page,modal,action):
    modal.locator('input[type=radio][value=layer]').check()
    action.click()
    expect(modal).to_be_hidden()
    expect(scene.locator('.gs-canvas [data-edge]')).to_have_count(4)
    merged=doc(page)
    assert merged['nodes'][0]==ORIGINAL['nodes'][0] and 'groups' not in merged
    assert [m[0] for m in merged['layers'][-1]['members']]==['node']*4+['edge']*4
    assert [s['label'] for s in merged['edgeStyles']]==WEIGHTS
    inspector(scene)
    expand(scene,'.gs-layers')
    expect(scene.locator('.gs-layer-list .gs-layer-select').get_by_text('Оруулсан граф',exact=True)).to_be_visible()
    expect(scene.locator('[data-topology-list=edges]')).to_have_value(SAMPLE.split('\n',1)[1])
    scene.get_by_role('button',name='Буцаах',exact=True).click()
    assert doc(page)==ORIGINAL
    expect(scene.locator('.gs-canvas [data-edge]')).to_have_count(0)

def scenario(page,base,mobile):
    page.add_init_script(f"if(!location.search)localStorage.setItem({json.dumps(KEY)},{json.dumps(json.dumps(ORIGINAL))});")
    page.goto(base+'/graph-studio.html?studio=graph')
    scene=page.locator('#gs-app .gs-workspace')
    dialog=modal_header(page)
    expect(dialog.locator('input[value=new]')).to_be_checked()
    dialog.locator('textarea').fill(SAMPLE)
    if not mobile:
        new=check_child(page,dialog.locator('#gs-edge-list-open'))
        assert doc(page)==ORIGINAL
        dialog=modal_header(page)
    add(scene,page,dialog,dialog.locator('#gs-edge-list-open'))
    scene.locator('.gs-fullscreen').click()
    expect(scene).to_have_attribute('data-fullscreen','')
    cp=modal_gallery(page)
    expect(cp.locator('input[value=layer]')).to_be_checked()
    cp.locator('textarea').fill(SAMPLE)
    cp.locator('input[value=new]').check()
    independent=check_child(page,cp.get_by_role('button',name='Шинэ самбар нээх',exact=True))
    assert doc(page)==ORIGINAL
    if not mobile:assert independent!=new
    expect(scene).to_have_attribute('data-fullscreen','')
    cp=modal_gallery(page);cp.locator('textarea').fill(SAMPLE)
    expect(cp.locator('.gs-graph-insert-preview [data-graph-edge]')).to_have_count(4)
    # Layer creation works with the original fullscreen canvas kept on screen.
    cp.get_by_role('button',name='Самбарт оруулах',exact=True).click()
    expect(scene).to_have_attribute('data-fullscreen','')
    expect(scene.locator('.gs-canvas [data-edge]')).to_have_count(4)
    scene.get_by_role('button',name='Буцаах',exact=True).click()
    assert doc(page)==ORIGINAL
    page.goto(base+'/graph-studio.html?workspace=invalid')
    expect(page.locator('.gs-canvas [data-node="old"]')).to_have_count(0)
    expect(page.locator('#gs-storage')).to_contain_text('Үндсэн самбар өөрчлөгдөөгүй')
    assert doc(page)==ORIGINAL and doc(page,independent)['edges']==[['1','2'],['2','3'],['3','4'],['4','1']]

def run():
    server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=ROOT))
    threading.Thread(target=server.serve_forever,daemon=True).start()
    base=f'http://127.0.0.1:{server.server_port}'
    try:
        with sync_playwright() as pw:
            b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'),args=['--no-sandbox','--disable-gpu'])
            for width in (1320,390):
                p=b.new_page(viewport=dict(width=width,height=930))
                p.set_default_timeout(7500)
                errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
                def route(r):
                    if '@supabase/supabase-js' in r.request.url:r.fulfill(content_type='text/javascript',body=SDK)
                    elif r.request.url.startswith(base):r.continue_()
                    else:r.abort()
                p.context.route('**/*',route)
                scenario(p,base,width==390)
                assert not errors,errors;p.context.close()
            b.close()
        print('PASS weighted sample, header defaults and both destinations, Insert gallery CP fullscreen, native layer weights/Undo, detached separate workspace and reload (desktop/mobile).')
    finally:server.shutdown();server.server_close()

if __name__=='__main__':run()
