"""Real Studio text tool / JSON and both tutorial renderers; pinned local MathJax."""
import functools, http.server, json, os, threading
from pathlib import Path
from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[2]
class QuietServer(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*args): pass

def exercise(browser, base, renderer):
    context=browser.new_context(accept_downloads=True,viewport={'width':1280,'height':880})
    if renderer=='CHTML':
        context.add_init_script("localStorage.setItem('MathJax-Menu-Settings',JSON.stringify({renderer:'CHTML'}))")
    page=context.new_page()
    errors=[]; page.on('pageerror',lambda e:errors.append(str(e)))
    requests=[];page.on('request',lambda r:requests.append(r.url))
    page.route('**/*',lambda r:r.continue_() if r.request.url.startswith(base) else r.abort())
    page.goto(base+'/graph-studio.html?studio=graph')
    studio=page.locator('.gs-workspace')
    studio.locator('.gs-shape-menu summary').click()
    studio.get_by_role('button',name='+ Текст',exact=True).click()
    canvas=studio.locator('.gs-canvas');canvas.press('Enter')
    inp=studio.get_by_label('Дүрсний текст',exact=True)
    expect(inp).to_be_visible()
    assert not any(u.endswith('/tex-svg.js') for u in requests)
    source=r'Хариу: $\frac{1}{2}$ + $x^2$ = <b>3</b>'
    inp.fill(source);inp.press('Tab')
    label=canvas.locator('.graph-math-label')
    expect(label).to_have_attribute('data-math-ready','true',timeout=30000)
    expect(label).to_have_attribute('aria-label',source)
    assert label.locator('[data-graph-math-glyphs]').count()==2
    assert label.locator('path').count()>=4
    assert label.locator('b, img, foreignObject, a, use').count()==0
    assert label.evaluate('e=>e.getBBox().width')>60
    # Math remains a working selectable, draggable vector element.
    box=label.bounding_box(); assert box
    page.mouse.move(box['x']+box['width']/2,box['y']+box['height']/2)
    page.mouse.down();page.mouse.move(box['x']+box['width']/2+25,box['y']+box['height']/2+15,steps=6);page.mouse.up()
    expect(label).to_have_attribute('data-math-ready','true')
    with page.expect_download() as download:
        page.locator('#gs-file-menu-toggle').click()
        page.get_by_role('button',name='JSON татах',exact=True).click()
    graph=json.loads(Path(download.value.path()).read_text())
    assert graph['shapes'][0]['text']==source and graph['shapes'][0]['x']>50
    # The source, not a DOM representation, survives file import and reload.
    page.locator('#gs-file').set_input_files({'name':'math.json','mimeType':'application/json','buffer':json.dumps(graph).encode()})
    expect(label).to_have_attribute('data-math-ready','true')
    page.reload()
    expect(label).to_have_attribute('data-math-ready','true',timeout=30000)
    assert page.evaluate('window.MathJax.startup.output.name')==renderer
    # Dark/mobile and a malformed or incomplete author edit: no stale glyphs
    # are left behind, and markup-looking text is never interpreted as HTML.
    page.set_viewport_size({'width':390,'height':840})
    page.evaluate("document.documentElement.dataset.theme='dark'")
    expect(label).to_have_attribute('data-math-ready','true')
    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
    graph_source=graph['shapes'][0]['text']
    for i,bad in enumerate((r'$x^{',r'$\frac{1}$','<img src=x> $x$',r'$\href{https://example.invalid}{click}$')):
        graph['shapes'][0]['text']=bad
        page.locator('#gs-file').set_input_files({'name':str(i)+'.json','mimeType':'application/json','buffer':json.dumps(graph).encode()})
        target=canvas.locator('g.graph-shape[data-shape="0"]')
        if i in (0,1):
            expect(target.locator('text.graph-shape-body')).to_have_text(bad)
            expect(target.locator('[data-graph-math-glyphs]')).to_have_count(0)
        if i==2:expect(target.locator('.graph-math-label')).to_have_attribute('data-math-ready','true')
        assert target.locator('a, foreignObject, img, script').count()==0
    graph['shapes'][0]['text']=graph_source
    assert len([u for u in requests if u.endswith('/tex-svg.js')]) in (1,2)
    page.goto(base+'/index.html')
    page.evaluate("""async g=>{
      const {renderExtendedBlock}=await import('./tutorial-block-renderer.js');
      const main=document.createElement('main');document.body.replaceChildren(main);
      for(const mode of ['responsive','artboard']){
        const host=document.createElement('article');host.id=mode;main.append(host);
        const block={...g,caption:'Mixed TeX',type:'diagram',kind:'graph',shapesOnly:true};
        if(mode==='artboard')block.artboard={width:640,height:320};
        renderExtendedBlock(block,host);
      }
    }""",graph)
    for mode in ('responsive','artboard'):
        scope=page.locator('#'+mode)
        expect(scope.locator('.graph-math-label')).to_have_attribute('data-math-ready','true',timeout=30000)
        assert scope.locator('[data-graph-math-glyphs]').count()==2
    assert not errors,errors
    context.close()

def main():
    srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(QuietServer,directory=ROOT))
    threading.Thread(target=srv.serve_forever,daemon=True).start()
    try:
        with sync_playwright() as p:
            browser=p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'),args=['--no-sandbox','--disable-dev-shm-usage'])
            for backend in ('SVG','CHTML'):exercise(browser,f'http://127.0.0.1:{srv.server_port}',backend)
            browser.close()
        print('PASS: Studio author, drag, export/reimport/reload, two reader layouts; SVG and CHTML preferences.')
    finally:srv.shutdown()

if __name__=='__main__':main()
