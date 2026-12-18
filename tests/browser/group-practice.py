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
 const books=new Map(),people=[{id:'coach',name:'Coach',username:'coach'},{id:'pupil',name:'Example Student',username:'student'}];
 const known=new Map(catalog.map(p=>[p.id,p]));window.actor='coach';window.stored=books;window.sent=[];
 const requests=new Map(), newMembers=new Set(); window.copied='';window.catalogSolves=new Map();const sharedScores=window.sharedScores=new Map();
 const scoresFor=id=>sharedScores.get(id)||{};
 const pointsFor=id=>Object.fromEntries(Object.entries(scoresFor(id)).map(([k,v])=>[k,v.score]));
 Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async value=>{window.copied=value;}}});
 const client={from(table){const q={select(){return q},eq(k,v){return q},gte(k,v){return q},lt(k,v){return q},order(){return q},limit(){return {data:[{problem_id:'p18',status:'solved',first_solved_at:new Date().toISOString()}]}}};return q;},async rpc(name,args={}){
  sent.push([name,JSON.parse(JSON.stringify(args))]);
  if(name==='get_profile_id')return {data:people.find(m=>m.id===args.p_username)?.id||null};
  if(name==='get_learning_profile'){
   const member=people.find(m=>m.id===args.p_user_id);
   return {data:member?{profile:{user_id:member.id,full_name:member.name,username:member.username},progress:[],plan:{}}:null};
  }
  if(name==='study_group_directory')return {data:[{link_slug:'test-group',name:'Test group',visibility:'private'}]};
  if(name==='study_list_groups')return {data:{groups:[]}};
  if(name==='study_resolve_link'){
   const allow=actor==='coach'||actor==='pupil'||newMembers.has(actor);
   const set=allow&&[...books.values()].find(x=>[x.set.id,x.set.link_slug].includes(args.p_set_key));
   return {data:[gid,'test-group'].includes(args.p_group_key)?{group_id:gid,set_id:set?.set?.id||null}:null};
  }
  if(name==='study_group_detail'){
   const allow=actor==='coach'||actor==='pupil'||newMembers.has(actor);
   if(!allow)return {error:{code:'42501'}};
   return {data:{group:{id:gid,link_slug:'test-group',name:'Test group',visibility:'private',description:''},is_member:allow,can_manage:actor==='coach',members:[...people,...[...newMembers].map(id=>({id,username:id}))].map(m=>({user_id:m.id,username:m.username,role:m.id==='coach'?'admin':'member'}))}};
  }
  if(name==='study_join_state')return {data:requests.get(actor)||'available'};
  if(name==='study_request_join'){requests.set(actor,'pending');return {data:'pending'};}
  if(name==='study_join_queue')return {data:[...requests].filter(([,state])=>state==='pending').map(([id])=>({user_id:id,username:id}))};
  if(name==='study_review_join'){if(args.p_accept)newMembers.add(args.p_user_id);requests.delete(args.p_user_id);return {data:null};}
  if(name==='study_report_data')return {data:people.map(m=>({user_id:m.id,full_name:m.id==='pupil'?'Outdated display name':m.name,first_name:m.id==='pupil'?'Student':undefined,last_name:m.id==='pupil'?'Example':undefined,username:m.username,has_report:m.id==='pupil'&&!window.newStudentReport,is_member:true,can_edit:m.id===actor||m.id==='pupil'&&actor==='coach',report_date:args.p_dates[0],problem_count:m.id==='pupil'&&!window.newStudentReport?19:null,solved_problems:m.id==='pupil'&&!window.newStudentReport?'Pinned note':'',topics:'',notes:'',difficulty:m.id==='pupil'&&!window.newStudentReport?'Manual rating note':''}))};
  if(name==='study_journal_export_stats')return window.failJournalAuto ? {error:{code:'57014'}} : {data:args.p_dates.flatMap(date=>people.filter(m=>!args.p_user_ids||args.p_user_ids.includes(m.id)).map(m=>({report_date:date,user_id:m.id,solved_count:m.id==='coach'?0:date===todayInMongolia()?2:1})))};
  if(name==='study_journal_solved_counts')return window.failJournalAuto ? {error:{code:'57014'}} : {data:[{user_id:'coach',solved_count:0},{user_id:'pupil',solved_count:args.p_date===todayInMongolia()?2:1}]};
  if(name==='study_journal_editor_defaults'){
   if(window.deferJournalDefaults)await new Promise(resolve=>window.finishJournalDefaults=resolve);
   return {data:args.p_user_id==='pupil'
    ?{solved_count:2,rated_count:1,min_rating:1500,max_rating:1500,has_estimates:true}
    :{solved_count:0,rated_count:0,min_rating:null,max_rating:null,has_estimates:false}};
  }
  if(name==='study_daily_partial_reports')return {data:args.p_dates.includes(todayInMongolia())?[{day:todayInMongolia(),user_id:'pupil',problem_id:'p18',title:'Problem 18',partial_score:42.5}]:[]};
  if(name==='study_practice_reports'){
   return {data:args.p_dates.includes(todayInMongolia())?[...books.values()].flatMap(b=>b.members.flatMap(m=>b.tasks.filter(t=>m.scores[t.id]>=t.max_score).map(t=>({day:todayInMongolia(),user_id:m.id,problem_id:t.id,title:t.title})) )):[]};
  }
  if(name==='study_practice_list')return {data:[...books.values()].map(x=>{
   const tasks=x.tasks||[],myPoints=pointsFor(actor);
   return {...x.set,task_count:tasks.length,my_solved_count:tasks.filter(t=>myPoints[t.id]>=t.max_score||catalogSolves.get(actor)?.has(t.id)).length};
  }).sort((a,b)=>b.practice_date.localeCompare(a.practice_date)).slice(args.p_offset,args.p_offset+31)};
  if(name==='study_practice_read'){
   const book=books.get(args.p_set_id);return {data:{...book,tasks:book.tasks.map(t=>({...t,my_catalog_solved:catalogSolves.get(actor)?.has(t.id)||false})),
     members:book.members.map(m=>({...m,scores:pointsFor(m.id),score_maxima:Object.fromEntries(Object.entries(scoresFor(m.id)).map(([k,v])=>[k,v.max]))}))}};
  }
  if(name==='study_practice_save'){
   const id=args.p_set_id??'00000000-0000-4000-8000-'+String(100+books.size).padStart(12,'0'),old=books.get(id);
   books.set(id,{set:{id,group_id:gid,link_slug:old?.set.link_slug||args.p_title.toLowerCase().replace(/ +/g,'-'),title:args.p_title,practice_date:args.p_date,revision:old?old.set.revision+1:1},tasks:args.p_tasks.map(t=>({...t,...{title:known.get(t.id).title,number:known.get(t.id).number}})),members:old?.members??people.map(m=>({...m,scores:{}}))});
   return {data:id};
  }
  if(name==='study_practice_record'){
   if(args.p_user_id!==actor&&actor!=='coach')return {error:{message:'GROUP_PRACTICE_ACCESS'}};
   const points=books.get(args.p_set_id).members.find(m=>m.id===args.p_user_id).scores;
   const owner=args.p_user_id,k=args.p_problem_id,score=args.p_score,account=scoresFor(owner);
   if(score===null){delete points[k];delete account[k];}else{
     points[k]=score;account[k]={score,max:100};
   }
   sharedScores.set(owner,account);
   return {data:null};
  }
  throw Error(name);
 }};
 window.groupsUI=setupGroups({client:()=>client,user:()=>actor?{id:actor}:null,problems:()=>catalog,progress:()=>({}),openProblem:p=>{window.openedProblem=p.id;history.pushState(null,'','/problem/task-914/');window.dispatchEvent(new HashChangeEvent('hashchange'));},openAccount:()=>{}});
 window.initLearningProfile=async ()=>{
  const {setupLearning}=await import('/learning.js');
  return setupLearning({client:()=>client,user:()=>actor?{id:actor}:null,profile:()=>null,
   problems:()=>catalog,progress:()=>({}),learningStore:{accountChanged:async()=>{},get:()=>({}),dates:()=>({}),all:()=>[]}});
 };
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
            elif "/app.js?" in url:
                r.fulfill(status=200, content_type="text/javascript", body="")
            else:
                r.continue_()
        page.route("**/*", route)
        page.goto(base + "/#groups/" + GID, wait_until="domcontentloaded")
        page.evaluate(fixture, GID)
        icons = page.locator(".group-header-actions button.group-header-icon")
        expect(icons).to_have_count(6)
        expect(page.locator("#group-list-heading")).to_be_hidden()
        expect(page.locator("#group-privacy")).to_have_count(0)
        expect(page.get_by_role("heading", name="Test group", exact=True)).to_be_visible()
        # Underlined group tabs do not pick up the shared primary-button hover fill.
        journal, sets = (page.locator(f"#group-{tab}-tab") for tab in ("notes","practice"))
        original_theme = page.locator("html").get_attribute("data-theme")
        for theme in ("dark", "light"):
            page.locator("html").evaluate("(el, theme) => el.dataset.theme = theme", theme)
            for active, inactive in ((journal, sets), (sets, journal)):
                expect(active).to_have_attribute("aria-pressed", "true")
                for tab in (active, inactive):
                    tab.hover()
                    expect(tab).to_have_css("background-color", "rgba(0, 0, 0, 0)")
                active_style = active.evaluate("el => { const s = getComputedStyle(el); return [s.color,s.borderBottomColor]; }")
                assert active_style[0] == active_style[1]
                expect(inactive).to_have_css("border-bottom-color", "rgba(0, 0, 0, 0)")
                inactive.click()
        page.locator("html").evaluate("(el, theme) => theme == null ? el.removeAttribute('data-theme') : el.dataset.theme = theme", original_theme)
        back_to_groups=page.locator(".group-header-actions").get_by_role("link",name="Группүүд",exact=True)
        expect(back_to_groups).to_be_visible()
        expect(back_to_groups.locator("svg")).to_have_count(1)
        # The public preview also has a .group-detail-heading, hidden for members.
        member_heading = page.locator("#group-detail-view .group-detail-heading")
        expect(member_heading).to_be_visible()
        heading_gap = """heading => {
            const top = document.querySelector('.top'), nav = document.querySelector('.site-nav');
            const headerBottom = Math.max(top.getBoundingClientRect().bottom,
                getComputedStyle(nav).position === 'fixed' ? 0 : nav.getBoundingClientRect().bottom);
            return heading.getBoundingClientRect().top - headerBottom;
        }"""
        print(f"Group heading gap, desktop: {member_heading.evaluate(heading_gap):.1f}px")
        assert page.locator('#group-message').evaluate('e=>e.getBoundingClientRect().height') == 0
        assert 0 <= member_heading.evaluate(heading_gap) <= 32
        page.set_viewport_size({"width":390, "height":860})
        print(f"Group heading gap, mobile: {member_heading.evaluate(heading_gap):.1f}px")
        assert 0 <= member_heading.evaluate(heading_gap) <= 40
        calendar_toolbar=page.locator("#group-notes-view .group-day-bar")
        export_button=calendar_toolbar.get_by_role("button",name="Тайлан татах",exact=True)
        header_tools=page.locator("#group-header-tools")
        more=page.locator("#group-header-more")
        expect(header_tools).not_to_be_visible()
        more.click()
        expect(header_tools).to_be_visible()
        page.keyboard.press("Escape")
        expect(header_tools).not_to_be_visible()
        expect(more).to_be_focused()
        expect(page.locator(".group-journal-header")).to_have_count(0)
        for width in (320,360,390,496,768,1024,1440):
            page.set_viewport_size({"width":width,"height":900})
            assert page.evaluate("document.documentElement.scrollWidth===innerWidth")
            day=calendar_toolbar.locator(".group-calendar-trigger").bounding_box()
            export=export_button.bounding_box()
            assert abs(day["y"]-export["y"]) < 3, (width,day,export)
            assert day["x"]+day["width"] < export["x"]
            if os.getenv("JOURNAL_SHOTS"):
                page.locator("html").evaluate("el => el.dataset.theme='light'")
                page.evaluate("document.activeElement.blur()")
                page.screenshot(path=str(Path(os.environ["JOURNAL_SHOTS"])/f"journal-{width}.png"))
        current_date=page.locator("#group-day").input_value()
        export_button.click()
        expect(page.locator("#group-export-dialog")).to_be_visible()
        expect(page.locator("#group-export-date")).to_have_value(current_date)
        page.keyboard.press("Escape")
        expect(export_button).to_be_focused()
        page.set_viewport_size({"width":1440, "height":950})
        for icon, name in zip(icons.all(), ["Группийн линк хуулах", "Нэгдэх хүсэлтүүд", "Гишүүд", "Гишүүн урих", "Групп засах", "Тайлан татах"]):
            expect(icon).to_be_visible()
            expect(icon).to_have_accessible_name(name)
            expect(icon).to_have_attribute("title", name)
            expect(icon.locator("svg")).to_have_count(1)
            assert icon.inner_text() == ""
        page.get_by_role("button", name="Гишүүд", exact=True).click()
        expect(page.locator("#group-members-dialog")).to_be_visible()
        page.locator('[data-group-close="group-members-dialog"]').click()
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
        expect(editor.locator("input[type=number]:not(.group-calendar-year)")).to_have_count(0)
        expect(editor.locator(".practice-edit-tasks li")).to_have_count(15)
        editor.get_by_role("button", name="Хадгалах", exact=True).click()
        expect(board.get_by_role("heading", name="Daily 15")).to_be_visible()
        for name in ["← Бүх сан", "Чансаа", "Сангийн линк хуулах", "Шинэчлэх", "Санг засах"]:
            icon=board.locator(".practice-toolbar").get_by_role("button",name=name,exact=True)
            expect(icon).to_be_visible()
            expect(icon).to_have_attribute("title",name)
            expect(icon.locator("svg")).to_have_count(1)
            assert icon.inner_text() == ""
        tasks = board.locator(".practice-assignment-list")
        expect(tasks.locator("li")).to_have_count(15)
        expect(board.locator(".practice-standing")).to_have_count(0)
        task = tasks.locator("li").first
        expect(task.get_by_role("link")).to_have_text("Problem 1 with a long heading for the standings")
        task.get_by_role("button").click()
        assert page.locator('.practice-assignment-row > button').first.evaluate("e=>getComputedStyle(e).borderTopWidth==='0px'&&getComputedStyle(e).backgroundColor==='rgba(0, 0, 0, 0)'")
        assert page.locator('.practice-heading-actions .practice-toolbar > .practice-action-icon:visible').evaluate_all("els=>els.filter(e=>!e.classList.contains('group-practice-reload')).length===4&&els.every(e=>getComputedStyle(e).borderTopWidth==='0px')")
        score = page.locator("dialog.practice-dialog[open]")
        score.locator("input").fill("25")
        score.get_by_role("button", name="Оноо хадгалах").click()
        expect(task.get_by_role("button")).to_have_text("25 / 100")
        board.get_by_role("button", name="Чансаа", exact=True).click()
        expect(tasks).to_have_count(0)
        expect(board.locator("thead .practice-task")).to_have_count(15)
        first_header = board.locator("thead .practice-task").first
        heading = first_header.locator(".practice-task-heading")
        task_title = "Problem 1 with a long heading for the standings"
        expect(heading).to_have_attribute("title", task_title)
        expect(heading).to_have_accessible_name("A · " + task_title)
        expect(first_header.locator(".practice-task-letter")).to_have_text("A")
        expect(first_header.locator(".practice-task-name")).to_have_text(task_title)
        expect(first_header.locator("small")).to_have_text("100")
        assert heading.locator(".practice-task-name").evaluate(
            "e=>e.scrollWidth>e.clientWidth&&getComputedStyle(e).textOverflow==='ellipsis'")
        board.locator(".practice-score-scroll").focus()
        page.keyboard.press("Tab")
        expect(heading).to_be_focused()
        expect(first_header.locator(".practice-task-tip")).to_be_visible()
        expect(first_header.locator(".practice-task-tip")).to_have_text(task_title)
        heading.press("Enter")
        assert page.evaluate("window.openedProblem") == "p1"
        expect(page).to_have_url(base + "/problem/task-914/")
        expect(board).to_be_hidden()
        original_ranking = base + "/#groups/test-group/problemset/daily-15/ranking"
        page.go_back()
        expect(page).to_have_url(original_ranking)
        expect(board.locator("thead .practice-task")).to_have_count(15)
        page.go_forward()
        expect(page).to_have_url(base + "/problem/task-914/")
        expect(board).to_be_hidden()
        page.go_back()
        expect(page).to_have_url(original_ranking)
        expect(board.locator("thead .practice-task")).to_have_count(15)
        student=board.get_by_role("row").filter(has_text="Student")
        coach=board.get_by_role("row").filter(has_text="Coach")
        expect(student).to_be_visible()
        page.evaluate("initLearningProfile()")
        ranking_profile = student.get_by_role("link", name="Example Student @student", exact=True)
        expect(ranking_profile).to_have_attribute("href", "#profile/pupil")
        ranking_profile.press("Enter")
        expect(page).to_have_url(base + "/#profile/student")
        expect(page.locator("#profile").get_by_role("heading", name="Example Student")).to_be_visible()
        page.go_back()
        expect(page).to_have_url(original_ranking)
        expect(student.locator(".practice-cell-button")).to_have_count(15)
        expect(coach.locator(".practice-cell-button")).to_have_count(15)
        page.evaluate("actor='pupil';groupsUI.accountChanged()")
        expect(board).to_have_attribute("data-practice-view","ranking")
        expect(coach.locator(".practice-cell-button")).to_have_count(0)
        cells=student.locator(".practice-cell-button")
        cells.nth(2).click()
        score=page.locator("dialog.practice-dialog[open]")
        # This set uses the current catalog cap. Legacy over-cap reads are checked below.
        field=score.locator("input")
        expect(field).to_have_attribute("max","100")
        field.fill("173.25")
        score.get_by_role("button", name="Оноо хадгалах").click()
        assert field.evaluate("input=>input.validity.rangeOverflow")
        expect(student.locator(".practice-total")).to_have_text("0")
        field.fill("73.25")
        score.get_by_role("button", name="Оноо хадгалах").click()
        expect(student.locator(".practice-total")).to_have_text("73.25")
        cells.nth(0).click()
        score.get_by_role("button", name="Бодсон · 100").click()
        expect(student.locator(".practice-total")).to_have_text("173.25")
        cells.nth(1).click()
        score.get_by_role("button", name="Бодсон · 100").click()
        expect(student.locator(".practice-total")).to_have_text("273.25")
        cells.nth(0).click()
        score.get_by_role("button", name="Бодсон · 100").click()
        expect(student.locator(".practice-total")).to_have_text("273.25")
        board.get_by_role("button", name="Бодлогууд", exact=True).click()
        expect(tasks).to_be_visible()
        expect(board.locator(".practice-standing")).to_have_count(0)
        board.get_by_role("button", name="← Бүх сан").click()
        first_set = board.get_by_role("link", name="Санг нээх: Daily 15", exact=True)
        expect(first_set).to_be_focused()
        expect(tasks).to_have_count(0)
        page.evaluate("actor='coach';groupsUI.accountChanged()")
        board.get_by_role("button", name="+ Шинэ сан", exact=True).click()
        editor.get_by_role("textbox", name="Сангийн нэр").fill("Next day")
        editor.locator("input[type=date]").fill("2026-12-12")
        editor.get_by_role("button", name="Бодлогууд сонгох", exact=True).click()
        picker.locator('[data-filter="query"]').fill("Problem 18")
        available.first.click()
        picker.locator("[data-selection-apply]").click()
        editor.get_by_role("button", name="Хадгалах", exact=True).click()
        expect(board.get_by_role("heading", name="Next day")).to_be_visible()
        expect(tasks.locator("li")).to_have_count(1)
        board.get_by_role("button", name="Чансаа", exact=True).click()
        expect(student.locator(".practice-total")).to_have_text("0")
        board.get_by_role("button", name="← Бүх сан").click()
        expect(board.locator(".practice-set-list li")).to_have_count(2)
        board.get_by_role("link", name="Чансаа · Daily 15", exact=True).click()
        expect(tasks).to_have_count(0)
        expect(student.locator(".practice-total")).to_have_text("273.25")
        expect(student.locator(".practice-cell-button")).to_have_count(15)
        page.set_viewport_size({"width": 390, "height": 860})
        assert page.evaluate("document.documentElement.scrollWidth===document.documentElement.clientWidth")
        assert board.locator(".practice-score-scroll").evaluate("e=>e.scrollWidth>e.clientWidth")
        page.locator("#group-notes-tab").click()
        expect(page.locator("#group-notes-view")).to_be_visible()
        date=page.locator("#group-day")
        expected_date=date.input_value()
        page.evaluate("document.documentElement.dataset.theme='dark'")
        assert date.evaluate("e=>getComputedStyle(e).backgroundColor") == "rgb(26, 39, 55)"
        assert date.evaluate("e=>getComputedStyle(e).color") == "rgb(240, 245, 248)"
        assert date.evaluate("e=>getComputedStyle(e).colorScheme") == "dark"
        assert date.input_value() == expected_date
        page.evaluate("document.documentElement.dataset.theme='light'")
        assert date.evaluate("e=>getComputedStyle(e).backgroundColor") == "rgb(230, 232, 235)"
        assert date.evaluate("e=>getComputedStyle(e).color") == "rgb(23, 34, 52)"
        assert date.evaluate("e=>getComputedStyle(e).colorScheme") == "light"
        assert date.input_value() == expected_date

        expect(page.locator("#group-reports")).to_contain_text("Pinned note")
        expect(page.locator("#group-reports")).to_contain_text("Problem 18 — 42.5/100")
        solved_fields=page.locator("#group-reports .group-report-field").filter(has_text="Бодсон бодлогууд")
        for field in solved_fields.all():
            expect(field).not_to_contain_text("42.5/100")
        report_url=page.url
        report_profile=page.locator("#group-reports").get_by_role("link",name="Example Student @student",exact=True)
        expect(report_profile).to_have_attribute("href","#profile/pupil")
        report_profile.locator(".group-profile-username").click()
        expect(page).to_have_url(base + "/#profile/student")
        expect(page.locator("#profile").get_by_role("heading", name="Example Student")).to_be_visible()
        page.go_back()
        expect(page).to_have_url(report_url)
        expect(page.locator("#group-reports")).to_contain_text("Problem 1")
        expect(page.locator("#group-day-summary")).to_contain_text("2 группийн сангаас нэмэгдсэн")
        pupil_count=page.locator(".group-journal-card").filter(has_text="@student").locator(".group-journal-number")
        coach_count=page.locator(".group-journal-card").filter(has_text="@coach").locator(".group-journal-number")
        expect(pupil_count).to_have_text("2")
        expect(coach_count).to_have_text("0")
        page.locator("#group-prev-day").click()
        expect(pupil_count).to_have_text("1")
        page.evaluate("window.failJournalAuto=true")
        page.locator("#group-notes-view .group-calendar-trigger").click()
        page.locator("#group-notes-view .group-calendar-today").click()
        expect(pupil_count).to_have_text("19")
        expect(coach_count).to_have_text("—")
        page.evaluate("window.failJournalAuto=false")
        page.locator("#group-notes-view .group-calendar-trigger").click()
        page.locator("#group-notes-view .group-calendar-today").click()
        expect(pupil_count).to_have_text("2")
        # A saved note stays manual. New drafts use the same group-authorized day counts
        # and never overwrite fields the editor touches while the suggestion is loading.
        pupil=page.locator(".group-journal-card").filter(has_text="@student")
        pupil.get_by_role("button",name="Засах: Example Student").click()
        count_input=page.locator("#group-report-count")
        difficulty_input=page.locator("#group-report-difficulty")
        expect(count_input).to_have_value("19")
        expect(difficulty_input).to_have_value("Manual rating note")
        page.keyboard.press("Escape")
        page.evaluate("window.newStudentReport=true")
        calendar=page.locator("#group-notes-view .group-calendar-trigger")
        calendar.click()
        page.locator("#group-notes-view .group-calendar-today").click()
        edit_new=pupil.get_by_role("button",name="Бөглөх: Example Student")
        edit_new.click()
        expect(count_input).to_have_value("2")
        expect(difficulty_input).to_have_value("≈ 1500 · 1/2 үнэлгээтэй")
        page.keyboard.press("Escape")
        page.evaluate("window.deferJournalDefaults=true")
        edit_new.click()
        page.wait_for_function("typeof window.finishJournalDefaults==='function'")
        count_input.fill("0")
        difficulty_input.fill("My own estimate")
        page.evaluate("()=>new Promise(resolve=>{window.finishJournalDefaults();window.deferJournalDefaults=false;requestAnimationFrame(()=>requestAnimationFrame(resolve));})")
        expect(count_input).to_have_value("0")
        expect(difficulty_input).to_have_value("My own estimate")
        page.keyboard.press("Escape")
        assert page.evaluate("!sent.some(([method])=>method==='study_save_report')")
        page.evaluate("window.newStudentReport=false")
        calendar=page.locator("#group-notes-view .group-calendar-trigger")
        calendar.click()
        pop=page.locator("#group-notes-view .group-calendar-popup")
        expect(pop).to_be_visible()
        expect(pop.locator("[aria-current=date]")).to_have_count(1)
        page.keyboard.press("Escape")
        expect(pop).not_to_be_visible()
        expect(calendar).to_be_focused()
        page.locator("#group-own-report").click()
        expect(page.locator("#group-report-problems")).to_have_value("Problem 18 — "+base+"/#problem/p18")
        page.locator('#group-report-editor .dialog-head [data-group-close="group-report-editor"]').click()
        page.evaluate("actor='pupil';groupsUI.accountChanged()")
        page.locator("#group-practice-tab").click()
        expect(board.get_by_role("button", name="+ Шинэ сан", exact=True)).to_be_hidden()
        board.get_by_role("link", name="Санг нээх: Daily 15", exact=True).click()
        expect(tasks.locator("li").first.get_by_role("button")).to_have_text("100 / 100")
        expect(tasks.locator("li").nth(2).get_by_role("button")).to_have_text("73.25 / 100")
        board.get_by_role("button", name="Чансаа", exact=True).click()
        expect(board.get_by_role("row").filter(has_text="Coach")).to_be_visible()
        expect(board.get_by_role("row").filter(has_text="Coach").locator(".practice-cell-button")).to_have_count(0)
        page.evaluate("()=>{for(let i=1;i<=35;i++){const id='old'+i;stored.set(id,{set:{id,title:id,practice_date:'2025-01-'+String(i%28+1).padStart(2,'0')}});}}")
        board.get_by_role("button", name="← Бүх сан").click()
        expect(board.locator(".practice-set-list li")).to_have_count(30)
        board.get_by_role("button", name="Хуучин өдрүүд").click()
        expect(board.locator(".practice-set-list li")).to_have_count(7)
        board.get_by_role("button", name="Шинэ өдрүүд").click()
        expect(board.locator(".practice-set-list li")).to_have_count(30)
        page.evaluate("()=>{const task=[...stored.values()].find(x=>x.set.title==='Next day').tasks[0];catalogSolves.set(actor,new Set([task.id]));sharedScores.get(actor)[task.id]={score:250,max:250};}")
        board.locator(".practice-toolbar").get_by_role("button",name="Шинэчлэх",exact=True).click()
        next_row=board.locator(".practice-set-row").filter(has_text="Next day")
        expect(next_row).to_have_attribute("data-complete","true")
        expect(next_row.get_by_role("progressbar")).to_have_accessible_name("1 бодлогоос 1 бодсон")
        assert next_row.evaluate("e=>getComputedStyle(e).backgroundColor") != "rgba(0, 0, 0, 0)"
        daily_row=board.locator(".practice-set-row").filter(has_text="Daily 15")
        expect(daily_row.get_by_role("progressbar")).to_have_accessible_name(
            "15 бодлогоос 2 бодсон")
        permalink=board.get_by_role("link", name="Санг нээх: Next day", exact=True).get_attribute("href")
        assert permalink == base + "/#groups/test-group/problemset/next-day"
        page.get_by_role("link", name="Санг нээх: Next day", exact=True).click()
        expect(page).to_have_url(permalink)
        expect(tasks.locator("li")).to_have_count(1)
        expect(tasks.locator("li .practice-task-solved")).to_have_text("✓ Бодсон")
        expect(tasks.locator("li").get_by_role("button")).to_have_text("250 / 100")
        board.get_by_role("button",name="Чансаа",exact=True).click()
        expect(student.locator(".practice-total")).to_have_text("250")
        board.get_by_role("button",name="Бодлогууд",exact=True).click()
        old_set=page.evaluate("[...stored.values()].find(x=>x.set.title==='Next day').set.id")
        page.goto(base + "/#groups/" + GID + "/sets/" + old_set)
        expect(page).to_have_url(permalink)
        expect(tasks.locator("li")).to_have_count(1)
        page.get_by_role("button",name="Сангийн линк хуулах").click()
        assert page.evaluate("copied")==permalink
        page.get_by_role("button",name="Группийн линк хуулах").click()
        assert page.evaluate("copied")==base+"/#groups/test-group"
        page.evaluate("actor=null;groupsUI.accountChanged()")
        # A deep link shows the join gate. The directory has its own login control.
        expect(page.locator("#group-join-login")).to_be_visible()
        expect(page.locator("#group-join-login")).to_have_accessible_name("Нэвтрэх")
        expect(board).to_be_hidden()
        page.locator("#group-join-back").click()
        expect(page.locator("#group-login")).to_be_visible()
        page.go_back()
        expect(page).to_have_url(permalink)
        expect(page.locator("#group-join-login")).to_be_visible()
        expect(board).to_be_hidden()
        page.evaluate("actor='outsider';groupsUI.accountChanged()")
        expect(page.locator("#group-join-view")).to_be_visible()
        expect(board).to_be_hidden()
        expect(page.locator("#group-detail-view")).to_be_hidden()
        page.get_by_role("button",name="Нэгдэх хүсэлт илгээх",exact=True).click()
        expect(page.locator("#group-join-status")).to_contain_text("Хүсэлт илгээгдсэн")
        page.evaluate("actor='coach';groupsUI.accountChanged()")
        page.get_by_role("button",name="Нэгдэх хүсэлтүүд",exact=True).click()
        expect(page.locator("#group-join-queue")).to_contain_text("@outsider")
        page.get_by_role("button",name="Зөвшөөрөх",exact=True).click()
        expect(page.locator("#group-join-queue-message")).to_have_text("Хүлээгдэж буй хүсэлт алга.")
        page.evaluate("actor='outsider';groupsUI.accountChanged()")
        expect(tasks.locator("li")).to_have_count(1)
        expect(page.locator("#group-join-view")).to_be_hidden()
        expect(page.get_by_role("button",name="Нэгдэх хүсэлтүүд",exact=True)).to_be_hidden()
        back_to_groups.click()
        expect(page.locator("#group-list-heading")).to_be_visible()
        expect(page.locator("#group-create")).to_be_visible()
        expect(page.locator("#group-detail-view")).to_be_hidden()
        assert not errors, errors
        print("PASS: paginated set list; assignment and ranking routes; members edit their own scores while group admins can also grade members; 15 columns, shuffle preserves selections, 100/250/partial, day isolation, coach/member/guest views, mobile overflow, daily notes")
finally:
    server.shutdown()
