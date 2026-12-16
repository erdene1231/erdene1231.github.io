"""Real Graph Studio: canvas ranges, table dimensions and backwards-compatible data."""
import functools
import http.server
import json
import os
import threading
from pathlib import Path
from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[2]
KEY = 'erdene.graph-studio.v2'
SHAPE = {
    'type':'table','x':16,'y':12,'w':70,'h':64,
    'rows':[['One','','Three'],['Four','Five','Six'],['Seven','Eight','Nine']],
    'merges':[],'colLabels':['Legacy A','Legacy B','Legacy C'],
    'cellFontSizes':{'0,0':17},
}
DOC={'type':'diagram','kind':'graph','nodes':[],'edges':[],
     'artboard':{'width':400,'height':400,'heightUnits':100},'shapes':[SHAPE]}


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*args):
        pass


def exercise(browser,origin):
    page=browser.new_page(viewport={'width':1440,'height':978})
    page.set_default_timeout(6000)
    errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    page.route('**/*',lambda r:r.continue_() if r.request.url.startswith(origin+'/') else r.abort())
    page.add_init_script(f'if (!localStorage[{json.dumps(KEY)}]) localStorage[{json.dumps(KEY)}]={json.dumps(json.dumps(DOC))};')
    page.goto(origin+'/graph-studio.html?studio=graph',wait_until='domcontentloaded')
    view=page.locator('.gs-document:visible')
    saved=lambda:page.evaluate('(key)=>JSON.parse(localStorage[key]).shapes[0]',KEY)
    cell=lambda key:view.locator('.gs-canvas g[data-cell="'+key+'"] > rect')
    inspector=view.locator('.gs-data-editor')
    selection=inspector.locator('[data-table-selection]')
    text=inspector.locator('input[data-field=value]')
    row_count=inspector.locator('[data-table-count=rows]')
    col_count=inspector.locator('[data-table-count=columns]')
    # Empty/uncolored cells are clickable; case B1 is actually empty.
    cell('0,1').click()
    expect(selection).to_have_text('B1')
    expect(text).to_have_value('')
    expect(view.locator('.gs-canvas [data-cell="0,1"][data-table-cell-selected]')).to_have_count(1)
    inspector.locator('[data-table-settings] > summary').click()
    expect(row_count).to_have_value('3')
    expect(col_count).to_have_value('3')
    expect(inspector.get_by_text('Баганын гарчиг',exact=True)).to_have_count(0)
    assert saved()==SHAPE
    text.fill('Added at B1')
    text.press('Tab')
    assert saved()['rows'][0][1]=='Added at B1'
    assert saved()['colLabels']==SHAPE['colLabels']
    first=cell('0,0')
    last=cell('1,1')
    first.click(position={'x':10,'y':10})
    last.click(position={'x':10,'y':10},modifiers=['Shift'])
    expect(selection).to_have_text('A1 : B2')
    expect(text).to_have_count(0)
    expect(view.locator('.gs-canvas [data-table-cell-selected]')).to_have_count(4)
    expect(view.locator('.gs-canvas rect[data-table-cell-selection]')).to_have_count(1)
    expect(view.locator('.gs-typography')).to_be_hidden()
    expect(inspector.locator('.gs-data-grid')).to_have_count(0)
    font=inspector.locator('[data-table-cell-font]')
    expect(font).to_have_value('')
    font.fill('22');font.press('Tab')
    keys=('0,0','0,1','1,0','1,1')
    assert saved()['cellFontSizes']==dict.fromkeys(keys,22)
    inspector.locator('[data-cell-align=right]').click()
    inspector.locator('[data-cell-align=bottom]').click()
    assert saved()['cellAlignments']==dict.fromkeys(keys,['right','bottom'])
    expect(view.locator('[data-cell-text="0,0"]')).to_have_attribute('text-anchor','end')
    inspector.locator('[data-cell-align=top]').click()
    assert saved()['cellAlignments']==dict.fromkeys(keys,['right','top'])
    swatch=inspector.locator('input[type=color]')
    swatch.evaluate("node=>{node.value='#34abcd';node.dispatchEvent(new Event('change',{bubbles:true}));}")
    assert saved()['cellColors']=={key:'#34abcd' for key in ('0,0','0,1','1,0','1,1')}
    inspector.get_by_role('button',name='Нүд нэгтгэх').click()
    expect(selection).to_have_text('A1')
    expect(text).to_have_value('One')
    assert saved()['merges']==[[0,0,2,2]]
    inspector.get_by_role('button',name='Нүд салгах').click()
    assert saved()['merges']==[] and saved()['rows'][0][1]=='Added at B1'
    a=cell('0,0').bounding_box(); b=cell('2,2').bounding_box()
    def center(rect):return rect['x']+.45*rect['width'],rect['y']+.45*rect['height']
    page.mouse.move(*center(a));page.mouse.down();page.mouse.move(*center(b),steps=10);page.mouse.up()
    expect(selection).to_have_text('A1 : C3')
    expect(text).to_have_count(0)
    assert saved()['x']==SHAPE['x'] and saved()['y']==SHAPE['y']
    handle=view.locator('.gs-canvas [data-table-move] > rect')
    x,y=center(handle.bounding_box())
    page.mouse.move(x,y);page.mouse.down();page.mouse.move(x+23,y+11,steps=4);page.mouse.up()
    assert saved()['x']>SHAPE['x'] and saved()['y']>SHAPE['y']
    row_count.fill('4');row_count.press('Tab')
    col_count.fill('4');col_count.press('Tab')
    expect(row_count).to_have_value('4');expect(col_count).to_have_value('4')
    assert saved()['rows'][-1]==['','','','']
    assert saved()['colLabels']==[*SHAPE['colLabels'],'']
    assert saved()['cellFontSizes']==dict.fromkeys(keys,22)
    col_count.fill('0');col_count.press('Tab')
    expect(col_count).to_have_value('4')
    view.locator('.gs-canvas').press('Control+z')
    assert len(saved()['rows'][0])==3
    doc=saved()
    page.reload(wait_until='domcontentloaded')
    expect(cell('0,0')).to_be_attached()
    assert saved()==doc
    expect(view.locator('.gs-canvas [data-table-cell-selection]')).to_have_count(0)
    assert not errors,errors


def touch_flow(browser,origin):
    context=browser.new_context(viewport={'width':390,'height':844},is_mobile=True,has_touch=True)
    page=context.new_page()
    errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    page.route('**/*',lambda r:r.continue_() if r.request.url.startswith(origin+'/') else r.abort())
    mobile=json.loads(json.dumps(DOC))
    mobile['shapes'][0].pop('colLabels')
    page.add_init_script(f'localStorage[{json.dumps(KEY)}]={json.dumps(json.dumps(mobile))};')
    page.goto(origin+'/graph-studio.html?studio=graph',wait_until='domcontentloaded')
    canvas=page.locator('.gs-document:visible .gs-canvas')
    def at(key):
        b=canvas.locator('g[data-cell="'+key+'"] > rect').bounding_box()
        return round(b['x']+b['width']*.4),round(b['y']+b['height']*.4)
    page.touchscreen.tap(*at('0,1'))
    expect(canvas.locator('[data-cell="0,1"][data-table-cell-selected]')).to_have_count(1)
    cdp=context.new_cdp_session(page)
    def touch(event,points):
        cdp.send('Input.dispatchTouchEvent',{'type':event,'touchPoints':[{'id':1,'x':x,'y':y} for x,y in points]})
    a,b=at('0,0'),at('1,1')
    touch('touchStart',[a])
    for i in range(1,6):touch('touchMove',[(round(a[0]+(b[0]-a[0])*i/5),round(a[1]+(b[1]-a[1])*i/5))])
    touch('touchEnd',[])
    expect(canvas.locator('[data-table-cell-selected]')).to_have_count(4)
    page.locator('.gs-document:visible .gs-inspector-toggle').tap()
    expect(page.locator('.gs-document:visible [data-table-selection]')).to_have_text('A1 : B2')
    assert not errors,errors
    context.close()


if __name__=='__main__':
    with http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=ROOT)) as server, sync_playwright() as p:
        threading.Thread(target=server.serve_forever,daemon=True).start()
        browser=p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'),args=['--no-sandbox','--disable-dev-shm-usage'])
        try:
            origin=f'http://127.0.0.1:{server.server_port}'
            exercise(browser,origin)
            touch_flow(browser,origin)
        finally:browser.close();server.shutdown()
    print('PASS canvas cell selection, spreadsheet ranges, formatting, counts, touch, table move, undo and legacy table data')
