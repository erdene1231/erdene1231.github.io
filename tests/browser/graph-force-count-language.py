"""Check every graph counter write, not just the final locale after animation."""
import functools
import http.server
import json
import os
from pathlib import Path
import threading

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[2]
DOC = {
    'type': 'diagram', 'kind': 'graph',
    'artboard': {'width': 640, 'height': 640, 'heightUnits': 100},
    'nodes': [{'id': str(i), 'label': str(i), 'x': x, 'y': y}
              for i, (x, y) in enumerate([(20, 25), (35, 47), (67, 28), (75, 59), (57, 75)], 1)],
    'edges': [[str(i), str(i+1)] for i in range(1, 5)],
}

class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass

def main():
    server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=ROOT))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    base = f'http://127.0.0.1:{server.server_port}'
    try:
        with sync_playwright() as pw:
            browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'),
                                         args=['--no-sandbox', '--disable-dev-shm-usage'])
            page = browser.new_page(viewport={'width': 1390, 'height': 930})
            page.route('**/*', lambda r: r.continue_() if r.request.url.startswith(base) else r.abort())
            page.add_init_script(f"localStorage.setItem('erdene.graph-studio.v2',{json.dumps(json.dumps(DOC))});")
            page.add_init_script("""
              localStorage.setItem('erdene:site-language','en');
              window.counterWrites=[];
              const descriptor=Object.getOwnPropertyDescriptor(Node.prototype,'textContent');
              Object.defineProperty(Node.prototype,'textContent',{...descriptor,set(value){
                if(this.classList?.contains('gs-count'))window.counterWrites.push(value);
                return descriptor.set.call(this,value);
              }});
            """)
            errors=[]
            page.on('pageerror', lambda e: errors.append(str(e)))
            page.goto(base+'/graph-studio.html?studio=graph')
            work=page.locator('.gs-workspace')
            counter=work.locator('.gs-count')
            locale=page.locator('#site-language')
            eng='5 vertices · 4 edges'
            mn='5 орой · 4 ирмэг'
            expect(counter).to_have_text(eng)
            work.locator('[data-node="2"]').click()
            page.evaluate('counterWrites.length=0')
            work.locator('[data-graph-topology] > summary').click()
            work.locator('[data-layer-force]').click()
            expect(work).to_have_attribute('data-force-running','true')
            page.evaluate("""async ()=>{
              for(let i=0;i<12;i++)await new Promise(requestAnimationFrame);
            }""")
            expect(counter).to_have_text(eng)
            writes=page.evaluate('counterWrites')
            assert writes==[], writes  # Geometry-only frames never touch the counter.
            locale.select_option('mn')
            expect(counter).to_have_text(mn)
            locale.select_option('en')
            expect(counter).to_have_text(eng)
            def upload(doc):
                page.locator('#gs-file').set_input_files({
                    'name':'counter.json','mimeType':'application/json','buffer':json.dumps(doc).encode()
                })
            shape={'type':'rect','x':40,'y':25,'w':10,'h':10}
            upload({**DOC,'shapes':[shape]})
            expect(counter).to_have_text(eng+' · 1 shape')
            upload({**DOC,'nodes':[DOC['nodes'][0]],'edges':[],'shapesOnly':True,'shapes':[shape,shape]})
            expect(counter).to_have_text('2 shapes')
            locale.select_option('mn')
            expect(counter).to_have_text('2 дүрс')
            assert not errors, errors
            browser.close()
            print('PASS: stable English Force frames, live language switching, mixed and shapes-only counts')
    finally:
        server.shutdown()
        server.server_close()

if __name__=='__main__':
    main()
