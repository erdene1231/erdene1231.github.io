"""Exact lazy tree on the live site frontend with a local, read-only API fixture.

Set LAZY_TREE_CANDIDATE to test a full guarded lesson payload or API row.
Use CHROMIUM_PATH for Chromium and SCREENSHOTS (optional) for receipts.
"""
import functools
import http.server
import json
import os
from pathlib import Path
import threading
from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[2]
SOURCE = {
    'type': 'diagram', 'kind': 'dp',
    'rows': [['5','8','6','3','2','9','2','6','7','1','7','5','6','2','3','2']],
    'segmentTree': {
        'version': 1, 'nodes': ['90/0','45/0','45/0','22/0','23/0','20/2','17/0',
                                '13/0','9/0','11/0','8/2','8/0','12/0','8/2','5/0'],
        'path': [2,3,5,6,7,10,11,14,21], 'changed': [5], 'range': [5,14]
    }
}


def fixture():
    candidate = os.getenv('LAZY_TREE_CANDIDATE')
    if candidate:
        data = json.loads(Path(candidate).read_text())
        return {'body': data.get('body', data), 'revision': data.get('revision', data.get('expected_revision', 10))}
    body = {
        'id': 'lazy-segment-tree', 'title': 'Хойшлуулсан шинэчлэлт', 'summary': 'Модны төлөв.',
        'category': 'Өгөгдлийн бүтэц', 'level': 'Ахисан', 'levelKey': 'advanced', 'order': 24,
        'sections': [{'key': 'lazy', 'title': 'Хойшлуулсан шинэчлэлт', 'blocks': [
            {'type':'diagram','kind':'dp','rows':[['1','2']]},
            {**SOURCE, 'caption': '[5,14)-т 2 нэмсний дараа.'}
        ]}],
        'translations': {'en': {'title': 'Lazy propagation', 'summary': 'Tree state.',
            'sections':[{'key':'lazy','title':'Lazy propagation','blocks':[
                {'type':'diagram','kind':'dp','rows':[['1','2']]},
                {**SOURCE,'caption':'After adding 2 to [5,14).'}
             ]}]}}
    }
    return {'body':body,'revision':10}


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*_): pass


SDK = """export function createClient(){return {
 auth:{getSession:async()=>({data:{session:null}}),onAuthStateChange:()=>{}},
 rpc:async name=>({data:name==='get_tutorials'?window.auditRows:
  name==='get_catalog'?{problems:[],knownIds:[]}:name==='is_admin'?false:[]})
};}"""


def audit_reader(page,base,lang):
    page.goto(base+'/#tutorial/lazy-segment-tree',wait_until='domcontentloaded')
    canvas = page.locator('#tutorial-content .segment-tree-figure')
    expect(canvas).to_have_count(1)
    expect(page.locator('#tutorial-content')).to_have_attribute('lang',lang)
    expect(canvas.locator('svg.stf-chart')).to_have_attribute('viewBox','0 0 989 571')
    expect(canvas.locator('g.stf-node')).to_have_count(15)
    expect(canvas.locator('g.stf-leaf')).to_have_count(16)
    expect(canvas.locator('g.stf-tagged')).to_have_count(4)
    expect(canvas.locator('g.stf-traversed path.stf-arrow')).to_have_count(9)
    expect(canvas.locator('[data-segment-range="5:14"] path')).to_have_count(1)
    expect(canvas.locator('g.stf-node text')).to_have_text(SOURCE['segmentTree']['nodes'])
    expect(canvas.locator('g.stf-leaf text')).to_have_text(SOURCE['rows'][0])
    # After zoom, content scrolls only in the figure, not the page.
    zoom = canvas.get_by_role('button',name='Zoom in' if lang=='en' else 'Томруулах',exact=True)
    for width in (1320,390):
        page.set_viewport_size({'width':width,'height':930})
        for theme in ('light','dark'):
            page.evaluate('(v)=>document.documentElement.dataset.theme=v',theme)
            assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
            local = canvas.evaluate("""e=>{
               const svg=e.querySelector('svg'),r=svg.getBoundingClientRect();
               const paths=[...svg.querySelectorAll('.stf-traversed')];
               const colors=[svg.querySelector('.stf-paper'),svg.querySelector('.stf-tagged circle')].map(n=>getComputedStyle(n).fill);
               return [r.width/r.height,paths.map(p=>getComputedStyle(p).stroke),colors];}""")
            assert abs(local[0]-989/571)<.004, local
            assert len(set(local[1]))==1 and local[1][0] not in local[2]
            assert local[2] == (['rgb(255, 255, 255)','rgb(189, 189, 189)'] if theme=='light'
                                else ['rgb(21, 29, 39)','rgb(82, 93, 106)'])
            out=os.getenv('SCREENSHOTS')
            if out:
                dest=Path(out);dest.mkdir(parents=True,exist_ok=True)
                canvas.screenshot(path=dest/f'lazy-tree-{lang}-{width}-{theme}.png',animations='disabled')
        zoom.click()
        viewport=canvas.locator('.stf-scroll')
        assert viewport.evaluate('(e)=>e.scrollWidth>e.clientWidth')
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
        canvas.get_by_role('button',name='Zoom out' if lang=='en' else 'Багасгах',exact=True).click()
    root=canvas.locator('[data-segment-item="1"]')
    root.focus()
    root.press('ArrowRight')
    expect(canvas.locator('[data-segment-item="3"]')).to_be_focused()
    canvas.locator('[data-segment-item="3"]').press('ArrowLeft')
    expect(canvas.locator('[data-segment-item="6"]')).to_be_focused()
    expect(canvas.locator('.stf-details')).to_contain_text('28')
    leaf=canvas.locator('[data-segment-item="21"]')
    leaf.click()
    expect(leaf).to_have_attribute('data-inspected','true')
    expect(canvas.locator('.stf-details')).to_contain_text('9')


def audit_editor(page,base):
    # Isolate the author component on a fresh document without the main app
    # querying removed route nodes after we mount a local draft test fixture.
    page.route('**/app.js?v=*',lambda r:r.fulfill(content_type='text/javascript',body=''))
    page.goto(base+'/',wait_until='domcontentloaded')
    page.evaluate("""async source=>{
      const {mountBlockEditor}=await import('/tutorial-block-editor.js?v=128');
      const {renderExtendedBlock}=await import('/tutorial-block-renderer.js?v=128');
      window.sections=[{key:'lazy',title:'Lazy figure',blocks:[source,{type:'p',text:'Preserve figure'}]}];
      const root=document.createElement('div'), preview=document.createElement('article');
      preview.id='test-preview';
      document.body.replaceChildren(root,preview);
      const draw=()=>{preview.replaceChildren();renderExtendedBlock(sections[0].blocks[0],preview,'en');};
      window.changeCount=0;window.lock=false;
      window.editor=mountBlockEditor(root,sections,{changed(){changeCount++;draw();},locked:()=>lock});
      draw();
    }""",SOURCE)
    page.get_by_text('Сегментийн модны өгөгдөл',exact=True).click()
    source=page.get_by_label('Оройн нийлбэр/нэмэлт (түвшин дарааллаар)',exact=True)
    initial=source.input_value()
    btn=page.get_by_role('button',name='Модны өгөгдлийг хэрэглэх')
    source.fill('invalid')
    btn.click()
    assert page.evaluate('changeCount===0')
    source.fill(initial.replace('90/0','91/0'))
    btn.click()
    expect(page.locator('#test-preview [data-segment-item="1"] text')).to_have_text('91/0')
    assert page.evaluate('changeCount===1 && sections[0].blocks[1].text==="Preserve figure"')
    page.get_by_role('button',name='↶ Undo',exact=True).click()
    expect(page.locator('#test-preview [data-segment-item="1"] text')).to_have_text('90/0')
    assert page.evaluate('sections[0].blocks[0].segmentTree.path.length===9 && changeCount===2')


def main():
    server = http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=ROOT))
    threading.Thread(target=server.serve_forever,daemon=True).start()
    try:
        base=f'http://127.0.0.1:{server.server_port}'
        with sync_playwright() as pw:
            browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'),args=['--no-sandbox','--disable-gpu'])
            for lang in ('mn','en'):
                page=browser.new_page(viewport={'width':1320,'height':930})
                errors=[]
                page.on('pageerror',lambda err:errors.append(err.stack or str(err)))
                def route(r):
                    if '@supabase/supabase-js' in r.request.url: r.fulfill(content_type='text/javascript',body=SDK)
                    elif r.request.url.startswith(base): r.continue_()
                    else: r.abort()
                page.route('**/*',route)
                page.add_init_script(f"window.auditRows={json.dumps([fixture()],ensure_ascii=False)};localStorage.setItem('erdene:site-language','{lang}');localStorage.setItem('erdene:tutorial-language','{lang}');")
                audit_reader(page,base,lang)
                if lang=='en':audit_editor(page,base)
                assert not errors,errors
                page.close()
            browser.close()
        print('PASS: actual lesson, 8 viewport/language/theme combinations, focused/zoomed navigation, transactional native edit and Undo.')
    finally:
        server.shutdown()
        server.server_close()

if __name__=='__main__':
    main()
