"""Light lesson outline and sample panels do not paint a second background."""
import os
import threading
from functools import partial
from pathlib import Path
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from playwright.sync_api import sync_playwright, expect

root=Path(__file__).resolve().parents[2]
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*_): pass
s=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(root)))
threading.Thread(target=s.serve_forever,daemon=True).start()
base=f'http://127.0.0.1:{s.server_port}'
with sync_playwright() as p:
    b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/usr/bin/chromium'),args=['--no-sandbox'])
    for width in (1440,390):
        page=b.new_page(viewport={'width':width,'height':880})
        page.route('https://**/*',lambda r:r.abort())
        page.route('**/config.js?*',lambda r:r.fulfill(body='window.THINK_CP_CONFIG={};',content_type='text/javascript'))
        page.goto(base+'/#tutorial/introduction')
        page.evaluate("()=>document.documentElement.dataset.theme='light'")
        header=page.locator('header.top')
        body=page.locator('body')
        expect(header).to_have_css('background-color','rgb(255, 255, 255)')
        expect(body).to_have_css('background-color','rgb(255, 255, 255)')
        outline=page.locator('.tutorial-contents').first
        expect(outline).to_be_visible()
        expect(outline).to_have_css('background-color','rgb(255, 255, 255)')
        expect(outline.locator('.tutorial-toc')).to_have_css('background-color','rgba(0, 0, 0, 0)')
        if not page.locator('.sample-output').count():
            page.evaluate('''async()=>{const {renderBlock}=await import('/tutorials.js');
                renderBlock({type:'code',language:'Output',text:'123  456\\n'},document.getElementById('tutorial-content'),'mn',{readerUi:'mn'});
            }''')
        for kind in ['input','output']:
            sample=page.locator('.sample-'+kind).first
            expect(sample).to_be_visible()
            expect(sample).to_have_css('background-color','rgb(255, 255, 255)')
            expect(sample.locator('.sample-toolbar')).to_have_css('background-color','rgb(219, 222, 227)')
            expect(sample.locator('pre code')).to_have_css('background-color','rgba(0, 0, 0, 0)')
            assert sample.locator('pre code').text_content()
        normal=page.locator('.tutorial-code pre code').first
        expect(normal).to_have_css('background-color','rgba(0, 0, 0, 0)')
        page.evaluate('''async()=>{const {renderBlock}=await import('/tutorials.js');
            renderBlock({type:'diagram',kind:'graph',caption:'Studio figure background fixture',
                artboard:{width:800,height:600,heightUnits:58,font:'serif'},
                nodes:[{id:'a',x:20,y:50,label:'A',fill:'#c07136'},{id:'b',x:80,y:50,label:'B'}],
                edges:[['a','b']]},document.getElementById('tutorial-content'),'mn');
        }''')
        figure=page.locator('figure[aria-label="Studio figure background fixture"]')
        artboard=figure.locator('svg.graph-artboard-view')
        def seamless_figure():
            expect(figure).to_have_css('background-color','rgba(0, 0, 0, 0)')
            expect(artboard).to_have_css('background-color','rgba(0, 0, 0, 0)')
            expect(artboard.locator('[data-node-id="a"] .artboard-node-body')).to_have_css('fill','rgb(192, 113, 54)')
            expect(artboard.locator('[data-graph-edge]')).to_have_count(1)
        seamless_figure()
        def shared_geometry():
            specs=[
                ('.tutorial-code','.sample-input',['background-color','border-top-color','border-radius']),
                ('.tutorial-code .code-toolbar','.sample-input .sample-toolbar',['background-color','min-height','padding']),
                ('.tutorial-code button','.sample-input button',['background-color','min-height','padding','border-top-color']),
                ('.tutorial-code pre','.sample-input pre',['padding','font-size','line-height']),
            ]
            for code,sample,properties in specs:
                for name in properties:
                    wanted=page.locator(sample).first.evaluate('(e,p)=>getComputedStyle(e).getPropertyValue(p)',name)
                    expect(page.locator(code).first).to_have_css(name,wanted)
        shared_geometry()
        page.evaluate("()=>document.documentElement.dataset.theme='dark'")
        expect(header).to_have_css('background-color','rgb(16, 25, 35)')
        expect(body).to_have_css('background-color','rgb(16, 25, 35)')
        expect(outline).to_have_css('background-color','rgb(16, 25, 35)')
        expect(outline.locator('.tutorial-toc')).to_have_css('background-color','rgba(0, 0, 0, 0)')
        expect(page.locator('.sample-input').first).to_have_css('background-color','rgb(16, 25, 35)')
        seamless_figure()
        shared_geometry()
        page.close()
print('Light and dark page/header match, single-surface lesson outline, and code/sample panels passed at desktop and mobile widths')
s.shutdown()
