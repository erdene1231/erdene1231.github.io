"""Responsive Community, Profile and Groups with a local read-only fixture."""
import functools
import http.server
import json
import os
from pathlib import Path
import threading

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[2]
USER = "00000000-0000-4000-8000-000000000001"
GROUP = "00000000-0000-4000-8000-000000000009"
SCHOOL = "International School with a deliberately long display name"
PROFILE = {
    "user_id": USER, "full_name": "A long display name for a fellow contestant",
    "username": "contestant123456789012", "school": SCHOOL, "rank": 1234,
    "solved_count": 1375, "total_count": 51,
}
SDK = r"""
const {person,group}=window.testSocial;
const query={select(){return query},eq(){return query},limit(){return query},order(){return query},
 maybeSingle:async()=>({data:person}),then(resolve){resolve({data:[]})}};
export function createClient(){
 return {
  auth:{onAuthStateChange(){},getSession:async()=>({data:{session:null}})},
  from(){return query},
  rpc:async (name,args={})=>{
   if(name==='get_catalog')return {data:{problems:[]}};
   if(name==='get_leaderboard'){
    window.searchValues.push(args.p_search);
    return {data:[person]};
   }
   if(name==='get_learning_profile')return {data:{profile:person,progress:[]}};
   if(name==='study_list_groups')return {data:{groups:[group]}};
   if(name==='is_admin')return {data:false};
   return {data:[]};
  }
 };
}
"""


class Handler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


server = http.server.ThreadingHTTPServer(
    ("127.0.0.1", 0), functools.partial(Handler, directory=str(ROOT))
)
threading.Thread(target=server.serve_forever, daemon=True).start()
base = f"http://127.0.0.1:{server.server_port}"


def no_overflow(page):
    widths = page.evaluate(
        "({scroll:document.documentElement.scrollWidth,width:document.documentElement.clientWidth})"
    )
    assert widths["scroll"] <= widths["width"], widths


def run(browser, width, height, theme, language):
    page = browser.new_page(viewport={"width": width, "height": height},
                            color_scheme=theme, has_touch=width <= 768)
    def route(request):
        url = request.request.url
        if "@supabase/supabase-js" in url:
            request.fulfill(content_type="text/javascript", body=SDK)
        elif url.startswith(base):
            request.continue_()
        else:
            request.abort()
    page.route("**/*", route)
    data = {"person": PROFILE, "group": {
        "id": GROUP, "name": "A long programming practice group name " * 2,
        "description": SCHOOL, "visibility": "public"}}
    page.add_init_script("window.testSocial=" + json.dumps(data) + ";window.searchValues=[];localStorage.setItem('erdene:site-language'," + json.dumps(language) + ");")
    page.goto(base + "/#community")
    expect(page.locator("#leaderboard-list .person")).to_have_count(1)
    expect(page.locator("html")).to_have_attribute("lang", language)
    expect(page.locator("html")).to_have_attribute("data-theme", theme)
    expect(page.locator("#leaderboard-list .person")).to_contain_text(SCHOOL)
    page.locator("#people-search").fill("contestant")
    page.wait_for_function("window.searchValues.includes('contestant')")
    expect(page.locator("#leader-next")).to_be_enabled()
    page.locator("#leader-next").click()
    expect(page.locator("#leader-prev")).to_be_enabled()
    no_overflow(page)
    if width <= 700:
        expect(page.locator("#leaderboard-list .person .avatar")).to_have_css("width", "36px")

    page.locator("#leaderboard-list .person").click()
    expect(page.locator("#profile .profile-page-head")).to_be_visible()
    expect(page.locator("#profile .learning-stats").first).to_be_visible()
    calendar = page.locator("#profile .activity-grid")
    expect(calendar).to_be_visible()
    no_overflow(page)
    if width <= 700:
        assert calendar.evaluate("(el)=>el.scrollWidth>el.clientWidth")
        expect(page.locator("#profile .profile-page-head")).to_have_css("display", "grid")
    else:
        expect(page.locator("#profile .profile-page-head")).to_have_css("display", "flex")

    page.evaluate("location.hash='#groups'")
    expect(page.locator("#groups")).to_be_visible()
    # The guest login gate is intentional; use fixture markup here to verify
    # long cards and the scroll container without privileged requests.
    page.locator("#groups").evaluate("""(root)=>{
        root.querySelector('#group-list-view').hidden=false;
        const box=root.querySelector('#group-list');
        const card=document.createElement('a');card.className='group-card';
        card.href='#groups';card.innerHTML='<h3>'+window.testSocial.group.name+'</h3>';
        box.replaceChildren(card);
        const section=root.querySelector('#group-practice-view');
        root.querySelector('#group-detail-view').hidden=false;section.hidden=false;
        const wrap=document.createElement('div');wrap.className='practice-score-scroll';
        const table=document.createElement('table');table.className='practice-standing';
        table.insertRow().innerHTML='<td class="practice-rank">1</td><td class="practice-person">'+
          window.testSocial.person.full_name+'</td>'+
          '<td class="practice-task" data-score-state="partial">42/100</td>'.repeat(15);
        wrap.append(table);section.append(wrap);
    }""")
    standings = page.locator(".practice-score-scroll")
    expect(standings).to_be_visible()
    no_overflow(page)
    if width <= 700:
        assert standings.evaluate("(el)=>el.scrollWidth>el.clientWidth")
        standings.evaluate("(el)=>el.scrollLeft=el.scrollWidth")
        assert standings.evaluate("(el)=>el.scrollLeft") > 0
    page.close()


try:
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH", "/usr/bin/chromium"),
                                     args=["--no-sandbox"])
        cases = [(320, 568), (360, 640), (390, 700), (414, 736), (430, 932),
                 (568, 320), (768, 1024), (1440, 950)]
        for width, height in cases:
            for theme in ("light", "dark"):
                for lang in ("mn", "en"):
                    run(browser, width, height, theme, lang)
        print(f"{len(cases)*4} local Chromium social-layout cases passed")
        browser.close()
finally:
    server.shutdown()
