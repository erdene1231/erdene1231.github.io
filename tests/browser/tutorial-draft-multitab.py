"""Real same-account tabs through Tutorial Editor; only synthetic local RPC data."""
import functools
import json
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import os
from pathlib import Path
import re
import threading
from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[2]
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_): pass
server = ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=str(ROOT)))
threading.Thread(target=server.serve_forever, daemon=True).start()
BASE = f'http://127.0.0.1:{server.server_port}'
LESSON = {
    'id': 'multitab-fixture', 'title': 'Private fixture', 'summary': '',
    'order': 1, 'levelKey': 'beginner', 'category': '', 'related': [], 'prerequisiteIds': [],
    'sections': [{'title': 'Offline work', 'blocks': [{'type': 'p', 'text': 'Fixture only'}]}],
}
SDK = """
const {lesson,user}=window.fixture;
const other={body:{...lesson,id:'other-fixture',title:'Other fixture'},revision:1,published:true};
const pub={body:lesson,revision:1,published:false};
const readDraft=()=>JSON.parse(localStorage.getItem('fixture-draft'))||{body:lesson,revision:1,base_revision:1};
const writeDraft=body=>{localStorage.setItem('fixture-draft',JSON.stringify(body));return {data:body};};
export function createClient(){return {
 auth:{getSession:async()=>({data:{session:{user}}}),onAuthStateChange:()=>{}},
 from(){const result={data:[]};return {select:()=>({eq:()=>Object.assign(Promise.resolve(result),{maybeSingle:async()=>({data:null})})})};},
 async rpc(name,args={}){
  if(name==='get_my_studio_graph'&&args.p_id===null)return {data:{graphWriterProtocol:152}};
  if(['admin_save_tutorial_draft','admin_rebase_tutorial_draft'].includes(name)){
   const field=name==='save_my_studio_graph'?'p_document':'p_body';
   if(args[field]?.__erdeneGraphWriter!==152)throw Error('Fixture received unmarked whole-document write: '+name);
   args={...args,[field]:{...args[field]}};delete args[field].__erdeneGraphWriter;
  }
  window.calls.push(name);
  const draft=readDraft();
  if(name==='is_admin')return {data:true};
  if(name==='get_catalog')return {data:{problems:[],knownIds:[]}};
  if(name==='get_tutorials')return {data:[other]};
  if(name==='admin_tutorial_workspace')return {data:{catalog:[{id:other.body.id,title:other.body.title,published:true},{id:lesson.id,title:lesson.title,published:false}],drafts:[{tutorial_id:lesson.id,title:draft.body.title,revision:draft.revision,base_revision:1}]}};
  if(name==='admin_tutorial_document')return args.p_id===other.body.id?{data:{current:other,draft:null}}:{data:{current:pub,draft}};
  if(name==='admin_save_tutorial_draft'){
   if(localStorage.getItem('fixture-offline')==='1')return {error:{message:'offline'}};
   if(args.p_base_revision!==1||args.p_draft_revision!==draft.revision||args.p_actor!==user.id)return {error:{message:'REVISION_CONFLICT'}};
   return writeDraft({body:args.p_body,base_revision:1,revision:draft.revision+1});
  }
  if(name==='admin_rebase_tutorial_draft'){
   if(args.p_current_revision!==1||args.p_draft_revision!==draft.revision||args.p_actor!==user.id)return {error:{message:'REVISION_CONFLICT'}};
   return writeDraft({body:args.p_body,base_revision:1,revision:draft.revision+1});
  }
  if(name==='admin_publish_tutorial_draft')throw Error('Unexpected publication');
  return {data:[]};
 }
};}
"""

try:
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/tmp/chromium'),args=['--no-sandbox','--disable-dev-shm-usage'])
        for width in (1280,390):
            ctx=browser.new_context(viewport={'width':width,'height':920},has_touch=width<600,is_mobile=width<600)
            errors=[]
            ctx.on('page',lambda page:page.on('pageerror',lambda e:errors.append(str(e))))
            ctx.add_init_script('window.calls=[];window.fixture='+json.dumps({'lesson':LESSON,'user':{'id':'00000000-0000-0000-0000-000000000001','email':'fixture@example.invalid'}}))
            def route(r):
                if '@supabase/supabase-js' in r.request.url:r.fulfill(content_type='text/javascript',body=SDK)
                elif not r.request.url.startswith(BASE+'/'):r.abort()
                else:r.continue_()
            ctx.route('**/*',route)
            embedded=ctx.new_page();embedded.goto(BASE+'/index.html#admin-tutorials',wait_until='domcontentloaded')
            expect(embedded.locator('#tutorial-admin-title')).not_to_have_value('',timeout=15000)
            embedded.locator('#tutorial-library-toggle').click()
            embedded.locator(f'[data-lesson-id="{LESSON["id"]}"]').click()
            expect(embedded.locator('#tutorial-admin-title')).to_have_value(LESSON['title'])
            with ctx.expect_page() as opened:embedded.locator('#tutorial-editor-window').click()
            child=opened.value
            child.wait_for_url(re.compile(r'tutorial-editor=multitab-fixture.*#admin-tutorials$'))
            expect(child.locator('#tutorial-admin-title')).to_have_value(LESSON['title'])
            stale=ctx.new_page();stale.goto(BASE+'/index.html?tutorial-editor=multitab-fixture&edition=mn#admin-tutorials',wait_until='domcontentloaded')
            expect(stale.locator('#tutorial-admin-title')).to_have_value(LESSON['title'])
            stale.evaluate("localStorage.setItem('fixture-offline','1')")
            for tab,title in [(embedded,'Left private edit'),(child,'Right private edit')]:
                field=tab.locator('#tutorial-admin-title');field.fill(title);field.press('Control+s')
                expect(tab.locator('#tutorial-save-feedback')).to_contain_text(re.compile('Онлайн хадгалалт амжилтгүй|Online save failed'))
            # A clean stale tab navigates away, opening a different document.
            # It must never replace either unsaved local branch.
            stale.locator('#tutorial-library-toggle').click()
            stale.locator(f'[data-lesson-id="other-fixture"]').click()
            expect(stale.locator('#tutorial-admin-title')).to_have_value('Other fixture')
            stale.locator('#tutorial-library-toggle').click()
            stale.locator(f'[data-lesson-id="{LESSON["id"]}"]').click()
            compare=stale.locator('#tutorial-draft-comparison')
            expect(compare.locator('[data-version^="local"]')).to_have_count(2)
            expect(compare).to_contain_text('Left private edit');expect(compare).to_contain_text('Right private edit')
            expect(compare.locator('[data-rebase-save]')).to_be_disabled()
            assert stale.evaluate("!calls.includes('admin_rebase_tutorial_draft')&&!calls.includes('admin_publish_tutorial_draft')")
            stale.locator('#site-language').select_option('en')
            expect(compare.locator('[data-version="local-1"] h4')).to_have_text('Local edits 2')
            assert compare.evaluate('e=>e.scrollWidth<=e.clientWidth')
            # A second edit in one live tab is not part of the already-open comparison.
            child.locator('#tutorial-admin-title').fill('Right newer private edit')
            child.locator('#tutorial-admin-title').press('Control+s')
            expect(child.locator('#tutorial-save-feedback')).to_contain_text(re.compile('Онлайн хадгалалт амжилтгүй|Online save failed'))
            compare.locator('[data-version^="local"]').filter(has_text='Left private edit').locator('[data-rebase-choice]').click()
            compare.locator('[data-rebase-save]').click()
            expect(stale.locator('#tutorial-admin-title')).to_have_value('Left private edit')
            assert stale.evaluate("JSON.parse(localStorage.getItem('fixture-draft')).body.title==='Left private edit'")
            archives=stale.evaluate("Object.keys(localStorage).filter(k=>k.includes(':before-rebase')).map(k=>JSON.parse(localStorage.getItem(k)).body.title)")
            assert set(archives)=={'Left private edit','Right private edit'}, archives
            stale.evaluate("localStorage.removeItem('fixture-offline')")
            child.locator('#tutorial-admin-title').press('Meta+s')
            expect(child.locator('#tutorial-save-feedback')).to_contain_text(re.compile('Ноорог өөр tab-д шинэчлэгдсэн|updated in another tab'))
            action=child.locator('#tutorial-compare-draft');expect(action).to_be_visible();action.click()
            compare=child.locator('#tutorial-draft-comparison')
            expect(compare.locator('[data-version^="local"]')).to_have_count(1)
            expect(compare.locator('[data-version="local"]')).to_contain_text('Right newer private edit')
            expect(compare.locator('[data-version="draft"]')).to_contain_text('Left private edit')
            compare.locator('[data-rebase-choice="local"]').click();compare.locator('[data-rebase-save]').click()
            expect(child.locator('#tutorial-admin-title')).to_have_value('Right newer private edit')
            assert child.evaluate("JSON.parse(localStorage.getItem('fixture-draft')).body.title==='Right newer private edit'")
            for tab in (embedded,child,stale):assert tab.evaluate("!calls.includes('admin_publish_tutorial_draft')")
            assert not errors,errors
            ctx.close()
            print(f'PASS {width}px real independent tabs, two offline versions, stale clean navigation, exact snapshot review, CAS conflict, explicit rebase, MN/EN')
        browser.close()
finally:
    server.shutdown();server.server_close()
