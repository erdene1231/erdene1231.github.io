"""Native course day routes with only public/authenticated server transport stubbed."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
import os
from pathlib import Path
import threading

from playwright.sync_api import expect, sync_playwright

ROOT=Path(__file__).resolve().parents[2]
def read(name):return json.loads((ROOT/name).read_text())
tasks=read('problems.json')['problems']
plan=read('study-plan.json')
A='11111111-1111-4111-8111-111111111111'
B='22222222-2222-4222-8222-222222222222'
record_name='_course_day_'+plan['id']+'_'
guest_key='erdene:learning:v1:guest'
ordinary_key='bookmark:'+tasks[0]['id']
guest_records={ordinary_key:{'saved':True},'tutorial:bookmark-fixture':{'checks':['fixture']}}
paused_plan={'startedAt':'2026-10-01T00:00:01.000Z','currentDay':1,'paused':True,'dayChecks':{'1':[0]},'completedDays':[]}
a_seed=[{'kind':'plan','key':plan['id'],'value':paused_plan},{'kind':'tutorial','key':'bookmark-fixture','value':{'readSections':[0]}}]
catalog={'problems':tasks,'knownIds':[row['id'] for row in tasks]}
tutorials=[{'body':t,'revision':1} for t in read('tutorials.json')['tutorials']]

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args):pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(ROOT)))
threading.Thread(target=server.serve_forever,daemon=True).start()
base=f'http://127.0.0.1:{server.server_port}'

sdk="""
let listen;
const authKey='fixture-bookmark-auth';
const serverKey=id=>'fixture-bookmark-remote-'+id;
const session=()=>{const id=localStorage.getItem(authKey);return id?{user:{id,email:'fixture@example.invalid'}}:null;};
const read=id=>JSON.parse(localStorage.getItem(serverKey(id))||'[]');
window.bookmarkWrites=[];
window.fixtureChangeAccount=id=>{
 if(id)localStorage.setItem(authKey,id);else localStorage.removeItem(authKey);
 listen?.(id?'SIGNED_IN':'SIGNED_OUT',session());
};
export const createClient=()=>({
 auth:{getSession:async()=>({data:{session:session()}}),onAuthStateChange:fn=>{listen=fn;}},
 rpc:async name=>({data:name==='get_catalog'?window.fixture.catalog:name==='get_tutorials'?window.fixture.tutorials:name==='is_admin'?false:[]}),
 from(table){return {
   select(){return {eq(_field,id){return Object.assign(Promise.resolve(table==='learning_records'&&id!==session()?.user?.id
    ?{error:{message:'Cross-account record read'}}:{data:table==='learning_records'?read(id):[]}),{maybeSingle:async()=>({data:null})});}};},
   upsert(rows){
    bookmarkWrites.push({table,rows});
    const id=session()?.user?.id;
    if(table!=='learning_records'||!id||rows.some(r=>r.user_id!==id))return {select:async()=>({error:{message:'Unexpected write'}})};
    const all=read(id);
    for(const {kind,key,value} of rows){const existing=all.findIndex(r=>r.kind===kind&&r.key===key);if(existing>=0)all.splice(existing,1);all.push({kind,key,value});}
    localStorage.setItem(serverKey(id),JSON.stringify(all));
    return {select:async()=>({data:all})};
   }
 };}
});
"""
def run():
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/usr/bin/chromium'),
            args=['--no-sandbox','--disable-dev-shm-usage','--disable-gpu','--disable-software-rasterizer','--renderer-process-limit=1','--no-zygote'])
        page=browser.new_page(viewport={'width':375,'height':850},reduced_motion='reduce')
        errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
        def route(r):
            if '@supabase/supabase-js' in r.request.url:r.fulfill(content_type='text/javascript',body=sdk)
            elif r.request.url.startswith(base):r.continue_()
            else:r.abort()
        page.route('**/*',route)
        fixture={'catalog':catalog,'tutorials':tutorials,'guestRecords':guest_records,'aSeed':a_seed,'A':A}
        page.add_init_script('''window.fixture='''+json.dumps(fixture)+''';
            if(!localStorage.getItem('fixture-bookmark-initialized')){
              localStorage.setItem('erdene:learning:v1:guest',JSON.stringify({records:fixture.guestRecords,dirty:[],dates:{}}));
              localStorage.setItem('fixture-bookmark-remote-'+fixture.A,JSON.stringify(fixture.aSeed));
              localStorage.setItem('fixture-bookmark-initialized','1');
            }''')
        page.goto(base+'/#plan')
        root=page.locator('#study-plan-body')
        section=root.locator('.plan-bookmarks')
        toggle=root.locator('[data-course-day-bookmark]')
        days=root.locator('.plan-phases .plan-day')
        expect(days).to_have_count(100,timeout=15000)
        expect(section.get_by_role('heading')).to_have_text('Хавчуургалсан өдрүүд')
        expect(section.get_by_role('link')).to_have_count(0)

        def open_day(number):
            root.locator(f'.plan-phases a[href="#plan/{number}"]').click()
            expect(toggle).to_have_attribute('data-course-day-bookmark',str(number))
        def back_to_plan():
            root.locator('.plan-day-actions a[href="#plan"]').click()
            expect(days).to_have_count(100)
        def server_records(id):return page.evaluate("id=>JSON.parse(localStorage.getItem('fixture-bookmark-remote-'+id)||'[]')",id)
        def guest():return page.evaluate('key=>JSON.parse(localStorage.getItem(key))',guest_key)

        open_day(1)
        expect(root.get_by_role('button',name='Төлөвлөгөөг эхлүүлэх',exact=True)).to_be_visible()
        expect(toggle).to_have_accessible_name('Өдрийг хавчуулах')
        expect(toggle).to_have_attribute('aria-pressed','false')
        toggle.press('Enter')
        expect(toggle).to_have_attribute('aria-pressed','true')
        page.evaluate('()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)))')
        expect(toggle).to_be_focused()
        g1='bookmark:'+record_name+'1'
        assert guest()['records']=={**guest_records,g1:{'saved':True}}
        assert guest()['dates']=={} and page.evaluate('bookmarkWrites.length')==0
        expect(root.locator('.learning-count')).to_have_text('0 / 100 өдөр · 0%')
        page.reload()
        expect(toggle).to_have_attribute('aria-pressed','true',timeout=15000)
        back_to_plan()
        expect(section.get_by_role('link')).to_have_count(1)
        expect(section.get_by_role('link')).to_have_attribute('href','#plan/1')
        page.locator('#site-language').select_option('en')
        expect(section.get_by_role('heading')).to_have_text('Bookmarked days')
        expect(section.get_by_role('link')).to_have_text('Day 1 · '+plan['days'][0]['titleEn'])
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')

        page.evaluate('id=>fixtureChangeAccount(id)',A)
        expect(section.get_by_role('link')).to_have_count(0)
        expect(root.get_by_role('button',name='Resume',exact=True)).to_be_visible()
        open_day(2)
        expect(toggle).to_have_accessible_name('Bookmark day')
        expect(toggle).to_have_attribute('aria-pressed','false')
        expect(root.locator('.learning-checklist input').first).to_be_disabled()
        toggle.press('Space')
        expect(toggle).to_have_attribute('aria-pressed','true')
        page.wait_for_function("bookmarkWrites.length===1")
        sent=page.evaluate('bookmarkWrites[0]')
        assert sent['table']=='learning_records' and len(sent['rows'])==1
        row=sent['rows'][0]
        assert row['user_id']==A and row['kind']=='bookmark' and row['key']==record_name+'2' and row['value']=={'saved':True}
        assert all(item in server_records(A) for item in a_seed)
        assert guest()['records']=={**guest_records,g1:{'saved':True}}
        # Prove persistence does not depend on a previously cached signed-in copy.
        page.evaluate("id=>localStorage.removeItem('erdene:learning:v1:'+id)",A)
        page.reload()
        expect(toggle).to_have_attribute('aria-pressed','true',timeout=15000)
        page.evaluate("window.oldBookmark = document.querySelector('[data-course-day-bookmark]')")
        page.evaluate('id=>fixtureChangeAccount(id)',B)
        expect(toggle).to_have_attribute('aria-pressed','false')
        page.evaluate('oldBookmark.click()')
        assert page.evaluate('bookmarkWrites.length')==0
        assert server_records(B)==[]
        page.evaluate('()=>fixtureChangeAccount(null)')
        back_to_plan()
        expect(section.get_by_role('link')).to_have_attribute('href','#plan/1')
        section.get_by_role('link').press('Enter')
        expect(toggle).to_have_attribute('aria-pressed','true')
        toggle.press('Enter')
        expect(toggle).to_have_attribute('aria-pressed','false')
        back_to_plan()
        expect(section.get_by_role('link')).to_have_count(0)
        page.reload()
        expect(section.get_by_role('link')).to_have_count(0,timeout=15000)
        expect(section).to_contain_text('No bookmarks yet.')
        assert guest()['records']=={**guest_records,g1:{'saved':False}}

        # Larger bookmark sets stay compact; the rest are keyboard-accessible.
        page.set_viewport_size({'width':1360,'height':900})
        page.evaluate("""({id,prefix})=>{
          localStorage.setItem('fixture-bookmark-remote-'+id,JSON.stringify(Array.from({length:7},(_,i)=>({kind:'bookmark',key:prefix+(i+8),value:{saved:true}}))));
          fixtureChangeAccount(id);
        }""",{'id':B,'prefix':record_name})
        summary=section.locator('summary')
        expect(summary).to_have_text('More bookmarked days (1)')
        expect(section.locator('a:visible')).to_have_count(6)
        summary.press('Enter')
        expect(section.get_by_role('link')).to_have_count(7)
        expect(section.locator('a:visible')).to_have_count(7)
        assert section.locator('a').evaluate_all('(nodes)=>nodes.map(a=>a.hash)')==[f'#plan/{n}' for n in range(8,15)]
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
        section.locator('a[href="#plan/14"]').click()
        expect(toggle).to_have_attribute('aria-pressed','true')
        toggle.press('Enter')
        expect(toggle).to_have_attribute('aria-pressed','false')
        page.wait_for_function("bookmarkWrites.length===1")
        removal=page.evaluate('bookmarkWrites[0].rows')
        assert len(removal)==1 and removal[0]['user_id']==B and removal[0]['kind']=='bookmark'
        assert removal[0]['key']==record_name+'14' and removal[0]['value']=={'saved':False}
        back_to_plan()
        expect(section.locator('summary')).to_have_count(0)
        expect(section.get_by_role('link')).to_have_count(6)
        assert all(item in server_records(A) for item in a_seed)
        assert not errors,errors
        browser.close()
    print('PASS: native course-day bookmark/readback/unbookmark, accessible toggle and list, MN/EN, mobile/desktop, account/guest separation, unchanged plan/progress')

try:run()
finally:server.shutdown()
