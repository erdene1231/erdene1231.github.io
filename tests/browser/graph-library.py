"""Full native routes with an owner-aware mock of the new account RPC contract."""
import functools
import http.server
import json
import os
from pathlib import Path
import threading

from playwright.sync_api import expect, sync_playwright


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
window.graphWrites=[];
window.fixtureAuth=id=>{user=id?{id,email:'author@example.invalid'}:null;listen?.('SIGNED_IN',user?{user}:null);};
export function createClient(){return {
 auth:{getSession:async()=>({data:{session:{user}}}),onAuthStateChange:fn=>listen=fn},
 from(){return {select:()=>({eq:()=>Object.assign(Promise.resolve({data:[]}),{maybeSingle:async()=>({data:null})})})};},
 async rpc(name,args={}){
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
    graphWrites.push({name,args,owner});
    if(args.p_id&&!old)return {error:{code:'P0002'}};
    if(old&&old.revision!==args.p_revision)return {error:{code:'40001'}};
    const row={id:old?.id??crypto.randomUUID(),name:args.p_name,document:args.p_document,revision:(old?.revision??0)+1};
    localStorage.setItem(owner,JSON.stringify([row,...all.filter(r=>r.id!==row.id)]));return {data:row};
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
        graph.goto(base+'/graph-studio.html')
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
        expect(graph.locator('.gs-canvas [data-node]')).to_have_count(1)
        graph.once('dialog',lambda d:d.dismiss())
        graph.locator('#gs-open-graph').click()
        expect(graph.locator('.gs-canvas [data-node]')).to_have_count(1)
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
        expect(picker.locator('select option')).to_have_text('Зассан нэр')
        picker.get_by_role('button',name='Хичээлд хуулж оруулах').click()
        expect(picker).to_have_count(0)
        edit.locator('#tutorial-admin-save').click()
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
         localStorage.removeItem('erdene.graph-studio.v1');
         fixtureAuth('user-B');
        }""")
        expect(graph.locator('#gs-account-status')).to_contain_text('Таны санд граф алга')
        graph.evaluate('finishOpen()')
        expect(graph.locator('.gs-canvas [data-node="0"] title')).to_have_text('0')
        expect(graph.locator('#gs-saved-graphs option')).to_have_count(0)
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
    print('PASS: native first save, update and save-as, cancel/current/stale deletion, cross-account races, isolated tutorial snapshot, unavailable/guest, mobile')

try: run()
finally: server.shutdown()
