"""Raster + resized geometry through Graph Studio, Library, and Tutorial Studio.
The app uses a private locally mocked account. No live accounts/records are used.
"""
import base64
import json
import os
from pathlib import Path
import runpy
from playwright.sync_api import expect, sync_playwright
from tutorial_file_menu import click_tutorial_file_action
from graph_workbench_controls import inspector

F=runpy.run_path(str(Path(__file__).with_name('graph-library.py')))
DRAFT='erdene.graph-studio.v2'
PNG=base64.b64decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jC/QAAAAASUVORK5CYII=')
PATH={'type':'path','width':5,'stroke':'#369ac7','fill':'none','closed':True,'points':[
    {'x':14,'y':18,'ox':18,'oy':15},{'x':32,'y':21,'ix':28,'iy':14},{'x':23,'y':38}]}
HIDDEN_PATH={'type':'path','width':7,'stroke':'none','fill':'none','closed':False,
             'points':[{'x':57,'y':14},{'x':78,'y':23}]}
START={'type':'diagram','kind':'graph','nodes':[{'id':'1','label':'A','x':13,'y':70}], 'edges':[],
       'shapes':[PATH,HIDDEN_PATH], 'artboard':{'width':800,'height':480,'heightUnits':200}}

def run(browser,width):
    context=browser.new_context(viewport=dict(width=width,height=880),accept_downloads=True)
    errors=[]
    def route(request):
        url=request.request.url
        if '@supabase/supabase-js' in url: request.fulfill(content_type='text/javascript',body=F['sdk'])
        elif url.startswith(F['base']): request.continue_()
        else: request.abort()
    context.route('**/*',route)
    context.add_init_script(f'window.lesson={json.dumps(F["fixture"])};delete window.lesson.learningRelations;')
    def new_page():
        page=context.new_page()
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.set_default_timeout(16000)
        return page
    p=new_page()
    p.goto(F['base']+'/graph-studio.html?studio=graph',wait_until='domcontentloaded')
    p.locator('#gs-file').set_input_files({'name':'fixture.json','mimeType':'application/json','buffer':json.dumps(START).encode()})
    scene=p.locator('#gs-app .gs-workspace')
    board=scene.locator('.gs-canvas')
    expect(board.locator('[data-shape-type=path]')).to_have_count(2)
    guide=board.locator('.gs-unpainted-path-guide')
    expect(guide).to_have_count(1)
    expect(guide).to_have_attribute('stroke','#fff')
    expect(guide).to_have_attribute('stroke-width','1')
    expect(guide).to_have_attribute('vector-effect','non-scaling-stroke')
    expect(guide.locator('..').locator('.graph-shape-body')).to_have_attribute('stroke','none')
    expect(guide.locator('..').locator('.graph-shape-body')).to_have_attribute('fill','none')
    open_gallery=scene.locator('.gs-insert-launch')
    open_gallery.click()
    dialog=p.locator('dialog.gs-insert-dialog')
    image_item=dialog.locator('[data-insert-item="image-file"]')
    tab=dialog.locator('[data-insert-category="image"]')
    if tab.count(): tab.click()
    image_item.click()
    with p.expect_file_chooser() as chooser:
        dialog.locator('.gs-insert-footer .gs-primary').click()
    chooser.value.set_files({'name':'pixel.png','mimeType':'image/png','buffer':PNG})
    picture=board.locator('[data-shape-type=image] image')
    expect(picture).to_have_count(1)
    draft=lambda:p.evaluate('(k)=>JSON.parse(localStorage.getItem(k))',DRAFT)
    image=draft()['shapes'][2]
    assert image['type']=='image' and image['lockAspect'] and image['src'].startswith('data:image/')
    assert draft()['shapes'][0]==PATH
    # Ctrl+Alt-only corner resizing of a real Pen object on this tall artboard.
    # Assert the Bézier tangent coordinates changed while the 5px stroke did not.
    if width>600:
        scene.get_by_role('button',name='Графыг бүхэлд нь багтаах',exact=True).click()
        body=board.locator('[data-shape-type=path] .graph-shape-body').first
        point=body.evaluate("p=>{ const q=p.getPointAtLength(p.getTotalLength()*0.02).matrixTransform(p.getScreenCTM());return {x:q.x,y:q.y}; }")
        p.keyboard.down('Control');p.keyboard.down('Alt')
        p.mouse.click(point['x'],point['y'])
        p.keyboard.up('Alt');p.keyboard.up('Control')
        handles=board.locator('[data-object-resize-handle]')
        expect(handles).to_have_count(4)
        expect(board.locator('[data-shape="0"].gs-shape-active')).to_have_count(1)
        target=board.locator('[data-object-resize-handle=se]').bounding_box()
        assert target
        x=target['x']+target['width']/2;y=target['y']+target['height']/2
        p.mouse.move(x,y);p.mouse.down();p.mouse.move(x+24,y+32,steps=8);p.mouse.up()
        resized=draft()['shapes'][0]
        assert resized['points'][0]['ox']!=PATH['points'][0]['ox']
        assert resized['width']==PATH['width'] and resized['stroke']==PATH['stroke']
        p.keyboard.press('Control+z')
        assert draft()['shapes'][0]==PATH and draft()['shapes'][2]==image
        p.keyboard.press('Control+Shift+z')
        assert draft()['shapes'][0]==resized and draft()['shapes'][2]==image
    inspector(scene)
    lib=p.locator('#gs-library')
    if lib.get_attribute('hidden') is not None:p.locator('#gs-library-toggle').click()
    p.locator('#gs-graph-name').fill('Зурагтай зураглал')
    p.locator('#gs-save-new-graph').click()
    expect(p.locator('#gs-account-status')).to_contain_text('граф хадгалагдлаа')
    saved=p.evaluate("JSON.parse(localStorage.getItem('fixture-cloud-user-A'))[0].document")
    expected=draft();expected.setdefault('edgeStyles',[])
    assert saved==expected,(set(saved),set(expected))
    p.locator('#gs-open-graph').click()
    expect(p.locator('#gs-account-status')).to_contain_text('графыг нээлээ')
    expect(picture).to_have_attribute('href',image['src'])
    editor=new_page()
    editor.goto(F['base']+'/index.html#admin-tutorials',wait_until='domcontentloaded')
    expect(editor.locator('#tutorial-admin-title')).to_have_value('Studio sample',timeout=18000)
    editor.locator('[data-insert-graph]').click()
    editor.locator('dialog.graph-library-picker').get_by_role('button',name='Хичээлд хуулж оруулах').click()
    click_tutorial_file_action(editor, '#tutorial-admin-save')
    editor.wait_for_function("window.saved?.sections[0]?.blocks?.[0]?.kind==='graph'")
    block=editor.evaluate('saved.sections[0].blocks[0]')
    assert {k:v for k,v in block.items() if k!='key'}==saved
    reader=new_page()
    reader.goto(F['base']+'/index.html',wait_until='domcontentloaded')
    reader.evaluate("""async block=>{
      const {renderExtendedBlock}=await import('./tutorial-block-renderer.js?v=139');
      const main=document.createElement('article');main.id='image-roundtrip';main.className='tutorial-content';document.body.append(main);
      for(const mode of ['responsive','artboard']){
        const host=document.createElement('article');host.id=mode;main.append(host);
        const doc=structuredClone(block);if(mode==='responsive')delete doc.artboard;
        renderExtendedBlock(doc,host);
      }
    }""",block)
    for frame in ('responsive','artboard'):
        node=reader.locator(f'#image-roundtrip #{frame} [data-shape-type=image] image')
        expect(node).to_have_attribute('href',image['src'])
        assert node.bounding_box()['height'] > 0
        expect(reader.locator(f'#image-roundtrip #{frame} .gs-unpainted-path-guide')).to_have_count(0)
        assert saved['shapes'][1]==HIDDEN_PATH
    assert not errors,errors
    context.close()

if __name__=='__main__':
    try:
        with sync_playwright() as pw:
            browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'),args=['--no-sandbox'])
            for width in (1310,390):run(browser,width)
            browser.close()
        print('PASS: raster upload, native Graph Studio geometry, private Library, actual Tutorial Studio, and both reader renderers (desktop/mobile).')
    finally:
        F['server'].shutdown()
