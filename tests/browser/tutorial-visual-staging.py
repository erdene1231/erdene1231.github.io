"""Real Tutorial Editor image paste/drop and context recovery; synthetic local fixtures only."""
import functools
import json
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import os
from pathlib import Path
import threading
from playwright.sync_api import sync_playwright, expect
from tutorial_file_menu import click_tutorial_file_action

ROOT=Path(__file__).resolve().parents[2]
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*_): pass
server=ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=ROOT))
threading.Thread(target=server.serve_forever,daemon=True).start()
BASE=f'http://127.0.0.1:{server.server_port}'
def key(n): return f'00000000-0000-4000-8000-{n:012d}'
def rich(text,n): return {'type':'rich','key':key(n),'content':[{'text':text,'marks':[]}]}
def section(title,n,blocks): return {'title':title,'key':key(n),'blocks':blocks}
A={'id':'visual-fixture-a','title':'Visual fixture A','summary':'Fixture','prerequisites':'','order':1,'levelKey':'beginner','category':'Test','related':[],'prerequisiteIds':[],
   'sections':[section('Intro section',10,[rich('Start',11),rich('Tail',12)]),section('Second section',20,[rich('Another text',21)])],
   'translations':{'en':{'title':'English fixture A','summary':'Fixture','prerequisites':'','sections':[section('English section',30,[rich('English text',31)])]}}}
B={**A,'id':'visual-fixture-b','title':'Visual fixture B','sections':[section('Other lesson',40,[rich('Unrelated',41)])]}
SDK="""
const {lessons,user}=window.fixture;
export function createClient(){return {
 auth:{getSession:async()=>({data:{session:{user}}}),onAuthStateChange:()=>{}},
 from(){return {select:()=>({eq:()=>Object.assign(Promise.resolve({data:[]}),{maybeSingle:async()=>({data:null})})})};},
 storage:{from(bucket){if(bucket!=='tutorial-media')throw Error('Unexpected bucket');return {
  async upload(path,blob,options){window.uploads.push({path,size:blob.size,type:blob.type,options});if(window.deferUpload)await new Promise(resolve=>window.releaseUpload=resolve);return window.failUpload?{error:{message:'Fixture storage failure'}}:{error:null};},
  async createSignedUrl(path,seconds){window.signed.push({path,seconds});return {data:{signedUrl:'https://example.invalid/protected-media.webp'}};}
 };}},
 async rpc(name,args={}){
  if(name==='get_my_studio_graph'&&args?.p_id===null)return {data:{graphWriterProtocol:152}};
  if(name==='admin_save_tutorial_draft'){
   if(args.p_body?.__erdeneGraphWriter!==152)throw Error('Fixture received unmarked tutorial write: '+name);
   args={...args,p_body:{...args.p_body}};delete args.p_body.__erdeneGraphWriter;
  }
  window.calls.push(name);
  const item=lessons.find(t=>t.id===args.p_id),draft=item?JSON.parse(localStorage.getItem('visual-test-draft-'+item.id)||'null'):null;
  if(name==='is_admin')return {data:true};
  if(name==='get_catalog')return {data:{problems:[],knownIds:[]}};
  if(name==='get_tutorials')return {data:lessons.map(body=>({body,revision:1,published:true}))};
  if(name==='admin_tutorial_workspace')return {data:{catalog:lessons.map(body=>({id:body.id,title:body.title,published:true})),drafts:[]}};
  if(name==='admin_tutorial_document')return {data:{current:{body:item,revision:1,published:true},draft}};
  if(name==='admin_save_tutorial_draft'){
   if(args.p_draft_revision!==(draft?.revision||0)||args.p_base_revision!==1)return {error:{message:'REVISION_CONFLICT'}};
   const next={body:args.p_body,revision:args.p_draft_revision+1,base_revision:1};localStorage.setItem('visual-test-draft-'+item.id,JSON.stringify(next));window.saved=next.body;return {data:next};
  }
  if(name==='list_my_studio_graphs')return {data:[]};
  if(name.startsWith('admin_publish')||name==='save_my_studio_graph')throw Error('Unexpected mutation');
  return {data:[]};
 }
};}
"""

TRANSFER="""async (editable,{kind,name,text})=>{
 const data=new DataTransfer();
 if(name){const c=document.createElement('canvas');c.width=24;c.height=16;const ctx=c.getContext('2d');ctx.fillStyle='#eb643c';ctx.fillRect(0,0,24,16);ctx.fillStyle='#125ea4';ctx.fillRect(2,2,10,9);const blob=await new Promise(r=>c.toBlob(r,'image/png'));const file=new File([blob],name,{type:'image/png'});window.sourceBytes=Array.from(new Uint8Array(await file.arrayBuffer()));data.items.add(file);}
 else {data.setData('text/plain',text);data.setData('text/html','<img src=x onerror="throw Error(1)">');editable.focus();const range=document.createRange();range.selectNodeContents(editable);range.collapse(false);getSelection().removeAllRanges();getSelection().addRange(range);editable.dispatchEvent(new Event('keyup'));}
 const event=kind==='paste'?new ClipboardEvent('paste',{clipboardData:data,bubbles:true,cancelable:true}):new DragEvent('drop',{dataTransfer:data,bubbles:true,cancelable:true});editable.dispatchEvent(event);return event.defaultPrevented;
}"""

def run(browser,width):
    context=browser.new_context(viewport={'width':width,'height':900},has_touch=width<600,is_mobile=width<600,accept_downloads=True)
    errors=[]
    context.on('page',lambda p:p.on('pageerror',lambda e:errors.append(str(e))))
    context.add_init_script('window.calls=[];window.uploads=[];window.signed=[];window.fixture='+json.dumps({'lessons':[A,B],'user':{'id':key(1),'email':'fixture@example.invalid'}}))
    def route(r):
        if '@supabase/supabase-js' in r.request.url:r.fulfill(content_type='text/javascript',body=SDK)
        elif r.request.url.startswith(BASE+'/'):r.continue_()
        elif r.request.url=='https://example.invalid/protected-media.webp':r.fulfill(status=200,content_type='image/png',body=bytes.fromhex('89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d4944415478da6360000000020001e221bc330000000049454e44ae426082'))
        else:r.abort()
    context.route('**/*',route)
    page=context.new_page();page.goto(BASE+f'/index.html?tutorial-editor={A["id"]}#admin-tutorials',wait_until='domcontentloaded')
    title=page.locator('#tutorial-admin-title');expect(title).not_to_have_value('',timeout=15000)
    page.locator('#tutorial-library-toggle').click();page.locator(f'[data-lesson-id="{A["id"]}"]').click();expect(title).to_have_value(A['title'])
    form=page.locator('#tutorial-admin-form');first=form.locator('.editor-section').first
    rich_field=first.locator('.block-rich-input').first
    picker=page.locator('dialog.graph-library-picker');studio=page.locator('dialog.gs-dialog[aria-label="Graph Visualizer Studio"]')
    pending=form.locator('[data-pending-visuals]')
    def transfer(kind,name=None,text=None,field=rich_field):
        assert field.evaluate(TRANSFER,{'kind':kind,'name':name,'text':text})
    def save():
        click_tutorial_file_action(page, '#tutorial-admin-save');page.wait_for_function('!!window.saved')
        expect(page.locator('#tutorial-admin-save')).to_be_disabled()
    def switch_language(lang):
        page.locator('#tutorial-admin-language').evaluate('(e,v)=>{e.value=v;e.dispatchEvent(new Event("change",{bubbles:true}));}',lang)
    def switch_lesson(id):
        page.once('dialog',lambda d:d.accept() if d.type=='confirm' else d.dismiss())
        page.locator('#tutorial-admin-choose').evaluate('(e,v)=>{e.value=v;e.dispatchEvent(new Event("change",{bubbles:true}));}',id)
    def metadata(alt,caption):
        picker.get_by_label('Alt text',exact=False).fill(alt);picker.get_by_label('Caption',exact=True).fill(caption)
    def protected():return picker.get_by_role('button',name='Эх зургийг хичээлд байршуулах',exact=True)
    def recover():pending.get_by_role('button',name='Үргэлжлүүлэх',exact=True).click();expect(picker).to_be_visible()
    def select_image_alt():
        work=studio.locator('.gs-workspace')
        expect(work.locator('.gs-canvas')).to_be_visible()
        toggle=work.locator('.gs-inspector-toggle')
        if toggle.get_attribute('aria-expanded')=='false':toggle.click()
        expect(work.locator('.gs-inspector')).to_be_visible()
        work.get_by_label('Засах элемент',exact=True).select_option('s0')
        return work.get_by_label('Зургийн тайлбар',exact=True)
    def stored():return page.evaluate("JSON.parse(localStorage.getItem('visual-test-draft-visual-fixture-a')).body")
    # Plain text uses the existing safe sanitizing editor path; ignores HTML.
    transfer('paste',text=' paste');transfer('drop',text=' drop')
    expect(rich_field).to_have_text('Start paste drop');expect(picker).to_have_count(0)
    expect(first.locator('.editor-block')).to_have_count(2)
    page.evaluate('window.open=()=>null') # nested modal needs no popup permission
    transfer('paste','cancel.png');expect(picker).to_be_visible();expect(picker.locator('[data-insert-position]')).to_have_count(0)
    page.keyboard.press('Escape');expect(picker).to_have_count(0);expect(first.locator('.editor-block')).to_have_count(2);expect(pending).to_be_hidden()
    assert page.evaluate('uploads.length')==0
    # Protected original uploads only after successful verified file decoding + storage.
    transfer('paste','original.png');metadata('Original alternative','Original caption')
    page.evaluate('window.failUpload=true');protected().click();expect(picker.get_by_role('status')).to_contain_text('Fixture storage failure')
    expect(first.locator('.editor-block')).to_have_count(3);expect(picker).to_be_visible()
    page.evaluate('window.failUpload=false');protected().click();expect(picker).to_have_count(0)
    expect(first.locator('.editor-block')).to_have_count(3);expect(pending).to_be_hidden();save()
    blocks=stored()['sections'][0]['blocks'];assert [b['type'] for b in blocks]==['rich','image','rich']
    image=blocks[1];assert image['alt']=='Original alternative' and image['caption']=='Original caption' and [image['pixelWidth'],image['pixelHeight']]==[24,16]
    assert image['path'].startswith(A['id']+'/'+key(1)+'/') and image['path'].endswith('.webp')
    page.wait_for_function("signed.some(x=>x.path===window.saved.sections[0].blocks[1].path&&x.seconds===60)")
    assert 'src' not in image and 'signedUrl' not in image
    assert page.evaluate("uploads.every(x=>x.type==='image/webp'&&x.options.upsert===false)")
    # Native raster choice keeps the original file and stage through locale changes.
    transfer('drop','raster.png');metadata('Raster initial','Raster caption')
    picker.get_by_role('button',name='Graph Studio-д зураг засах',exact=True).click()
    expect(studio.locator('.gs-canvas [data-shape-type=image]')).to_have_count(1)
    expect(studio.locator('.gs-lesson-header h2')).to_have_text('Graph Studio')
    expect(studio.locator('.gs-lesson-header').get_by_role('button',name='Хэрэглэх',exact=True)).to_be_visible()
    expect(studio.locator('.gs-panel-links')).to_be_hidden()
    expect(studio.locator('.gs-canvas-selection [data-context-select-all] svg')).to_be_visible()
    expect(studio.locator('.gs-canvas-selection [data-context-clear] svg')).to_be_visible()
    expect(studio.locator('.gs-layers-window .gs-layers')).to_have_css('border-radius','0px')
    if width>=700:
        toggle=studio.locator(".gs-inspector-toggle")
        if toggle.get_attribute("aria-expanded")=="false":toggle.click()
        studio.locator(".gs-layer-row .gs-layer-select").first.click()
        active_row=studio.locator('.gs-layer-row:has(.gs-layer-select:is([aria-current=true],[aria-pressed=true]))').first
        expect(active_row).not_to_have_css('box-shadow','none')

    assert studio.locator('.gs-foot').evaluate("(el)=>getComputedStyle(el).clipPath==='inset(50%)'")
    assert page.evaluate("performance.getEntriesByType('resource').some(e=>new URL(e.name).pathname==='/graph-studio.js'&&new URL(e.name).search.length>2)")
    alt=select_image_alt();expect(alt).to_have_value('Raster initial');alt.fill('Edited raster alt');alt.press('Tab')
    assert studio.evaluate('e=>e.scrollWidth<=e.clientWidth')
    switch_language('en');expect(studio).to_have_count(0);expect(picker).to_have_count(0)
    expect(title).to_have_value(A['translations']['en']['title']);expect(pending).to_be_hidden()
    expect(form.locator('.editor-block')).to_have_count(1)
    switch_language('mn');expect(pending.locator('[data-visual-stage]')).to_have_count(1)
    # File bytes are the actual original, not the compressed embedded raster.
    with page.expect_download() as item:pending.get_by_role('button',name='Эх зураг татах',exact=True).click()
    assert list(Path(item.value.path()).read_bytes())==page.evaluate('sourceBytes')
    # Another tab sees the saved draft only, never this tab's in-progress visual.
    other=context.new_page();other.goto(BASE+f'/index.html?tutorial-editor={A["id"]}&edition=mn#admin-tutorials',wait_until='domcontentloaded')
    expect(other.locator('#tutorial-admin-title')).to_have_value(A['title']);expect(other.locator('[data-pending-visuals]')).to_be_hidden();other.close()
    recover();expect(picker.locator('[data-insert-position]')).to_have_count(0)
    picker.get_by_role('button',name='Graph Studio-ийн засварыг үргэлжлүүлэх',exact=True).click()
    alt=select_image_alt();expect(alt).to_have_value('Edited raster alt')
    studio.get_by_role('button',name='Хэрэглэх',exact=True).click();expect(studio).to_have_count(0);expect(picker).to_have_count(0)
    expect(first.locator('.editor-block')).to_have_count(4);expect(pending).to_be_hidden();save()
    blocks=stored()['sections'][0]['blocks'];assert [b['type'] for b in blocks]==['rich','diagram','image','rich']
    assert blocks[1]['caption']=='Raster caption' and blocks[1]['shapes'][0]['alt']=='Edited raster alt'
    assert blocks[1]['shapes'][0]['src'].startswith('data:image/') and page.evaluate('uploads.length')==2
    # A delayed protected-media response cannot write to the wrong edition.
    transfer('paste','delayed.png');metadata('Delayed alt','Delayed caption');page.evaluate('window.deferUpload=true');protected().click()
    page.wait_for_function("typeof releaseUpload==='function'")
    switch_language('en');expect(picker).to_have_count(0);expect(pending).to_be_hidden()
    page.evaluate('window.deferUpload=false;releaseUpload()')
    expect(form.locator('.editor-block')).to_have_count(1)
    switch_language('mn');expect(pending.locator('[data-visual-stage]')).to_have_count(1)
    expect(first.locator('.editor-block')).to_have_count(5);recover();expect(picker.get_by_label('Alt text',exact=False)).to_have_value('Delayed alt')
    protected().click();expect(picker).to_have_count(0);expect(first.locator('.editor-block')).to_have_count(5);save()
    assert stored()['sections'][0]['blocks'][1]['alt']=='Delayed alt'
    # Direct blank Studio creation is recoverable after a lesson switch too.
    first.locator('[data-open-block-picker]').first.click();page.locator('dialog[open] [data-block-option=graph-studio]').click()
    first.locator('.editor-visual-block').last.locator('[data-insert-graph]').click();picker.get_by_role('button',name='Graph Studio-д шинэ дүрс үүсгэх',exact=True).click()
    expect(studio.locator('.gs-canvas')).to_be_visible();studio.locator('.gs-insert-launch').click()
    gallery=page.locator('dialog.gs-insert-dialog');gallery.locator('[data-insert-category=table]').click();gallery.locator('.gs-insert-footer .gs-primary').click()
    expect(studio.locator('.gs-canvas [data-shape-type=table]')).to_have_count(1)
    switch_lesson(B['id']);expect(title).to_have_value(B['title']);expect(studio).to_have_count(0);expect(picker).to_have_count(0);expect(pending).to_be_hidden()
    expect(form.locator('.editor-block')).to_have_count(1)
    switch_lesson(A['id']);expect(title).to_have_value(A['title']);expect(pending.locator('[data-visual-stage]')).to_have_count(1)
    recover();picker.get_by_role('button',name='Graph Studio-ийн засварыг үргэлжлүүлэх',exact=True).click()
    expect(studio.locator('.gs-canvas [data-shape-type=table]')).to_have_count(1)
    studio.get_by_role('button',name='Хэрэглэх',exact=True).click();expect(picker).to_have_count(0);save()
    assert stored()['sections'][0]['blocks'][-1]['shapes'][0]['type']=='table'
    # If the original section vanishes, recovery must require an explicit new destination and position.
    second=form.locator('.editor-section').nth(1);second.locator('summary').click()
    transfer('drop','deleted-section.png',field=second.locator('.block-rich-input').first)
    expect(picker).to_be_visible();metadata('Relocated','Relocated caption')
    second.locator('..').get_by_role('button',name='Хэсэг хасах',exact=True).evaluate('e=>e.click()')
    expect(picker).to_have_count(0);expect(pending.locator('[data-visual-stage]')).to_have_count(1)
    expect(pending.get_by_role('button',name='Үргэлжлүүлэх',exact=True)).to_be_disabled()
    pending.get_by_label('Оруулах хэсэг').select_option('0');recover()
    expect(picker.locator('[data-insert-position]')).to_have_count(0)
    protected().click();expect(picker).to_have_count(0);save()
    assert len(stored()['sections'])==1 and stored()['sections'][0]['blocks'][-1]['alt']=='Relocated'
    # No publication or saved private graph RPC; no horizontal overflow in either theme.
    for theme in ('light','dark'):
        page.evaluate('(t)=>document.documentElement.dataset.theme=t',theme)
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
    page.locator('#site-language').select_option('en')
    transfer('paste','english-ui.png')
    expect(picker.get_by_role('button',name='Edit image in Graph Studio')).to_be_visible()
    expect(picker.get_by_role('button',name='Upload original as a lesson image')).to_be_visible()
    assert picker.evaluate('e=>e.scrollWidth<=e.clientWidth')
    picker.get_by_role('button',name='Cancel',exact=True).click();expect(picker).to_have_count(0);expect(pending).to_be_hidden()
    assert not page.evaluate("calls.some(x=>x.startsWith('admin_publish')||x==='save_my_studio_graph')")
    assert not errors,errors
    context.close();print(f'PASS {width}px safe text/image paste/drop, protected original, staged raster edit, locale/lesson/section invalidation, late upload, exact original bytes, same-tab recovery, other-tab isolation, modal-only UI')

try:
    with sync_playwright() as p:
        browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/tmp/chromium'),args=['--no-sandbox','--disable-dev-shm-usage'])
        for width in (1280,390):run(browser,width)
        browser.close()
finally:server.shutdown();server.server_close()
