"""Load the real admin route and editor; stub only network dependencies."""
import functools
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
import os
from pathlib import Path
import threading
from playwright.sync_api import sync_playwright, expect

root = Path(__file__).resolve().parents[2]
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args): pass
server = ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=str(root)))
threading.Thread(target=server.serve_forever, daemon=True).start()
base = f'http://127.0.0.1:{server.server_port}'
body = json.loads((root / 'tutorials.json').read_text())['tutorials'][0]
body.update(id='studio-sample', title='Studio sample', prerequisiteIds=[], related=[], sections=[
    {'title': 'Overview', 'blocks':[{'type':'p', 'text':'Intro'}]}, {'title':'Exercises', 'blocks':[]}])
sdk = """
const {lesson,user}=window.fixture;
let authListener;
export function createClient(){return {
 auth:{getSession:async()=>({data:{session:user?{user}:null}}),onAuthStateChange:fn=>authListener=fn},
 from(){const result={data:[]};return {select:()=>({eq:()=>Object.assign(Promise.resolve(result),{maybeSingle:async()=>({data:null})})})};},
 async rpc(name,args={}){
   window.calls.push(name);
   const current={body:lesson,revision:1,published:true};
   if(name==='is_admin')return {data:!!user};
   if(name==='get_catalog')return {data:{problems:[],knownIds:[]}};
   if(name==='get_tutorials')return {data:[current]};
   if(name==='admin_tutorial_workspace')return {data:{catalog:[{id:lesson.id,title:lesson.title,published:true}],drafts:[]}};
   if(name==='admin_tutorial_document')return {data:{current,draft:null}};
   if(name==='admin_save_tutorial_draft'){window.saved=args.p_body;return {data:{body:args.p_body,base_revision:1,revision:1}};}
   return {data:[]};
 }
};}
"""
try:
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH', '/usr/bin/chromium'), args=['--no-sandbox'])
        for width, admin in [(1280,True),(375,True),(1280,False)]:
            page=browser.new_page(viewport={'width':width,'height':900})
            errors=[]
            page.on('pageerror',lambda e:errors.append(str(e)))
            page.add_init_script('window.calls=[];window.fixture='+json.dumps({'lesson':body,'user':{'id':'00000000-0000-0000-0000-000000000001','email':'studio@example.invalid'} if admin else None}))
            def route(r):
                if '@supabase/supabase-js' in r.request.url: r.fulfill(content_type='text/javascript',body=sdk)
                elif not r.request.url.startswith(base): r.abort()
                else: r.continue_()
            page.route('**/*',route)
            page.goto(base+'/index.html#admin-tutorials',wait_until='domcontentloaded')
            if not admin:
                page.wait_for_function("window.calls.includes('get_tutorials')")
                expect(page.locator('#admin-tutorials')).to_be_hidden()
                assert 'admin_tutorial_document' not in page.evaluate('calls')
                page.close();continue
            expect(page.locator('#tutorial-admin-title')).to_have_value('Studio sample',timeout=15000)
            tree=page.locator('#tutorial-studio-outline')
            if width<780: tree.locator('summary').click()
            tree.get_by_role('button',name='2. Exercises').click()
            detail=page.locator('.editor-section').nth(1)
            expect(detail.locator('summary')).to_be_focused()
            detail.get_by_label('Хэсгийн гарчиг', exact=True).fill('Practice')
            expect(tree.get_by_role('button',name='2. Practice')).to_have_count(1)
            page.get_by_role('button',name='+ Шинэ хэсэг',exact=True).click()
            expect(tree.get_by_role('button')).to_have_count(3)
            page.get_by_role('button',name='↶ Undo',exact=True).click()
            expect(tree.get_by_role('button')).to_have_count(2)
            expect(tree.get_by_role('button',name='2. Practice')).to_have_count(1)
            page.get_by_role('button',name='Төвлөрөх',exact=True).click()
            expect(tree).to_be_hidden();expect(page.locator('#tutorial-studio-inspector')).to_be_hidden()
            page.get_by_role('button',name='Бүтэн студи рүү').click()
            expect(tree).to_be_visible()
            page.locator('#tutorial-admin-title').fill('Edited locally')
            page.locator('#tutorial-admin-title').press('Control+s')
            page.wait_for_function("window.saved?.title==='Edited locally'")
            page.locator('#tutorial-admin-preview').click()
            expect(page.locator('#tutorial-preview')).to_be_visible()
            page.keyboard.press('Escape')
            if width<780:
                page.get_by_role('button',name='Тохиргоо',exact=True).click()
            expect(page.locator('#tutorial-admin-level')).to_be_visible()
            for theme in ['light','dark']:
                page.evaluate('(t)=>document.documentElement.dataset.theme=t',theme)
                assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'),(width,theme)
            assert not errors, errors
            page.close()
        browser.close()
        print('PASS: real Studio route, admin/guest, outline rename and jump, focus, keyboard save, preview, inspector and both themes at 375/1280px')
finally:
    server.shutdown()
