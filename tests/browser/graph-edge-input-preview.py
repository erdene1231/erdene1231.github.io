"""Exercise the exact CP inputs in the live standalone import UI, without using production."""
import functools
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
import os
from pathlib import Path
import threading
from playwright.sync_api import expect,sync_playwright
from graph_workbench_controls import workspace_popup

ROOT=Path(__file__).resolve().parents[2]
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args):pass
SDK="""export function createClient(){return {
 auth:{onAuthStateChange:()=>{},getSession:async()=>({data:{session:null}})}
};}"""
KEY='erdene.graph-studio.v2'
TREE='5\n1 2\n2 3\n3 4\n5 4'
FOREST='5 3\n1 2\n3 5\n5 4'
ORIGINAL=dict(type='diagram',kind='graph',nodes=[dict(id='draft',label='Do not replace me',x=50,y=50)],edges=[])

def exercise(page,base,lang):
    page.add_init_script(f"localStorage.setItem('erdene:site-language','{lang}');localStorage.setItem({json.dumps(KEY)},JSON.stringify({json.dumps(ORIGINAL)}));")
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    def intercept(route):
        if '@supabase/supabase-js' in route.request.url:route.fulfill(content_type='text/javascript',body=SDK)
        elif route.request.url.startswith(base):route.continue_()
        else:route.abort()
    page.context.route('**/*',intercept)
    page.goto(base+'/graph-studio.html?studio=graph',wait_until='domcontentloaded')
    prefix='#gs-edge-list'
    trigger=page.locator(prefix+'-primary')
    expect(trigger).to_have_attribute('aria-label','Create graph from input' if lang=='en' else 'Оролтоор граф үүсгэх')
    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
    dialog=page.locator(prefix+'-dialog')
    entry=dialog.locator(prefix+'-text');preview=dialog.locator(prefix+'-preview')
    submit=dialog.locator(prefix+'-open')
    stage=page.locator('#gs-app .gs-canvas')
    source=lambda:page.evaluate('k=>JSON.parse(localStorage.getItem(k))',KEY)
    changes=[]
    page.on('dialog',lambda d:(changes.append(d.message),d.accept()))
    trigger.click()
    expect(entry).to_be_focused()
    expect(submit).to_be_disabled()
    entry.fill(TREE)
    expect(preview.locator('[data-node-id]')).to_have_count(5)
    expect(preview.locator('[data-graph-edge]')).to_have_count(4)
    assert preview.locator('[data-node-id] rect').count()==0
    y=preview.locator('[data-node-id] circle').evaluate_all("nodes=>nodes.map(n=>n.getAttribute('cy'))")
    assert len(set(y))==1
    expect(stage.locator('[data-node="draft"]')).to_have_count(1)
    assert changes==[] and source()==ORIGINAL

    entry.fill('5 3\n1 6')
    expect(preview.locator('svg')).to_have_count(0)
    expect(entry).to_have_attribute('aria-invalid','true')
    assert changes==[] and source()==ORIGINAL

    dialog.locator('details summary').click()
    dialog.locator('[data-edge-example]').nth(1).click()
    expect(entry).to_have_value(FOREST)
    expect(preview.locator('[data-node-id]')).to_have_count(5)
    expect(preview.locator('[data-graph-edge]')).to_have_count(3)
    assert changes==[] and source()==ORIGINAL
    page.keyboard.press('Escape')
    expect(dialog).to_be_hidden()
    expect(trigger).to_be_focused()
    assert source()==ORIGINAL and changes==[]

    trigger.click()
    expect(preview.locator('[data-graph-edge]')).to_have_count(3)
    before=preview.locator('svg').get_attribute('viewBox')
    child=workspace_popup(page,submit)
    expect(dialog).to_be_hidden()
    expect(child.locator('.gs-canvas [data-edge]')).to_have_count(3)
    workspace=child.evaluate("() => JSON.parse(localStorage.getItem('erdene.graph-studio.v2.workspace.'+new URL(location.href).searchParams.get('workspace')))")
    board=workspace['artboard']
    assert [float(v) for v in before.split()]==[0,0,board['width'],board['width']*board['heightUnits']/100]
    assert workspace['nodes'][0]['size']==48 and board['width']==320
    assert workspace['edges']==[['1','2'],['3','5'],['5','4']]
    assert [n['id'] for n in workspace['nodes']]==['1','2','3','4','5']
    child.reload()
    expect(child.locator('.gs-canvas [data-edge]')).to_have_count(3)
    child.close()
    assert source()==ORIGINAL and changes==[]

    trigger.click()
    entry.fill(TREE)
    expect(preview.locator('[data-graph-edge]')).to_have_count(4)
    dialog.locator('[data-cp-destination] input[value=layer]').check()
    submit.click()
    expect(stage.locator('[data-edge]')).to_have_count(4)
    assert changes==[] and source()['edges']==[['1','2'],['2','3'],['3','4'],['5','4']]
    assert source()['nodes'][0]==ORIGINAL['nodes'][0] and source()['groups'][-1]['kind']=='graph'
    undo=page.get_by_role('button',name='Undo' if lang=='en' else 'Буцаах',exact=True)
    undo.click()
    assert source()==ORIGINAL
    assert not errors,errors

def run():
    server=ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=ROOT))
    threading.Thread(target=server.serve_forever,daemon=True).start()
    base=f'http://127.0.0.1:{server.server_port}'
    try:
        with sync_playwright() as pw:
            b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'),args=['--no-sandbox','--disable-gpu'])
            for lang,w in [('mn',320),('en',1320)]:
                p=b.new_page(viewport=dict(width=w,height=850))
                exercise(p,base,lang);p.close()
            b.close()
        print('PASS exact tree/forest direct entry and live preview, invalid input, example, cancel/focus, protected Apply, Undo, MN 320px/EN 1320px.')
    finally:server.shutdown();server.server_close()

if __name__=='__main__':run()
