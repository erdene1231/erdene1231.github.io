"""Invalid edge-list edits are visible, non-mutating, and recoverable in the workbench."""
import json
import functools
import http.server
import os
import threading
from pathlib import Path
from playwright.sync_api import expect, sync_playwright

def run_with_browser(fn):
    root=Path(__file__).resolve().parents[2]
    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self,*args):
            pass
    srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=root))
    thread=threading.Thread(target=srv.serve_forever,daemon=True)
    thread.start()
    base=f'http://127.0.0.1:{srv.server_port}'
    try:
        with sync_playwright() as p:
            browser=p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'),args=['--no-sandbox','--disable-dev-shm-usage'])
            page=browser.new_page(viewport={'width':1440,'height':980})
            page.set_default_timeout(6000)
            page.route('**/*',lambda r:r.continue_() if r.request.url.startswith(base+'/') else r.abort())
            errors=[]
            page.on('pageerror',lambda e:errors.append(str(e)))
            fn(page,base)
            assert not errors, errors
            browser.close()
    finally:
        srv.shutdown()
        srv.server_close()


DOC={
    'type':'diagram','kind':'graph','artboard':{'width':320,'height':320,'heightUnits':100},
    'nodes':[{'id':str(i),'label':str(i),'x':x,'y':y,'size':36}
             for i,x,y in [(1,27,30),(2,66,35),(3,40,58)]],
    'edges':[['1','2']],
    'layers':[{'name':'Graph','indexBase':1,'members':[['node','1'],['node','2'],['node','3'],['edge',0]]}],
}


def exercise(page,base):
    page.add_init_script("localStorage.setItem('erdene.graph-studio.v2',"+json.dumps(json.dumps(DOC))+");")
    page.goto(base+'/graph-studio.html',wait_until='domcontentloaded')
    page.locator('.gs-document:visible g[data-node="1"]').click()
    saved=lambda:page.evaluate("JSON.parse(localStorage.getItem('erdene.graph-studio.v2'))")
    edges=page.locator('.gs-document:visible [data-topology-list=edges]')
    expect(edges).to_have_value('1 2')
    committed=saved()
    invalid='1 2\n\n3 Z 77'
    edges.fill(invalid)
    edges.press('Tab')
    note=page.locator('.gs-document:visible .gs-topology-feedback:visible')
    expect(note).to_contain_text('Мөр 3')
    expect(note).to_contain_text('Жишээ')
    expect(edges).to_have_attribute('aria-invalid','true')
    assert edges.get_attribute('aria-describedby')==note.get_attribute('id')
    expect(edges).to_have_value(invalid)
    assert saved()==committed
    page.locator('.gs-document:visible g[data-node="2"]').click()
    expect(edges).to_have_value(invalid)
    expect(note).to_be_visible()
    edges.press('Escape')
    expect(edges).to_have_value('1 2')
    expect(note).to_have_count(0)
    assert saved()==committed
    edges.fill(invalid.replace('Z','7'))
    edges.press('Tab')
    expect(page.locator('.gs-document:visible g[data-node] .gs-artboard-node')).to_have_count(7)
    assert saved()['edgeStyles'][-1]['label']=='77'
    assert saved()['edges'][-1][0]=='3'


if __name__=='__main__':
    run_with_browser(exercise)
    print('Visible error on Tab, draft through re-render, Escape, and corrected numeric endpoint: PASS')
