"""Native Graph Studio numbering regression (standalone and tutorial editor).

Run: CHROMIUM_PATH=/path/to/chromium python3 tests/browser/graph-numbering.py
"""
import functools
import http.server
import json
import os
from pathlib import Path
import threading

from playwright.sync_api import expect, sync_playwright
from graph_workbench_controls import inspector, workspace_popup


REPO = Path(__file__).resolve().parents[2]


class QuietServer(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def save_json(page):
    with page.expect_download() as event:
        page.locator('#gs-file-menu-toggle').click()
        page.get_by_role('button',name='JSON татах',exact=True).click()
    return json.loads(Path(event.value.path()).read_text())


def upload_json(page, fixture):
    page.locator('#gs-file').set_input_files({
        'name':'numbering.json','mimeType':'application/json',
        'buffer':json.dumps(fixture).encode(),
    })


def vertex_numbering(page, base):
    page.goto(base + '/graph-studio.html?studio=graph')
    fixture = {
        'type':'diagram','kind':'graph','directed':True,'caption':'Sparse numbering',
        'nodes': [{'id':'10','label':'10','x':24,'y':26},
                  {'id':'room','label':'Lobby','x':66,'y':22,'annotation':'source','annotationColor':'#88ccaa'},
                  {'id':'3','label':'3','x':23,'y':62},
                  {'id':'7','label':'900','x':80,'y':74,'color':'#ffccaa'},
                  {'id':'001','label':'001','x':50,'y':50},
                  {'id':'x','label':'x','x':48,'y':80}],
        'edges':[['10','room'],['001','7'],['10','room'],['room','room'],['3','10'],['x','7'],['10','x']],
        'edgeStyles':[{'direction':'both','label':'8','color':'#ffab43','labelDx':12},
                      {'direction':'reverse','label':'-7'},
                      {'direction':'none','label':'15','color':'#aaccff','labelDy':-24},
                      {'direction':'forward','label':'loop','color':'#bb77ff'},
                      {'label':'remove node'},{'label':'remove directly'}],
        'highlights':['room','3','x','10','001'],
    }
    upload_json(page, fixture)
    work = page.locator('.gs-workspace')
    canvas = work.locator('.gs-canvas')
    picker = work.get_by_label('Засах элемент',exact=True)
    btn = lambda name:work.get_by_role('button',name=name,exact=True)
    expect(canvas.locator('[data-node="001"] title')).to_have_text('001')
    assert save_json(page)==fixture  # Import/open does not normalize existing IDs.
    btn('+ Орой').click()
    canvas.click(position={'x':80,'y':70})
    expect(canvas.locator('[data-node="11"] title')).to_have_text('11')
    added = save_json(page)
    assert added['nodes'][:-1]==fixture['nodes']
    btn('Буцаах').click()
    assert save_json(page)==fixture
    btn('Сэргээх').click()
    assert save_json(page)==added

    btn('Сонгох').click()
    # An edge-only delete still uses the old IDs, and only removes that
    # indexed style record (even when one trailing edge has no style).
    picker.select_option('e5')
    btn('Ирмэг устгах').click()
    edge_only=save_json(page)
    assert edge_only=={**added,'edges':fixture['edges'][:5]+fixture['edges'][6:],
                       'edgeStyles':fixture['edgeStyles'][:5]}
    btn('Буцаах').click()
    assert save_json(page)==added

    btn('Олон сонгох').click()
    for key in ['n2','n4','e5']:
        work.locator(f'input[data-selection-key="{key}"]').check()
    btn('Сонгосныг устгах').click()
    expect(work.locator('.gs-status')).to_contain_text('1–5')
    next_graph=save_json(page)
    expected_nodes=[{**added['nodes'][i],'id':j,'label':label} for i,j,label in
                    [(0,'2','2'),(1,'4','Lobby'),(3,'1','900'),(5,'5','x'),(6,'3','3')]]
    assert next_graph=={**added,'nodes':expected_nodes,
                        'edges':[['2','4'],['2','4'],['4','4'],['2','5']],
                        'edgeStyles':[fixture['edgeStyles'][i] for i in (0,2,3)],
                        'highlights':['4','5','2']}
    expect(canvas.locator('[data-note="4"] title')).to_have_text('source')
    for i,n in enumerate([2,0,1,1]):expect(canvas.locator(f'[data-edge="{i}"] [data-arrow-end]')).to_have_count(n)
    expect(canvas.locator('[data-edge="2"] .gs-edge-line')).to_have_attribute('stroke','#bb77ff')
    expect(canvas.locator('[data-edge-label="1"] title')).to_have_text('15')
    btn('Буцаах').click()
    assert save_json(page)==added  # Removal + renumbering is one native action.
    btn('Сэргээх').click()
    assert save_json(page)==next_graph
    page.reload()
    expect(canvas.locator('[data-node="1"] title')).to_have_text('900')
    picker.select_option('n2')
    expect(work.get_by_role('heading',name='Орой · 1',exact=True)).to_be_visible()
    assert save_json(page)==next_graph
    return ['highest sparse ID +1; legacy IDs untouched on load; native add undo/redo',
            'mixed vertex/edge selection compacts numbers and preserves styled parallel edges, loops and custom labels',
            'edge-only deletion no renumber; one-step undo/redo and reload round-trip']

def contest_numbering(page,base):
    page.goto(base+'/graph-studio.html?studio=graph')
    dialog=page.locator('#gs-edge-list-dialog')
    child=None
    for base_id in [0,1]:
        if child:child.close()
        page.locator('#gs-file-menu-toggle').click()
        page.locator('#gs-edge-list').click()
        dialog.get_by_label('Оролт',exact=True).fill(f'3 1\n{base_id} {base_id+2} 29')
        dialog.locator('#gs-edge-list-base').select_option(str(base_id))
        child=workspace_popup(page,dialog.get_by_role('button',name='Граф үүсгэх',exact=True))
        expect(dialog).to_be_hidden()
        work=child.locator('.gs-workspace')
        btn=lambda name:work.get_by_role('button',name=name,exact=True)
        canvas=work.locator('.gs-canvas')
        imported=save_json(child)
        assert [n['id'] for n in imported['nodes']]==[str(base_id+i) for i in range(3)]
        btn('+ Орой').click()
        canvas.click(position={'x':85,'y':60})
        expect(canvas.locator(f'[data-node="{base_id+3}"] title')).to_have_text(str(base_id+3))
        btn('Сонгох').click()
        inspector(work);work.get_by_label('Засах элемент',exact=True).select_option('n1')
        btn('Орой устгах').click()
        compacted=save_json(child)
        assert [n['id'] for n in compacted['nodes']]==['1','2','3']
        assert [n['label'] for n in compacted['nodes']]==['1','2','3']
        assert compacted['edges']==[['1','2']] and compacted['edgeStyles']==[{'label':'29'}]
    huge='9'*50
    fixture={'type':'diagram','kind':'graph','nodes':[{'id':huge,'label':'Max','x':50,'y':50}], 'edges':[]}
    upload_json(child,fixture)
    btn('+ Орой').click()
    canvas.click(position={'x':85,'y':60})
    expect(work.locator('.gs-status')).to_contain_text('50')
    assert save_json(child)==fixture
    btn('Буцаах').click()
    assert save_json(child)==compacted  # Rejected add didn't create an undo item.
    child.close()
    return ['zero- and one-based CP workspaces add/delete, plus oversize successor safe no-op']

def tutorial_numbering(page,base):
    page.goto(base+'/index.html')
    page.evaluate("""async () => {
      const {mountBlockEditor}=await import('/tutorial-block-editor.js');
      window.changes=0;
      window.sections=[{key:'s',title:'Graph',blocks:[{
        type:'diagram',kind:'tree',key:'numbering-tutorial',caption:'Native graph',metadata:{keep:true},
        nodes:[{id:'a',label:'A',x:25,y:38},{id:'b',label:'B',x:75,y:65},{id:'9',label:'9',x:59,y:15}],
        edges:[['a','b'],['9','b']],edgeStyles:[{label:'old'},{label:'23',direction:'reverse',color:'#ffbb66'}],
        highlights:['a','9']
      }]}];
      const root=document.createElement('div');
      document.body.replaceChildren(root);
      mountBlockEditor(root,sections,{changed:()=>window.changes++});
    }""")
    trigger=page.get_by_role('button',name='Graph Visualizer Studio',exact=True)
    dialog=page.locator('.gs-dialog')
    trigger.click()
    dialog.get_by_label('Засах элемент',exact=True).select_option('n0')
    dialog.get_by_role('button',name='Орой устгах',exact=True).click()
    assert page.evaluate("sections[0].blocks[0].nodes.map(n=>n.id).join()==='a,b,9' && changes===0")
    dialog.get_by_role('button',name='Хэрэглэх',exact=True).click()
    assert page.evaluate("""() => {
      const doc=sections[0].blocks[0];
      return changes===1 && doc.nodes.map(n=>n.id).join()==='2,1' &&
        doc.nodes.map(n=>n.label).join()==='B,1' && doc.edges[0].join()==='1,2' &&
        doc.edgeStyles[0].direction==='reverse' && doc.edgeStyles[0].label==='23' &&
        doc.highlights.join()==='1' && doc.metadata.keep;
    }""")
    page.get_by_role('button',name='↶ Undo',exact=True).click()
    assert page.evaluate("sections[0].blocks[0].nodes.map(n=>n.id).join()==='a,b,9' && changes===2")
    return ['tutorial apply preserves styled topology and metadata; native outer undo restores original IDs']


def main():
    server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(QuietServer,directory=str(REPO)))
    threading.Thread(target=server.serve_forever,daemon=True).start()
    try:
        base=f'http://127.0.0.1:{server.server_port}'
        with sync_playwright() as pw:
            path=os.getenv('CHROMIUM_PATH')
            browser=pw.chromium.launch(executable_path=path,args=['--no-sandbox','--disable-dev-shm-usage'])
            page=browser.new_page(accept_downloads=True,viewport={'width':1200,'height':860})
            page.set_default_timeout(6000)
            errors=[]
            page.on('pageerror',lambda error:errors.append(str(error)))
            page.context.route('**/*',lambda route:route.continue_() if
                       route.request.url.startswith(base) and '/app.js?' not in route.request.url else route.abort())
            cases=vertex_numbering(page,base)+contest_numbering(page,base)+tutorial_numbering(page,base)
            assert not errors,errors
            browser.close()
            print(json.dumps(cases,ensure_ascii=False))
    finally:
        server.shutdown()
        server.server_close()


if __name__=='__main__':
    main()
