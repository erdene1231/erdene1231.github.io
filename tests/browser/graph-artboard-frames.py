"""Portable frame editing and reader ports; optionally test the full book candidate.

Set FRAME_CANDIDATE to a lesson API row (or raw lesson body) containing frames.
"""
import functools
import http.server
import json
import os
from pathlib import Path
import threading
from playwright.sync_api import expect,sync_playwright
from graph_workbench_controls import advanced

ROOT=Path(__file__).resolve().parents[2]
SDK="""export function createClient(){return {
 auth:{getSession:async()=>({data:{session:null}}),onAuthStateChange:()=>{}},
 rpc:async name=>({data:name==='get_tutorials'?window.testTutorials:
  name==='get_catalog'?{problems:[],knownIds:[]}:name==='is_admin'?false:[]})
};}"""


def fixture():
    if path:=os.getenv('FRAME_CANDIDATE'):
        source=json.loads(Path(path).read_text())
        body=source.get('body',source)
        row={'body':body,'revision':source.get('revision',1)}
        graph=next(b for s in body['sections'] for b in s['blocks']
                   if b.get('artboard') and any(n.get('form')=='frame' for n in b['nodes']))
        return row,graph
    graph={'type':'diagram','kind':'graph','artboard':{'width':800,'height':600,'font':'serif'},'nodes':[
        {'id':'a','label':'R1','annotation':'rows 0–2','form':'frame','size':160,'height':135,'x':50,'y':20},
        {'id':'b','label':'R2','annotation':'rows 0–1','form':'frame','size':153,'height':105,'x':30,'y':67,'color':'#6366f1'},
        {'id':'c','label':'R3','form':'frame','size':122,'height':119,'x':70,'y':67},
        {'id':'num','label':'42','size':48,'x':50,'y':20}
    ],'edges':[['a','b'],['a','c'],['c','b']],
      'edgeStyles':[{'direction':'none'},{'direction':'forward','arrowhead':'open'},{'direction':'none'}]}
    body={'id':'graph-frame-audit','title':'Хүрээтэй зураглал','category':'Граф','summary':'Тест',
          'levelKey':'advanced','level':'Ахисан','order':1,'sections':[{'key':'graph','title':'Граф','blocks':[graph]}],
          'translations':{'en':{'title':'Framed diagram','sections':[{'key':'graph','title':'Graph','blocks':[graph]}]}}}
    return {'body':body,'revision':1},graph


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*_):pass


def assert_ports(fig,doc):
    frames=[n for n in doc['nodes'] if n.get('form')=='frame']
    index={n['id']:n for n in frames}
    edges=[i for i,(u,v) in enumerate(doc['edges']) if u in index and v in index and u!=v]
    assert len(edges)>=2
    for i in edges:
        a,b=[index[k] for k in doc['edges'][i]]
        path=fig.locator(f'[data-graph-edge="{i}"] .artboard-edge')
        actual = path.evaluate("""p=>{
          return [p.getPointAtLength(0),p.getPointAtLength(p.getTotalLength())].map(({x,y})=>({x,y}));
        }""")
        for actual_point,n,peer in zip(actual,[a,b],[b,a]):
            x,y=n['x']*doc['artboard']['width']/100,n['y']*doc['artboard']['height']/100
            if peer['y']!=n['y']:
                y += (n.get('height',n.get('size',36))/2) * (1 if peer['y']>n['y'] else -1)
            else:
                x += (n.get('size',36)/2) * (1 if peer['x']>=n['x'] else -1)
            assert abs(actual_point['x']-x)<.005 and abs(actual_point['y']-y)<.005,(i,actual,doc['edges'][i],x,y)


def reader(page,base,row,doc,language):
    slug=row['body']['id']
    page.goto(base+'/#tutorial/'+slug,wait_until='domcontentloaded')
    fig=page.locator('#tutorial-content .tutorial-artboard:has(.artboard-frames)')
    expect(fig).to_have_count(1)
    expect(page.locator('#tutorial-content')).to_have_attribute('lang',language)
    frames=[n for n in doc['nodes'] if n.get('form')=='frame']
    expect(fig.locator('.artboard-frames > g[data-node-form=frame]')).to_have_count(len(frames))
    expect(fig.locator('.artboard-frames text, .artboard-frames [data-node-note], button, figcaption')).to_have_count(0)
    assert fig.locator('svg').evaluate("""s=>s.querySelector('.artboard-frames').nextElementSibling.classList.contains('artboard-edges')""")
    expect(fig.locator('desc')).to_contain_text(frames[0]['label'])
    for width in (1320,390):
        page.set_viewport_size({'width':width,'height':930})
        for theme in ('light','dark'):
            page.evaluate('(v)=>document.documentElement.dataset.theme=v',theme)
            assert_ports(fig,doc)
            assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
            if out:=os.getenv('FRAME_SCREENSHOTS'):
                dest=Path(out);dest.mkdir(parents=True,exist_ok=True)
                fig.locator('svg').screenshot(path=dest/f'frames-{language}-{width}-{theme}.png')


def export(page):
    with page.expect_download() as event:
        page.locator('#gs-file-menu-toggle').click()
        page.locator('#gs-export').click()
    return json.loads(Path(event.value.path()).read_text())


def studio(page,base,graph):
    page.goto(base+'/graph-studio.html?studio=graph',wait_until='domcontentloaded')
    page.locator('#gs-file').set_input_files({
        'name':'frame-test.json','mimeType':'application/json','buffer':json.dumps(graph).encode()
    })
    work=page.locator('.gs-workspace')
    canvas=work.locator('.gs-canvas')
    frames=[(i,n) for i,n in enumerate(graph['nodes']) if n.get('form')=='frame']
    expect(canvas.locator('[data-node-form=frame]')).to_have_count(len(frames))
    i,node=frames[0];key=node['id']
    item=canvas.locator(f'[data-node="{key}"]')
    outline=item.locator('.gs-artboard-frame')
    expect(outline).to_have_attribute('fill','none')
    expect(item.locator('text')).to_have_count(0)

    # The transparent interior is not a large hit target; the border is.
    box=outline.bounding_box()
    page.mouse.click(box['x']+1,box['y']+box['height']*.6)
    advanced(work,'node')
    width=work.get_by_label('Хүрээний өргөн (px)',exact=True)
    expect(width).to_have_value(str(node['size']))
    old_height=float(outline.get_attribute('height'))
    height=work.get_by_label('Хүрээний өндөр (px)',exact=True)
    height.fill(str(node['height']-10));height.press('Tab')
    assert float(outline.get_attribute('height'))<old_height
    assert export(page)['nodes'][i]['height']==node['height']-10
    # Frame geometry updates and the port remains at the actual resized border.
    work.get_by_role('button',name='Буцаах',exact=True).click()
    assert export(page)==graph

    work.get_by_label('Засах элемент',exact=True).select_option('n'+str(i))
    advanced(work,'node')
    work.get_by_label('Оройн дүрс',exact=True).select_option('circle')
    changed=export(page)['nodes'][i]
    assert changed['form']=='circle' and 'height' not in changed
    expect(item.locator('text')).to_have_text(node['label'])
    work.get_by_role('button',name='Буцаах',exact=True).click()
    assert export(page)==graph
    page.reload()
    expect(outline).to_be_visible()
    assert export(page)==graph


def main():
    row,graph=fixture()
    server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=ROOT))
    threading.Thread(target=server.serve_forever,daemon=True).start()
    base=f'http://127.0.0.1:{server.server_port}'
    try:
        with sync_playwright() as pw:
            b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'),args=['--no-sandbox','--disable-gpu'])
            for lang in ('mn','en'):
                page=b.new_page(viewport={'width':1320,'height':930},accept_downloads=True)
                errors=[]
                page.on('pageerror',lambda e:errors.append(str(e)))
                def route(r):
                    if '@supabase/supabase-js' in r.request.url:r.fulfill(content_type='text/javascript',body=SDK)
                    elif r.request.url.startswith(base):r.continue_()
                    else:r.abort()
                page.route('**/*',route)
                page.add_init_script(f"window.testTutorials={json.dumps([row],ensure_ascii=False)};localStorage.setItem('erdene:site-language','{lang}');localStorage.setItem('erdene:tutorial-language','{lang}');")
                reader(page,base,row,graph,lang)
                if lang=='mn':
                    page.set_viewport_size({'width':1320,'height':930})
                    studio(page,base,graph)
                assert not errors,errors
                page.close()
            b.close()
        print('PASS: native frame graph, actual reader route and editor, exact ports, clipping, Undo+reload; 390/1320px, MN/EN, light/dark.')
    finally:
        server.shutdown();server.server_close()


if __name__=='__main__':main()
