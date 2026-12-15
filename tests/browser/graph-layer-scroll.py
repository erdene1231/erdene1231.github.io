"""Layer steps keep the real Properties pane, nested layer list and keyboard target."""
import functools, http.server, json, os, threading
from pathlib import Path
from graph_workbench_controls import expand
from playwright.sync_api import expect,sync_playwright
ROOT=Path(__file__).resolve().parents[2]
DOC={'type':'diagram','kind':'graph','nodes':[{'id':'a','label':'A','x':5,'y':6}],'edges':[],
     'shapes':[{'type':'rect','x':10,'y':10,'w':15,'h':10,'text':'shape '+str(i),'fill':'#336699'} for i in range(22)]}
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*a):pass

def run(p,base,tutorial):
    p.route('**/*',lambda r:r.continue_() if r.request.url.startswith(base) else r.abort())
    p.set_default_timeout(8000)
    p.goto(base+('/index.html' if tutorial else '/graph-studio.html?studio=graph'))
    if tutorial:
        p.evaluate("""async graph=>{
          const {mountBlockEditor}=await import('./tutorial-block-editor.js');
          const root=document.createElement('article');document.body.replaceChildren(root);
          const block={key:'graph',...graph};window.editSections=[{title:'Graphs',blocks:[block]}];
          mountBlockEditor(root,editSections,{changed(){}});
        }""",DOC)
        p.get_by_role('button',name='Graph Visualizer Studio',exact=True).click()
        work=p.locator('dialog[open] .gs-workspace')
    else:
        p.locator('#gs-file').set_input_files({'name':'layers.json','mimeType':'application/json','buffer':json.dumps(DOC).encode()})
        work=p.locator('#gs-app .gs-workspace')
    expect(work.locator('.gs-canvas')).to_be_visible()
    if not work.locator('.gs-ins-header > select').is_visible():work.locator('.gs-inspector-toggle').click()
    panel=work.locator('.gs-inspector')
    sel=panel.locator('.gs-ins-header > select')
    sel.select_option('s10')
    details=panel.locator('details[data-properties=shape]')
    details.locator(':scope > summary').click()
    def pos():return panel.locator('.gs-properties-window').evaluate("""e=>({side:e.scrollTop,page:document.scrollingElement.scrollTop,
        modal:e.closest('dialog')?.scrollTop??0,full:e.closest('[data-fullscreen]')?.scrollTop??0})""")
    def center(loc):
        box=loc.bounding_box();return box['x']+box['width']/2,box['y']+box['height']/2
    def as_point(loc):
        loc.scroll_into_view_if_needed();return center(loc)
    # Simulate repeat clicks WITHOUT Playwright automatically scrolling to a target.
    front=panel.get_by_role('button',name='Дүрсийг урд шилжүүлэх',exact=True)
    x,y=as_point(front);before=pos();assert before['side']>100,before
    p.mouse.click(x,y)
    expect(front).to_be_focused()
    assert max(abs(pos()[k]-v) for k,v in before.items())<=1,(before,pos())
    assert details.evaluate('e=>e.open')
    p.mouse.click(x,y);p.keyboard.press('Enter')
    expect(front).to_be_focused()
    assert max(abs(pos()[k]-v) for k,v in before.items())<=1,(before,pos())
    expect(panel.locator('.gs-selection')).to_contain_text('shape 10')
    layers=panel.locator('.gs-layers');expand(panel,'.gs-layers')
    inner=layers.locator('.gs-layer-list')
    # Match a dedicated fixture label unambiguously by its last characters.
    import re
    row=inner.locator('.gs-layer-row').filter(has=p.locator('.gs-layer-select',has_text=re.compile(r'shape 10$')))
    up=row.get_by_role('button',name='Нэг давхаргаар урагшлуулах',exact=True)
    x,y=as_point(up);old=pos();top=inner.evaluate('e=>e.scrollTop');assert top>0,top
    rank=lambda:row.evaluate("r=>[...r.parentElement.querySelectorAll('.gs-layer-row')].indexOf(r)")
    initial=rank()
    p.mouse.click(x,y);expect(up).to_be_focused();assert rank()==initial-1
    assert max(abs(pos()[k]-v) for k,v in old.items())<=1,(old,pos())
    assert abs(center(up)[1]-y)<=2,(y,center(up))
    p.keyboard.press('Enter');expect(up).to_be_focused();assert rank()==initial-2
    down=row.get_by_role('button',name='Нэг давхаргаар хойшлуулах',exact=True)
    x,y=as_point(down);p.mouse.click(x,y);expect(down).to_be_focused()
    assert abs(center(down)[1]-y)<=2 and rank()==initial-1
    assert details.evaluate('e=>e.open') and layers.evaluate('e=>e.open')
    if tutorial:
        work.get_by_role('button',name='Хэрэглэх',exact=True).click()
        assert p.evaluate("editSections[0].blocks[0].shapes.length") == len(DOC['shapes'])
    p.close()

if __name__=='__main__':
    s=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=ROOT))
    threading.Thread(target=s.serve_forever,daemon=True).start()
    try:
        with sync_playwright() as pw:
            b=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'),args=['--no-sandbox','--disable-dev-shm-usage'])
            for w in [1280,390]:
                for modal in [False,True]:
                    run(b.new_page(viewport={'width':w,'height':780}),f'http://127.0.0.1:{s.server_port}',modal)
            b.close()
        print('PASS: no scroll jumps on repeat Properties and Layers actions; retained arrow focus, list anchor, disclosure and tutorial Apply at desktop and phone widths')
    finally:s.shutdown();s.server_close()
