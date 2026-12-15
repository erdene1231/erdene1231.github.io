"""Large-artboard user journeys across the real Studio and reader UI."""
import functools
import http.server
import json
import math
import os
from pathlib import Path
import threading
from playwright.sync_api import expect, sync_playwright
from graph_workbench_controls import layout as open_layout, board, workspace_popup

ROOT=Path(__file__).resolve().parents[2]


def specimen(n=64):
    # A deliberately dense editable grid with both sensible and crossing
    # links. This exercises the full 100-edge budget, not just idle drawing.
    nodes=[{'id':str(i+1),'label':str(i+1),'x':8+12*(i%8),'y':8+12*(i//8),
            'size':34,'form':'circle' if i<32 else 'square'} for i in range(n)]
    edges=[[str(i+1),str(i+2)] for i in range(min(n-1,63))]
    edges.extend([[str(i+1),str(i+9)] for i in range(min(n-8,100-len(edges)))])
    return {
        'type':'diagram','kind':'graph','artboard':{'width':1200,'height':800,'font':'serif','fontSize':19},
        'nodes':nodes,'edges':edges,
        'edgeStyles':[{'direction':'forward','arrowhead':'open','width':2.2} if i%3==0 else {'direction':'none'} for i in range(len(edges))]
    }


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*_): pass


def export(page):
    with page.expect_download() as event:
        page.locator('#gs-file-menu-toggle').click()
        page.locator('#gs-export').click()
    return json.loads(Path(event.value.path()).read_text())


def upload(page,graph):
    page.locator('#gs-file').set_input_files({
        'name':'artboard.json','mimeType':'application/json','buffer':json.dumps(graph).encode()
    })


def studio(page,base):
    page.goto(base+'/graph-studio.html?studio=graph',wait_until='domcontentloaded')
    graph=specimen()
    work=page.locator('.gs-workspace');canvas=work.locator('.gs-canvas')
    upload(page,{**graph,'nodes':graph['nodes'][:-1],'edges':[e for e in graph['edges'] if '64' not in e] ,'edgeStyles':[]})
    expect(canvas.locator('[data-node]')).to_have_count(63)
    work.get_by_role('button',name='+ Орой',exact=True).click()
    canvas.press('Enter')
    expect(canvas.locator('[data-node]')).to_have_count(64)
    canvas.press('Enter')
    expect(canvas.locator('[data-node]')).to_have_count(64)
    expect(work.locator('.gs-status')).to_contain_text('64')
    work.get_by_role('button',name='Буцаах',exact=True).click()
    expect(canvas.locator('[data-node]')).to_have_count(63)
    upload(page,graph)
    expect(canvas.locator('[data-node]')).to_have_count(64)
    expect(canvas.locator('[data-edge]')).to_have_count(100)

    board(work)
    height=work.locator('[data-canvas-height-input]')
    assert math.isclose(float(height.input_value()),100*800/1200)
    assert work.get_by_label('Тогтмол харьцаатай самбар',exact=True).count()==0
    height.fill('100');height.press('Tab')
    expect(height).to_have_value('100')
    assert len(export(page)['nodes'])==64
    work.get_by_role('button',name='Буцаах',exact=True).click()
    assert export(page)==graph

    invalid=specimen(65)
    upload(page,invalid)
    expect(work.locator('.gs-status')).to_contain_text('1–64')
    expect(canvas.locator('[data-node]')).to_have_count(64)
    standard={k:v for k,v in graph.items() if k!='artboard'}
    upload(page,standard)
    expect(work.locator('.gs-status')).to_contain_text('1–32')
    assert export(page)==graph

    picker=work.get_by_label('Засах элемент',exact=True)
    picker.select_option('n63')
    x=work.get_by_label('X',exact=True)
    x.fill('90.25');x.press('Tab')
    assert export(page)['nodes'][63]['x']==90.25
    work.get_by_role('button',name='Буцаах',exact=True).click()
    assert export(page)==graph

    page.set_viewport_size({'width':390,'height':844})
    page.evaluate("""() => {
      window.forceProbe={deltas:[],tasks:[],done:false};
      const root=document.querySelector('.gs-workspace');
      let observed=false,previous=0;
      const observer=new PerformanceObserver(list=>{
        if(root.dataset.forceRunning)forceProbe.tasks.push(...list.getEntries().map(e=>e.duration));
      });
      observer.observe({type:'longtask'});
      function frame(now){
        if(root.dataset.forceRunning){
          observed=true;if(previous)forceProbe.deltas.push(now-previous);previous=now;
        }else if(observed){forceProbe.done=true;observer.disconnect();return;}
        requestAnimationFrame(frame);
      }
      requestAnimationFrame(frame);
    }""")
    open_layout(work)
    work.get_by_role('button',name='Force',exact=True).click()
    page.wait_for_function('window.forceProbe.done',timeout=10000)
    perf=page.evaluate('forceProbe')
    assert len(perf['deltas'])>=12,perf
    p95=sorted(perf['deltas'])[math.ceil(.95*len(perf['deltas']))-1]
    assert p95<120 and max(perf['deltas'])<300,perf
    assert export(page)['nodes']!=graph['nodes']
    work.get_by_role('button',name='Буцаах',exact=True).click()
    assert export(page)==graph
    page.reload()
    expect(canvas.locator('[data-node]')).to_have_count(64)
    assert export(page)==graph
    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')

    # New plaintext imports use the unit canvas with up to 64 vertices.
    page.locator('#gs-file-menu-toggle').click()
    page.locator('#gs-edge-list').click()
    page.locator('#gs-edge-list-text').fill('64 2\n1 64\n8 57 5')
    assert page.locator('#gs-edge-list-artboard').count()==0
    expect(page.locator('#gs-edge-list-feedback')).to_contain_text('64 орой, 2 ирмэг')
    child=workspace_popup(page,page.locator('#gs-edge-list-open'))
    expect(child.locator('.gs-canvas [data-node]')).to_have_count(64)
    assert len(export(child)['edges'])==2
    child.close()
    assert export(page)==graph

    small=specimen(32)
    upload(page,small)
    expect(canvas.locator('[data-node]')).to_have_count(32)
    board(work)
    height.fill('150');height.press('Tab')
    assert export(page)['artboard']['heightUnits']==150
    expect(height).to_have_value('150')
    work.get_by_role('button',name='Буцаах',exact=True).click()
    assert export(page)==small
    return {'frameCount':len(perf['deltas']),'p95FrameMs':round(p95,1),'maxFrameMs':round(max(perf['deltas']),1),'longTasksMs':perf['tasks']}


def reader(page,base):
    page.route('**/app.js?v=*',lambda r:r.fulfill(content_type='text/javascript',body=''))
    page.goto(base+'/',wait_until='domcontentloaded')
    page.evaluate("""async graph=>{
      const {renderExtendedBlock}=await import('/tutorial-block-renderer.js');
      const content=document.createElement('article');
      content.style.maxWidth='800px';
      document.body.replaceChildren(content);
      renderExtendedBlock(graph,content);
    }""",specimen())
    fig=page.locator('figure.tutorial-artboard')
    expect(fig.locator('svg [data-node-id]')).to_have_count(64)
    expect(fig.locator('svg [data-graph-edge]')).to_have_count(100)
    expect(fig.locator('button,figcaption')).to_have_count(0)
    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')


def main():
    server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=ROOT))
    threading.Thread(target=server.serve_forever,daemon=True).start()
    base=f'http://127.0.0.1:{server.server_port}'
    try:
        with sync_playwright() as pw:
            b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'),args=['--no-sandbox','--disable-gpu'])
            page=b.new_page(viewport={'width':1320,'height':932},accept_downloads=True)
            page.context.route('**/*',lambda r:r.continue_() if r.request.url.startswith(base) else r.abort())
            errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
            metrics=studio(page,base);reader(page,base)
            assert not errors,errors
            b.close()
        print(json.dumps(metrics))
        print('PASS: 64 vertices/100 edges, bounds, Force preview, Undo, local reload, plain-text unit canvas, and no reader controls.')
    finally:
        server.shutdown();server.server_close()


if __name__=='__main__':main()
