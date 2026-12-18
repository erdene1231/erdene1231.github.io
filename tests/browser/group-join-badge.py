"""Group join notifications are scoped to the current authorized group."""
import os
from pathlib import Path
from playwright.sync_api import expect, sync_playwright
from design_golden import serve

ROOT=Path(__file__).resolve().parents[2]
with sync_playwright() as pw, serve(ROOT) as origin:
    browser=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/tmp/chromium'),
                               args=['--no-sandbox','--disable-dev-shm-usage'])
    page=browser.new_page(viewport={'width':1440,'height':800})
    def route(request):
        if '/fixture' in request.request.url:
            request.fulfill(content_type='text/html',body='<link rel="stylesheet" href="/group-practice.css"><main><section id="groups"></section></main>')
        elif request.request.url.startswith(origin+'/'):request.continue_()
        else:request.abort()
    page.route('**/*',route)
    gid='00000000-0000-0000-0000-000000000003'
    page.goto(origin+'/fixture#groups/'+gid,wait_until='domcontentloaded')
    page.evaluate("""async gid=>{
      const {setupGroups}=await import('/groups.js?v=214');const root=document.querySelector('#groups');root.hidden=false;
      window.isAdmin=true;window.actor='owner';window.pending=false;window.queueCalls=0;window.poll=null;
      const interval=window.setInterval;window.setInterval=(fn,ms)=>{if(ms===60000){window.poll=fn;return 1;}return interval(fn,ms);};
      const ctx={client:()=>client,user:()=>({id:actor}),problems:()=>[],openAccount:()=>{}};
      const client={rpc:async(name,args)=>{
        if(name==='study_group_detail')return {data:{group:{id:gid,name:'Fixture',visibility:'private'},members:[{user_id:actor,role:isAdmin?'admin':'member',full_name:'Current'}],is_member:true,can_manage:isAdmin}};
        if(name==='study_join_queue'){queueCalls++;return {data:pending?[{user_id:'applicant',username:'waiting',full_name:'Waiting'}]:[]};}
        if(name==='study_review_join'){pending=false;return {data:true};}
        if(name==='study_list_groups')return {data:{groups:[]}};
        return {data:[]};
      }};
      window.groupsUI=setupGroups(ctx);
    }""",gid)
    badge=page.locator('#group-join-open')
    expect(badge).to_be_visible()
    page.wait_for_function('queueCalls>=1&&typeof poll==="function"')
    expect(badge).not_to_have_attribute('data-join-pending','')
    page.evaluate('pending=true;poll()')
    expect(badge).to_have_attribute('data-join-pending','')
    assert badge.evaluate("e=>getComputedStyle(e,'::after').width==='8px'")
    expect(page.locator('.group-request-alert')).not_to_be_empty()
    badge.click()
    queue=page.locator('#group-join-dialog')
    expect(queue).to_contain_text('@waiting')
    queue.locator('#group-join-queue button').last.click()
    expect(queue.locator('#group-join-queue')).to_be_empty()
    expect(badge).not_to_have_attribute('data-join-pending','')
    page.evaluate("pending=true;isAdmin=false;actor='member';groupsUI.accountChanged()")
    expect(page.locator('#group-detail-view')).to_be_visible()
    expect(badge).to_be_hidden()
    before=page.evaluate('queueCalls')
    page.evaluate('poll()')
    assert page.evaluate('queueCalls')==before
    print('PASS: pending arrives while open; dot and announcement; review clears; other roles cannot see or query it.')
