#!/usr/bin/env python3
"""Real-route visual/overflow smoke for a local Erdene Club checkout, no live API."""
import argparse
import importlib.util
import json
import os
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

spec=importlib.util.spec_from_file_location("golden",Path(__file__).with_name("design_golden.py"))
golden=importlib.util.module_from_spec(spec);spec.loader.exec_module(golden)
ROUTES={
    "home":("/","home",None), "problems":("/#library","library","#problems .problem"),
    "problem-detail":("/#problem/task-1","detail","#detail"),
    "profile":("/#profile","profile","#profile"), "leaderboard":("/#community","community","#leaderboard-list .person"),
    "friends":("/#friends","community","#community"), "following":("/#following","community","#community"),
    "groups":("/#groups","groups","#groups"),
    "group-detail":("/#groups/fixture-group","groups","#groups"),
    "problem-set":("/#groups/fixture-group/problemset/fixture-set","groups",".practice-assignment-row"),
    "standings":("/#groups/fixture-group/problemset/fixture-set/ranking","groups",".practice-standing"), "olympiads":("/#olympiads","olympiads","#olympiads"),
    "cses":("/#cses","cses","#cses"), "tutorials":("/#tutorials","tutorials","#tutorials"),
    "tutorial":("/#tutorial/fixture-lesson","tutorials","#tutorials"),
    "plan":("/#plan","plan","#plan"), "admin":("/#admin","admin","#admin"),
    "admin-problems":("/#admin-section","admin-section","#admin-section"),
    "admin-users":("/#admin-users","admin-users","#admin-users"),
    "admin-learning":("/#learning-admin","learning-admin","#learning-admin"),
    "tutorial-studio":("/index.html?studio=tutorial&tutorial-editor=fixture-lesson#admin-tutorials","admin-tutorials","#tutorial-admin-title"),
    "tutorial-studio-library":("/index.html?studio=tutorial#admin-tutorials","admin-tutorials","#tutorial-studio-library"),
    "graph-studio":("/graph-studio.html",None,"#gs-library"),
    "auth":("/","home","#auth-form"), "settings":("/#profile","profile","#profile-form"),
}
SDK = """const {catalog,lesson,user,group,member,set}=window.designFixture;
export const createClient=()=>({
 auth:{getSession:async()=>({data:{session:window.designGuest?null:{user}}}),onAuthStateChange(){}},
 from(table){
   const q={select(){return q},eq(){return q},in(){return q},gte(){return q},lt(){return q},order(){return q},limit(){return q},range(){return q},
    async maybeSingle(){return {data:table==='profiles'?member:null}},
    then(resolve,reject){return Promise.resolve({data:table==='profiles'?[member]:[]}).then(resolve,reject)}};
   return q;
 },
 storage:{from(){return {getPublicUrl:()=>({data:{publicUrl:null}})}}},
 functions:{invoke:async()=>({data:null})},
 rpc:async (name,args={})=>{
   if(name==='is_admin')return {data:true};
   if(name==='get_catalog')return {data:catalog};
   if(name==='get_leaderboard')return {data:args.p_search?[]:[{...member,total_count:1,rank:1,solved_count:4}]};
   if(name==='get_profile_id')return {data:user.id};
   if(name==='get_public_profile')return {data:[member]};
   if(name==='get_public_progress')return {data:[{problem_id:'task-1',status:'solved'}]};
   if(name==='get_learning_profile')return {data:{profile:member,progress:[],plan:{}}};
   if(name==='get_tutorials')return {data:[{body:lesson,revision:1,published:true}]};
   if(name==='get_tutorial')return {data:{body:lesson,revision:1,published:true}};
   if(name==='admin_tutorial_workspace')return {data:{catalog:[{id:lesson.id,title:lesson.title,published:true}],drafts:[]}};
   if(name==='admin_tutorial_document')return {data:{current:{body:lesson,revision:1,published:true},draft:null}};
   if(name==='study_list_groups')return {data:{groups:[group]}};
   if(name==='study_resolve_link')return {data:{group_id:group.id,set_id:args.p_set_key?set.id:null}};
   if(name==='study_group_detail')return {data:{group,is_member:true,can_manage:true,members:[{...member,role:'admin'}]}};
   if(name==='study_join_state')return {data:'available'};
   if(name==='study_practice_list')return {data:[{...set,task_count:2,my_solved_count:1}]};
   if(name==='study_practice_read')return {data:{set,tasks:catalog.problems.slice(0,2).map((x,i)=>({...x,problem_id:x.id,max_score:100,my_catalog_solved:i===0})),members:[{...member,id:user.id,name:member.full_name,scores:{'task-1':100,'task-2':42}}]}};
   if(name==='study_report_data')return {data:[{...member,has_report:true,is_member:true,can_edit:true,report_date:args.p_dates?.[0],solved_problems:'One completed',topics:'Graph traversal',notes:'Fixture note',difficulty:''}]};
   if(name==='get_my_studio_graph'&&args.p_id===null)return {data:{graphWriterProtocol:152}};
   return {data:[]};
 }
});"""
def fixture_payload(checkout):
    lesson={"id":"fixture-lesson","title":"Fixture Lesson","summary":"Graph basics","prerequisites":"",
       "order":1,"levelKey":"beginner","category":"Algorithms","related":[],"prerequisiteIds":[],"sections":[{
         "title":"Breadth First Search","key":"00000000-0000-4000-8000-000000000010",
         "blocks":[{"type":"rich","key":"00000000-0000-4000-8000-000000000011",
                    "content":[{"text":"A queue visits each reachable vertex.","marks":[]}]}]}]}
    user={"id":"00000000-0000-4000-8000-000000000001","email":"fixture@example.invalid"}
    group={"id":"00000000-0000-4000-8000-000000000002","name":"Algorithms Club","visibility":"private","link_slug":"fixture-group","description":"Fixture group"}
    practice={"id":"00000000-0000-4000-8000-000000000003","link_slug":"fixture-set","title":"Algorithms Practice","practice_date":"2026-12-01","revision":1}
    member={"user_id":user["id"],"username":"fixture_coach","full_name":"Fixture Coach","first_name":"Fixture","last_name":"Coach","school":"Fixture School"}
    return json.dumps({"catalog":golden.fixture(checkout),"lesson":lesson,"user":user,"group":group,"member":member,"set":practice},ensure_ascii=False)

def run():
    parser=argparse.ArgumentParser(description=__doc__);parser.add_argument("checkout",type=Path)
    parser.add_argument("--out",type=Path,default=Path("/tmp/design-routes-output"))
    parser.add_argument("--only",default="",help="comma-separated route keys")
    parser.add_argument("--widths",default="390,834,1440")
    parser.add_argument("--sizes", default="", help="Optional comma-separated WIDTHxHEIGHT viewports")
    parser.add_argument("--langs",default="mn")
    args=parser.parse_args()
    args.out.mkdir(parents=True,exist_ok=True)
    sizes=[tuple(map(int,item.split("x"))) for item in args.sizes.split(",")] if args.sizes else [(w,900) for w in map(int,args.widths.split(","))]
    langs=args.langs.split(",")
    visits={k:v for k,v in ROUTES.items() if not args.only or k in args.only.split(",")}
    payload=fixture_payload(args.checkout)
    report=[]
    with sync_playwright() as playwright,golden.serve(args.checkout.resolve()) as origin:
        browser=playwright.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH","/tmp/gs-chromium"),args=["--no-sandbox"])
        for width,height in sizes:
            for theme in ("light","dark"):
                for lang in langs:
                    ctx=browser.new_context(viewport={"width":width,"height":height},device_scale_factor=1,color_scheme=theme,reduced_motion="reduce")
                    def route(r):
                        url=r.request.url
                        if "@supabase/supabase-js" in url:r.fulfill(content_type="text/javascript",body=SDK)
                        elif url.startswith(origin+"/"):r.continue_()
                        else:r.abort()
                    ctx.route("**/*",route)
                    ctx.add_init_script("window.designFixture="+payload+";localStorage.setItem('erdene:site-language',"+json.dumps(lang)+");")
                    ctx.add_init_script("window.designGuest=new URLSearchParams(location.search).has('designGuest');")
                    p=ctx.new_page()
                    errors=[]
                    p.on("pageerror",lambda e:errors.append(str(e)))
                    for name,(path,routeid,selector) in visits.items():
                        errors.clear()
                        try:
                            target=origin+path+("?designGuest=1" if name=="auth" else "")
                            p.goto(target,wait_until="domcontentloaded",timeout=12000)
                            if routeid:expect(p.locator("body")).to_have_attribute("data-site-page",routeid,timeout=4000)
                            if name in {"auth","settings"}:
                                p.locator("#account" if name=="auth" else ".profile-page-head button").click(timeout=5000)
                                expect(p.locator("dialog#auth")).to_be_visible(timeout=4000)
                            if selector:expect(p.locator(selector).first).to_be_visible(timeout=4000)
                            p.evaluate("""async()=>{
                              window.scrollTo({top:0,behavior:'instant'});
                              await document.fonts.ready;
                              await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
                            }""")
                            overflow=p.evaluate("document.documentElement.scrollWidth-document.documentElement.clientWidth")
                            p.screenshot(path=str(args.out/f"{width}x{height}-{theme}-{lang}-{name}.png"),animations="disabled",caret="hide",timeout=8000)
                            if name=="auth":
                                button=p.locator("#signup")
                                expect(button).to_be_enabled()
                                assert button.bounding_box()["height"]>=44
                                normal=button.evaluate("e=>getComputedStyle(e).backgroundColor")
                                button.hover()
                                assert button.evaluate("e=>getComputedStyle(e).backgroundColor")!=normal
                                p.keyboard.press("Tab")
                                button.focus()
                                expect(button).to_have_css("outline-style","solid")
                                button.evaluate("e=>e.disabled=true")
                                expect(button).to_have_css("opacity","0.55")
                                p.keyboard.press("Escape")
                                expect(p.locator("dialog#auth")).to_be_hidden()
                            if name=="standings":
                                scoreboard=p.locator(".practice-score-scroll")
                                expect(scoreboard).to_be_visible()
                                expect(scoreboard).to_have_css("overflow-x","auto")
                            report.append({"name":name,"width":width,"height":height,"theme":theme,"lang":lang,"overflow":overflow,"errors":errors.copy()})
                        except Exception as e:
                            report.append({"name":name,"width":width,"height":height,"theme":theme,"lang":lang,"failure":str(e).splitlines()[0],"errors":errors.copy()})
                    ctx.close()
        browser.close()
    (args.out/"report.json").write_text(json.dumps(report,indent=2))
    problems=[row for row in report if row.get("overflow",0)>1 or row.get("errors") or row.get("failure")]
    print(f"{len(report)-len(problems)}/{len(report)} without viewport overflow / page errors / missing route. Full report: {args.out/'report.json'}")
    for row in problems: print(row)
    return int(bool(problems))
if __name__=="__main__":raise SystemExit(run())
