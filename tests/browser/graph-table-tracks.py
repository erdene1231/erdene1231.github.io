"""Direct resize, undo, canceled pointer, and draft reload in the real Studio."""
import functools,http.server,json,math,os,runpy,threading
from pathlib import Path
from playwright.sync_api import expect,sync_playwright

F=runpy.run_path(str(Path(__file__).with_name('graph-artboard-frames.py')))
ROOT=Path(__file__).resolve().parents[2]
key='erdene.graph-studio.v2.workspace.e5456611-4373-4da7-bb6a-c779b65bfd9f'
shape={'type':'table','x':15,'y':15,'w':70,'h':55,'rows':[['A','B','C'],['1','2','3'],['4','5','6']],
       'merges':[[0,0,1,2]],'colLabels':['One','Two','Three']}
doc={'type':'diagram','kind':'graph','nodes':[{'id':'1','label':'1','x':50,'y':50}],'edges':[],
     'shapesOnly':True,'artboard':{'width':850,'height':650},'shapes':[shape]}

def test_flow(browser,base):
    context=browser.new_context(viewport={'width':1320,'height':900})
    def route(r):
        if '@supabase/supabase-js' in r.request.url:r.fulfill(content_type='text/javascript',body=F['SDK'])
        elif r.request.url.startswith(base):r.continue_()
        else:r.abort()
    context.route('**/*',route)
    context.add_init_script(f'if (!localStorage[{json.dumps(key)}]) localStorage[{json.dumps(key)}]={json.dumps(json.dumps(doc))};')
    p=context.new_page();errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
    p.goto(base+'/graph-studio.html?workspace=e5456611-4373-4da7-bb6a-c779b65bfd9f',wait_until='domcontentloaded')
    stage=p.locator('.gs-canvas')
    expect(stage.locator('[data-cell="0,0"]')).to_have_count(1)
    assert stage.locator('[data-table-boundary]').count()==0
    stage.locator('[data-cell="1,0"] rect').click(position={'x':16,'y':16})
    def drag(axis,px,py,finish=True,edge=None):
        line=stage.locator(f'[data-table-axis="{axis}"][data-table-outer-edge="{edge}"]' if edge else f'[data-table-axis="{axis}"][data-table-boundary="1"]').last
        expect(line).to_be_attached()
        x,y=line.evaluate('node=>{const p=new DOMPoint((.68*+node.getAttribute("x1") + .32*+node.getAttribute("x2")),(.68*+node.getAttribute("y1") + .32*+node.getAttribute("y2"))).matrixTransform(node.getScreenCTM()); return [p.x,p.y]}')
        p.mouse.move(x,y);p.mouse.down();p.mouse.move(x+px,y+py,steps=5)
        expect(stage).to_have_attribute('data-table-resizing',axis)
        if finish:p.mouse.up()
        else:
            stage.evaluate("el=>el.dispatchEvent(new PointerEvent('pointercancel',{pointerId:1,bubbles:true}))")
            p.mouse.up()
    def current():return p.evaluate('k=>JSON.parse(localStorage[k]).shapes[0]',key)
    cell=stage.locator('[data-cell="1,0"] > rect')
    width=lambda:float(cell.get_attribute('width'))
    height=lambda:float(cell.get_attribute('height'))
    before=width();drag('column',27,0)
    assert width()>before,current()
    after=width();assert current()['columnWidths'][0]>1 and current()['columnWidths'][1]<1
    drag('column',10,0,finish=False)
    assert math.isclose(width(),after),current()
    before=height();drag('row',0,19)
    assert height()<before,current()
    saved=current()
    assert saved['h']==shape['h'] and saved['w']==shape['w'] and saved['merges']==shape['merges']
    stage.press('Control+z')
    assert 'rowHeights' not in current() and math.isclose(height(),before)
    stage.press('Control+Shift+z')
    assert current()==saved
    p.reload(wait_until='domcontentloaded')
    expect(stage.locator('[data-cell="0,0"]')).to_have_count(1)
    assert current()==saved and math.isclose(width(),after) and height()<before
    stage.locator('[data-cell="1,0"] rect').click(position={'x':16,'y':16})
    def measure(key,attr):return float(stage.locator(f'[data-cell="{key}"] > rect').get_attribute(attr))
    left=measure('1,0','width'); right=measure('1,2','width'); mid=measure('1,1','x')
    drag('column',-12,0,edge='start')
    assert measure('1,0','width')>left and math.isclose(measure('1,1','x'),mid) and math.isclose(measure('1,2','width'),right)
    drag('column',12,0,edge='end')
    assert measure('1,2','width')>right and math.isclose(measure('1,1','x'),mid)
    before=current()
    drag('row',0,-12,edge='start')
    assert current()['y']<before['y'] and current()['h']>before['h']
    assert math.isclose(sum(current()[k] for k in ('y','h')),sum(before[k] for k in ('y','h')))
    after_top=current()
    drag('row',0,12,edge='end')
    assert current()['y']==after_top['y'] and current()['h']>after_top['h']
    stage.press('Control+z')
    assert current()==after_top
    assert not errors,errors
    context.close()

if __name__=='__main__':
    server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(F['Quiet'],directory=ROOT))
    threading.Thread(target=server.serve_forever,daemon=True).start()
    try:
        with sync_playwright() as pw:
            browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'),args=['--no-sandbox','--disable-dev-shm-usage'])
            test_flow(browser,'http://127.0.0.1:'+str(server.server_port));browser.close()
        print('PASS Graph Studio table column/row drag, cancel, undo/redo and exact reload')
    finally:server.shutdown();server.server_close()
