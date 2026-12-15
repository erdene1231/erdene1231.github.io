"""Real grouped Studio selection, persistence, layout and history."""
import functools
import http.server
import json
import os
from pathlib import Path
import threading
from graph_workbench_controls import expand
from playwright.sync_api import expect, sync_playwright
ROOT=Path(__file__).resolve().parents[2]
DOC={'type':'diagram','kind':'graph',
     'nodes':[{'id':'A','label':'A','x':8,'y':10},{'id':'B','label':'B','x':31,'y':24},{'id':'C','label':'C','x':62,'y':25},{'id':'D','label':'D','x':79,'y':75}],
     'edges':[['A','B'],['B','C']],
     'shapes':[{'type':'rect','x':21,'y':38,'w':15,'h':14,'fill':'#325577','text':'first'},
               {'type':'rect','x':53,'y':38,'w':15,'h':14,'fill':'#ad9494','text':'second'},
               {'type':'text','x':86,'y':89,'text':'third'}],
     'connectors':[{'from':0,'to':1,'direction':'both'}]}
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*a): pass
def main():
    server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=ROOT))
    threading.Thread(target=server.serve_forever,daemon=True).start()
    base='http://127.0.0.1:'+str(server.server_port)
    try:
        with sync_playwright() as pw:
            browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'),args=['--no-sandbox','--disable-gpu','--disable-dev-shm-usage'])
            page=browser.new_page(viewport={'width':1360,'height':960},accept_downloads=True)
            page.route('**/*',lambda r:r.continue_() if r.request.url.startswith(base) else r.abort())
            errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
            page.goto(base+'/graph-studio.html?studio=graph')
            page.locator('#gs-file').set_input_files({'name':'fixture.json','mimeType':'application/json','buffer':json.dumps(DOC).encode()})
            work=page.locator('.gs-workspace');canvas=work.locator('.gs-canvas')
            expect(canvas.locator('[data-node]')).to_have_count(4)
            def local():return page.evaluate("JSON.parse(localStorage.getItem('erdene.graph-studio.v2'))")
            def coords(x,y):
                b=canvas.locator('.gs-coordinate-box').bounding_box()
                return (b['x']+x*b['width']/100,b['y']+y*b['height']/100)
            def drag(a,b):
                page.mouse.move(*a);page.mouse.down();page.mouse.move(*b,steps=6);page.mouse.up()
            def btn(name):return work.get_by_role('button',name=name,exact=True)
            def active(name):return canvas.locator(name).count()
            btn('Олон сонгох').click()
            for key in ('n1','n2','e1','s0','s1','c0'):
                work.locator(f'[data-selection-key="{key}"]').check()
            work.locator('[data-group-selection]').click()
            members=[['node','B'],['node','C'],['edge',1],['shape',0],['shape',1],['connector',0]]
            assert local()['groups']==[members]
            btn('Буцаах').click();assert local()==DOC
            btn('Сэргээх').click();assert local()['groups']==[members]
            # Grouping is persisted, distinct from the ephemeral Multi toggle.
            page.reload()
            expect(btn('Олон сонгох')).to_have_attribute('aria-pressed','false')
            page.mouse.click(*coords(27,44))
            expect(work.locator('.gs-selection')).to_have_text('Бүлэг 1 · 6 объект сонгосон')
            assert active('[data-node].gs-active')==2 and active('[data-shape].gs-shape-active')==2
            assert active('[data-edge].gs-active')==1 and active('[data-connector].gs-active')==1
            drag(coords(27,44),coords(33,50));moved=local()
            assert 5.9<moved['nodes'][1]['x']-31<6.1 and 5.9<moved['shapes'][1]['x']-53<6.1
            assert moved['nodes'][0]==DOC['nodes'][0] and moved['connectors']==DOC['connectors'] and moved['edges']==DOC['edges']
            btn('Буцаах').click();assert local()['groups']==[members] and local()['shapes']==DOC['shapes']
            # Layers selects the group, but reorders actual shapes and remaps references.
            layers=work.locator('.gs-layers');expand(work,'.gs-layers')
            layers.locator('[data-layer-type="group"]').click()
            layers.locator('[data-layer-type=shape][data-layer-id="0"]').locator('..').get_by_role('button',name='Нэг давхаргаар урагшлуулах').click()
            val=local()
            assert val['groups'][0][3:5]==[['shape',1],['shape',0]] and val['connectors'][0]['from']==1
            btn('Буцаах').click()
            # Deleting an unrelated vertex renumbers survivors and drops only incident edges.
            page.mouse.click(*coords(8,10));canvas.focus();page.keyboard.press('Delete')
            assert local()['groups']==[[['node','1'],['node','2'],['edge',0],['shape',0],['shape',1],['connector',0]]]
            btn('Буцаах').click()
            # Delete a selected group; unselected drawings and vertices live on.
            page.mouse.click(*coords(27,44));canvas.focus();page.keyboard.press('Delete')
            val=local();assert 'groups' not in val and 'connectors' not in val and len(val['nodes'])==2 and len(val['shapes'])==1
            btn('Буцаах').click()
            page.mouse.click(*coords(27,44));work.locator('[data-ungroup]').click()
            assert local()==DOC
            btn('Буцаах').click();assert local()['groups']==[members]
            # English portal exposes the same group affordance and leaves content intact.
            page.get_by_role('combobox',name='Сайтын хэл',exact=True).select_option('en')
            page.mouse.click(*coords(27,44));expect(work.locator('[data-ungroup]')).to_have_accessible_name('Ungroup')
            assert not errors,errors
            browser.close();print('PASS: mixed groups, group click & movement, reordering, incident reindex, ungroup, undo/redo, reload and EN')
    finally:
        server.shutdown();server.server_close()
if __name__=='__main__':main()
