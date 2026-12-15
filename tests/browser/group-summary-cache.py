"""Check cache paint and revalidation against local synthetic RPCs."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import os
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright, expect

sid = "00000000-0000-4000-8000-000000000001"
root = Path(__file__).resolve().parents[2]
server = ThreadingHTTPServer(("127.0.0.1", 0), partial(SimpleHTTPRequestHandler, directory=root))
Thread(target=server.serve_forever, daemon=True).start()
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH", "/usr/bin/chromium"), args=["--no-sandbox"])
    page = browser.new_page()
    page.route("**/group-cache-fixture", lambda route: route.fulfill(content_type="text/html", body='<link rel="stylesheet" href="/styles.css"><link rel="stylesheet" href="/theme.css"><link rel="stylesheet" href="/site-appearance.css"><main id="groups" class="groups-section"></main>'))
    page.goto(f"http://127.0.0.1:{server.server_port}/group-cache-fixture#groups")
    page.evaluate("""async id=>{
        const {setupGroups}=await import('/groups.js');
        const group={id,link_slug:'my-group',visibility:'private',name:'Private group',description:'Private overview'};
        const state=window.fixture={user:{id:'owner'},hold:false,calls:0};
        const client={async rpc(name){
            if(name==='study_group_detail'){
                state.calls++;
                if(state.hold)return await new Promise(resolve=>{state.release=()=>resolve({error:{code:'42501'}});});
                return {data:{group,members:[],is_member:true,can_manage:true}};
            }
            if(name==='study_resolve_link')return {data:{group_id:id}};
            if(name==='study_join_state')return {data:'unavailable'};
            return {data:{groups:[],reports:[]}};
        }};
        state.api=setupGroups({user:()=>state.user,client:()=>client});
    }""", sid)
    def aligned(*selectors):
        for width in (320,390,1280):
            page.set_viewport_size({'width':width,'height':850})
            for theme in ('light','dark'):
                page.evaluate("(theme)=>document.documentElement.dataset.theme=theme",theme)
                boxes=[page.locator(css).bounding_box() for css in selectors]
                assert all(box and box['height']==44 for box in boxes),boxes
                assert max(box['y'] for box in boxes)-min(box['y'] for box in boxes)<1,boxes
                assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
        page.set_viewport_size({'width':1280,'height':850})
    page.evaluate("location.hash='#groups/my-group'")
    expect(page.locator("#group-title")).to_be_visible()
    aligned("#group-prev-day","#group-day","#group-next-day")
    page.evaluate("location.hash='#groups'")
    expect(page.locator("#group-list-view")).to_be_visible()
    aligned("#group-filter","#group-reload")
    page.evaluate("fixture.hold=true;location.hash='#groups/my-group'")
    expect(page.locator("#group-preview-title")).to_have_text("Private group")
    expect(page.locator("#group-preview-title")).to_be_visible()
    expect(page.locator("#group-preview-description")).to_have_text("Private overview")
    expect(page.locator("#group-settings")).not_to_be_visible()
    expect(page.locator("#group-reports")).not_to_be_visible()
    page.wait_for_function("fixture.calls===2 && !!fixture.release")
    page.evaluate("fixture.release()")
    expect(page.locator("#group-join-view")).to_be_visible()
    expect(page.locator("#group-preview-title")).to_have_text("")
    expect(page.locator("#group-preview-description")).to_have_text("")
    page.evaluate("location.hash='#groups'")
    expect(page.locator("#group-list-view")).to_be_visible()
    page.evaluate("location.hash='#groups/my-group'")
    page.wait_for_function("fixture.calls===3")
    expect(page.locator("#group-preview")).not_to_be_visible()
    browser.close()
