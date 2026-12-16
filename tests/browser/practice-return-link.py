"""Browser regression for the native practice set return link."""
import functools
import http.server
import json
import os
from pathlib import Path
import threading
from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[2]
GID = "00000000-0000-4000-8000-000000000001"
SID = "00000000-0000-4000-8000-000000000002"
ACTOR = "00000000-0000-4000-8000-000000000003"
PROBLEM = {"id":"task-914","number":914,"title":"Garage","source":"IOI","ref":"Garage","url":"https://example.invalid/garage","rating":1800,"ratingKind":"estimated","tags":["graph"],"level":"Practice","hints":[],"revision":1}
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass

server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(ROOT)))
threading.Thread(target=server.serve_forever, daemon=True).start()
base = f"http://127.0.0.1:{server.server_port}"
fixture = """
const {gid,sid,actor,problem}=window.fixture;
const session={user:{id:actor,email:'fixture@example.invalid'}};
const set={id:sid,link_slug:'practice-test',title:'Practice test',practice_date:'2026-12-11',revision:1};
const person={id:actor,user_id:actor,role:'member',name:'Example',username:'example',scores:{}};
window.testClient={
 auth:{onAuthStateChange:()=>{},getSession:async()=>({data:{session}})},
 from(){const q={select:()=>q,eq:()=>q,gte:()=>q,lt:()=>q,order:()=>q,range:()=>q,limit:()=>q,maybeSingle:async()=>({data:null}),then(resolve){return Promise.resolve({data:[]}).then(resolve);}};return q;},
 async rpc(name,args){
  if(name==='get_catalog')return {data:{problems:[problem],knownIds:[problem.id]}};
  if(name==='study_resolve_link')return {data:{group_id:gid,set_id:sid}};
  if(name==='study_group_detail')return {data:{group:{id:gid,link_slug:'sample-group',name:'Sample Group',description:'',visibility:'private'},is_member:true,can_manage:false,members:[person]}};
  if(name==='study_practice_read'){
   if(args.p_group_id!==gid||args.p_set_id!==sid)throw Error('Wrong set scope');
   return {data:{set,tasks:[{id:problem.id,title:problem.title,number:problem.number,max_score:100}],members:[person]}};
  }
  return {data:name==='is_admin'?false:[]};
 }
};
"""
try:
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH","/usr/bin/chromium"), args=["--no-sandbox"])
        ctx = browser.new_context(viewport={"width":375,"height":800})
        def intercept(route):
            url=route.request.url
            if "cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm" in url:
                route.fulfill(content_type="text/javascript",body="export function createClient(){return window.testClient;}")
            elif not url.startswith(base):
                route.abort()
            elif "/config.js" in url:
                route.fulfill(content_type="text/javascript",body='window.THINK_CP_CONFIG={supabaseUrl:"https://fixture.invalid",supabaseKey:"test"};')
            else:
                route.continue_()
        ctx.route("**/*",intercept)
        ctx.add_init_script("window.fixture="+json.dumps(dict(gid=GID,sid=SID,actor=ACTOR,problem=PROBLEM))+";"+fixture)
        page=ctx.new_page()
        tasks="#groups/sample-group/problemset/practice-test"
        page.goto(base+"/"+tasks)
        item=page.locator("#groups").get_by_role("link",name="Garage")
        expect(item).to_be_visible()
        href=item.get_attribute("href")
        assert href==f"/?problem={PROBLEM['id']}&practiceGroup={GID}&practiceSet={SID}",href
        practice_url=base+href
        set_url=base+"/"+tasks
        with page.expect_popup(timeout=5000) as popup:
            item.click(modifiers=["Alt"])
        other=popup.value
        expect(page).to_have_url(set_url)
        expect(other).to_have_url(practice_url)
        back=other.locator("#problem-practice-back")
        expect(back).to_be_visible()
        expect(back).to_have_attribute("href",f"#groups/{GID}/problemset/{SID}")
        assert back.bounding_box()["width"]>=44
        other.reload()
        expect(other).to_have_url(practice_url)
        expect(other.locator("#detail-title")).to_have_text("Garage")
        expect(back).to_be_visible()
        expect(back).to_have_attribute("href",f"#groups/{GID}/problemset/{SID}")
        back.focus()
        expect(back).to_be_focused()
        other.keyboard.press("Enter")
        expect(other).to_have_url(set_url)
        expect(other.locator("#groups").get_by_role("link",name="Garage")).to_be_visible()
        other.go_back()
        expect(other).to_have_url(practice_url)
        expect(back).to_be_visible()
        other.close()
        item.click()
        expect(page).to_have_url(practice_url)
        expect(page.locator("#problem-practice-back")).to_be_visible()
        page.go_back()
        expect(page).to_have_url(set_url)
        expect(item).to_be_visible()
        item.focus()
        page.keyboard.press("Enter")
        expect(page).to_have_url(practice_url)
        expect(page.locator("#problem-practice-back")).to_be_visible()
        page.goto(base+"/problem/task-914/")
        expect(page.locator("#detail-title")).to_have_text("Garage")
        expect(page.locator("#problem-practice-back")).to_be_hidden()
        assert page.locator("#problem-practice-back").get_attribute("href") is None
        browser.close()
finally:
    server.shutdown()
print("Passed: scoped mobile native links, reload, keyboard return, history and public canonical exclusion")
