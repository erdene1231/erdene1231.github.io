"""Bulk font controls for multi-selected vertices and edge weights."""
import functools,http.server,json,os,threading
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
from graph_workbench_controls import inspector

ROOT=Path(__file__).resolve().parents[2]
KEY='erdene.graph-studio.v2'
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*_): pass
DOC={'type':'diagram','kind':'graph','nodes':[
    {'id':'a','label':'A','x':20,'y':20,'labelSize':22,'annotation':'first','annotationSize':12},
    {'id':'b','label':'B','x':70,'y':25,'labelSize':30,'annotation':'second','annotationSize':17},
    {'id':'c','label':'C','x':60,'y':66,'labelSize':22,'annotation':'third','annotationSize':15}],
    'edges':[['a','b'],['b','c']], 'edgeStyles':[{'label':'4','labelSize':16},{'label':'7','labelSize':32}]}
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=ROOT))
threading.Thread(target=server.serve_forever,daemon=True).start()
base=f'http://127.0.0.1:{server.server_port}'
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/usr/bin/chromium'),args=['--no-sandbox'])
    for width in (1440,390):
        for a,d,key in [('e0','e1','edgeStyles'),('n0','n1','nodes')]:
            p=b.new_page(viewport={'width':width,'height':880})
            p.route('https://**/*',lambda r:r.abort())
            p.add_init_script(f'localStorage.setItem({json.dumps(KEY)},{json.dumps(json.dumps(DOC))});')
            p.goto(base+'/graph-studio.html?studio=graph',wait_until='domcontentloaded')
            w=p.locator('.gs-workspace');inspector(w)
            w.get_by_role('button',name='Олон сонгох',exact=True).click()
            select=lambda i:w.locator('[data-selection-key="'+i+'"]')
            panel=w.locator('.gs-typography')
            select(a).check()
            if key=='nodes':
                expect(panel.locator('[data-vertex-field]')).to_have_count(2)
            select(d).check()
            if key=='nodes':
                draft=lambda:p.evaluate('(k)=>JSON.parse(localStorage.getItem(k))',KEY)
                for field in ['annotation','label']:
                    inspector(w)
                    if not select(a).is_checked():select(a).check()
                    if not select(d).is_checked():select(d).check()
                    for kind in ['label','annotation']:
                        expect(panel.locator(f'[data-vertex-size={kind}]')).to_have_attribute('placeholder','Холимог')
                    panel.locator(f'[data-vertex-field={field}] input[type=range]').fill('38')
                    expected=json.loads(json.dumps(DOC))
                    for n in expected['nodes'][:2]:n[field+'Size']=38
                    assert draft()==expected,draft()
                    if width<700:w.locator('.gs-mobile-close-properties').click()
                    w.get_by_role('button',name='Буцаах',exact=True).click()
                    assert draft()==DOC,draft()
                    print('PASS',width,field,'size, exact preservation and one-step undo',flush=True)
                p.close()
                continue
            expect(panel.locator('input[type=number]')).to_have_count(1)
            expect(panel.locator('input[type=range]')).to_have_count(1)
            size=panel.locator('[data-typography-bulk-size]')
            expect(size).to_have_value('')
            expect(size).to_have_attribute('placeholder','Холимог')
            checkbox=w.locator('.gs-properties-window [data-typography-key]').first
            checkbox.uncheck()
            expect(size).to_have_value(str(DOC[key][1]['labelSize']))
            checkbox.check()
            expect(size).to_have_value('')
            panel.locator('input[type=range]').fill('38')
            expect(size).to_have_value('38')
            draft=lambda:p.evaluate('(k)=>JSON.parse(localStorage.getItem(k))',KEY)
            assert [x['labelSize'] for x in draft()[key][:2]]==[38,38]
            if width<700:w.locator('.gs-mobile-close-properties').click()
            w.get_by_role('button',name='Буцаах',exact=True).click()
            assert [x['labelSize'] for x in draft()[key][:2]]==[x['labelSize'] for x in DOC[key][:2]]
            p.close()
    print('Shared size, blank mixed value, preserved text, slider and undo passed for edges and vertices')
server.shutdown()
