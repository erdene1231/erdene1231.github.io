"""Graph Studio selection contract through the local file and Problem Studio routes."""
import json
import os
from pathlib import Path
import runpy
from playwright.sync_api import expect, sync_playwright

here = Path(__file__).parent
fixture = runpy.run_path(str(here/'graph-mobile-workspace.py'))
key = 'erdene.graph-studio.v2'
graph = {'type':'diagram','kind':'graph','artboard':{'width':400,'height':400,'heightUnits':100},
         'nodes':[{'id':'a','label':'A','x':17.125,'y':27,'stroke':'#ff0000','labelSize':14,'annotation':'a note','annotationSize':15},
                  {'id':'b','label':'B','x':76,'y':25,'stroke':'#0000ff','labelSize':26,'annotation':'b note','annotationSize':12}],
         'edges':[['a','b']],'edgeStyles':[{'label':'0','direction':'forward','arrowhead':'open'}],
         'shapes':[{'type':'text','x':22,'y':70,'text':'$x$'}]}

def standalone(browser,origin):
    ctx=fixture['new_context'](browser,1363,936,'mn','light',False)
    library=runpy.run_path(str(here/'graph-library.py'))
    ctx.route('**/@supabase/supabase-js@2/+esm',lambda r:r.fulfill(content_type='text/javascript',body=library['sdk']))
    page=ctx.new_page()
    page.set_default_timeout(5500)
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.add_init_script("if(!localStorage.getItem("+json.dumps(key)+"))localStorage.setItem("+json.dumps(key)+","+json.dumps(json.dumps(graph))+");")
    page.goto(origin+'/graph-studio.html?studio=graph')
    w=page.locator('.gs-document:visible .gs-workspace')
    panel=w.locator('.gs-properties-window')
    pick=panel.locator('.gs-ins-header>select')
    saved=lambda:page.evaluate('k=>JSON.parse(localStorage[k])',key)
    size=panel.locator('[data-vertex-size=label]')
    pick.select_option('n0')
    panel.locator('.gs-board-options').click()
    panel.locator('.gs-board-options').click()
    expect(pick).to_have_value('n0')
    # The vertex color toggle needs its own row on phones. Otherwise
    # the HEX field ends up in the 40 px reset column with its swatch.
    for width in (320,390):
        page.set_viewport_size({'width':width,'height':844})
        page.evaluate('()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r())))')
        if not panel.is_visible():w.locator('.gs-inspector-toggle').click()
        field=panel.locator('.gs-single-paint-field input[type=text]').first
        expect(field).to_be_visible()
        assert field.bounding_box()['width'] >= 100, width
    page.set_viewport_size({'width':1363,'height':936})
    page.evaluate('()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r())))')
    if not panel.is_visible():w.locator('.gs-inspector-toggle').click()
    x=panel.locator('.gs-coordinates input').first
    x.focus()
    page.keyboard.press('Tab')
    assert saved()['nodes']==graph['nodes']
    node=w.locator('.gs-canvas [data-node=a]')
    position=node.get_attribute('transform')
    x.fill('32.25')
    expect(node).not_to_have_attribute('transform',position)
    x.press('Escape')
    expect(node).to_have_attribute('transform',position)
    label=panel.locator('[data-typography-text]').first
    label.fill('S')
    expect(w.locator('[data-node-value=a]')).to_contain_text('S')
    label.press('Escape')
    assert saved()['nodes']==graph['nodes']
    expect(pick).to_have_value('n0')
    w.locator('.gs-canvas [data-node=b]').click(modifiers=['Shift'])
    expect(size).to_have_attribute('placeholder','Холимог')
    size.fill('20')
    size.press('Tab')
    assert saved()['nodes']==[dict(n,labelSize=20) for n in graph['nodes']],saved()['nodes']
    w.get_by_role('button',name='Буцаах',exact=True).click()
    assert saved()['nodes']==graph['nodes']
    w.get_by_role('button',name='Сэргээх',exact=True).click()
    assert saved()['nodes']==[dict(n,labelSize=20) for n in graph['nodes']]
    pick.select_option('n0')
    note=panel.locator('[data-vertex-size=annotation]')
    size.fill('18');size.press('Enter')
    assert saved()['nodes'][0]['annotationSize']==15
    note.fill('21');note.press('Enter')
    assert saved()['nodes'][0]['annotationSize']==21 and saved()['nodes'][0]['labelSize']==18
    panel.locator('[data-vertex-field=annotation] button').click()
    assert 'annotationSize' not in saved()['nodes'][0] and saved()['nodes'][0]['labelSize']==18
    panel.locator('[data-vertex-field=label] button').click()
    assert not {'annotationSize','labelSize'} & saved()['nodes'][0].keys()
    label.fill('Root');label.press('Tab')
    annotation=panel.get_by_role('textbox',name='Оройн тайлбар',exact=True)
    annotation.fill('Above');annotation.press('Tab')
    size.fill('18');size.press('Enter')
    note.fill('21');note.press('Enter')
    def positions():
        return [w.locator('.gs-canvas ['+attr+'=a]').bounding_box() for attr in ['data-node-value','data-note']]
    before=positions()
    assert before[1]['y']+before[1]['height']<before[0]['y']
    box=node.bounding_box()
    cx,cy=box['x']+box['width']/2,box['y']+box['height']/2
    page.mouse.move(cx,cy);page.mouse.down();page.mouse.move(cx+46,cy+31,steps=8);page.mouse.up()
    after=positions()
    for axis in ('x','y'):
        delta=[b[axis]-a[axis] for a,b in zip(before,after)]
        assert delta[0]>10 and abs(delta[0]-delta[1])<1,delta
    moved=saved()['nodes'][0]
    assert moved==dict(graph['nodes'][0],label='Root',annotation='Above',labelSize=18,annotationSize=21,x=moved['x'],y=moved['y'])
    assert saved()['edges']==graph['edges']
    pick.select_option('e0')
    expect(panel.locator('.gs-weight-visible')).to_have_count(0)
    expect(w.locator('.gs-local-notice')).to_have_count(0)
    assert w.locator('[data-edge-label]').evaluate('(el)=>el.firstChild.textContent')=='0'
    panel.locator('[data-edge-dir]').select_option('none')
    expect(panel.get_by_label('Сумны үзүүр',exact=True)).to_be_disabled()
    panel.locator('[data-edge-dir]').select_option('forward')
    assert saved()['edgeStyles']==graph['edgeStyles']
    pick.select_option('s0')
    text=panel.locator('textarea.gs-typography-text')
    text.fill('Монгол');text.press('Enter');text.press_sequentially('$x$');text.press('Tab')
    assert saved()['shapes'][0]['text']=='Монгол\n$x$'
    expected=saved()
    page.reload()
    expect(w.locator('[data-node-value=a]')).to_be_visible()
    assert saved()==expected
    with page.expect_download() as dl:
        page.locator('#gs-file-menu-toggle').click()
        page.locator('#gs-export').click()
    source=Path(dl.value.path()).read_bytes()
    assert json.loads(source)==expected
    page.locator('#gs-file').set_input_files({'name':'copy.json','mimeType':'application/json','buffer':source})
    expect(page.locator('.gs-document .gs-workspace')).to_have_count(2)
    assert w.locator('[data-edge-label]').evaluate('(el)=>el.firstChild.textContent')=='0'
    images=runpy.run_path(str(here/'graph-raster-images.py'))
    images['chooser'](page,w)
    expect(w.locator('.gs-canvas image')).to_have_count(1)
    expect(panel.get_by_label('Багтаах горим',exact=True)).to_have_count(0)
    image=w.locator('.gs-canvas image')
    expect(image).to_have_attribute('preserveAspectRatio','none')
    before=image.get_attribute('href')
    with page.expect_file_chooser() as event:
        panel.get_by_role('button',name='Зураг солих').click()
    event.value.set_files({'name':'new.jpg','mimeType':'image/jpeg','buffer':images['sample']('JPEG')})
    expect(image).not_to_have_attribute('href',before)
    expect(image).to_have_attribute('preserveAspectRatio','none')
    expect(w.locator('.gs-local-notice')).to_have_count(0)
    for width,height in [(320,568),(390,844),(768,1024),(844,390)]:
        page.set_viewport_size({'width':width,'height':height})
        # Wait for the matchMedia handler to apply the new inspector mode.
        page.evaluate('()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r())))')
        if not panel.is_visible():w.locator('.gs-inspector-toggle').click()
        expect(panel).to_be_visible()
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
        assert panel.evaluate('e=>e.scrollWidth<=e.clientWidth+1'),(width,height)
    page.set_viewport_size({'width':1363,'height':936})
    def download():
        with page.expect_download() as dl:
            page.locator('#gs-file-menu-toggle').click()
            page.locator('#gs-export').click()
        return json.loads(Path(dl.value.path()).read_bytes())
    def submit(name):
        if not page.locator('#gs-library').is_visible():page.locator('#gs-library-toggle').click()
        page.locator('#gs-save-new-graph').click()
        page.locator('#gs-save-as-name').fill(name)
        page.locator('#gs-save-as-name').press('Enter')
    compatible=download()
    assert 'fit' not in compatible['shapes'][-1]
    assert compatible['edgeStyles']==graph['edgeStyles']
    submit('Ordinary edit')
    expect(page.locator('#gs-saved-graphs option:checked')).to_have_text('Ordinary edit')
    assert page.evaluate('graphWrites.map(w=>w.args.p_document)')==[compatible]
    if page.locator('#gs-library').is_visible():page.locator('#gs-library-toggle').click()
    # Import every deferred extension together. Editing another field must
    # neither discard the extensions nor allow overwriting an account graph.
    imported=json.loads(json.dumps(compatible))
    # An old duplicate still opens and exports unchanged. Repair it through the inspector.
    imported['nodes'][0]['label']=imported['nodes'][1]['label']
    imported['edgeStyles'][0]['hideLabel']=True
    imported['shapes'][-1]['fit']='contain'
    imported['shapes'].extend([
        dict(type='path',points=[dict(x=10,y=10),dict(x=40,y=50)],closed=False,join='bevel',cap='square'),
        dict(type='pie',x=10,y=10,w=20,h=20,series=[dict(label='A',value=0,color='#112233')])])
    imported['connectors']=[{'from':len(imported['shapes'])-2,'to':'b','route':'elbow'}]
    page.locator('#gs-file').set_input_files({'name':'extended.json','mimeType':'application/json','buffer':json.dumps(imported).encode()})
    expect(w.locator('.gs-local-notice')).to_be_visible()
    expect(w.locator('[data-edge-label]')).to_have_count(0)
    expect(w.locator('.gs-canvas image')).to_have_attribute('preserveAspectRatio','xMidYMid meet')
    assert download()==imported
    pick.select_option('n0')
    control=panel.locator('[data-typography-text]').first
    control.fill('Edited');control.press('Tab')
    imported['nodes'][0]['label']='Edited'
    assert download()==imported
    submit('Imported file')
    expect(page.locator('#gs-save-as-feedback')).to_contain_text('JSON')
    assert page.evaluate('graphWrites.length')==1
    page.locator('#gs-save-as-cancel').click()
    print('PASS ordinary account save, six imported extensions preserved, incompatible save prevented',flush=True)
    assert not errors,errors
    ctx.close()
    library['server'].shutdown()
    print('PASS live edits, Escape, precision, mixed size, Undo/Redo, Auto, zero weight, JSON, reload and image replacement',flush=True)

def problem(browser,origin):
    path=here/'problem-studio.py'
    setup={'__file__':str(path)}
    exec(path.read_text().split('with sync_playwright() as pw')[0],setup)
    setup['sections'][0]['blocks'].append(dict(graph,key='graph-preview',studioVisual=True))
    page=browser.new_page(viewport={'width':1440,'height':900})
    page.set_default_timeout(8000)
    page.route('**/*',lambda r:r.fulfill(content_type='text/javascript',body=setup['sdk']) if '@supabase/supabase-js' in r.request.url else r.continue_() if r.request.url.startswith(origin+'/') else r.abort())
    page.add_init_script('window.designFixture='+json.dumps(setup['data'])+';window.saveWrites=[];window.sourceWrites=[];window.adminReads=0;window.designDenied=false;')
    page.goto(origin+'/?studio=problem#admin-section')
    page.locator('#search').fill('Breadth')
    page.locator('#problems .problem .open').first.click()
    page.locator('[data-panel=statement]').click()
    page.locator('#admin-statement-document [data-problem-preview]').click()
    preview=page.locator('#ps-document-preview')
    expect(preview).to_contain_text('a note')
    expect(preview.locator('[data-edge-label]')).to_have_text('0')
    assert page.evaluate('saveWrites.length')==0
    page.close()
    print('PASS Problem Studio statement preview',flush=True)

with fixture['serve']() as origin,sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'),args=['--no-sandbox'])
    problem(browser,origin)
    standalone(browser,origin)
    browser.close()
