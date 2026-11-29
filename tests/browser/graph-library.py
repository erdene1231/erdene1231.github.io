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
const rows=()=>JSON.parse(localStorage.getItem(key())??'[]');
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
        context.add_init_script('window.lesson='+json.dumps(fixture)+';delete window.lesson.learningRelations;')
        def page():
            p=context.new_page();p.set_default_timeout(8000)
            p.on('pageerror',lambda e:errors.append(str(e)))
            return p
        graph=page()
        graph.goto(base+'/graph-studio.html')
        name=graph.locator('#gs-graph-name')
        expect(name).to_be_visible()
        graph.locator('.gs-canvas [data-node="0"]').click()
        graph.get_by_label('Оройн текст',exact=True).fill('Хувийн граф')
        name.fill('Дейкстра')
        graph.locator('#gs-save-graph').click()
        expect(graph.locator('#gs-account-status')).to_contain_text('«Дейкстра» граф хадгалагдлаа')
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
        graph.locator('#gs-save-graph').click()
        expect(graph.locator('#gs-saved-graphs option')).to_have_text('Зассан нэр')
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
        graph.locator('#gs-save-graph').click()
        expect(graph.locator('#gs-account-status')).to_contain_text('өөр газраас шинэчлэгдсэн')
        name.fill('Дейкстрагийн хуулбар')
        graph.locator('#gs-copy-graph').click()
        expect(graph.locator('#gs-saved-graphs option')).to_have_count(2)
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
        assert not errors, errors
        browser.close()
    print('PASS: native graph account create/open/update/copy, discard prompt, isolated tutorial copy, revision conflict, auth race, unavailable/guest, mobile')

try: run()
finally: server.shutdown()
