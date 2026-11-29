"""Actual #plan, tutorial reader and problem detail UI with synthetic public SDK."""
import functools
import http.server
import json
import os
from pathlib import Path
import threading

from playwright.sync_api import expect, sync_playwright

ROOT=Path(__file__).resolve().parents[2]
def read(name):return json.loads((ROOT/name).read_text())
lessons=read('audit/PACKAGE03-FINAL-INVENTORY.json')['lessons']
tutorials={t['id']:t for t in read('tutorials.json')['tutorials']}
for row in lessons:
    name=row['id'];body=ROOT/f'audit/package03-lessons/{name}.json'
    if body.is_file():tutorials[name]=read(body.relative_to(ROOT))['body']
assert len(tutorials)==len(lessons)
tutorials=[{'body':tutorials[t['id']],'revision':t['revision']} for t in lessons]
# Keep task details in the fixture so the actual native problem route opens.
tasks=read('problems.json')['problems']
catalog={'problems':tasks,'knownIds':[row['id'] for row in tasks]}
plan={'records':{'plan:olympiad-100-v1':{
        'startedAt':'2026-10-01T00:00:01.000Z','currentDay':1,'paused':True,
        'dayChecks':{'1':[0]},'completedDays':[]}},'dirty':[],'dates':{}}
sdk="""
 export const createClient=()=>({
   auth:{onAuthStateChange(){},getSession:async()=>({data:{session:null}})},
   rpc:async(n,a)=>{
     window.calls.push(n);
     return {data:n==='get_catalog'?window.fixture.catalog:n==='get_tutorials'?window.fixture.tutorials:n==='is_admin'?false:[]};
   }
 });
"""
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*args):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(ROOT)))
threading.Thread(target=server.serve_forever,daemon=True).start()
base=f'http://127.0.0.1:{server.server_port}'

try:
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/usr/bin/chromium'),args=['--no-sandbox'])
        for width,theme in [(375,'light'),(375,'dark'),(1360,'light'),(1360,'dark')]:
            page=browser.new_page(viewport={'width':width,'height':900},color_scheme=theme,reduced_motion='reduce')
            errors=[]; page.on('pageerror',lambda e:errors.append(str(e)))
            def route(request):
                url=request.request.url
                if '@supabase/supabase-js' in url:request.fulfill(content_type='text/javascript',body=sdk)
                elif url.startswith(base):request.continue_()
                else:request.abort()
            page.route('**/*',route)
            page.add_init_script('window.calls=[];window.fixture='+json.dumps({'tutorials':tutorials,'catalog':catalog})+
               ';if(!localStorage.getItem("erdene:learning:v1:guest"))'+
               'localStorage.setItem("erdene:learning:v1:guest", JSON.stringify('+json.dumps(plan)+'));')
            page.goto(base+'/#plan')
            root=page.locator('#study-plan-body')
            expect(root.locator('.plan-day')).to_have_count(100,timeout=15000)
            assert root.locator('.plan-day').evaluate_all('(a)=>a.map(n=>n.hash)')==[f'#plan/{i}' for i in range(1,101)]
            expect(root.get_by_role('progressbar')).to_have_attribute('max','100')
            expect(root.get_by_role('button',name='Үргэлжлүүлэх',exact=True)).to_be_visible()
            before=page.evaluate('localStorage.getItem("erdene:learning:v1:guest")')
            link=root.get_by_role('link',name='Advanced / IOI',exact=True)
            link.press('Enter')
            page.wait_for_url('**#plan/advanced')
            roadmap=root.locator('.advanced-roadmap')
            expect(roadmap.get_by_role('heading',level=2)).to_have_text('Advanced / IOI бэлтгэлийн замын зураг')
            expect(roadmap.get_by_role('heading',level=2)).to_be_focused()
            expect(page.locator('#plan-course-header')).to_be_hidden()
            expect(roadmap.locator('[data-roadmap-track]')).to_have_count(7)
            expect(roadmap.locator('[href^="#tutorial/"]')).to_have_count(34)
            expect(roadmap.locator('[href^="#problem/"]')).to_have_count(13)
            expect(root.locator('.plan-day,.learning-checklist,input')).to_have_count(0)
            expect(roadmap.get_by_role('link',name='Advanced / IOI',exact=True)).to_have_attribute('aria-current','page')
            assert page.evaluate('document.documentElement.scrollWidth<=document.documentElement.clientWidth')
            assert roadmap.evaluate('p=>p.lang')=='mn'
            language=root.get_by_label('Хөтөлбөрийн хэл / Course language')
            language.select_option('en');expect(language).to_be_focused()
            expect(roadmap.get_by_role('heading',name='Advanced / IOI training roadmap')).to_be_visible()
            expect(roadmap.get_by_role('heading',name='Checkpoint',exact=True)).to_have_count(7)
            expect(roadmap.get_by_role('heading',name='Try a past olympiad round')).to_be_visible()
            assert roadmap.evaluate('p=>p.lang')=='en'
            assert page.evaluate('document.documentElement.scrollWidth<=document.documentElement.clientWidth')
            page.reload()
            expect(roadmap.get_by_role('heading',name='Advanced / IOI training roadmap')).to_be_visible()
            expect(language).to_have_value('en')
            # Use a current native lesson and a real task page, then return.
            hld=roadmap.locator('a[href="#tutorial/heavy-light-decomposition"]')
            hld.click();expect(page.locator('#tutorial-title')).to_contain_text('Heavy-light decomposition')
            page.go_back();expect(hld).to_be_visible()
            roadmap.get_by_role('link',name='CSES · Path Queries II',exact=True).click()
            page.wait_for_url('**#problem/cses-2134')
            expect(page.locator('#detail-title')).to_contain_text('Path Queries II')
            page.locator('#problem-back').click();expect(hld).to_be_visible()
            assert page.evaluate('localStorage.getItem("erdene:learning:v1:guest")')==before
            roadmap.get_by_role('link',name='100-day core course',exact=True).click()
            expect(root.locator('.plan-day')).to_have_count(100)
            expect(roadmap).to_have_count(0)
            root.locator('.plan-day').first.click()
            expect(root.locator('.tutorial-quiz')).to_be_visible()
            expect(root.locator('.learning-checklist input').first).to_be_checked()
            expect(root.locator('.learning-checklist input').first).to_be_disabled()
            assert page.evaluate('localStorage.getItem("erdene:learning:v1:guest")')==before
            assert page.evaluate("document.documentElement.dataset.theme")==theme
            assert not any(n.startswith(('admin_','save_','upsert_')) for n in page.evaluate('calls'))
            assert not errors,errors
            print(f'{width}px {theme}: published links, native routes, MN/EN, keyboard focus, unchanged 100-day records: PASS',flush=True)
            page.close()
        browser.close()
finally:
    server.shutdown()
