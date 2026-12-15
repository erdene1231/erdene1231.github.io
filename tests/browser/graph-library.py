"""Full native routes with an owner-aware mock of the new account RPC contract."""
import functools
import http.server
import json
import os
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
               sections=[{'title':'Graphs', 'blocks':[]}])
sdk = """
let user={id:'user-A',email:'author@example.invalid'},listen;
const key=()=> 'fixture-cloud-'+user?.id;
const rows=(owner=key())=>JSON.parse(localStorage.getItem(owner)??'[]');
const norm=s=>s.trim().toLowerCase();
const taken=(all,id,title)=>all.some(r=>r.id!==id&&norm(r.name)===norm(title));
const collision={error:{code:'23505',message:'GRAPH_NAME_TAKEN'}};
window.graphWrites=[];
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
   const current={body:window.lesson,revision:1,published:true};
   if(name==='is_admin')return {data:!!user};
   if(name==='get_catalog')return {data:{problems:[],knownIds:[]}};
   if(name==='get_tutorials')return {data:[current]};
   if(name==='admin_tutorial_workspace')return {data:{catalog:[{id:window.lesson.id,title:window.lesson.title,published:true}],drafts:[]}};
   if(name==='admin_tutorial_document')return {data:{current,draft:null}};
   if(name==='admin_save_tutorial_draft'){window.saved=args.p_body;return {data:{body:args.p_body,base_revision:1,revision:1}};}
   if(name==='list_my_studio_graphs')return window.missingRpc?{error:{code:'PGRST202'}}:{data:rows().map(({id,name})=>({id,name}))};
   if(name==='get_my_studio_graph'){
    const found=rows().find(r=>r.id===args.p_id);
    if(window.delayOpen)await new Promise(resolve=>window.finishOpen=resolve);
    return found?{data:found}:{error:{message:'Граф олдсонгүй'}};
   }
   if(name==='save_my_studio_graph'){
    const owner=key(),all=rows(owner),old=all.find(r=>r.id===args.p_id);
    if(old&&window.raceOverwrite===old.id){old.revision++;localStorage.setItem(owner,JSON.stringify(all));window.raceOverwrite=null;}
    graphWrites.push({name,args,owner});
    if(args.p_id&&!old)return {error:{code:'P0002'}};
    if(old&&old.revision!==args.p_revision)return {error:{code:'40001'}};
    if((!old||norm(old.name)!==norm(args.p_name))&&taken(all,args.p_id,args.p_name))return collision;
    const row={id:old?.id??crypto.randomUUID(),name:args.p_name,document:args.p_document,revision:(old?.revision??0)+1};
    localStorage.setItem(owner,JSON.stringify([row,...all.filter(r=>r.id!==row.id)]));return {data:row};
   }
   if(name==='rename_my_studio_graph'){
    const owner=key();graphWrites.push({name,args,owner});
    if(window.delayRename)await new Promise(resolve=>window.finishRename=resolve);
    const all=rows(owner),old=all.find(r=>r.id===args.p_id);
    if(!old)return {error:{code:'P0002'}};
    if(old.revision!==args.p_revision)return {error:{code:'40001'}};
    if(norm(old.name)!==norm(args.p_name)&&taken(all,args.p_id,args.p_name))return collision;
    old.name=args.p_name;old.revision++;
    localStorage.setItem(owner,JSON.stringify(all));return {data:old};
   }
   if(name==='delete_my_studio_graph'){
    const owner=key();graphWrites.push({name,args,owner});
    if(window.delayDelete)await new Promise(resolve=>window.finishDelete=resolve);
    const all=rows(owner),old=all.find(r=>r.id===args.p_id);
    if(!old)return {error:{code:'P0002'}};
    if(old.revision!==args.p_revision)return {error:{code:'40001'}};
    localStorage.setItem(owner,JSON.stringify(all.filter(r=>r.id!==old.id)));return {data:{id:old.id}};
   }
   return {data:[]};
 }
};}
"""

def check_library_names(g):
    """A separate account has its own namespace; selected and open need not match."""
    g.evaluate('window.delayOpen=false')
    select=g.locator('#gs-saved-graphs'); rename=g.locator('#gs-rename-graph')
    name=g.locator('#gs-graph-name'); save=g.locator('#gs-save-graph')
    new=g.locator('#gs-save-new-graph'); save_as=g.locator('#gs-save-as-name')
    dialog=g.locator('#gs-rename-dialog'); title=dialog.get_by_role('textbox')
    feedback=dialog.get_by_role('status'); status=g.locator('#gs-account-status')
    def rename_to(text):
        rename.click();expect(title).to_be_focused();title.fill(text);title.press('Enter')
    def wait_selected(text):
        expect(select.locator('option:checked')).to_have_text(text);expect(rename).to_be_enabled()
    def row(id):
        return g.evaluate("id=>JSON.parse(localStorage.getItem('fixture-cloud-user-B')).find(r=>r.id===id)",id)
    expect(rename).to_be_disabled()
    name.fill('Alpha');new.click();wait_selected('Alpha');a=select.input_value()
    new.click();save_as.fill('Beta');save_as.press('Enter');wait_selected('Beta');b=select.input_value()
    assert a!=b
    # An unselected document is renamed in the library without switching the open canvas.
    original_a=row(a)['document'];original_b=row(b)['document']
    g.locator('.gs-canvas [data-node="0"]').click()
    g.get_by_label('Оройн текст',exact=True).fill('Uncommitted label');name.fill('Uncommitted name')
    select.select_option(a);rename_to(' bETA ')
    expect(feedback).to_contain_text('өөр нэр');expect(title).to_have_attribute('aria-invalid','true')
    expect(title).to_be_focused();assert row(a)['name']=='Alpha'
    title.fill('Euler');title.press('Enter');expect(dialog).to_be_hidden();wait_selected('Euler')
    assert row(a)['revision']==2 and row(a)['document']==original_a
    expect(name).to_have_value('Uncommitted name')
    expect(g.locator('.gs-canvas [data-node="0"] title')).to_have_text('Uncommitted label')
    # Renaming the open item must advance its revision without saving the edited title/canvas.
    select.select_option(b);rename_to('bETA');expect(dialog).to_be_hidden();wait_selected('bETA')
    assert row(b)['revision']==2 and row(b)['document']==original_b
    assert g.evaluate("Object.keys(graphWrites.at(-1).args).sort().join(',')==='p_id,p_name,p_revision'")
    expect(name).to_have_value('Uncommitted name');expect(g.locator('#gs-storage')).to_have_attribute('data-state','pending')
    g.locator('#gs-file-menu-toggle').click()
    with g.expect_download() as dl:g.locator('#gs-export').click()
    assert dl.value.suggested_filename=='bETA.json'
    # Server-side collisions surface for Save and Save as; do not change either graph.
    name.fill(' EULER ');save.click();expect(status).to_contain_text('өөр нэр')
    expect(name).to_have_attribute('aria-invalid','true');expect(name).to_be_focused()
    new.click();save_as.fill('eUlEr');save_as.press('Enter')
    expect(g.locator('#gs-save-as-feedback')).to_contain_text('өөр нэр')
    expect(save_as).to_have_attribute('aria-invalid','true');g.locator('#gs-save-as-cancel').click()
    assert row(b)['revision']==2 and row(a)['revision']==2
    name.fill('Final');save.click();wait_selected('Final')
    assert row(b)['revision']==3 and row(b)['document']['nodes'][0]['label']=='Uncommitted label'
    # Stale CAS while the dialog is open must not rewrite either revision or the canvas.
    g.locator('[data-site-language-control] select').select_option('en')
    expect(rename).to_have_text('Rename')
    rename.click();expect(dialog).to_have_accessible_name('Rename graph')
    g.evaluate("""id=>{const key='fixture-cloud-user-B',all=JSON.parse(localStorage.getItem(key));
        all.find(r=>r.id===id).revision++;localStorage.setItem(key,JSON.stringify(all));}""",b)
    title.fill('Stale');title.press('Enter')
    expect(feedback).to_contain_text('changed elsewhere');assert row(b)['name']=='Final'
    g.locator('#gs-rename-cancel').click();g.locator('#gs-open-graph').click()
    expect(status).to_contain_text('Final')
    # Duplicate errors translate even when received after switching UI language.
    rename_to(' euler ');expect(feedback).to_contain_text('Choose a different name.')
    title.fill('Final III');g.evaluate('window.delayRename=true');title.press('Enter')
    g.wait_for_function('typeof finishRename==="function"')
    g.evaluate("fixtureAuth('user-C')");expect(dialog).to_be_hidden();expect(select.locator('option')).to_have_count(0)
    g.evaluate('finishRename()')
    g.wait_for_function("JSON.parse(localStorage.getItem('fixture-cloud-user-B')).some(r=>r.name==='Final III')")
    expect(status).not_to_contain_text('Graph renamed.')
    name.fill('Euler');new.click();wait_selected('Euler')
    g.locator('[data-site-language-control] select').select_option('mn')


def check_overwrite(g):
    """A write is optional, targeted by ID, revision-checked, and never creates a duplicate."""
    g.locator('#gs-graph-name').fill('Second file')
    g.locator('#gs-save-new-graph').click()
    g.locator('#gs-save-as-name').fill('Second file')
    g.locator('#gs-save-as-name').press('Enter')
    expect(g.locator('#gs-saved-graphs option:checked')).to_have_text('Second file')
    select=g.locator('#gs-save-existing-choice');submit=g.locator('#gs-save-existing-submit')
    def open_picker():
        g.locator('#gs-file-menu-toggle').click()
        g.locator('#gs-save-existing').click()
        expect(select).to_be_enabled()
        expect(submit).to_be_disabled()
        select.select_option(label='Euler')
        expect(submit).to_be_enabled()
    g.locator('.gs-canvas [data-node="0"]').click()
    g.get_by_label('Оройн текст',exact=True).fill('Overwrite result')
    rows=lambda: g.evaluate("JSON.parse(localStorage.getItem('fixture-cloud-user-C'))")
    before={row['name']:row for row in rows()}
    open_picker()
    g.once('dialog',lambda d:d.dismiss())
    submit.click()
    expect(submit).to_be_enabled()
    assert {row['name']:row for row in rows()}==before
    g.evaluate("id=>window.raceOverwrite=id",before['Euler']['id'])
    g.once('dialog',lambda d:d.accept())
    submit.click()
    expect(g.locator('#gs-save-existing-status')).to_contain_text('өөр газраас шинэчлэгдсэн')
    after={row['name']:row for row in rows()}
    assert after['Euler']['document']==before['Euler']['document']
    assert after['Euler']['revision']==before['Euler']['revision']+1
    g.once('dialog',lambda d:d.accept())
    submit.click()
    expect(g.locator('#gs-save-existing-dialog')).to_be_hidden()
    expect(g.locator('#gs-graph-name')).to_have_value('Euler')
    after={row['name']:row for row in rows()}
    assert len(after)==2 and after['Second file']==before['Second file']
    assert after['Euler']['id']==before['Euler']['id'] and after['Euler']['revision']==before['Euler']['revision']+2
    assert after['Euler']['document']['nodes'][0]['label']=='Overwrite result'

def run():
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'),
            args=['--no-sandbox','--disable-dev-shm-usage','--disable-gpu','--disable-software-rasterizer','--renderer-process-limit=1','--no-zygote'])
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
        context.add_init_script('window.lesson='+json.dumps(fixture)+';delete window.lesson.learningRelations;')
        def page():
            p=context.new_page();p.set_default_timeout(8000)
            p.on('pageerror',lambda e:errors.append(str(e)))
            return p
        graph=page()
        graph.goto(base+'/graph-studio.html?studio=graph')
        toggle=graph.locator('#gs-library-toggle')
        expect(toggle).to_have_attribute('aria-expanded','false')
        expect(graph.locator('#gs-library')).to_be_hidden()
        toggle.click()
        expect(toggle).to_have_attribute('aria-expanded','true')
        name=graph.locator('#gs-graph-name')
        save=graph.get_by_role('button',name='Хадгалах',exact=True)
        save_new=graph.locator('#gs-save-new-graph')
        remove=graph.locator('#gs-delete-graph')
        save_dialog=graph.get_by_role('dialog',name='Шинээр хадгалах',exact=True)
        new_name=save_dialog.get_by_role('textbox',name='Шинэ графын нэр')
        expect(name).to_be_visible()
        expect(save).to_be_hidden()
        expect(remove).to_be_hidden()
        expect(graph.locator('#gs-copy-graph')).to_have_count(0)
        graph.locator('.gs-canvas [data-node="0"]').click()
        graph.get_by_label('Оройн текст',exact=True).fill('Хувийн граф')
        name.fill('Дейкстра')
        save_new.click()
        expect(graph.locator('#gs-account-status')).to_contain_text('«Дейкстра» граф хадгалагдлаа')
        expect(save).to_be_visible()
        expect(remove).to_be_visible()
        original_id=graph.locator('#gs-saved-graphs').input_value()
        assert graph.evaluate("graphWrites[0].args.p_id===null&&graphWrites[0].args.p_revision===0")
        graph.locator('#gs-new-graph').click()
        expect(graph.locator('.gs-canvas [data-node]')).to_have_count(0)
        graph.once('dialog',lambda d:d.dismiss())
        graph.locator('#gs-open-graph').click()
        expect(graph.locator('.gs-canvas [data-node]')).to_have_count(0)
        graph.once('dialog',lambda d:d.accept())
        graph.locator('#gs-open-graph').click()
        expect(graph.locator('.gs-canvas [data-node="0"] title')).to_have_text('Хувийн граф')
        expect(graph.locator('.gs-canvas [data-node]')).to_have_count(5)
        name.fill('Зассан нэр')
        save.click()
        expect(graph.locator('#gs-saved-graphs option')).to_have_text('Зассан нэр')
        assert graph.evaluate("id=>graphWrites[1].args.p_id===id&&graphWrites[1].args.p_revision===1",original_id)
        assert graph.evaluate('document.documentElement.scrollWidth<=innerWidth')

        edit=page()
        edit.goto(base+'/index.html#admin-tutorials')
        expect(edit.locator('#tutorial-admin-title')).to_have_value('Studio sample',timeout=18000)
        add=edit.locator('[data-insert-graph]')
        add.click()
        picker=edit.locator('dialog.graph-library-picker')
        expect(picker.locator('option[data-saved-graph-name]')).to_have_text('Зассан нэр')
        picker.get_by_role('button',name='Хичээлд хуулж оруулах').click()
        expect(picker).to_have_count(0)
        click_tutorial_file_action(edit, '#tutorial-admin-save')
        edit.wait_for_function("""() => {
         const block=window.saved?.sections[0]?.blocks[0];
         return block?.kind==='graph'&&block.nodes[0].label==='Хувийн граф'
          &&block.edges.length===4&&block.key&& !('owner_id' in block)&&!('revision' in block);
        }""")
        graph.evaluate("""() => {
         const all=JSON.parse(localStorage.getItem('fixture-cloud-user-A'));all[0].revision++;
         all[0].document.nodes[0].label='Сангийн шинэ хувилбар';
         localStorage.setItem('fixture-cloud-user-A',JSON.stringify(all));
        }""")
        assert edit.evaluate('saved.sections[0].blocks[0].nodes[0].label')=='Хувийн граф'
        save.click()
        expect(graph.locator('#gs-account-status')).to_contain_text('өөр газраас шинэчлэгдсэн')
        original_json=graph.evaluate("localStorage.getItem('fixture-cloud-user-A')")
        writes_before=graph.evaluate('graphWrites.length')
        save_new.click()
        expect(new_name).to_be_focused()
        assert save_dialog.evaluate('d=>d.getBoundingClientRect().right<=innerWidth')
        new_name.fill('  ЗАССАН НЭР ')
        new_name.press('Enter')
        expect(save_dialog.get_by_role('status')).to_contain_text('өөр нэр')
        expect(new_name).to_have_attribute('aria-invalid','true')
        save_dialog.get_by_role('button',name='Болих').click()
        expect(save_dialog).to_be_hidden()
        assert graph.evaluate('graphWrites.length')==writes_before
        save_new.click()
        new_name.fill('Дейкстрагийн хувилбар')
        new_name.press('Enter')
        expect(save_dialog).to_be_hidden()
        expect(save_new).to_be_focused()
        expect(graph.locator('#gs-saved-graphs option')).to_have_count(2)
        expect(name).to_have_value('Дейкстрагийн хувилбар')
        new_id=graph.locator('#gs-saved-graphs').input_value()
        assert original_id!=new_id
        assert graph.evaluate("before=>JSON.stringify(JSON.parse(localStorage.getItem('fixture-cloud-user-A')).slice(1))===before",original_json)
        assert graph.evaluate("graphWrites.at(-1).args.p_id===null&&graphWrites.at(-1).args.p_revision===0")
        save.click()
        expect(graph.locator('#gs-account-status')).to_contain_text('граф хадгалагдлаа')
        assert graph.evaluate("id=>graphWrites.at(-1).args.p_id===id&&graphWrites.at(-1).args.p_revision===1",new_id)

        # A mistaken Delete click, or a stale revision, must not discard a dirty draft.
        name.fill('Хадгалаагүй нэр')
        graph.locator('.gs-canvas [data-node="0"]').click()
        graph.get_by_label('Оройн текст',exact=True).fill('Хадгалаагүй орой')
        def delete_prompt(accept):
            def answer(d):
                assert d.type=='confirm' and '«Дейкстрагийн хувилбар»' in d.message and 'бүрмөсөн' in d.message
                if accept: d.accept()
                else: d.dismiss()
            graph.once('dialog',answer)
        writes_before=graph.evaluate('graphWrites.length')
        delete_prompt(False)
        remove.click()
        assert graph.evaluate('graphWrites.length')==writes_before
        graph.evaluate("""id=>{
          const all=JSON.parse(localStorage.getItem('fixture-cloud-user-A'));
          const remote=all.find(r=>r.id===id);remote.revision++;remote.document.nodes[0].label='Серверийн шинэ хувилбар';
          localStorage.setItem('fixture-cloud-user-A',JSON.stringify(all));
        }""",new_id)
        delete_prompt(True)
        remove.click()
        expect(graph.locator('#gs-account-status')).to_contain_text('шинэчлэгдсэн тул устгаагүй')
        expect(name).to_have_value('Хадгалаагүй нэр')
        expect(graph.locator('.gs-canvas [data-node="0"] title')).to_have_text('Хадгалаагүй орой')
        assert graph.evaluate("id=>graphWrites.at(-1).args.p_id===id&&graphWrites.at(-1).args.p_revision===2",new_id)
        graph.once('dialog',lambda d:d.accept())
        graph.locator('#gs-open-graph').click()
        expect(graph.locator('.gs-canvas [data-node="0"] title')).to_have_text('Серверийн шинэ хувилбар')
        delete_prompt(True)
        remove.click()
        expect(graph.locator('#gs-account-status')).to_contain_text('«Дейкстрагийн хувилбар» графыг устгалаа')
        expect(graph.locator('#gs-saved-graphs option')).to_have_text('Зассан нэр')
        expect(save).to_be_hidden()
        expect(remove).to_be_hidden()
        expect(graph.locator('.gs-canvas [data-node="0"] title')).to_have_text('Хувийн граф')
        assert graph.evaluate("id=>graphWrites.at(-1).args.p_id===id&&graphWrites.at(-1).args.p_revision===3",new_id)
        assert edit.evaluate('saved.sections[0].blocks[0].nodes[0].label')=='Хувийн граф'

        graph.locator('#gs-open-graph').click()
        expect(graph.locator('.gs-canvas [data-node="0"] title')).to_have_text('Сангийн шинэ хувилбар')
        # A delete response from account A may not reset the UI or report status for B.
        graph.evaluate('window.delayDelete=true')
        graph.once('dialog',lambda d:d.accept())
        remove.click()
        graph.wait_for_function('typeof finishDelete==="function"')
        assert graph.locator('#gs-app').evaluate('node=>node.inert')
        graph.evaluate("fixtureAuth('user-B')")
        expect(graph.locator('#gs-account-status')).to_contain_text('Таны санд граф алга')
        expect(remove).to_be_hidden()
        assert not graph.locator('#gs-app').evaluate('node=>node.inert')
        graph.evaluate("finishDelete()")
        graph.wait_for_function("localStorage.getItem('fixture-cloud-user-A')==='[]'")
        expect(graph.locator('#gs-account-status')).not_to_contain_text('устгалаа')
        expect(graph.locator('#gs-saved-graphs option')).to_have_count(0)

        graph.evaluate("fixtureAuth('user-A')")
        expect(graph.locator('#gs-account-status')).to_contain_text('Таны санд граф алга')
        name.fill('Хүлээгдсэн граф')
        save_new.click()
        expect(graph.locator('#gs-saved-graphs option')).to_have_text('Хүлээгдсэн граф')
        graph.evaluate('window.delayOpen=true')
        graph.locator('#gs-open-graph').click()
        graph.wait_for_function('typeof finishOpen==="function"')
        graph.evaluate("""() => {
         localStorage.removeItem('erdene.graph-studio.v2');
         fixtureAuth('user-B');
        }""")
        expect(graph.locator('#gs-account-status')).to_contain_text('Таны санд граф алга')
        graph.evaluate('finishOpen()')
        expect(graph.locator('.gs-canvas [data-node="0"] title')).to_have_text('0')
        expect(graph.locator('#gs-saved-graphs option')).to_have_count(0)
        check_library_names(graph)
        check_overwrite(graph)
        graph.evaluate('window.missingRpc=true')
        graph.locator('#gs-refresh-graphs').click()
        expect(graph.locator('#gs-account-status')).to_contain_text('хараахан идэвхжээгүй')
        graph.evaluate('fixtureAuth(null)')
        expect(name).to_be_hidden()
        expect(graph.locator('#gs-login')).to_be_visible()
        expect(save_new).to_be_hidden()
        expect(remove).to_be_hidden()
        assert not errors, errors
        browser.close()
    print('PASS: native first save, update and save-as, cancel/current/stale deletion, per-owner duplicate names, metadata-only rename, cross-account races, isolated tutorial snapshot, unavailable/guest, mobile')

if __name__=='__main__':
    try: run()
    finally: server.shutdown()
