"""Native Tutorial Studio Graph Studio import with authenticated private RPC fixtures."""
import functools
import http.server
import json
import os
import re
from pathlib import Path
import threading

from playwright.sync_api import expect, sync_playwright
from tutorial_file_menu import click_tutorial_file_action


root = Path(__file__).resolve().parents[2]
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args): pass
server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=str(root)))
threading.Thread(target=server.serve_forever, daemon=True).start()
base = f'http://127.0.0.1:{server.server_port}'
fixture = json.loads((root / 'tutorials.json').read_text())['tutorials'][0]
fixture.update(id='studio-sample', title='Studio sample', prerequisiteIds=[], related=[], learningRelations=None,
               sections=[{'title':'Overview', 'blocks':[{'type':'p', 'text':'Overview text'}]},
                         {'title':'Graphs', 'blocks':[{'type':'p', 'text':'Graph explanation'}]}],
               translations={'en':{'title':'English Studio sample', 'summary':'Graph examples in English.',
                  'prerequisites':'Use Graph Studio first.', 'sections':[
                      {'title':'English graphs', 'blocks':[]},
                      {'title':'Full section', 'blocks':[{'type':'divider'} for _ in range(100)]}]}})
sdk = """
let user={id:'user-A',email:'author@example.invalid'},listen;
const key=()=> 'fixture-cloud-'+user?.id;
const rows=()=>JSON.parse(localStorage.getItem(key())??'[]');
window.fixtureAuth=id=>{user=id?{id,email:'author@example.invalid'}:null;listen?.('SIGNED_IN',user?{user}:null);};
export function createClient(){return {
 auth:{getSession:async()=>({data:{session:{user}}}),onAuthStateChange:fn=>listen=fn},
 from(){return {select:()=>({eq:()=>Object.assign(Promise.resolve({data:[]}),{maybeSingle:async()=>({data:null})})})};},
 async rpc(name,args={}){
   if(name==='get_my_studio_graph'&&args.p_id===null)return {data:{graphWriterProtocol:152}};
   if(['save_my_studio_graph','admin_save_tutorial_draft'].includes(name)){
    const field=name==='save_my_studio_graph'?'p_document':'p_body';
    if(args[field]?.__erdeneGraphWriter!==152)throw Error('Fixture received unmarked whole-document write: '+name);
    args={...args,[field]:{...args[field]}};delete args[field].__erdeneGraphWriter;
   }
   window.calls.push(name);
   const current={body:window.lesson,revision:1,published:!window.unpublishedFixture};
   if(name==='is_admin')return {data:!!user};
   if(name==='get_catalog')return {data:{problems:[],knownIds:[]}};
   if(name==='get_tutorials')return {data:[current]};
   if(name==='admin_tutorial_workspace')return {data:{catalog:[{id:window.lesson.id,title:window.lesson.title,published:!window.unpublishedFixture}],drafts:[]}};
   if(name==='admin_tutorial_document')return {data:{current,draft:window.reloadFixture?JSON.parse(localStorage.getItem('saved-studio-fixture')):null}};
   if(name==='admin_save_tutorial_draft'){window.saved=args.p_body;const draft={body:args.p_body,base_revision:1,revision:args.p_draft_revision+1};localStorage.setItem('saved-studio-fixture',JSON.stringify(draft));return {data:draft};}
   if(name==='admin_publish_tutorial_draft'){
    const draft=JSON.parse(localStorage.getItem('saved-studio-fixture'));
    if(!window.unpublishedFixture||args.p_base_revision!==1||args.p_draft_revision!==draft?.revision||args.p_body.__erdeneGraphWriter!==152)return {error:{message:'Bad publish fixture / CAS'}};
    if(window.rejectPublication)return {error:{message:'REVISION_CONFLICT: fixture'}};
    window.firstPublished=args;const body={...args.p_body};delete body.__erdeneGraphWriter;
    return {data:{body,revision:2,published:true,draft:null}};
   }
   if(name==='list_my_studio_graphs')return window.missingRpc?{error:{code:'PGRST202'}}:{data:rows().map(({id,name})=>({id,name}))};
   if(name==='get_my_studio_graph'){
    const found=rows().find(r=>r.id===args.p_id);
    if(window.delayOpen){window.finishOpen=null;await new Promise(resolve=>window.finishOpen=resolve);}
    return found?{data:found}:{error:{message:'Граф олдсонгүй'}};
   }
   if(name==='save_my_studio_graph'){
    const all=rows(),old=all.find(r=>r.id===args.p_id);
    if(old&&old.revision!==args.p_revision)return {error:{code:'40001'}};
    const row={id:old?.id??crypto.randomUUID(),name:args.p_name,document:args.p_document,revision:(old?.revision??0)+1};
    localStorage.setItem(key(),JSON.stringify([row,...all.filter(r=>r.id!==row.id)]));return {data:row};
   }
   return {data:[]};
 }
};}
"""

def run():
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'),args=['--no-sandbox'])
        context=browser.new_context(viewport={'width':375,'height':850})
        errors=[]
        def route(r):
            if '@supabase/supabase-js' in r.request.url:
                r.fulfill(content_type='text/javascript',body=sdk)
            elif r.request.url.startswith(base):
                r.continue_()
            else:
                r.abort()
        context.route('**/*',route)
        context.add_init_script('window.calls=[];window.lesson='+json.dumps(fixture)+';delete window.lesson.learningRelations;')
        def page():
            p=context.new_page();p.set_default_timeout(8000)
            p.on('pageerror',lambda e:errors.append(str(e)))
            return p
        graph=page()
        graph.goto(base+'/graph-studio.html?studio=graph')
        graph.set_viewport_size({'width':1440,'height':900})
        graph.locator('.gs-canvas [data-node="0"]').click()
        inspector=graph.locator('.gs-inspector-toggle')
        if inspector.get_attribute('aria-expanded')=='false': inspector.click()
        graph.get_by_label('Оройн текст',exact=True).fill('Хувийн граф')
        graph.locator('#gs-library-toggle').click()
        name=graph.locator('#gs-graph-name')
        expect(name).to_be_visible()
        name.fill('Дейкстра')
        graph.locator('#gs-save-new-graph').click()
        graph.locator('#gs-save-as-submit').click()
        expect(graph.locator('#gs-account-status')).to_contain_text('«Дейкстра» граф хадгалагдлаа')
        assert graph.evaluate('document.documentElement.scrollWidth<=innerWidth')

        edit=page()
        edit.goto(base+'/index.html?tutorial-editor=studio-sample#admin-tutorials')
        expect(edit.locator('#tutorial-admin-title')).to_have_value('Studio sample',timeout=18000)
        def add_slot(section):
            section.locator('[data-open-block-picker]').click()
            section.page.locator('dialog[open] [data-block-option=graph-studio]').click()
            return section.locator('.editor-visual-block [data-insert-graph]').last
        def assert_insert_layout(section,rows):
            expect(section.locator('[data-open-block-picker]')).to_have_count(1)
            expect(section.locator('.editor-insert select')).to_have_count(0)
        # Select the second section in the real Studio shell.
        section=edit.locator('.editor-section').nth(1)
        section.locator('summary').click()
        expect(section.locator('[data-insert-graph]')).to_have_count(0)
        assert_insert_layout(section,2)
        add=add_slot(section)
        expect(add).to_be_focused()
        above=section.locator('[data-visual-caption=captionAbove]')
        below=section.locator('[data-visual-caption=caption]')
        above.fill('Дүрсний дээр бичсэн тайлбар')
        below.fill('Дүрсний доор бичсэн тайлбар')
        assert add.evaluate("b=>b.closest('.editor-visual-block').previousElementSibling.matches('.editor-block')")
        assert section.locator('.editor-insert [data-insert-graph]').count()==0
        section.locator('[data-open-block-picker]').click()
        menu=edit.locator('dialog[open]')
        expect(menu.locator('[data-block-option=diagram]')).to_have_count(0)
        expect(menu.locator('[data-block-option]:is([data-block-option=image],[data-block-option=table])')).to_have_count(2)
        expect(menu.locator('[data-block-option]:is([data-block-option=rich],[data-block-option=math],[data-block-option=code])')).to_have_count(3)
        edit.keyboard.press('Escape')
        picker=edit.get_by_role('dialog',name='Graph Studio-оос оруулах')
        original=edit.evaluate("localStorage.getItem('fixture-cloud-user-A')")
        add.click()
        expect(picker).to_contain_text('Оруулах хэсэг: 2. Graphs')
        expect(picker.locator('[data-insert-position]')).to_have_count(0)
        expect(picker.locator('[data-saved-graph-list] option')).to_have_text('Дейкстра')
        art=picker.locator('.graph-picker-art svg[role=img]')
        expect(art).to_be_visible()
        expect(art.locator('title')).to_have_text('Дейкстра')
        assert picker.evaluate('d=>d.scrollWidth<=d.clientWidth')
        assert picker.get_by_role('button',name='Жагсаалт шинэчлэх').bounding_box()['height']==44
        assert edit.evaluate("!calls.includes('admin_save_tutorial_draft')&&!calls.includes('save_my_studio_graph')")
        if os.getenv('STUDIO_GRAPH_PICKER_SHOTS'):
            output=Path(os.environ['STUDIO_GRAPH_PICKER_SHOTS']);output.mkdir(parents=True,exist_ok=True)
            edit.screenshot(path=str(output/'picker-mobile.png'),animations='disabled')
        picker.get_by_role('button',name='Хаах',exact=True).click()
        expect(add).to_be_focused();expect(section.locator('.editor-block')).to_have_count(2)
        add.click()
        picker.get_by_role('button',name='Хичээлд хуулж оруулах').click()
        expect(picker).to_have_count(0);expect(section.locator('.editor-block')).to_have_count(2)
        expect(section.locator('.editor-visual-block .editor-visual-preview')).to_be_visible()
        assert section.locator('.editor-visual-block .editor-visual-preview').bounding_box()['height'] >= 120
        properties=section.locator('.ts-graph-properties')
        expect(properties.get_by_role('button',name='Graph Studio-д засах')).to_have_text('Graph Studio-д засах')
        assert properties.evaluate("""e=>[...e.children].slice(-4).map(node=>
          node.querySelector('[data-visual-caption]')?.dataset.visualCaption||node.className).join('|')
        """)=='captionAbove|editor-visual-content|editor-visual-actions|caption'
        expect(above).to_have_value('Дүрсний дээр бичсэн тайлбар')
        expect(below).to_have_value('Дүрсний доор бичсэн тайлбар')
        expect(add).to_be_focused()
        expect(edit.locator('#tutorial-save-feedback')).to_contain_text('«Дейкстра» графыг ноорогт хууллаа. Нийтлэгдээгүй.')
        assert 'admin_save_tutorial_draft' not in edit.evaluate('calls')
        edit.locator('[data-undo]').click()
        expect(section.locator('.editor-block')).to_have_count(2)
        expect(section.locator('.editor-visual-preview')).to_have_count(0)
        edit.locator('[data-redo]').click()
        expect(section.locator('.editor-block')).to_have_count(2)
        click_tutorial_file_action(edit, '#tutorial-admin-save')
        edit.wait_for_function("""() => {
         const block=window.saved?.sections[1]?.blocks[1];
         return block?.kind==='graph'&&block.nodes[0].label==='Хувийн граф'
          &&block.edges.length===4&&block.key&& !('owner_id' in block)&&!('revision' in block);
        }""")
        assert edit.evaluate("saved.sections[0].blocks.length===1&&saved.translations.en.sections[0].blocks.length===0")
        snapshot=edit.evaluate('saved.sections[1].blocks[1]')
        assert snapshot['captionAbove']=='Дүрсний дээр бичсэн тайлбар' and snapshot['caption']=='Дүрсний доор бичсэн тайлбар'
        reader=page()
        reader.add_init_script("window.lesson=JSON.parse(localStorage.getItem('saved-studio-fixture')).body;")
        reader.goto(base+'/#tutorial/studio-sample')
        frame=reader.locator('#tutorial-content .lesson-visual-frame').last
        expect(frame.locator(':scope > .lesson-visual-caption-above')).to_have_text(snapshot['captionAbove'])
        expect(frame.locator(':scope > .lesson-visual-caption-below')).to_have_text(snapshot['caption'])
        assert frame.evaluate("f=>f.firstElementChild.matches('.lesson-visual-caption-above')&&f.lastElementChild.matches('.lesson-visual-caption-below')")
        reader.close()
        source_document=json.loads(original)[0]['document']
        assert {k:v for k,v in snapshot.items() if k not in {'key','studioVisual','captionAbove','caption'}}==source_document,(snapshot,source_document)
        assert edit.evaluate("localStorage.getItem('fixture-cloud-user-A')")==original
        assert not any(n.startswith('admin_publish') or n=='save_my_studio_graph' for n in edit.evaluate('calls'))
        assert edit.evaluate('document.documentElement.scrollWidth<=innerWidth')
        # On desktop, join a Graph Studio graph only to the English section.
        desktop=page();desktop.set_viewport_size({'width':1440,'height':900})
        desktop.goto(base+'/index.html?tutorial-editor=studio-sample#admin-tutorials')
        expect(desktop.locator('#tutorial-admin-title')).to_have_value('Studio sample',timeout=18000)
        blank=desktop.locator('.editor-section').first
        # Create directly in the selected slot, without saving to the library.
        assert_insert_layout(blank,1)
        add_slot(blank).click()
        dialog=desktop.locator('dialog.graph-library-picker')
        expect(dialog.locator('[data-insert-position]')).to_have_count(0)
        dialog.get_by_role('button',name='Graph Studio-д шинэ дүрс үүсгэх').click()
        studio=desktop.locator('dialog.gs-dialog')
        expect(studio.locator('.gs-canvas')).to_be_visible()
        studio.locator('.gs-insert-launch').click()
        gallery=desktop.locator('dialog.gs-insert-dialog')
        gallery.locator('[data-insert-category=table]').click()
        gallery.locator('.gs-insert-footer .gs-primary').click()
        expect(studio.locator('.gs-canvas [data-shape-type=table]')).to_have_count(1)
        studio.get_by_role('button',name='Хэрэглэх',exact=True).click()
        expect(blank.locator('.editor-block')).to_have_count(2)
        expect(blank.locator('.editor-visual-preview')).to_have_count(1)
        desktop.locator('[data-undo]').click()
        desktop.locator('[data-undo]').click()
        expect(blank.locator('.editor-block')).to_have_count(1)
        desktop.locator('#tutorial-admin-language').evaluate("e=>{e.value='en';e.dispatchEvent(new Event('change',{bubbles:true}))}")
        english=desktop.locator('.editor-section').first
        en_add=add_slot(english)
        en_picker=desktop.locator('dialog.graph-library-picker')
        en_choose=en_picker.get_by_role('button',name=re.compile(r'Хичээлд хуулж оруулах|Copy into lesson'))
        full=desktop.locator('.editor-section').nth(1);full.locator('summary').click()
        expect(full.locator('.editor-insert button').first).to_be_disabled()
        assert full.locator('.editor-block').count()==100
        full.locator('summary').click()
        # Cancel a request mid-flight by changing language. It cannot append
        # to the original language or land in its newly mounted replacement.
        en_add.click();expect(en_choose).to_be_enabled()
        desktop.evaluate('delayOpen=true');en_choose.click()
        desktop.wait_for_function('typeof finishOpen==="function"')
        desktop.locator('#tutorial-admin-language').evaluate("e=>{e.value='mn';e.dispatchEvent(new Event('change',{bubbles:true}))}")
        expect(en_picker).to_be_hidden();desktop.evaluate('finishOpen();delayOpen=false')
        expect(english.locator('.editor-block')).to_have_count(1)
        desktop.locator('#tutorial-admin-language').evaluate("e=>{e.value='en';e.dispatchEvent(new Event('change',{bubbles:true}))}")
        expect(english.locator('.editor-block')).to_have_count(1)
        expect(english.locator('.editor-visual-preview')).to_have_count(0)
        # Browser navigation dismisses the picker, with no stale copy.
        en_add.click();expect(en_choose).to_be_enabled()
        desktop.evaluate("location.hash='#library'")
        expect(en_picker).to_be_hidden()
        desktop.evaluate("location.hash='#admin-tutorials'")
        expect(en_add).to_be_visible()
        en_add.click();expect(en_picker).to_contain_text(re.compile(r'Оруулах хэсэг: 1. English graphs|Insert into section: 1. English graphs'))
        expect(en_picker.locator('.graph-picker-art svg[role=img]')).to_be_visible()
        if os.getenv('STUDIO_GRAPH_PICKER_SHOTS'):
            desktop.screenshot(path=str(output/'picker-desktop.png'),animations='disabled')
        en_choose.click();expect(english.locator('.editor-block')).to_have_count(1)
        click_tutorial_file_action(desktop, '#tutorial-admin-save')
        desktop.wait_for_function("saved?.translations.en.sections[0].blocks[0]?.nodes[0].label==='Хувийн граф'")
        assert desktop.evaluate("saved.sections[0].blocks.length===1&&saved.sections[1].blocks.length===1")
        # Sign-in changes cancel in-flight read. The new owner sees an empty
        # library, not the previous user's graph name or an enabled import.
        en_add.click();expect(en_choose).to_be_enabled()
        desktop.evaluate('delayOpen=true');en_choose.click()
        desktop.wait_for_function('typeof finishOpen==="function"')
        desktop.evaluate("fixtureAuth('user-B')")
        expect(en_picker).to_be_hidden();desktop.evaluate('finishOpen();delayOpen=false')
        expect(desktop.locator('#tutorial-admin-title')).to_have_value('English Studio sample',timeout=18000)
        add_slot(desktop.locator('.editor-section').first).click()
        expect(en_picker).to_contain_text(re.compile(r'Хадгалсан граф байхгүй байна\.|No saved graphs'))
        expect(en_picker.locator('[data-saved-graph-list] option')).to_have_count(0);expect(en_choose).to_be_disabled()
        expect(en_picker.get_by_role('button',name=re.compile(r'Graph Studio-д шинэ дүрс үүсгэх|Create in Graph Studio'))).to_be_enabled()
        desktop.keyboard.press('Escape')
        expect(desktop.locator('.editor-section').first.locator('[data-insert-graph]').last).to_be_focused()
        desktop.close()
        graph.evaluate("""() => {
         const all=JSON.parse(localStorage.getItem('fixture-cloud-user-A'));all[0].revision++;
         all[0].document.nodes[0].label='Сангийн шинэ хувилбар';
         localStorage.setItem('fixture-cloud-user-A',JSON.stringify(all));
        }""")
        assert edit.evaluate('saved.sections[1].blocks[1].nodes[0].label')=='Хувийн граф'
        assert edit.evaluate('saved.sections[1].blocks[1].studioVisual') is True
        edit.add_init_script('window.reloadFixture=true')
        # Restore this mobile document's own saved revision from the fixture.
        edit.evaluate("localStorage.setItem('saved-studio-fixture', JSON.stringify({body:saved,base_revision:1,revision:1}))")
        edit.reload()
        expect(edit.locator('#tutorial-admin-title')).not_to_have_value('',timeout=18000)
        if edit.locator('html').get_attribute('lang')!='mn':edit.locator('#site-language-toggle').click()
        expect(edit.locator('#tutorial-admin-title')).to_have_value('Studio sample',timeout=18000)
        section=edit.locator('.editor-section').nth(1)
        section.locator('summary').click()
        expect(section.locator('.editor-visual-preview')).to_have_count(1)
        expect(section.locator('[data-insert-graph]')).to_have_count(1)
        section.locator('[data-insert-graph]').click()
        picker.get_by_role('button',name='Хичээлд хуулж оруулах').click()
        expect(picker).to_have_count(0)
        expect(section.locator('.editor-block')).to_have_count(2)
        expect(section.locator('.editor-visual-preview')).to_have_count(1)
        expect(above).to_have_value('Дүрсний дээр бичсэн тайлбар')
        expect(below).to_have_value('Дүрсний доор бичсэн тайлбар')
        direct=page()
        direct.add_init_script("window.unpublishedFixture=true;window.rejectPublication=true;")
        direct.goto(base+'/index.html?tutorial-editor=studio-sample#admin-tutorials')
        expect(direct.locator('#tutorial-admin-title')).to_have_value('Studio sample')
        direct.locator('#tutorial-admin-title').fill('First publication fixture')
        click_tutorial_file_action(direct,'#tutorial-publish-review')
        expect(direct.locator('#tutorial-admin-message')).to_contain_text('REVISION_CONFLICT')
        expect(direct.locator('[data-publish-confirm]')).to_have_count(0)
        expect(direct.locator('#tutorial-admin-title')).to_have_value('First publication fixture')
        assert direct.evaluate("JSON.parse(localStorage.getItem('saved-studio-fixture')).body.title")=='First publication fixture'
        direct.evaluate('window.rejectPublication=false')
        click_tutorial_file_action(direct,'#tutorial-publish-review')
        direct.wait_for_function('window.firstPublished?.p_body.title==="First publication fixture"')
        expect(direct.locator('#tutorial-admin-message')).to_contain_text('Хичээл нийтлэгдлээ')
        expect(direct.locator('[data-publish-confirm]')).to_have_count(0)
        assert direct.evaluate("calls.filter(n=>n==='admin_publish_tutorial_draft').length")==2
        assert not errors, errors
        browser.close()
    print('PASS: private Graph Studio save to named tutorial import, mobile/desktop, target section and language, draft-only snapshot, focus/undo, full section, auth/navigation/language races, empty library')

try: run()
finally: server.shutdown()
