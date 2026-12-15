"""Preview-led Graph Studio Insert gallery, including mobile and tutorial tabs."""
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from functools import partial
from pathlib import Path
from threading import Thread
import json
import os
from playwright.sync_api import expect, sync_playwright

ROOT=Path(__file__).resolve().parents[2]
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args): pass

def button(el,name): return el.get_by_role('button',name=name,exact=True)
def open_gallery(page,category,item=None):
    page.locator('.gs-insert-launch').click()
    dlg=page.locator('dialog.gs-insert-dialog')
    expect(dlg).to_be_visible()
    dlg.locator(f'[data-insert-category="{category}"]').click()
    if item:
        dlg.locator(f'[data-insert-item="{item}"]').click()
    return dlg

def apply(dlg):
    dlg.locator('.gs-insert-footer .gs-primary').click()
    expect(dlg).to_be_hidden()

def save_json(page):
    with page.expect_download() as event:
        page.locator('#gs-file-menu-toggle').click()
        page.locator('#gs-export').click()
    return json.loads(Path(event.value.path()).read_text())

def studio(page,base):
    page.goto(base+'/graph-studio.html?studio=graph')
    workspace=page.locator('.gs-workspace')
    canvas=workspace.locator('.gs-canvas')
    expect(canvas.locator('[data-node]')).to_have_count(5)
    start=save_json(page)
    dialog=open_gallery(page,'shapes','diamond')
    expect(dialog.locator('.gs-insert-preview path')).to_have_count(1)
    dialog.locator('[data-insert-item=diamond]').press('ArrowRight')
    expect(dialog.locator('[data-insert-item=hexagon]')).to_have_attribute('aria-pressed','true')
    apply(dialog)
    expect(canvas.locator('[data-shape-type=path]')).to_have_count(1)
    expect(canvas.locator('[data-shape-handle^=anchor]')).to_have_count(6)
    expect(canvas.locator('[data-node]')).to_have_count(5)

    dialog=open_gallery(page,'charts','pie')
    expect(dialog.locator('.gs-insert-preview [data-sector]')).to_have_count(3)
    apply(dialog)
    expect(workspace.get_by_role('heading',name='Диаграммын тохиргоо')).to_be_visible()
    value=workspace.get_by_label('Утга 2',exact=True)
    value.fill('0');value.press('Tab')
    expect(canvas.locator('[data-sector]')).to_have_count(2)

    dialog=open_gallery(page,'table')
    r=dialog.get_by_label('Мөрийн тоо',exact=True);c=dialog.get_by_label('Баганын тоо',exact=True)
    r.fill('4');c.fill('31');expect(dialog.locator('.gs-primary')).to_be_disabled()
    r.fill('20');c.fill('30');expect(dialog.locator('.gs-insert-preview [data-cell]')).to_have_count(600)
    apply(dialog)
    expect(workspace.get_by_role('heading',name='Хүснэгтийн тохиргоо')).to_be_visible()
    expect(canvas.locator('[data-cell]')).to_have_count(600)

    dialog=open_gallery(page,'diagrams','process')
    expect(dialog.locator('.gs-insert-preview .graph-connector')).to_have_count(2)
    apply(dialog)
    expect(canvas.locator('.graph-connector')).to_have_count(2)
    expect(workspace.locator('[data-layer-folder-toggle]')).to_have_count(1)
    graph=save_json(page)
    assert graph['nodes']==start['nodes'] and graph['edges']==start['edges']
    folder=[row for row in graph['layers'] if 'folder' in row]
    assert len({row['folder'] for row in folder})==1
    assert [row['members'] for row in folder]==[[['shape',3]],[['shape',4]],[['shape',5]],[['connector',0]],[['connector',1]]]
    assert graph['connectors'][1]['from']==4 and graph['connectors'][1]['to']==5
    button(workspace,'Буцаах').click();expect(canvas.locator('.graph-connector')).to_have_count(0)
    button(workspace,'Сэргээх').click();expect(canvas.locator('.graph-connector')).to_have_count(2)
    dialog=open_gallery(page,'text');apply(dialog)
    expect(canvas).to_have_attribute('data-mode','text')
    assert page.evaluate('document.activeElement.matches(".gs-canvas")')
    canvas.press('Enter')
    expect(canvas.locator('[data-shape-type=text]')).to_have_count(1)

    fs=workspace.locator('.gs-fullscreen')
    fs.click();expect(workspace).to_have_attribute('data-fullscreen','')
    dialog=open_gallery(page,'icons','flag')
    dialog.press('Escape');expect(dialog).to_be_hidden()
    expect(workspace).to_have_attribute('data-fullscreen','')
    expect(page.locator('.gs-insert-launch')).to_be_focused()
    fs.click()
    for width in (390,320):
        page.set_viewport_size({'width':width,'height':780})
        page.locator('#site-language').select_option('en')
        dialog=open_gallery(page,'icons')
        expect(dialog.get_by_role('heading',name='Insert into the board')).to_be_visible()
        query=dialog.get_by_role('searchbox',name='Search icons')
        query.fill('no icons match');expect(dialog.locator('.gs-primary')).to_be_disabled()
        query.fill('Өгөгдлийн сан')
        expect(dialog.locator('[data-insert-item]')).to_have_count(1)
        expect(dialog.locator('.gs-insert-preview path')).to_have_count(3)
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
        if out:=os.getenv('GALLERY_SCREENSHOTS'):
            dest=Path(out);dest.mkdir(parents=True,exist_ok=True)
            page.screenshot(path=dest/f'gallery-mobile-{width}.png',animations='disabled')
        apply(dialog)
    expect(canvas.locator('[data-shape-type=path]')).to_have_count(7)
    # A fresh open followed by cancel must not write any scene data.
    stable=save_json(page)
    dialog=open_gallery(page,'graph')
    expect(dialog.locator('[data-insert-item=graph-import]')).to_have_attribute('aria-pressed','true')
    button(dialog,'Cancel').click()
    assert save_json(page)==stable

def short_boards(page):
    page.locator('#site-language').select_option('mn')
    for width,height in [(1280,50),(1280,60),(390,50),(390,60)]:
        page.set_viewport_size({'width':width,'height':840})
        doc={'type':'diagram','kind':'graph','artboard':{'width':320,'height':320,'heightUnits':height},
             'nodes':[{'id':'1','label':'A','x':25,'y':25}],'edges':[]}
        page.locator('#gs-file').set_input_files({'name':'short.json','mimeType':'application/json',
                                                  'buffer':json.dumps(doc).encode()})
        expect(page.locator('.gs-canvas [data-node]')).to_have_count(1)
        dialog=open_gallery(page,'table')
        dialog.get_by_label('Мөрийн тоо',exact=True).fill('20')
        dialog.get_by_label('Баганын тоо',exact=True).fill('30')
        apply(dialog)
        expect(page.locator('.gs-canvas [data-shape-type="table"] [data-cell]')).to_have_count(600)
        saved=save_json(page)
        assert saved['artboard']==doc['artboard']
        shape=saved['shapes'][0]
        assert 0<=shape['y'] and shape['y']+shape['h']<=100
        for category,item in [('charts','pie'),('diagrams','hierarchy')]:
            apply(open_gallery(page,category,item))
        saved=save_json(page)
        assert saved['shapes'][0]==shape and saved['artboard']==doc['artboard']
        assert len(saved['shapes'])==5 and len(saved['connectors'])==2
        for obj in saved['shapes']:
            assert obj['x']>=0 and obj['x']+obj['w']<=100.000001
            assert obj['y']>=0 and obj['y']+obj['h']<=100.000001

def tutorial(page,base):
    page.set_viewport_size({'width':1280,'height':875})
    page.evaluate("localStorage.setItem('erdene:site-language','mn')")
    page.goto(base+'/index.html')
    page.evaluate("""async () => {
      const {mountBlockEditor}=await import('/tutorial-block-editor.js');
      const root=document.createElement('main');document.body.replaceChildren(root);
      window.sections=[{key:'s',title:'Geometry',blocks:[{
        type:'diagram',kind:'graph',nodes:[{id:'1',label:'A',x:25,y:25}],edges:[]
      }]}];
      mountBlockEditor(root,sections,{changed:()=>{}});
    }""")
    button(page,'Graph Visualizer Studio').click()
    outer=page.locator('dialog.gs-dialog:not(.gs-insert-dialog)')
    dialog=open_gallery(page,'diagrams','hierarchy')
    if out:=os.getenv('GALLERY_SCREENSHOTS'):
        page.screenshot(path=Path(out)/'gallery-desktop.png',animations='disabled')
    dialog.press('Escape');expect(outer).to_be_visible()
    dialog=open_gallery(page,'diagrams','hierarchy');apply(dialog)
    button(outer,'Хэрэглэх').click()
    expect(outer).to_be_hidden()
    assert page.evaluate('sections[0].blocks[0].shapes.length')==3
    assert page.evaluate('sections[0].blocks[0].layers.filter(row=>row.folder).length')==5

def run():
    server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=ROOT))
    Thread(target=server.serve_forever,daemon=True).start()
    try:
      with sync_playwright() as p:
        browser=p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'),args=['--no-sandbox','--disable-dev-shm-usage','--disable-gpu'])
        page=browser.new_page(accept_downloads=True,viewport=dict(width=1280,height=875))
        base=f'http://127.0.0.1:{server.server_port}';errors=[]
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.route('**/*',lambda r:r.abort() if not r.request.url.startswith(base)
          else r.fulfill(body='',content_type='text/javascript') if '/app.js?' in r.request.url else r.continue_())
        studio(page,base);short_boards(page);tutorial(page,base);assert not errors,errors
        print('PASS: editable inserts, native previews, chart & table properties, limits and dimensions, icon search, bilingual phone/desktop, focused fullscreen cancel, tutorial Apply.')
    finally: server.shutdown();server.server_close()

if __name__=='__main__': run()
