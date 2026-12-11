"""Browser contract for dated practice sets. RPC writes are isolated to synthetic state."""
import functools
import http.server
import os
from pathlib import Path
import threading
from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[2]
GID = "00000000-0000-4000-8000-000000000001"

class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass

server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(ROOT)))
threading.Thread(target=server.serve_forever, daemon=True).start()
base = f"http://127.0.0.1:{server.server_port}"
fixture = r"""async gid=>{
 const {setupGroups}=await import('/groups.js?v=174');
 const {todayInMongolia}=await import('/group-export.js?v=52');
 const ids=Array.from({length:18},(_,i)=>i+1);
 const catalog=ids.map(i=>({id:'p'+i,number:i,title:i===1?'Problem 1 with a long heading for the standings':'Problem '+i,source:'CSES',ref:'sample'+i,rating:1000+i,ratingKind:'official',tags:[i<=16?'graph':'math']}));
 const books=new Map(),people=[{id:'coach',name:'Coach',username:'coach'},{id:'pupil',name:'Student',username:'student'}];
 const known=new Map(catalog.map(p=>[p.id,p]));window.actor='coach';window.stored=books;window.sent=[];
 const client={from(table){const q={select(){return q},eq(k,v){return q},gte(k,v){return q},lt(k,v){return q},order(){return q},limit(){return {data:[{problem_id:'p18',status:'solved',first_solved_at:new Date().toISOString()}]}}};return q;},async rpc(name,args={}){
  sent.push([name,JSON.parse(JSON.stringify(args))]);
  if(name==='study_list_groups')return {data:{groups:[]}};
  if(name==='study_group_detail')return {data:{group:{id:gid,name:'Test group',visibility:'public',description:''},is_member:actor!=='outsider',can_manage:actor==='coach',members:[]}};
  if(name==='study_report_data')return {data:people.map(m=>({user_id:m.id,full_name:m.name,has_report:m.id==='pupil',is_member:true,can_edit:m.id===actor,report_date:args.p_dates[0],solved_problems:m.id==='pupil'?'Pinned note':'',topics:'',notes:'',difficulty:''}))};
  if(name==='study_practice_reports'){
   return {data:args.p_dates.includes(todayInMongolia())?[...books.values()].flatMap(b=>b.members.flatMap(m=>b.tasks.filter(t=>m.scores[t.id]===t.max_score).map(t=>({day:todayInMongolia(),user_id:m.id,problem_id:t.id,title:t.title})) )):[]};
  }
  if(name==='study_practice_list')return {data:[...books.values()].map(x=>x.set).sort((a,b)=>b.practice_date.localeCompare(a.practice_date))};
  if(name==='study_practice_read')return {data:books.get(args.p_set_id)};
  if(name==='study_practice_save'){
   const id=args.p_set_id??'set-'+(books.size+1),old=books.get(id);
   books.set(id,{set:{id,title:args.p_title,practice_date:args.p_date,revision:old?old.set.revision+1:1},tasks:args.p_tasks.map(t=>({...t,...{title:known.get(t.id).title,number:known.get(t.id).number}})),members:old?.members??people.map(m=>({...m,scores:{}}))});
   return {data:id};
  }
  if(name==='study_practice_record'){
   const points=books.get(args.p_set_id).members.find(m=>m.id===args.p_user_id).scores;
   if(args.p_score===null)delete points[args.p_problem_id];else points[args.p_problem_id]=args.p_score;
   return {data:null};
  }
  throw Error(name);
 }};
 window.groupsUI=setupGroups({client:()=>client,user:()=>({id:actor}),problems:()=>catalog,progress:()=>({}),openProblem:p=>{window.openedProblem=p.id;},openAccount:()=>{}});
 document.getElementById('groups').hidden=false;
}"""

try:
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH", "/usr/bin/chromium"), args=["--no-sandbox"])
        page = browser.new_page(viewport={"width": 1440, "height": 950})
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        def route(r):
            url = r.request.url
            if not url.startswith(base):
                r.abort()
            elif "/app.js?" in url or "/navigation.js?" in url:
                r.fulfill(status=200, content_type="text/javascript", body="")
            else:
                r.continue_()
        page.route("**/*", route)
        page.goto(base + "/#groups/" + GID, wait_until="domcontentloaded")
        page.evaluate(fixture, GID)
        page.locator("#group-practice-tab").click()
        expect(page.locator("#group-notes-view")).to_be_hidden()
        board = page.locator("#group-practice-view")
        board.get_by_role("button", name="+ Шинэ сан", exact=True).click()
        editor = page.locator("dialog.practice-dialog").first
        editor.get_by_role("textbox", name="Сангийн нэр").fill("Daily 15")
        assert editor.locator("input[type=date]").input_value() == page.evaluate("async()=> (await import('/group-export.js')).todayInMongolia()")
        editor.get_by_role("button", name="Бодлогууд сонгох", exact=True).click()
        picker = page.locator("dialog.problem-selection-dialog")
        picker.locator('[data-filter="query"]').fill("graph")
        available = picker.locator("[data-selection-available] input")
        available.first.click()
        before = available.evaluate_all("(es)=>es.map(e=>e.value)")
        chosen = picker.locator("[data-selection-chosen] input").evaluate_all("(es)=>es.map(e=>e.value)")
        picker.locator("[data-selection-shuffle]").click()
        after = available.evaluate_all("(es)=>es.map(e=>e.value)")
        assert before != after and sorted(before) == sorted(after)
        assert picker.locator("[data-selection-chosen] input").evaluate_all("(es)=>es.map(e=>e.value)") == chosen
        for _ in range(14):
            available.first.click()
        picker.locator("[data-selection-apply]").click()
        expect(editor.locator("input[type=number]")).to_have_count(15)
        expect(editor.locator("input[type=number]").first).to_have_value("100")
        editor.locator("input[type=number]").first.fill("250")
        editor.get_by_role("button", name="Хадгалах", exact=True).click()
        expect(board.get_by_role("heading", name="Daily 15")).to_be_visible()
        expect(board.locator("thead .practice-task")).to_have_count(15)
        first_header = board.locator("thead .practice-task").first
        heading = first_header.locator(".practice-task-heading")
        task_title = "Problem 1 with a long heading for the standings"
        expect(heading).to_have_attribute("title", task_title)
        expect(heading).to_have_accessible_name("A · " + task_title)
        expect(first_header.locator(".practice-task-letter")).to_have_text("A")
        expect(first_header.locator(".practice-task-name")).to_have_text(task_title)
        expect(first_header.locator("small")).to_have_text("250")
        assert heading.locator(".practice-task-name").evaluate(
            "e=>e.scrollWidth>e.clientWidth&&getComputedStyle(e).textOverflow==='ellipsis'")
        board.locator(".practice-score-scroll").focus()
        page.keyboard.press("Tab")
        expect(heading).to_be_focused()
        expect(first_header.locator(".practice-task-tip")).to_be_visible()
        expect(first_header.locator(".practice-task-tip")).to_have_text(task_title)
        heading.press("Enter")
        assert page.evaluate("window.openedProblem") == "p1"
        student=board.get_by_role("row").filter(has_text="Student")
        student.locator(".practice-cell-button").nth(0).click()
        score=page.locator("dialog.practice-dialog[open]")
        score.locator("input").fill("173.25")
        score.get_by_role("button", name="Оноо хадгалах").click()
        expect(student.locator(".practice-total")).to_have_text("173.25")
        student.locator(".practice-cell-button").nth(1).click()
        score.get_by_role("button", name="Бодсон · 100").click()
        expect(student.locator(".practice-total")).to_have_text("273.25")
        student.locator(".practice-cell-button").nth(0).click()
        score.get_by_role("button", name="Бодсон · 250").click()
        expect(student.locator(".practice-total")).to_have_text("350")
        board.get_by_role("button", name="+ Шинэ сан", exact=True).click()
        editor.get_by_role("textbox", name="Сангийн нэр").fill("Next day")
        editor.locator("input[type=date]").fill("2026-12-12")
        editor.get_by_role("button", name="Бодлогууд сонгох", exact=True).click()
        available.first.click()
        picker.locator("[data-selection-apply]").click()
        editor.get_by_role("button", name="Хадгалах", exact=True).click()
        expect(board.get_by_role("heading", name="Next day")).to_be_visible()
        expect(student.locator(".practice-total")).to_have_text("0")
        board.locator("select").select_option(label=board.locator("option").filter(has_text="Daily 15").text_content())
        expect(student.locator(".practice-total")).to_have_text("350")
        page.set_viewport_size({"width": 390, "height": 860})
        assert page.evaluate("document.documentElement.scrollWidth===document.documentElement.clientWidth")
        assert board.locator(".practice-score-scroll").evaluate("e=>e.scrollWidth>e.clientWidth")
        page.locator("#group-notes-tab").click()
        expect(page.locator("#group-notes-view")).to_be_visible()
        expect(page.locator("#group-reports")).to_contain_text("Pinned note")
        expect(page.locator("#group-reports")).to_contain_text("Problem 1")
        expect(page.locator("#group-day-summary")).to_contain_text("2 группийн сангаас нэмэгдсэн")
        page.locator("#group-own-report").click()
        expect(page.locator("#group-report-problems")).to_have_value("Problem 18 — "+base+"/#problem/p18")
        page.locator('[data-group-close="group-report-editor"]').click()
        page.evaluate("actor='pupil';groupsUI.accountChanged()")
        page.locator("#group-practice-tab").click()
        expect(board.get_by_role("button", name="+ Шинэ сан", exact=True)).to_be_hidden()
        expect(board.get_by_role("row").filter(has_text="Coach").locator(".practice-cell-button")).to_have_count(0)
        page.evaluate("actor='outsider';groupsUI.accountChanged()")
        expect(page.locator("#group-practice-tab")).to_be_hidden()
        expect(board).to_be_hidden()
        assert not errors, errors
        print("PASS: daily sets, 15 columns, shuffle preserves selections, 100/250/partial, day isolation, coach/member/guest views, mobile overflow, daily notes")
finally:
    server.shutdown()
