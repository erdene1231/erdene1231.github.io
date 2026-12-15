"""Real standalone editor + tutorial reader: node resizing and rounded rectangles."""
import functools
import http.server
import json
import os
import threading
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

ROOT=Path(__file__).resolve().parents[2]
SDK="""export function createClient(){return {
 auth:{getSession:async()=>({data:{session:null}}),onAuthStateChange:()=>{}},
 rpc:async name=>({data:name==='get_tutorials'?window.testTutorials:
 name==='get_catalog'?{problems:[],knownIds:[]}:name==='is_admin'?false:[]})
};}"""
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*_):pass

def doc(board):
    return dict(type='diagram',kind='graph',nodes=[
        dict(id='1',label='A',x=25,y=25,annotation='outside'),dict(id='2',label='B',x=76,y=70)
    ],edges=[['1','2']],edgeStyles=[dict(direction='forward',label='9')],
    **(dict(artboard=dict(width=800,height=480)) if board else {}))

def download(page):
    with page.expect_download() as e:
        page.locator('#gs-file-menu-toggle').click()
        page.locator('#gs-export').click()
    return json.loads(Path(e.value.path()).read_text())

def edit(page,base,board):
    page.goto(base+'/graph-studio.html?studio=graph',wait_until='domcontentloaded')
    page.locator('#gs-file').set_input_files(dict(name='node.json',mimeType='application/json',buffer=json.dumps(doc(board)).encode()))
    root=page.locator('.gs-workspace');canvas=root.locator('.gs-canvas');body=canvas.locator('[data-node="1"]')
    computed=lambda loc:loc.evaluate('n=>parseFloat(getComputedStyle(n).fontSize)')
    sizes=lambda:[computed(body.locator(':scope > text')),computed(canvas.locator('[data-edge-label="0"]')),
                  computed(canvas.locator('[data-note="1"]'))]
    original_sizes=sizes()
    body.click()
    form=root.locator('[data-artboard-form]');expect(form).to_be_visible();form.select_option('rect')
    for label,value in [('Vertex width (px)',86),('Vertex height (px)',46),('Corner radius (px)',14)]:
        field=root.get_by_label(label,exact=True);field.fill(str(value));field.press('Tab')
    expect(body).to_have_attribute('data-node-form','rect')
    rect=body.locator(':scope > rect').first
    before=[float(rect.get_attribute(k)) for k in ('width','height','rx')]
    assert abs(before[0]/before[1] - 86/46)<.001 and abs(before[2]/before[1]-14/46)<.001,before
    saved_sizes=sizes()
    assert saved_sizes[0]>original_sizes[0]*1.5 and saved_sizes[1:]==original_sizes[1:],(saved_sizes,original_sizes)
    saved=download(page);n=saved['nodes'][0]
    assert (n['form'],n['size'],n['height'],n['radius'])==('rect',86,46,14) and ('artboard' in saved)==board
    other=saved['nodes'][1];assert other==doc(board)['nodes'][1]
    # The visible southeast grip can resize shape dimensions independently.
    def grip():
        box=root.locator('[data-node-resize="1"]').bounding_box()
        return (box['x']+box['width']/2,box['y']+box['height']/2)
    x,y=grip();page.mouse.move(x,y);page.mouse.down();page.mouse.move(x+16,y+5,steps=4);page.mouse.up()
    resized=download(page)['nodes'][0];assert resized['size']>86 and resized['height']>46 and resized['radius']==14
    assert sizes()[0]>saved_sizes[0] and sizes()[1:]==saved_sizes[1:]
    root.get_by_role('button',name='Undo',exact=True).click()
    assert download(page)==saved
    assert sizes()==saved_sizes
    body.click();root.get_by_label('Corner radius (px)',exact=True).fill('0');root.get_by_label('Corner radius (px)',exact=True).press('Tab')
    assert float(rect.get_attribute('rx'))==0
    x,y=grip();page.mouse.move(x,y);page.mouse.down();page.mouse.move(x+35,y+15,steps=5)
    page.keyboard.press('Escape');page.mouse.up();assert download(page)['nodes'][0]['size']==86
    form.select_option('circle')
    rounded=download(page)['nodes'][0];assert rounded['form']=='circle' and rounded['size']==86 and 'height' not in rounded and 'radius' not in rounded
    expect(body.locator(':scope > circle')).to_have_count(1)
    page.reload(wait_until='domcontentloaded')
    assert download(page)['nodes'][0]==rounded
    return saved

def run():
    server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=ROOT))
    threading.Thread(target=server.serve_forever,daemon=True).start()
    base=f'http://127.0.0.1:{server.server_port}'
    try:
        with sync_playwright() as pw:
            b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'),args=['--no-sandbox','--disable-gpu'])
            for mobile,board in [(False,False),(True,True)]:
                p=b.new_page(viewport=dict(width=390 if mobile else 1320,height=900),accept_downloads=True)
                errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
                def route(r):
                    if '@supabase/supabase-js' in r.request.url:r.fulfill(content_type='text/javascript',body=SDK)
                    elif r.request.url.startswith(base):r.continue_()
                    else:r.abort()
                p.route('**/*',route);p.add_init_script("localStorage.setItem('erdene:site-language','en');")
                g=edit(p,base,board)
                body=dict(id='vertex-style-proof',title='Vertex shape',summary='Test',category='Graph',levelKey='advanced',level='Advanced',order=1,
                    sections=[dict(key='shape',title='Node',blocks=[g])]);p.add_init_script('window.testTutorials='+json.dumps([dict(body=body,revision=1)])+';')
                p.goto(base+'/#tutorial/vertex-style-proof',wait_until='domcontentloaded')
                scope=p.locator('#tutorial-content')
                if board:
                    node=scope.locator('[data-node-id="1"] .artboard-node-body')
                    for key,v in [('width',86),('height',46),('rx',14)]:expect(node).to_have_attribute(key,str(v))
                else:
                    node=scope.locator('[data-node-id="1"]')
                    expect(node).to_be_visible();actual=node.evaluate("n=>[n.offsetWidth,n.offsetHeight,getComputedStyle(n).borderRadius,n.outerHTML]");assert actual[:3]==[86,46,'14px'],actual
                    expect(scope.locator('[data-node-id="2"]')).not_to_have_attribute('data-node-form','circle')
                label=scope.locator('[data-node-id="1"] .artboard-node-label') if board else node
                font=label.evaluate('n=>parseFloat(getComputedStyle(n).fontSize)')
                expected=(16 if board else 14)*(86*46)**.5/36
                assert abs(font-expected)<.02,(font,expected)
                assert not errors,errors;p.close()
            b.close()
        print('PASS actual responsive/desktop and artboard/mobile editor + tutorial route: numeric/drag geometry, right-angle/round/circle, Undo, canceled resize, export/reload, preserved neighbor.')
    finally:server.shutdown();server.server_close()

if __name__=='__main__':run()
