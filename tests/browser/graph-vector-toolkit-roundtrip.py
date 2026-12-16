"""Integrated actual Studio → Library → Tutorial Studio → native reader flow.
Owner library calls use a local private-fixture contract; no production writes.
"""
import json
import os
from pathlib import Path
import runpy

from playwright.sync_api import expect, sync_playwright
from tutorial_file_menu import click_tutorial_file_action

F = runpy.run_path(str(Path(__file__).with_name('graph-library.py')))
SOURCE = r'Төлөв $dp[i][j]$'
GRAPH = {
    'type': 'diagram', 'kind': 'graph', 'artboard': {'width':800,'height':480},
    'caption': 'Vector scene fixture',
    'nodes': [{'id':'1','label':'Root','x':14,'y':21,'form':'rect','size':74,'height':40,'radius':12},
              {'id':'2','label':'Leaf','x':88,'y':21,'form':'circle','size':34}],
    'edges': [['1','2']], 'edgeStyles': [{'direction':'forward','width':3,'arrowhead':'open','arrowSize':16}],
    'shapes': [
        {'type':'path','closed':True,'fill':'none','stroke':'#4393ea','width':3,
         'points':[{'x':25,'y':18,'ox':32,'oy':12},{'x':44,'y':18,'ix':40,'iy':14},
                   {'x':48,'y':39,'ox':39,'oy':45},{'x':28,'y':39,'ix':30,'iy':46}]},
        {'type':'text','text':SOURCE,'x':48,'y':52,'size':22},
        {'type':'pie','x':56,'y':25,'w':30,'h':21,
         'series':[{'label':'A','value':6,'color':'#54aaff'},{'label':'B','value':2,'color':'#ed9457'}]},
        {'type':'bar','x':9,'y':64,'w':35,'h':30,
         'series':[{'label':'A','value':5,'color':'#54aaff'},{'label':'B','value':-3,'color':'#ed9457'}]},
        {'type':'table','x':59,'y':62,'w':35,'h':29,'rows':[['Title','kept'],['10','20']], 'merges':[[0,0,1,2]]},
        {'type':'rect','x':8,'y':40,'w':15,'h':12,'radius':20,'stroke':'#228855','fill':'#116699'},
    ],
    'connectors': [{'from':0,'to':4,'width':4,'direction':'both','arrowhead':'open','arrowSize':22}],
    'groups': [[['node','1'],['shape',2],['connector',0]]],
}

def upload(page, doc):
    page.locator('#gs-file').set_input_files({'name':'scene.json','mimeType':'application/json',
                                               'buffer':json.dumps(doc).encode()})
def export(page):
    with page.expect_download() as download:
        page.locator('#gs-file-menu-toggle').click()
        page.get_by_role('button',name='JSON татах',exact=True).click()
    return json.loads(Path(download.value.path()).read_text())

def check_visual(scene,studio):
    assert scene.locator('[data-shape-type="path"] .graph-shape-body').count()==1
    assert 'C' in scene.locator('[data-shape-type="path"] .graph-shape-body').get_attribute('d')
    expect(scene.locator('.graph-math-label')).to_have_attribute('data-math-ready','true',timeout=30000)
    for kind in ('pie','bar','table'):
        expect(scene.locator(f'[data-shape-type="{kind}"]')).to_have_count(1)
    expect(scene.locator('.graph-connector')).to_have_count(2)
    assert scene.locator('rect[rx="12"]').count()>=1 or studio
    assert scene.locator('foreignObject, script').count()==0

def run(browser,width):
    errors=[]
    context=browser.new_context(viewport={'width':width,'height':890},accept_downloads=True)
    def route(r):
        if '@supabase/supabase-js' in r.request.url:
            r.fulfill(content_type='text/javascript',body=F['sdk'])
        elif r.request.url.startswith(F['base']):
            r.continue_()
        else:
            r.abort()
    context.route('**/*',route)
    context.add_init_script(f'window.lesson={json.dumps(F["fixture"])};delete window.lesson.learningRelations;')
    def page():
        p=context.new_page()
        p.on('pageerror',lambda e:errors.append(str(e)))
        p.set_default_timeout(18000)
        return p
    p=page()
    p.goto(F['base']+'/graph-studio.html?studio=graph',wait_until='domcontentloaded',timeout=30000)
    upload(p,GRAPH)
    board=p.locator('.gs-document:visible .gs-canvas')
    expect(board.locator('g.graph-shape[data-shape]')).to_have_count(6)
    # Paint absence is explicit and remains independently editable.
    board.locator('[data-shape="5"].graph-shape').click()
    scope=p.locator('.gs-document:visible .gs-inspector')
    if not scope.is_visible():p.locator('.gs-document:visible .gs-inspector-toggle').click()
    paint=scope.locator('details').filter(has=scope.page.get_by_label('Дүүргэлтгүй',exact=True)).last
    if not paint.evaluate('e=>e.open'):paint.locator(':scope>summary').click()
    scope.get_by_label('Дүүргэлтгүй',exact=True).check()
    scope.get_by_label('Хүрээгүй',exact=True).check()
    rect=board.locator('[data-shape="5"].graph-shape .graph-shape-body')
    expect(rect).to_have_attribute('stroke','none');expect(rect).to_have_attribute('fill','none')
    if width<600:p.locator('.gs-document:visible .gs-inspector-toggle').click()
    p.get_by_role('button',name='+ Дүрс холбох',exact=True).click()
    board.locator('[data-shape="0"].graph-shape').click()
    board.locator('[data-node="2"]').click()
    expect(board.locator('.graph-connector')).to_have_count(2)
    if not scope.is_visible():p.locator('.gs-document:visible .gs-inspector-toggle').click()
    if width<600:scope.locator('.gs-mobile-picker').click()
    scope.locator('.gs-ins-header select').first.select_option('c1')
    details=scope.locator('details[data-properties="connector"]')
    if not details.evaluate('e=>e.open'): details.locator('summary').click()
    for title,n in [('Ирмэгийн зузаан (px)',5),('Сумны хэмжээ (px)',25)]:
        control=scope.get_by_label(title,exact=True)
        control.fill(str(n));control.press('Tab')
    check_visual(board,True)
    state=export(p)
    assert state['connectors'][1]=={'from':0,'to':'2','direction':'forward','width':5,'arrowSize':25},state['connectors']
    assert state['groups']==GRAPH['groups']
    assert state['shapes'][4]['rows'][0][1]=='kept' and state['shapes'][4]['merges']==[[0,0,1,2]]
    upload(p,state)
    expect(board.locator('.graph-connector')).to_have_count(2)
    lib=p.locator('#gs-library')
    if lib.get_attribute('hidden') is not None:p.locator('#gs-library-toggle').click()
    p.locator('#gs-graph-name').fill('Вектор жишээ')
    p.locator('#gs-save-new-graph').click()
    p.locator('#gs-save-as-name').fill('Вектор жишээ')
    p.locator('#gs-save-as-name').press('Enter')
    expect(p.locator('#gs-account-status')).to_contain_text('«Вектор жишээ» граф хадгалагдлаа')
    saved=p.evaluate("JSON.parse(localStorage.getItem('fixture-cloud-user-A'))[0].document")
    assert saved==state,(saved,state)
    p.locator('.gs-document-tab:has([aria-selected=true]) button[id^=gs-tab-x]').click()
    if not lib.is_visible():p.locator('#gs-library-toggle').click()
    p.locator('.gs-library-card[data-graph-id]').filter(has_text='Вектор жишээ').dblclick()
    expect(p.locator('#gs-account-status')).to_contain_text('«Вектор жишээ» графыг нээлээ')
    assert export(p)==state
    editor=page()
    editor.goto(F['base']+'/index.html?studio=tutorial&tutorial-editor=studio-sample#admin-tutorials',wait_until='domcontentloaded',timeout=30000)
    expect(editor.locator('#tutorial-admin-title')).to_have_value('Studio sample',timeout=18000)
    editor.locator('[data-open-block-picker]').first.click()
    editor.locator('dialog[open] [data-block-option=graph-studio]').click()
    editor.locator('[data-insert-graph]').click()
    editor.locator('dialog.graph-library-picker').get_by_role('button',name='Хичээлд хуулж оруулах').click()
    click_tutorial_file_action(editor, '#tutorial-admin-save')
    editor.wait_for_function("window.saved?.sections[0]?.blocks?.[0]?.kind==='graph'")
    block=editor.evaluate('saved.sections[0].blocks[0]')
    assert block['studioVisual'] and {k:v for k,v in block.items() if k not in ('key','studioVisual')}==state,block
    # Run the native renderer through the site entry point for both stored frames.
    reader=page()
    reader.goto(F['base']+'/index.html',wait_until='domcontentloaded',timeout=30000)
    reader.evaluate("""async data=>{
      const {renderExtendedBlock}=await import('./tutorial-block-renderer.js?v=134');
      const main=document.createElement('article');main.className='tutorial-content';document.body.append(main);
      for(const mode of ['responsive','artboard']){
        const host=document.createElement('article');host.id=mode;main.append(host);
        const block=structuredClone(data);
        if(mode==='responsive')delete block.artboard;
        renderExtendedBlock(block,host);
      }
    }""",block)
    check_visual(reader.locator('#responsive'),True)
    check_visual(reader.locator('#artboard'),False)
    assert p.evaluate('document.documentElement.scrollWidth <= innerWidth')
    assert not errors,errors
    screenshot_dir=os.getenv('VECTOR_TOOLKIT_SCREENSHOTS')
    if screenshot_dir:
        p.locator('#gs-library-toggle').click()
        p.screenshot(path=str(Path(screenshot_dir)/f'graph-vector-toolkit-{width}.png'))
    context.close()

if __name__=='__main__':
    try:
        with sync_playwright() as pw:
            browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'),
                args=['--no-sandbox','--disable-dev-shm-usage'])
            for width in (1280,390):run(browser,width)
            browser.close()
        print('PASS: full mixed Graph Studio scene, Library and JSON roundtrip, Tutorial Studio insertion, both real native readers.')
    finally:
        F['server'].shutdown()
