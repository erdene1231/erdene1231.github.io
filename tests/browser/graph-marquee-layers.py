"""Real Studio pointer selection, layers, link remap, storage and undo."""
import functools, http.server, json, os, threading
from pathlib import Path
from graph_workbench_controls import expand
from playwright.sync_api import expect, sync_playwright
ROOT=Path(__file__).resolve().parents[2]
DOC={'type':'diagram','kind':'graph','nodes':[{'id':'A','label':'A','x':20,'y':25},{'id':'B','label':'B','x':48,'y':25},{'id':'C','label':'C','x':85,'y':75}],
     'edges':[['A','B'],['B','C']],'shapes':[{'type':'rect','x':14,'y':38,'w':12,'h':12,'fill':'#325577','text':'first'},{'type':'rect','x':41,'y':38,'w':12,'h':12,'fill':'#ad9494','text':'second'},{'type':'text','x':85,'y':88,'text':'third'}],
     'connectors':[{'from':0,'to':1,'direction':'both'}]}
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*a): pass
def drag(p,a,b):
    p.mouse.move(*a);p.mouse.down();p.mouse.move(*b,steps=6);p.mouse.up()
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
            work=page.locator('.gs-workspace');canvas=work.locator('.gs-canvas');expect(canvas.locator('[data-node]')).to_have_count(3)
            def read():return page.evaluate("JSON.parse(localStorage.getItem('erdene.graph-studio.v2'))")
            def coords(x,y):
                b=canvas.locator('.gs-coordinate-box').bounding_box();return (b['x']+x*b['width']/100,b['y']+y*b['height']/100)
            def checked():return set(work.locator('[data-selection-key]:checked').evaluate_all('(es)=>es.map(e=>e.dataset.selectionKey)'))
            def btn(name):return work.get_by_role('button',name=name,exact=True)
            btn('Олон сонгох').click()
            # Paint while dragging, including reverse drag. Release selects strictly enclosed objects.
            page.mouse.move(*coords(62,60));page.mouse.down();page.mouse.move(*coords(5,9),steps=5)
            expect(canvas.locator('.gs-marquee')).to_be_visible();assert canvas.locator('.gs-marquee').evaluate("el=>getComputedStyle(el).fillOpacity")!='0'
            page.mouse.up();expect(canvas.locator('.gs-marquee')).to_have_count(0)
            assert checked()=={'n0','n1','e0','s0','s1','c0'},checked()
            # A partly enclosed third vertex is not selected; Shift extends the selection.
            page.keyboard.down('Shift');drag(page,coords(74,65),coords(97,95));page.keyboard.up('Shift')
            assert checked()=={'n0','n1','n2','s0','s1','e0','s2','c0'},checked()
            # Escape cancels an in-flight box without clearing selection.
            page.mouse.move(*coords(5,6));page.mouse.down();page.mouse.move(*coords(30,32),steps=4);page.keyboard.press('Escape');page.mouse.up()
            assert len(checked())==8 and canvas.locator('.gs-marquee').count()==0
            # Space + drag in Multi pans instead of selecting; zoom then select using screen-space.
            cam=canvas.locator('.gs-world').get_attribute('transform')
            page.keyboard.down('Space');drag(page,coords(3,3),coords(8,9));page.keyboard.up('Space')
            assert cam!=canvas.locator('.gs-world').get_attribute('transform') and len(checked())==8
            btn('Томруулах').click();canvas.scroll_into_view_if_needed()
            drag(page,coords(7,15),coords(57,55));assert checked()=={'n0','n1','s0','s1','e0','c0'},checked()
            # Move mixed set via keyboard as one edit; its bound connector follows both shapes.
            canvas.focus();page.keyboard.press('ArrowRight');val=read()
            assert val['nodes'][0]['x']==21 and val['shapes'][1]['x']==42 and val['nodes'][2]['x']==85
            btn('Буцаах').click();assert read()==DOC
            # Pointer group move from a selected shape moves both shapes and vertices.
            drag(page,coords(6,10),coords(57,56));before=read();drag(page,coords(20,44),coords(24,48));after=read()
            assert 3.5<after['nodes'][0]['x']-before['nodes'][0]['x']<4.5 and 3.5<after['shapes'][1]['x']-before['shapes'][1]['x']<4.5
            btn('Буцаах').click();assert read()==DOC
            # Batch deletion preserves last-vertex guard and removes links incident to selected drawings.
            drag(page,coords(7,30),coords(31,57));assert checked()=={'s0'},checked()
            canvas.focus();page.keyboard.press('Delete');assert len(read()['shapes'])==2 and not read().get('connectors');btn('Буцаах').click()
            # Layers: selection via separate accessible rows, move shape one level and keep link identity.
            btn('Олон сонгох').click();layers=work.locator('.gs-layers');expand(work,'.gs-layers')
            first=layers.locator('[data-layer-type=shape][data-layer-id="0"]');first.click()
            assert work.locator('.gs-selection').inner_text().find('first')!=-1
            first.locator('..').get_by_role('button',name='Нэг давхаргаар урагшлуулах').click()
            val=read();assert [s.get('text') for s in val['shapes']]==['second','first','third'] and val['connectors'][0]['from']==1
            page.reload();expect(page.locator('.gs-canvas [data-shape="1"] .graph-shape-label')).to_have_text('first')
            # Shapes-only mode still allows marquee/multi with no legacy nodes or edges.
            shapes_only={**DOC,'shapesOnly':True}
            page.locator('#gs-file').set_input_files({'name':'shapes.json','mimeType':'application/json','buffer':json.dumps(shapes_only).encode()})
            btn('Олон сонгох').click();drag(page,coords(7,30),coords(57,58));assert checked()=={'s0','s1','c0'},checked()
            assert not errors,errors
            # Mobile shows accessible layer and multi switches without horizontal page overflow.
            page.set_viewport_size({'width':390,'height':800});layers.locator('summary').click();expect(layers.locator('[data-layer-type=shape]')).to_have_count(3)
            assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
            browser.close();print('PASS: Studio marquee in both directions, exact containment, mixed selection, Shift, Escape, zoom/pan, group edits, layers, persistence, mobile and shapes-only')
    finally:server.shutdown();server.server_close()
if __name__=='__main__':main()
