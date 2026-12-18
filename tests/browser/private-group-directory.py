"""Serve the actual Groups entrypoint with separate guest, outsider and member APIs."""
import json
import os
from pathlib import Path
import runpy
from playwright.sync_api import expect, sync_playwright

ROOT=Path(__file__).resolve().parents[2]
tools=runpy.run_path(str(Path(__file__).with_name('design-routes.py')))
golden,sdk=tools['golden'],tools['SDK']
sdk=sdk.replace("role:'admin'", "role:window.fixtureAdmin?'admin':'member'")
sdk=sdk.replace("onAuthStateChange(){}", "onAuthStateChange(callback){window.fixtureAuthChange=callback}")
sdk=sdk.replace("if(name==='study_list_groups')return {data:{groups:[group]}};", """
   window.fixtureCalls.push(name);
   const role=window.designGuest?'guest':window.fixtureMember?'member':'outsider';
   if(name==='study_group_directory')return {data:[{
      name:group.name,link_slug:group.link_slug,visibility:group.visibility,
      description:'must never trust description in public directory payload',member_count:99,created_by:'owner'
   }]};
   if(name==='study_list_groups')return {data:{groups:role==='member'?[{...group,member_count:1,my_role:'member'}]:[]}};
   if(name==='study_group_detail'&&role!=='member')return {error:{code:'42501',message:'Not a group member'}};
   if(name==='study_join_state')return {data:window.fixturePending?'pending':'available'};
   if(name==='study_join_queue')return {data:window.fixtureIncoming?[{user_id:'applicant',username:'pending_user',full_name:'Pending User'}]:[]};
   if(name==='study_review_join'){window.fixtureIncoming=false;return {data:true};}
   if(name==='study_request_join'){window.fixturePending=true;return {data:'pending'};}
   if(name==='study_practice_reports'||name==='study_daily_partial_reports')return {data:[]};""")
user={'id':'00000000-0000-4000-8000-000000000001','email':'fixture@example.invalid'}
group={'id':'00000000-0000-4000-8000-000000000002','name':'Fixture Private Group','visibility':'private',
       'link_slug':'fixture-private','description':'No private description for outsiders'}
member={'user_id':user['id'],'username':'fixture_member','full_name':'Fixture Member'}
fixture={'catalog':golden.fixture(ROOT),'lesson':{},'user':user,'group':group,'member':member,'set':{}}
with sync_playwright() as pw,golden.serve(ROOT) as origin:
    browser=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/tmp/gs-chromium'),args=['--no-sandbox'])
    for role,width,theme in [('guest',390,'dark'),('outsider',1440,'light'),('member',1440,'dark'),('admin',1440,'dark')]:
        page=browser.new_page(viewport={'width':width,'height':800},color_scheme=theme)
        errors=[]
        page.on('pageerror',lambda error: errors.append(str(error)))
        page.route('**/*',lambda r:r.fulfill(content_type='text/javascript',body=sdk) if '@supabase/supabase-js' in r.request.url else r.continue_() if r.request.url.startswith(origin+'/') else r.abort())
        page.add_init_script('window.designFixture='+json.dumps(fixture)+';window.fixtureCalls=[];window.designGuest='+json.dumps(role=='guest')+';window.fixtureMember='+json.dumps(role in ('member','admin'))+';window.fixtureAdmin='+json.dumps(role=='admin')+';window.fixtureIncoming=false;localStorage.setItem("erdene:site-language","en");')
        page.goto(origin+'/#groups',wait_until='domcontentloaded')
        card=page.locator('#group-list .group-card').filter(has_text=group['name'])
        expect(card).to_be_visible()
        expect(card).to_have_attribute('href',origin+'/#groups/fixture-private')
        if role in ('member','admin'):
            expect(card).to_contain_text(group['description'])
        else:
            assert card.locator('p').count()==0
            assert card.inner_text().splitlines()==['Private',group['name']],card.inner_text()
        page.evaluate('fixtureCalls=[]')
        card.click()
        gate=page.locator('#group-join-view')
        if role in ('member','admin'):
            expect(page.locator('#group-description')).to_have_text(group['description'])
            expect(page.locator('#group-notes-view')).to_be_visible()
            expect(page.locator('#group-practice-tab')).to_be_visible()
            expect(gate).to_be_hidden()
            badge=page.locator('#group-join-open')
            if role=='member':
                expect(badge).to_be_hidden()
                assert not page.evaluate("fixtureCalls.includes('study_join_queue')")
            if role=='admin':
                expect(badge).to_be_visible()
                page.wait_for_function("fixtureCalls.includes('study_join_queue')")
                assert badge.get_attribute('data-join-pending') is None
                page.evaluate("fixtureIncoming=true;window.dispatchEvent(new Event('focus'))")
                expect(badge).to_have_attribute('data-join-pending','')
                expect(badge).to_have_attribute('aria-label','Join requests: Pending requests')
                assert badge.evaluate("e=>getComputedStyle(e,'::after').width==='8px'")
                badge.click()
                queue=page.locator('#group-join-dialog')
                expect(queue).to_contain_text('@pending_user')
                queue.get_by_role('button',name='Decline').click()
                expect(queue).to_contain_text('No pending requests.')
                expect(badge).not_to_have_attribute('data-join-pending','')
                expect(badge).to_have_attribute('aria-label','Join requests')
        else:
            expect(gate).to_be_visible()
            expect(gate.locator('#group-join-name')).to_have_text(group['name'])
            expect(page.locator('#group-detail-view')).to_be_hidden()
            expect(page.locator('#group-description')).to_be_empty()
            expect(page.locator('#group-members-list')).to_be_empty()
            expect(page.locator('#group-reports')).to_be_empty()
            if role=='guest':
                gate.get_by_role('button',name='Sign in').click()
                expect(page.locator('dialog#auth')).to_be_visible()
                page.keyboard.press('Escape')
            else:
                gate.get_by_role('button',name='Request to join').click()
                expect(gate.locator('#group-join-status')).to_contain_text('Awaiting admin approval')
            page.evaluate("location.hash='#groups/fixture-private/problemset/hidden-set'")
            expect(gate).to_be_visible()
            if role=='outsider':
                expect(gate.locator('#group-join-status')).to_contain_text('Awaiting admin approval')
            assert not page.evaluate("fixtureCalls.some(name=>/^(study_report_data|study_practice_|study_daily_|study_join_queue)/.test(name))")
            if role=='guest':
                assert not page.evaluate("fixtureCalls.some(name=>/^(study_list_groups|study_group_detail|study_resolve_link|study_join_state|study_request_join)$/.test(name))")
        assert not errors,errors
        print(f'PASS {role}: directory and private access gate',flush=True)
        page.close()
    browser.close()
