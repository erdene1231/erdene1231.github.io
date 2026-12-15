"""Native chart and table round trip: real public Studio, phone, tutorial reader."""
import functools
import http.server
import json
import os
from pathlib import Path
import threading
from playwright.sync_api import expect, sync_playwright

ROOT=Path(__file__).resolve().parents[2]
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*args): pass

def button(el,name):
    return el.get_by_role('button',name=name,exact=True)

def add(page,kind):
    page.locator('.gs-shape-menu summary').click()
    button(page,'+ '+kind).click()
    page.locator('.gs-canvas').focus()
    page.keyboard.press('Enter')

def field(page,label,value):
    obj=page.get_by_label(label,exact=True);obj.fill(value);obj.press('Tab')

def download(page):
    with page.expect_download() as event:
        page.locator('#gs-file-menu-toggle').click()
        button(page, 'JSON татах').click()
    return json.loads(Path(event.value.path()).read_text())

def test_work(page,base):
    page.goto(base+'/graph-studio.html?studio=graph')
    expect(page.locator('.gs-workspace [data-node]')).to_have_count(5)
    canvas=page.locator('.gs-canvas')
    add(page,'Дугуй диаграмм');pie=canvas.locator('[data-shape-type=pie]')
    expect(pie.locator('[data-sector]')).to_have_count(3)
    field(page,'Ангилал 1','Graphs <A>');field(page,'Утга 2','0');field(page,'Утга 3','0')
    expect(pie.locator('circle[data-sector]')).to_have_count(1)
    field(page,'Утга 1','-3');expect(page.get_by_label('Утга 1',exact=True)).to_have_value('4')
    button(page,'Ангилал нэмэх').click();field(page,'Утга 4','7.5')
    color=page.get_by_label('Өнгө 4',exact=True)
    color.fill('#ad4218');color.dispatch_event('change')
    expect(pie.locator('[data-sector="3"]')).to_have_attribute('fill','#ad4218')
    button(page,'Ангилал хасах 2').click();expect(pie.locator('[data-sector]')).to_have_count(2)
    add(page,'Баганан диаграмм')
    field(page,'Утга 1','-7.5');field(page,'Утга 2','6');bar=canvas.locator('[data-shape-type=bar]')
    expect(bar.locator('[data-bar]')).to_have_count(3)
    assert float(bar.locator('[data-bar="0"]').get_attribute('y'))>float(bar.locator('[data-bar="1"]').get_attribute('y'))
    add(page,'Хүснэгт')
    grid=page.locator('.gs-data-grid')
    cell=lambda name:grid.locator('[data-field="'+name+'"]')
    cell('B2').click();field(page,'Нүдний утга','<retained>')
    cell('A1').click();button(page,'Муж сонгох').click();cell('B2').click()
    button(page,'Нүд нэгтгэх').click()
    table=canvas.locator('[data-shape-type=table]')
    expect(table.locator('[data-cell]')).to_have_count(6)
    expect(cell('B2')).to_have_count(0)
    button(page,'Нүд салгах').click();expect(cell('B2')).to_have_text('<retained>')
    cell('A1').click();cell('B2').click(modifiers=['Shift'])
    button(page,'Нүд нэгтгэх').click()
    button(page,'Мөр нэмэх').click();button(page,'Багана нэмэх').click()
    expect(table.locator('[data-cell]')).to_have_count(13)
    button(page,'Сүүлийн багана хасах').click();button(page,'Сүүлийн мөр хасах').click()
    expect(table.locator('[data-cell]')).to_have_count(6)
    doc=download(page)
    assert doc['shapes'][0]['series']==[dict(label='Graphs <A>',value=4,color='#258f82'),dict(label='C',value=0,color='#e3a13d'),dict(label='D',value=7.5,color='#ad4218')]
    assert doc['shapes'][2]['rows'][1][1]=='<retained>' and doc['shapes'][2]['merges']==[[0,0,2,2]]
    page.locator('#gs-file').set_input_files({'name':'data-tools.json','mimeType':'application/json','buffer':json.dumps(doc).encode()})
    expect(canvas.locator('[data-shape-type=table] [data-cell]')).to_have_count(6)
    assert download(page)['shapes']==doc['shapes']
    for width in (390,320):
        page.set_viewport_size(dict(width=width,height=850))
        page.locator('#site-language').select_option('en')
        picker=page.locator('.gs-inspector select').first
        if not picker.is_visible():page.locator('.gs-inspector-toggle').click()
        picker.select_option('s2')
        expect(button(page,'Unmerge cells')).to_be_enabled()
        button(page,'Unmerge cells').click();expect(cell('B2')).to_have_text('<retained>')
        cell('A1').click();button(page,'Select range').click();cell('B2').click();button(page,'Merge cells').click()
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
    return doc

def test_reader(page,base,doc):
    page.goto(base+'/index.html')
    page.evaluate("""async doc=>{
      const {mountBlockEditor}=await import('/tutorial-block-editor.js');
      const root=document.createElement('main');document.body.replaceChildren(root);
      window.sections=[{key:'s',title:'Charts',blocks:[structuredClone(doc)]}];
      mountBlockEditor(root,sections,{changed:()=>{}});
    }""",doc)
    button(page,'Graph Visualizer Studio').click()
    dialog=page.locator('dialog.gs-dialog')
    expect(dialog.locator('[data-sector]')).to_have_count(2)
    picker=dialog.locator('.gs-inspector select').first
    if not picker.is_visible():dialog.locator('.gs-inspector-toggle').click()
    picker.select_option('s2');button(dialog,'Нүд салгах').click();button(dialog,'Хэрэглэх').click()
    assert page.evaluate("sections[0].blocks[0].shapes[2].merges.length")==0
    button(page,'↶ Undo').click()
    assert page.evaluate("sections[0].blocks[0].shapes[2].merges[0].join(',')")=='0,0,2,2'
    page.evaluate("""async doc=>{
      const {renderExtendedBlock}=await import('/tutorial-block-renderer.js');
      document.body.replaceChildren();
      const {artboard,layerOrder,layers,...fluid}=doc;
      for(const fixed of [false,true]){const host=document.createElement('main');host.id=fixed?'fixed':'fluid';document.body.append(host);
        renderExtendedBlock(fixed?{...doc,shapesOnly:true,artboard:{width:600,height:300}}:{...fluid,shapesOnly:true},host);}
    }""",doc)
    for mode in ('#fixed','#fluid'):
        expect(page.locator(mode+' [data-sector]')).to_have_count(2)
        expect(page.locator(mode+' [data-bar]')).to_have_count(3)
        expect(page.locator(mode+' [data-cell]')).to_have_count(6)
        expect(page.locator(mode+' script, '+mode+' iframe')).to_have_count(0)
        expect(page.locator(mode+' '+('desc' if mode=='#fixed' else '.graph-accessible-summary'))).to_contain_text('Graphs <A>: 4')

def main():
    server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=ROOT))
    threading.Thread(target=server.serve_forever,daemon=True).start()
    try:
        with sync_playwright() as p:
            browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH') or None,args=['--no-sandbox','--disable-gpu','--disable-dev-shm-usage'])
            page=browser.new_page(viewport=dict(width=1280,height=900),accept_downloads=True)
            errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
            base=f'http://127.0.0.1:{server.server_port}'
            page.route('**/*',lambda r:r.abort() if not r.request.url.startswith(base) else r.fulfill(body='',content_type='text/javascript') if '/app.js?' in r.request.url else r.continue_())
            doc=test_work(page,base)
            page.evaluate("localStorage.setItem('erdene:site-language','mn')")
            test_reader(page,base,doc)
            assert not errors,errors
            print('PASS: chart data, touch/Shift table merge/unmerge, signed bars, JSON import/export, both locales, 320/390/1280, tutorial editor Apply/Undo and both reader renderers.')
            browser.close()
    finally:
        server.shutdown();server.server_close()

if __name__=='__main__': main()
