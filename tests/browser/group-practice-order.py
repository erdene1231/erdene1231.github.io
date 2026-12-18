"""Exercise the real set editor UI against synthetic group/RPC data."""
import functools
import http.server
import os
from pathlib import Path
import threading
from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[2]

class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass

server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(ROOT)))
threading.Thread(target=server.serve_forever, daemon=True).start()
base = f"http://127.0.0.1:{server.server_port}"

fixture = r"""
async () => {
  const {setupGroupPractice}=await import('/group-practice.js');
  const {setSiteLanguage}=await import('/site-i18n.js?v=167');
  window.setupLanguage=setSiteLanguage;
  const gids={same:'00000000-0000-4000-8000-000000000001',other:'00000000-0000-4000-8000-000000000002'};
  const sid='00000000-0000-4000-8000-000000000003';
  const defs=[['higher',1800,'official',160],['unrated',null,'unrated',100],['tie',1800,'estimated',120],['lower',600,'official',100],['added',750,'estimated',100]];
  for(let i=5;i<30;i++)defs.push(['extra'+i,1000+i,'official',100]);
  const catalog=defs.map(([id,rating,ratingKind,max_score],number)=>({id,rating,ratingKind,max_score,title:id==='higher'?'A deliberately wide title that must never displace the action buttons or page':id,number:number+1,source:'CSES',ref:String(1130+number),tags:['math']}));
  const tasks=catalog.slice(0,4), members=[{id:'coach',name:'Teacher',scores:{higher:50,tie:0}},{id:'member',name:'Member',scores:{lower:70}}];
  window.baseOrder=tasks.map(task=>task.id);
  window.fullTasks=catalog;
  window.saves=[];
  window.result={set:{id:sid,group_id:gids.same,title:'Practice today',practice_date:'2026-12-18',revision:1,link_slug:'today'},tasks:[...tasks],members};
  const root=document.createElement('section');root.className='group-practice';root.id='group-practice-view';root.dataset.siteNoTranslate='';
  document.querySelector('#groups').replaceChildren(root);document.querySelector('#groups').hidden=false;
  document.body.dataset.sitePage='groups';
  let me='coach';
  const view=setupGroupPractice(root,{
    user:()=>({id:me}),problems:()=>catalog,progress:()=>({}),
    client:()=>({rpc(name,args){
     if(name==='study_practice_list')return {data:[{...result.set,task_count:result.tasks.length,my_solved_count:0}]};
     if(name==='study_practice_read')return {data:structuredClone(result)};
     if(name==='study_practice_save'){
      saves.push(args);
      if(window.failSave)return {error:{message:'GROUP_PRACTICE_ORDER_ACCESS'}};
      result={...result,set:{...result.set,title:args.p_title,practice_date:args.p_date,revision:result.set.revision+1},
       tasks:args.p_tasks.map(row=>({...catalog.find(p=>p.id===row.id),...row}))};
      return {data:sid};
     }
     throw new Error(name);
    }})
  });
  window.showGroup=(actor='coach',role='admin',manage=true,target='tasks',same=true)=>{
   me=actor;const groupId=same?gids.same:gids.other;
   view.show(groupId,{group:{id:groupId,link_slug:'practice-test'},is_member:true,can_manage:manage,members:[{user_id:actor,role}]},target==='sets'?null:{setId:sid,view:target});
  };
  showGroup();
}
"""

try:
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH", "/usr/bin/chromium"), args=["--no-sandbox"])
        page = browser.new_page(viewport={"width": 1440, "height": 960})
        page.route("**/*", lambda r: r.fulfill(status=200, body="", content_type="text/javascript") if r.request.url.startswith(base) and "/app.js?" in r.request.url else r.continue_() if r.request.url.startswith(base) else r.abort())
        page.goto(base+"/",wait_until="domcontentloaded")
        page.evaluate(fixture)
        root = page.locator("#group-practice-view")
        editor = root.locator(".practice-set-editor")
        edit = root.locator("button[data-icon=edit]")
        sort = editor.locator(".practice-edit-tools select")
        picker = page.locator("dialog.problem-selection-dialog")
        order = lambda: editor.locator(".practice-edit-tasks li").evaluate_all("(rows)=>rows.map(r=>r.dataset.problemId)")
        expect(root.get_by_role("heading",name="Practice today")).to_be_visible()
        expect(sort).to_have_count(0)
        edit.click()
        name = editor.locator("input:not([type])")
        name.fill("Edited title")
        sort.select_option("asc")
        assert order()==["lower","higher","tie","unrated"]
        sort.select_option("desc")
        assert order()==["higher","tie","lower","unrated"]
        assert name.input_value()=="Edited title"
        assert page.evaluate("saves.length")==0
        assert "≈ 1800" in editor.locator(".practice-rating").all_text_contents()
        editor.get_by_role("button",name="Бодлогууд сонгох").click()
        expect(picker).to_be_visible()
        expect(picker.get_by_role("combobox",name="Бодлогын дараалал")).to_have_count(0)
        picker.locator("[data-filter=query]").fill("added")
        picker.locator("[data-selection-available] input").first.click()
        picker.locator("[data-selection-apply]").click()
        assert order()==["higher","tie","added","lower","unrated"]
        editor.locator("[data-problem-id=unrated] .practice-edit-row-actions button").last.click()
        sort.select_option("default")
        assert order()==["higher","tie","lower","added"]
        sort.select_option("asc")
        editor.locator("[data-problem-id=lower] .practice-edit-row-actions button").nth(1).click()
        assert order()==["added","lower","higher","tie"]
        expect(sort).to_have_value("default")
        page.keyboard.press("Escape")
        expect(editor).not_to_be_visible()
        assert page.evaluate("result.tasks.map(t=>t.id)") == ["higher","unrated","tie","lower"]
        edit.click()
        sort.select_option("desc")
        page.evaluate("window.failSave=true")
        editor.locator("button[type=submit]").click()
        expect(editor.locator(".practice-edit-warning")).to_contain_text("Зөвхөн энэ группийн админ")
        assert order()==["higher","tie","lower","unrated"]
        page.evaluate("window.failSave=false")
        editor.locator("button[type=submit]").click()
        expect(editor).not_to_be_visible()
        expect(root.locator(".practice-assignment-title").nth(1)).to_have_text("tie")
        assert page.evaluate("result.tasks.map(t=>[t.id,t.max_score])")==[["higher",160],["tie",120],["lower",100],["unrated",100]]
        root.locator("button[data-icon=ranking]").click()
        expect(root.locator(".practice-standing tbody tr").nth(1).locator(".practice-total")).to_have_text("50")
        expect(root.locator(".practice-standing tbody tr").nth(1).locator("td[data-score-state=zero]")).to_have_text("0")

        for role,manage,gmatch in [("member",False,True),("member",True,True),("admin",True,False)]:
            page.evaluate("([r,m,g])=>showGroup('pupil',r,m,'tasks',g)",[role,manage,gmatch])
            expect(root.get_by_role("heading",name="Practice today")).to_be_visible()
            if manage:
                edit.click()
                expect(editor).to_be_visible()
                expect(sort).to_have_count(0)
                page.keyboard.press("Escape")
            else:
                expect(edit).to_be_hidden()
        page.evaluate("showGroup('coach','admin',true,'sets')")
        expect(root.locator(".practice-set-row")).to_have_count(1)
        root.get_by_role("button",name="+ Шинэ сан").click()
        expect(sort).to_have_count(0)
        expect(editor.locator("button[type=submit]")).to_be_disabled()
        page.keyboard.press("Escape")

        page.evaluate("result.tasks=fullTasks.slice();showGroup()")
        for width in (320,360,390,768,1024,1440):
            for theme,locale in (("light","mn"),("dark","en"),("light","en"),("dark","mn")):
                page.set_viewport_size({"width":width,"height":320 if width==768 else 844 if width<=390 else 960})
                page.evaluate("([theme,lang])=>{document.documentElement.dataset.theme=theme;setupLanguage(lang,{persist:false})}",[theme,locale])
                edit.click()
                expect(editor).to_be_visible()
                expect(editor.locator(".practice-edit-tasks li")).to_have_count(30)
                assert page.evaluate("document.documentElement.scrollWidth===document.documentElement.clientWidth")
                assert editor.evaluate("e=>e.scrollWidth<=e.clientWidth")
                assert editor.locator(".practice-edit-body").evaluate("e=>e.scrollHeight>e.clientHeight")
                assert editor.locator("button[type=submit]").evaluate("e=>{const r=e.getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight&&r.right<=innerWidth}")
                calendar=editor.locator(".group-calendar-trigger")
                calendar.click()
                popup=editor.locator(".group-calendar-popup")
                expect(popup).to_be_visible()
                assert popup.evaluate("e=>{const r=e.getBoundingClientRect();return r.top>=0&&r.left>=0&&r.bottom<=innerHeight+1&&r.right<=innerWidth+1}")
                page.keyboard.press("Escape")
                expect(popup).not_to_be_visible()
                expect(editor).to_be_visible()
                page.keyboard.press("Escape")
                expect(editor).not_to_be_visible()
        print("PASS: saved set sort and permission states; cancel/failure/reopen; ID scores, zero and ranking; 24 viewport/theme/language checks with 30 selected problems and calendar")
finally:
    server.shutdown()
