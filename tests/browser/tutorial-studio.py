"""Load the real admin route and editor; stub only network dependencies."""
import functools
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
import os
import re
from pathlib import Path
import threading
from playwright.sync_api import sync_playwright, expect
from tutorial_file_menu import click_tutorial_file_action

root = Path(__file__).resolve().parents[2]
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args): pass
server = ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=str(root)))
threading.Thread(target=server.serve_forever, daemon=True).start()
base = f'http://127.0.0.1:{server.server_port}'
body = {
    'id': 'studio-sample', 'title': 'Studio sample', 'summary': 'Test lesson',
    'order': 1, 'levelKey': 'beginner', 'category': 'Test', 'related': [], 'prerequisiteIds': [],
    'sections': [{'title': 'Overview', 'blocks': [{'type':'p', 'text':'Intro'}]},
                 {'title': 'Exercises', 'blocks': []}],
}
sdk = """
const {lesson,user}=window.fixture;
let authListener;
export function createClient(){return {
 auth:{getSession:async()=>({data:{session:user?{user}:null}}),onAuthStateChange:fn=>authListener=fn},
 from(){const result={data:[]};return {select:()=>({eq:()=>Object.assign(Promise.resolve(result),{maybeSingle:async()=>({data:null})})})};},
 async rpc(name,args={}){
   if(name==='get_my_studio_graph'&&args.p_id===null)return {data:{graphWriterProtocol:152}};
   if(['admin_save_tutorial_draft','admin_publish_tutorial_draft'].includes(name)){
    const field=name==='save_my_studio_graph'?'p_document':'p_body';
    if(args[field]?.__erdeneGraphWriter!==152)throw Error('Fixture received unmarked whole-document write: '+name);
    args={...args,[field]:{...args[field]}};delete args[field].__erdeneGraphWriter;
   }
   window.calls.push(name);
   const current=JSON.parse(localStorage.getItem('test-publication'))||{body:lesson,revision:1,published:true};
   const draft=JSON.parse(localStorage.getItem('test-draft'));
   const other={body:{...lesson,id:'alternative-test-lesson',title:'Second test lesson'},revision:1,published:true};
   if(name==='is_admin')return {data:!!user};
   if(name==='get_catalog')return {data:{problems:[],knownIds:[]}};
   if(name==='get_tutorials')return {data:[current, other]};
   if(name==='admin_tutorial_workspace')return {data:{catalog:[{id:lesson.id,title:lesson.title,published:true}],drafts:[]}};
   if(name==='admin_tutorial_document')return args.p_id===other.body.id?{data:{current:other,draft:null}}:{data:{current,draft}};
   if(name==='admin_save_tutorial_draft'){
    if(window.rejectDraftSave)return {error:{message:'OFFLINE_TEST'}};
    if(args.p_base_revision!==current.revision||args.p_draft_revision!==(draft?.revision||0))
     return {error:{message:'REVISION_CONFLICT'}};
    const next={body:args.p_body,base_revision:current.revision,revision:args.p_draft_revision+1};
    window.saved=next.body;localStorage.setItem('test-draft',JSON.stringify(next));return {data:next};
   }
   if(name==='admin_publish_tutorial_draft'){
    if(args.p_base_revision!==current.revision||args.p_draft_revision!==draft?.revision)
     return {error:{message:'REVISION_CONFLICT'}};
    const next={body:args.p_body,revision:current.revision+1,published:true};
    localStorage.setItem('test-publication',JSON.stringify(next));localStorage.removeItem('test-draft');
    return {data:{...next,draft:null}};
   }
   return {data:[]};
 }
};}
"""
try:
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH', '/usr/bin/chromium'), args=['--no-sandbox'])
        for width, admin in [(1440,True),(375,True),(1280,False)]:
            context=browser.new_context(viewport={'width':width,'height':900},has_touch=width<600,is_mobile=width<600)
            page=context.new_page()
            errors=[]
            page.on('pageerror',lambda e:errors.append(str(e)))
            context.add_init_script('window.calls=[];window.fixture='+json.dumps({'lesson':body,'user':{'id':'00000000-0000-0000-0000-000000000001','email':'studio@example.invalid'} if admin else None}))
            def route(r):
                if '@supabase/supabase-js' in r.request.url: r.fulfill(content_type='text/javascript',body=sdk)
                elif not r.request.url.startswith(base): r.abort()
                else: r.continue_()
            context.route('**/*',route)
            page.goto(base+'/index.html#admin-tutorials',wait_until='domcontentloaded')
            if not admin:
                page.wait_for_function("window.calls.includes('get_tutorials')")
                expect(page.locator('#admin-tutorials')).to_be_hidden()
                assert 'admin_tutorial_document' not in page.evaluate('calls')
                context.close();continue
            page.locator('[data-lesson-id=alternative-test-lesson]').click()
            expect(page.locator('#tutorial-admin-title')).to_have_value('Second test lesson',timeout=15000)
            if width<=600:click_tutorial_file_action(page,'#tutorial-file-open')
            else:page.locator('#tutorial-library-toggle').click()
            page.locator('[data-lesson-id=studio-sample]').click()
            expect(page.locator('#tutorial-admin-title')).to_have_value('Studio sample')
            expect(page.locator('#tutorial-studio-tabs .ts-tab')).to_have_count(2)
            if width<=600:click_tutorial_file_action(page,'#tutorial-file-open')
            else:page.locator('#tutorial-library-toggle').click()
            page.locator('#tutorial-library-search').fill('alternative-test')
            library=page.locator('#tutorial-studio-library')
            expect(library.locator('button[data-lesson-id]')).to_have_count(1)
            trigger=library.locator('.studio-row-trigger')
            expect(trigger).to_have_accessible_name(re.compile('Second test lesson'))
            before=page.evaluate('window.calls.length')
            trigger.click()
            commands=library.get_by_role('menuitem')
            expect(commands.first).to_be_focused()
            page.keyboard.press('ArrowDown')
            expect(commands.nth(1)).to_be_focused()
            page.keyboard.press('Escape')
            expect(trigger).to_be_focused()
            expect(library).to_be_visible()
            trigger.press('ArrowUp')
            expect(commands.last).to_be_focused()
            page.keyboard.press('Enter')
            consent=page.locator('.ts-library-consent')
            expect(consent).to_be_visible()
            expect(consent).to_contain_text('alternative-test-lesson')
            page.keyboard.press('Escape')
            expect(consent).to_be_hidden()
            expect(trigger).to_be_focused()
            expect(page.locator('#tutorial-admin-title')).to_have_value('Studio sample')
            assert page.evaluate("start=>window.calls.slice(start).filter(name=>name.startsWith('admin_'))",before)==[]
            page.keyboard.press('Escape')
            page.locator('#tutorial-admin-summary').evaluate("e=>e.closest('details').open=true")
            page.locator('#tutorial-admin-summary').fill('Draft retained across lessons')
            page.evaluate('window.rejectDraftSave=true')
            page.locator('[data-tutorial-tab=alternative-test-lesson]').click()
            expect(page.locator('#tutorial-save-feedback')).to_contain_text('Одоогийн хичээлийг нээлттэй үлдээлээ')
            expect(page.locator('#tutorial-admin-summary')).to_have_value('Draft retained across lessons')
            page.evaluate('window.rejectDraftSave=false')
            page.locator('[data-tutorial-tab=alternative-test-lesson]').click()
            expect(page.locator('#tutorial-admin-title')).to_have_value('Second test lesson')
            page.locator('[data-tutorial-tab=studio-sample]').click()
            expect(page.locator('#tutorial-admin-summary')).to_have_value('Draft retained across lessons')
            assert 'admin_publish_tutorial_draft' not in page.evaluate('calls')
            page.locator('.ts-tab').filter(has_text='Second test lesson').locator('.ts-tab-close').click()
            expect(page.locator('#tutorial-studio-tabs .ts-tab')).to_have_count(1)
            if width>=1200:
                # The reported clipping only occurs with the site rail open.
                for compact in [False,True]:
                    page.locator('.site-menu').evaluate('(el,value)=>{el.open=true;el.toggleAttribute("data-compact",value);}',compact)
                    rail=page.locator('.site-nav').bounding_box()
                    workspace=page.locator('body > main').bounding_box()
                    assert rail and workspace and workspace['x']>=rail['x']+rail['width']-1,(rail,workspace)
                    header=page.locator('.ts-workspace-header').bounding_box()
                    assert header and header['x']>=workspace['x'],header
            menu=page.locator('.ts-file-menu')
            menu.locator('summary').click()
            expect(menu.locator('#tutorial-admin-preview')).to_be_visible()
            expect(menu.locator('#tutorial-admin-save')).to_be_visible()
            expect(menu.locator('#tutorial-publish-review')).to_be_visible()
            expect(page.locator('#tutorial-admin-form .tutorial-editor-savebar')).to_have_count(0)
            menu.locator('#tutorial-admin-preview').click()
            expect(page.locator('#tutorial-studio-preview')).to_be_visible()
            page.keyboard.press('Escape')
            expect(menu).not_to_have_attribute('open','')
            tree=page.locator('#tutorial-studio-outline')
            drawer=page.locator('.ts-layout').get_attribute('data-ts-pane-mode')=='drawer'
            if drawer: page.locator('[data-ts-pane-toggle=outline]').click()
            tree.get_by_role('button',name='2. Exercises').click()
            detail=page.locator('.editor-section').nth(1)
            expect(detail.locator('summary')).to_be_focused()
            detail.locator('summary').press('F2')
            detail.get_by_label('Хэсгийн гарчиг', exact=True).fill('Practice')
            detail.get_by_label('Хэсгийн гарчиг', exact=True).press('Enter')
            expect(tree.locator('button').filter(has_text='2. Practice')).to_have_count(1)
            page.locator('[data-add-editor-section]').click()
            expect(tree.locator('.ts-outline-list button')).to_have_count(3)
            page.locator('[data-undo]').click()
            expect(tree.locator('.ts-outline-list button')).to_have_count(2)
            expect(tree.locator('button').filter(has_text='2. Practice')).to_have_count(1)
            page.get_by_role('button',name='Төвлөрөх',exact=True).click()
            expect(tree).to_be_hidden();expect(page.locator('#tutorial-studio-inspector')).to_be_hidden()
            page.get_by_role('button',name='Бүтэн студи рүү').click()
            if drawer: expect(tree).to_be_hidden()
            else: expect(tree).to_be_visible()
            page.locator('#tutorial-admin-title').fill('Edited locally')
            page.locator('#tutorial-admin-title').press('Control+s')
            page.wait_for_function("window.saved?.title==='Edited locally'")
            click_tutorial_file_action(page, '#tutorial-admin-preview')
            expect(page.locator('#tutorial-studio-preview')).to_be_visible()
            page.keyboard.press('Escape')
            if drawer: page.locator('[data-ts-pane-toggle=inspector]').click()
            expect(page.locator('#tutorial-admin-level')).to_be_visible()
            if drawer: page.keyboard.press('Escape')
            for theme in ['light','dark']:
                page.evaluate('(t)=>document.documentElement.dataset.theme=t',theme)
                assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'),(width,theme)
            launch=page.locator('#tutorial-editor-window')
            title=page.locator('#tutorial-admin-title')
            if page.locator('html').get_attribute('lang')!='en':page.locator('#site-language-toggle').click()
            title.fill('Unsaved English title')
            expect(launch).to_have_attribute('data-action','save')
            # The button explicitly saves a draft before navigating the new tab.
            # Match the actual editor navigation, not an unrelated
            # transient Chromium mobile-emulation popup.
            with context.expect_event('request', lambda req: 'tutorial-editor=studio-sample' in req.url and req.is_navigation_request()) as nav:
                launch.click()
            child=nav.value.frame.page
            child.on('pageerror',lambda e:errors.append(str(e)))
            child.wait_for_url(re.compile(r'tutorial-editor=studio-sample.*#admin-tutorials$'),wait_until='domcontentloaded')
            child_title=child.locator('#tutorial-admin-title')
            expect(child_title).to_have_value('Unsaved English title')
            expect(child.locator('#tutorial-admin-language')).to_have_value('en')
            expect(child.locator('.site-nav')).to_be_hidden()
            assert child.evaluate('window.opener===null')
            assert child.evaluate("localStorage.getItem('test-publication')===null")
            expect(child.locator('html')).to_have_attribute('lang','en')
            expect(child.locator('#tutorial-editor-window')).to_be_hidden()
            check_width=child.evaluate('document.documentElement.scrollWidth <= innerWidth')
            assert check_width,width
            child_title.fill('Changed in the new tab')
            child_title.press('Meta+s')
            child.wait_for_function("window.saved?.translations?.en?.title==='Changed in the new tab'")
            child_title.press('Control+Enter')
            expect(child.locator('#tutorial-studio-preview')).to_be_visible()
            expect(child.locator('#tutorial-preview-content h2').first).to_have_text('Changed in the new tab')
            child.keyboard.press('Escape')
            # The first tab cannot replace or publish over the newer revision.
            title.fill('Unsaved stale version');title.press('Control+s')
            expect(page.locator('#tutorial-save-feedback')).to_contain_text(re.compile('өөр tab|another tab',re.I))
            expect(title).to_have_value('Unsaved stale version')
            assert page.evaluate("JSON.parse(localStorage.getItem('test-draft')).body.translations.en.title")== 'Changed in the new tab'
            click_tutorial_file_action(child, '#tutorial-publish-review')
            child.wait_for_function("JSON.parse(localStorage.getItem('test-publication'))?.body.translations?.en?.title==='Changed in the new tab'")
            # A blocked popup keeps the original tab and its edits; the
            # dedicated fallback also omits the return action.
            page.evaluate('window.open=()=>null')
            saves=page.evaluate("calls.filter(x=>x==='admin_save_tutorial_draft').length")
            launch.click()
            expect(page.locator('body')).to_have_class(re.compile('ts-window'))
            expect(launch).to_be_hidden()
            expect(title).to_have_value('Unsaved stale version')
            assert page.evaluate("calls.filter(x=>x==='admin_save_tutorial_draft').length")==saves
            # Admin's default entry is a native separate-tab link, not an
            # embedded editor or an async popup. Check it before any edit.
            hub=context.new_page()
            hub.goto(base+'/index.html#admin')
            expect(hub.locator('#admin-tutorial-nav')).to_be_visible()
            with context.expect_page() as opened_studio:
                hub.locator('#admin-tutorial-nav').click()
            studio_tab=opened_studio.value
            studio_tab.wait_for_url(re.compile(r'studio=tutorial.*#admin-tutorials$'))
            expect(studio_tab.locator('#tutorial-studio-library')).to_be_visible()
            studio_tab.locator('[data-lesson-id=alternative-test-lesson]').click()
            expect(studio_tab.locator('#tutorial-admin-title')).to_be_visible()
            expect(studio_tab.locator('body > .top')).to_be_hidden()
            expect(studio_tab.locator('#tutorial-editor-window')).to_be_hidden()
            if width>600:expect(studio_tab.locator('.ts-utilities #theme-toggle')).to_be_visible()
            expect(studio_tab.locator('.ts-utilities #site-language-toggle')).to_be_visible()
            assert studio_tab.evaluate('window.opener===null')
            assert hub.url.endswith('#admin')
            for theme in ['light','dark']:
                studio_tab.evaluate('(t)=>document.documentElement.dataset.theme=t',theme)
                assert studio_tab.evaluate("document.querySelector('main').scrollWidth <= innerWidth"),(theme,width)
                header=studio_tab.locator('.ts-workspace-header').bounding_box()
                assert header and header['x']==0 and header['y']==0,header
                expect(studio_tab.locator('.ts-workspace-header')).to_have_css('background-color','rgb(255, 255, 255)' if theme=='light' else 'rgb(17, 25, 37)')
                expect(studio_tab.locator('.ts-tabs')).to_have_css('background-color','rgb(242, 245, 248)' if theme=='light' else 'rgb(27, 42, 59)')
            if width<=600:click_tutorial_file_action(studio_tab,'.ts-mobile-theme-action')
            else:studio_tab.locator('#theme-toggle').click()
            expect(studio_tab.locator('html')).to_have_attribute('data-theme','light')
            assert not errors, errors
            context.close()
        browser.close()
        print('PASS: embedded and dedicated editor, blocked popup, private save, two-tab conflict, preview, publication, MN/EN, keyboard and mobile/desktop')
finally:
    server.shutdown()
