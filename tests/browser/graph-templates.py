"""Native template picker, editor, persistence, locale, and private-library isolation."""
import functools
import http.server
import json
import os
from pathlib import Path
import threading

from playwright.sync_api import expect, sync_playwright


REPO=Path(__file__).resolve().parents[2]


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*args):
        pass


SDK="""
const original={id:'71561967-c726-4da1-abf5-425e03af9fd3',revision:18,name:'My original graph',
 document:{type:'diagram',kind:'graph',nodes:[{id:'a',label:'Only my data',x:50,y:50}],edges:[]}};
window.fixtureRows=[original];window.templateWrites=[];
export function createClient(){return {
 auth:{onAuthStateChange:()=>{},getSession:async()=>({data:{session:{user:{id:'owner-A'}}}})},
 rpc:async(name,args={})=>{
  if(name==='get_my_studio_graph'&&args?.p_id===null)return {data:{graphWriterProtocol:152}};
  if(name==='save_my_studio_graph'){
   if(args.p_document?.__erdeneGraphWriter!==152)throw Error('Fixture received unmarked graph write');
   args={...args,p_document:{...args.p_document}};delete args.p_document.__erdeneGraphWriter;
  }
  if(name==='list_my_studio_graphs')return {data:fixtureRows.map(({id,name})=>({id,name}))};
  if(name==='get_my_studio_graph')return {data:fixtureRows.find(r=>r.id===args.p_id)};
  if(name==='save_my_studio_graph'){
   templateWrites.push(args);
   if(args.p_id||args.p_revision!==0)throw Error('Unexpected overwrite');
   const row={id:crypto.randomUUID(),revision:1,name:args.p_name,document:args.p_document};
   fixtureRows.push(row);return {data:row};
  }
  return {data:null};
 },
};}
"""


def export(page):
    with page.expect_download() as event:
        page.locator('#gs-file-menu-toggle').click()
        page.locator('#gs-export').click()
    return json.loads(Path(event.value.path()).read_text())


def tests(page,base):
    page.goto(base+'/graph-studio.html?studio=graph')
    chooser=page.locator('#gs-template-dialog')
    select=page.locator('#gs-template-choice')
    preview=page.locator('#gs-template-preview')
    apply=page.locator('#gs-template-apply')
    canvas=page.locator('.gs-canvas')
    cells=canvas.locator('g[data-shape][data-shape-type="rect"]')
    nodes=canvas.locator('[data-node]')
    trigger=page.locator('#gs-template')
    def open_templates():
        page.locator('#gs-file-menu-toggle').click()
        trigger.click()
    expect(page.locator('#gs-library')).to_be_hidden()
    initial=export(page)
    initial_storage=page.evaluate("localStorage.getItem('erdene.graph-studio.v2')")
    open_templates()
    expect(chooser).to_be_visible()
    expect(select).to_be_focused()
    expect(select.locator('option')).to_have_count(6)
    expect(preview.locator('rect')).to_have_count(6)
    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
    box=chooser.bounding_box()
    assert box['x']>=0 and box['x']+box['width']<=page.viewport_size['width']+.5

    page.once('dialog',lambda dialog:dialog.dismiss())
    apply.click()
    expect(chooser).to_be_visible()
    assert page.evaluate("localStorage.getItem('erdene.graph-studio.v2')")==initial_storage
    page.once('dialog',lambda dialog:dialog.accept())
    apply.click()
    expect(chooser).to_be_hidden()
    expect(canvas).to_be_focused()
    expect(cells).to_have_count(6)
    expect(nodes).to_have_count(0)
    snapshot=export(page)
    assert snapshot['shapesOnly'] and len(snapshot['nodes'])==1 and not snapshot['edges']
    cells.first.locator('rect.graph-shape-body').click()
    text=page.get_by_label('Дүрсний текст',exact=True)
    text.fill('100')
    text.press('Tab')
    expect(cells.first.locator('text')).to_have_text('100')
    edited=export(page)
    assert edited['shapes'][0]['text']=='100'
    page.reload()
    expect(cells.first.locator('text')).to_have_text('100')

    page.locator('#site-language').select_option('en')
    expect(trigger).to_have_text('Templates')
    open_templates()
    expect(chooser).to_have_accessible_name('Diagram templates')
    select.select_option('flowchart')
    expect(preview).to_have_accessible_name('Template preview: Flowchart')
    expect(preview.get_by_text('Start',exact=True)).to_have_count(1)
    select.select_option('segment-tree')
    expect(preview.locator('circle')).to_have_count(7)
    page.once('dialog',lambda dialog:dialog.accept())
    apply.click()
    expect(nodes).to_have_count(7)
    tree=export(page)
    assert tree['kind']=='tree' and len(tree['edges'])==6 and tree['caption']=='Segment tree'
    page.locator('.gs-canvas').press('Control+z')
    assert export(page)==edited
    page.locator('#site-language').select_option('mn')

    # Declining discard from an edited account graph is a no-op. Accepting
    # only opens an unsaved independent account draft; it never overwrites.
    page.locator('#gs-library-toggle').click()
    page.locator('#gs-open-graph').click()
    expect(nodes.locator('title')).to_have_text('Only my data')
    page.locator('#gs-graph-name').fill('Unsaved rename')
    open_templates()
    select.select_option('prefix-rectangle')
    page.once('dialog',lambda dialog:dialog.dismiss())
    apply.click()
    expect(chooser).to_be_visible()
    expect(nodes.locator('title')).to_have_text('Only my data')
    expect(page.locator('#gs-graph-name')).to_have_value('Unsaved rename')
    page.once('dialog',lambda dialog:dialog.accept())
    apply.click()
    expect(chooser).to_be_hidden()
    expect(cells).to_have_count(25)
    expect(page.locator('#gs-save-graph')).to_be_hidden()
    assert page.evaluate('templateWrites.length')==0
    assert page.evaluate("JSON.parse(localStorage.getItem('erdene.graph-studio.v2'))")==edited
    page.locator('#gs-graph-name').fill('Independent textbook example')
    page.locator('#gs-save-new-graph').click()
    page.wait_for_function("templateWrites.length===1 && fixtureRows.length===2")
    write=page.evaluate('templateWrites[0]')
    assert write['p_id'] is None and write['p_revision']==0
    assert write['p_document']['shapesOnly'] and len(write['p_document']['shapes'])>=25
    assert page.evaluate("fixtureRows[0].name")== 'My original graph'
    assert initial['nodes'][0]['id']=='0'


def main():
    server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(REPO)))
    threading.Thread(target=server.serve_forever,daemon=True).start()
    base=f'http://127.0.0.1:{server.server_port}'
    try:
        with sync_playwright() as pw:
            browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'),args=['--no-sandbox','--disable-dev-shm-usage'])
            page=browser.new_page(accept_downloads=True,viewport={'width':375,'height':830})
            page.set_default_timeout(7000)
            errors=[]
            page.on('pageerror',lambda error:errors.append(str(error)))
            def route(r):
                if '@supabase/supabase-js' in r.request.url:r.fulfill(content_type='text/javascript',body=SDK)
                elif r.request.url.startswith(base):r.continue_()
                else:r.abort()
            page.route('**/*',route)
            tests(page,base)
            assert not errors,errors
            browser.close()
            print('PASS: six templates, mobile native preview, bilingual pick/change, editable shapes, Undo and reload, account isolation')
    finally:
        server.shutdown()
        server.server_close()


if __name__=='__main__':
    main()
