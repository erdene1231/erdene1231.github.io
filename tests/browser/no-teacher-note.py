"""Group daily cards omit the teacher block, including for admins with old notes."""
import functools
import http.server
import os
from pathlib import Path
import threading
from playwright.sync_api import expect, sync_playwright

root=Path(__file__).resolve().parents[2]
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(http.server.SimpleHTTPRequestHandler,directory=str(root)))
threading.Thread(target=server.serve_forever,daemon=True).start()
base=f'http://127.0.0.1:{server.server_port}'
group='00000000-0000-0000-0000-000000000003'
try:
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/usr/bin/chromium'),args=['--no-sandbox'])
        for width in (375,1300):
            page=browser.new_page(viewport={'width':width,'height':900})
            def route(r):
                url=r.request.url
                if '/app.js?' in url: r.fulfill(content_type='text/javascript',body='')
                elif url.startswith(base): r.continue_()
                else: r.abort()
            page.route('**/*',route)
            page.goto(base+'/#groups/'+group)
            page.evaluate("""async id=>{
              const {setupGroups}=await import('/groups.js');
              const client={rpc:async(name,args)=>{
                if(name==='study_group_detail')return {data:{group:{id,name:'Test class',visibility:'private'},members:[],is_member:true,can_manage:true}};
                if(name==='study_report_data')return {data:[{full_name:'A Student',user_id:'student',is_member:true,has_report:true,can_edit:true,can_edit_teacher:true,report_date:args.p_dates[0],solved_problems:'Existing student report',notes:'Student note stays',teacher_note:'Teacher text retained in storage'}]};
                return {data:[]};
              }};
              setupGroups({client:()=>client,user:()=>({id:'student'}),problems:()=>[],openAccount:()=>{}});
            }""",group)
            reports=page.locator('#group-reports')
            expect(reports).to_contain_text('Existing student report')
            expect(reports).to_contain_text('Student note stays')
            expect(reports).not_to_contain_text('Teacher text retained in storage')
            expect(reports.locator('.group-teacher-block')).to_have_count(0)
            expect(page.locator('#group-teacher-editor')).to_have_count(0)
            page.close()
        browser.close()
finally:
    server.shutdown()
print('Daily notes: student reports preserved; teacher UI omitted on desktop and mobile for an admin.')
