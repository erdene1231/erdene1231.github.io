"""Personal catalog score controls with isolated synthetic account transport."""
import functools, http.server, json, os, threading
from pathlib import Path
from playwright.sync_api import sync_playwright,expect

ROOT=Path(__file__).resolve().parents[2]
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*_):pass
srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=ROOT))
threading.Thread(target=srv.serve_forever,daemon=True).start()
base=f'http://127.0.0.1:{srv.server_port}'
try:
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'),args=['--no-sandbox','--disable-dev-shm-usage'])
        p=browser.new_page(viewport={'width':1330,'height':798},color_scheme='light');errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
        p.add_init_script("""
        window.actor='00000000-0000-4000-8000-000000000001';
        window.personal=JSON.parse(localStorage.getItem('fixture:score')||'null')||{a:{status:'trying',notes:'Existing note',score:null},'task-728':{status:'solved',notes:'Old solve',score:350,max_score:100}};
        window.scoreWrites=[];
        const gid='00000000-0000-4000-8000-000000000010',sid='00000000-0000-4000-8000-000000000011';
        const set={id:sid,title:'Raw scores',practice_date:'2026-12-11',revision:1};
        window.clientFixture={
          auth:{onAuthStateChange(){},getSession:async()=>({data:{session:{user:{id:actor,email:'a@example.invalid'}}}})},
          from(table){return {select(columns){const filters={};const q={eq(k,v){filters[k]=v;return q;},order(){return q;},range(){return q;},maybeSingle:async()=>({data:table==='progress'&&filters.user_id===actor?personal[filters.problem_id]:null}),then(ok,bad){return Promise.resolve({data:table==='progress'&&filters.user_id===actor?Object.entries(personal).map(([problem_id,v])=>({problem_id,...v})):[],error:null}).then(ok,bad);}};return q;}};},
          async rpc(name,args){
           if(name==='get_catalog'){
            const problems=[['a','Alpine'],['task-728','Mag']].map(([id,title],i)=>({id,number:i+1,title,source:'CSES',ref:id,url:'https://example.invalid/'+id,rating:1200,ratingKind:'estimated',priority:false,level:'Practice',tags:['graph'],hints:[],hintsEn:[]}));
            return {data:{problems,knownIds:['a','task-728']},error:null};
           }
           if(name==='study_group_detail')return {data:{group:{id:gid,name:'Class',visibility:'private'},is_member:true,can_manage:true,members:[{user_id:actor,role:'admin'}]}};
           if(name==='study_practice_list')return {data:[set]};
           if(name==='study_practice_read')return {data:{set,tasks:[{id:'a',number:1,title:'Alpine',max_score:100}],members:[{id:actor,name:'Reader',scores:personal.a.score==null?{}:{a:personal.a.score},score_maxima:personal.a.max_score?{a:personal.a.max_score}:{}}]}};
           if(name==='study_practice_record'){
             if(args.p_user_id!==actor)throw Error('owner mismatch');
             const max=100;
             personal[args.p_problem_id]={...personal[args.p_problem_id],score:args.p_score,max_score:max,status:args.p_score>=max?'solved':'trying'};
             localStorage.setItem('fixture:score',JSON.stringify(personal));
             return {data:null,error:null};
           }
           if(name==='save_scored_progress'){
            for(const row of args.p_rows){
              if(row.user_id!==actor)throw Error('owner mismatch');
              scoreWrites.push(row);personal[row.problem_id]={status:row.status,notes:row.notes,score:row.score,max_score:row.max_score};
            }
            localStorage.setItem('fixture:score',JSON.stringify(personal));return {data:null,error:null};
           }
           return {data:name==='is_admin'?false:name==='study_list_groups'?{groups:[]}:[],error:null};
          }
        };
        """)
        def transport(r):
            if r.request.url.startswith(base):
                r.continue_()
            elif 'supabase-js' in r.request.url:
                r.fulfill(status=200,content_type='text/javascript',headers={'access-control-allow-origin':'*'},body='export const createClient=()=>window.clientFixture')
            else:r.abort()
        p.route('**/*',transport)
        p.goto(base+'/#library',wait_until='domcontentloaded')
        alpine=p.locator('.catalog-score[data-problem-id=a]');backpack=p.locator('.catalog-score[data-problem-id=task-728]')
        expect(alpine).to_have_text('—/100');expect(backpack).to_have_text('120/120')
        expect(p.locator('#notice')).to_have_text('')
        expect(p.locator('#library > .section-head')).to_have_count(0)
        expect(p.locator('#catalog-filter-panel')).to_be_visible()
        assert p.locator('#notice').evaluate('e=>e.getBoundingClientRect().height') == 0
        score=p.locator('#progress-score-input');dialog=p.locator('#progress-score-dialog')
        def record(locator,value):
            locator.click();expect(dialog).to_be_visible();score.fill(value);p.locator('#progress-score-editor-save').click();expect(dialog).not_to_be_visible()
        record(backpack,'115');expect(backpack).to_have_text('115/120')
        p.wait_for_function("scoreWrites.some(r=>r.problem_id==='task-728'&&r.score===115&&r.max_score===120&&r.status==='trying')")
        record(alpine,'49.75');expect(alpine).to_have_text('49.75/100')
        p.wait_for_function("scoreWrites.some(r=>r.problem_id==='a'&&r.score===49.75&&r.status==='trying'&&r.notes==='Existing note')")
        detail=p.locator('#problem-score')
        drawer=p.locator('.problem-page-header .mobile-problem-drawer-toggle')
        progress=p.locator('#problem-progress-card')
        jump=p.locator('.phone-problem-progress')
        close=p.locator('.mobile-problem-drawer-close')
        save=p.locator('#problem-score-save');clear=p.locator('#problem-score-clear')
        def check_progress(problem_id,maximum,value,mobile):
            p.locator(f'a.open[data-problem-id="{problem_id}"]').click()
            if mobile:
                expect(drawer).to_have_attribute('aria-expanded','false')
                jump.click()
                expect(drawer).to_have_attribute('aria-expanded','true')
                expect(progress).to_be_focused()
                expect(close).to_be_in_viewport(ratio=1)
            else:
                expect(drawer).to_be_hidden()
            status=p.locator('#problem-status')
            expect(status).to_have_value('trying')
            expect(detail).to_have_value(value)
            expect(detail).to_have_attribute('max',str(maximum))
            expect(progress.locator('.problem-score-row #problem-score-limit')).to_have_text(f'/ {maximum}')
            expect(save).to_have_accessible_name('Оноо хадгалах')
            expect(clear).to_have_accessible_name('Арилгах')
            for control,icon in [(save,'check'),(clear,'x')]:
                expect(control.locator(f'svg[data-icon="{icon}"]')).to_have_attribute('aria-hidden','true')
                expect(control).to_be_enabled()
                expect(control).to_be_in_viewport(ratio=1)
                assert control.bounding_box()['height']>=44
            row=progress.locator('.problem-score-row').bounding_box()
            assert abs(row['width']-status.bounding_box()['width'])<=1
            assert abs(save.bounding_box()['y']-clear.bounding_box()['y'])<=1
            assert progress.evaluate('e=>e.scrollWidth===e.clientWidth')
            assert p.evaluate('document.documentElement.scrollWidth===document.documentElement.clientWidth')
            if mobile:
                close.click()
                expect(drawer).to_be_focused()
            p.go_back()
            expect(p.locator('#library')).to_be_visible()

        for theme in ('light','dark'):
            if theme=='dark':p.locator('#theme-toggle').click()
            expect(p.locator('html')).to_have_attribute('data-theme',theme)
            for width,height in [(1330,798),(390,844),(568,320)]:
                p.set_viewport_size({'width':width,'height':height})
                check_progress('a',100,'49.75',width<700)
                check_progress('task-728',120,'115',width<700)
                print(f'PASS {width}×{height} {theme} My progress, 100 and 120 point limits')
        p.set_viewport_size({'width':1330,'height':798})
        p.locator('#theme-toggle').click()
        expect(p.locator('html')).to_have_attribute('data-theme','light')
        p.locator('#problem-density').select_option('compact');expect(alpine).to_have_text('49.75/100')
        p.locator('#problem-density').select_option('minimalist');expect(alpine).to_have_text('49.75/100')
        record(alpine,'100');expect(alpine).to_have_text('100/100')
        p.wait_for_function("scoreWrites.some(r=>r.problem_id==='a'&&r.score===100&&r.status==='solved'&&r.record_activity===true)")
        p.locator('a.open[data-problem-id=a]').click()
        expect(p.locator('#detail-title')).to_have_text('Alpine')
        expect(p.locator('.problem-page-header button')).to_have_count(1)
        expect(drawer).to_be_hidden();expect(progress).to_be_visible()
        expect(p.locator('.site-nav [data-route=library]')).to_have_attribute('aria-current','page')
        p.go_back()
        expect(p.locator('#library')).to_be_visible()
        expect(p.locator('#problem-density')).to_have_value('minimalist')
        p.go_forward()
        expect(p.locator('#detail-title')).to_have_text('Alpine')
        expect(detail).to_have_value('100');expect(p.locator('#problem-score-limit')).to_have_text('/ 100')
        expect(p.locator('#notes')).to_have_value('Existing note')
        p.locator('#problem-status').select_option('trying');expect(detail).to_have_value('')
        detail.fill('0');detail.press('Enter');expect(detail).to_have_value('0')
        expect(dialog).not_to_be_visible()
        p.wait_for_function("personal.a.status==='trying'&&personal.a.score===0")
        p.reload(wait_until='domcontentloaded')
        expect(detail).to_have_value('0');expect(p.locator('#notes')).to_have_value('Existing note')
        p.locator('#problem-score-clear').click()
        expect(detail).to_have_value('');expect(detail).to_be_focused()
        p.wait_for_function("personal.a.status==='trying'&&personal.a.score===null")
        detail.fill('100.001');p.locator('#problem-score-save').click()
        assert not detail.evaluate('e=>e.validity.valid')
        assert p.evaluate('personal.a.score===null')
        p.set_viewport_size({'width':390,'height':844});p.goto(base+'/#library');expect(alpine).to_have_text('—/100');expect(backpack).to_have_text('115/120')
        p.locator('a.open[data-problem-id=task-728]').click()
        expect(p.locator('.problem-page-header button')).to_have_count(1)
        expect(drawer).to_be_visible();expect(drawer).to_have_attribute('aria-expanded','false')
        expect(progress).to_be_hidden()
        expect(jump).to_have_attribute('aria-controls','problem-progress-card')
        jump.click()
        expect(drawer).to_have_attribute('aria-expanded','true')
        expect(progress).to_be_focused();expect(detail).to_be_visible()
        detail.fill('119.75')
        p.keyboard.press('Escape')
        expect(drawer).to_be_focused();expect(progress).to_be_hidden()
        language=p.locator('#site-language-toggle')
        expect(language).to_have_accessible_name('Англи хэл рүү шилжих')
        language.click()
        expect(p.locator('html')).to_have_attribute('lang','en')
        expect(drawer).to_have_accessible_name('Problem tools')
        drawer.click()
        expect(drawer).to_have_attribute('aria-expanded','true')
        expect(p.locator('#problem-score-label')).to_have_text('Partial score')
        expect(detail).to_have_value('119.75')
        expect(p.locator('#problem-score-limit')).to_have_text('/ 120')
        expect(p.locator('#problem-score-save')).to_have_text('Save score')
        expect(p.locator('#problem-score-save')).to_have_accessible_name('Save score')
        expect(p.locator('#problem-score-clear')).to_have_accessible_name('Clear score')
        p.locator('#problem-score-save').click()
        expect(p.locator('#problem-status')).to_have_value('trying')
        expect(p.locator('#problem-score-feedback')).to_have_text('Score updated.')
        p.wait_for_function("personal['task-728'].status==='trying'&&personal['task-728'].score===119.75&&personal['task-728'].max_score===120")
        assert p.evaluate("document.documentElement.scrollWidth===document.documentElement.clientWidth")
        p.locator('.mobile-problem-drawer-close').click()
        expect(drawer).to_be_focused();expect(drawer).to_have_attribute('aria-expanded','false')
        expect(language).to_have_accessible_name('Switch to Mongolian')
        language.click()
        expect(p.locator('html')).to_have_attribute('lang','mn')
        p.goto(base+'/#library');expect(backpack).to_have_text('119.75/120')
        p.set_viewport_size({'width':1280,'height':850})
        p.evaluate("location.hash='#groups/00000000-0000-4000-8000-000000000010'")
        p.locator('#group-practice-tab').click()
        board=p.locator('#group-practice-view')
        board.get_by_role('link',name='Санг нээх: Raw scores',exact=True).click()
        board.get_by_text('— / 100',exact=True).click()
        p.locator('dialog.practice-dialog[open]').get_by_role('button',name='Бодсон · 100').click()
        expect(board.get_by_text('100 / 100',exact=True)).to_be_visible()
        p.evaluate("location.hash='#library'")
        expect(alpine).to_have_text('100/100')
        expect(p.locator('select[data-problem-id=a]')).to_have_value('solved')
        p.reload(wait_until='domcontentloaded')
        expect(alpine).to_have_text('100/100')
        assert p.evaluate("document.documentElement.scrollWidth===document.documentElement.clientWidth")
        record(alpine,'75.50');expect(alpine).to_have_text('75.5/100')
        p.evaluate("location.hash='#groups/00000000-0000-4000-8000-000000000010/problemset/00000000-0000-4000-8000-000000000011/ranking'")
        expect(board.locator('.practice-total').last).to_have_text('75.5')
        board.get_by_role('button',name='Бодлогууд',exact=True).click()
        expect(board.get_by_text('75.5 / 100',exact=True)).to_be_visible()
        board.get_by_text('75.5 / 100',exact=True).click()
        p.locator('dialog.practice-dialog[open]').get_by_role('button',name='Оноо арилгах',exact=True).click()
        expect(board.get_by_text('— / 100',exact=True)).to_be_visible()
        p.evaluate("location.hash='#library'")
        expect(alpine).to_have_text('—/100')
        p.wait_for_function("personal.a.score===null&&personal.a.max_score===100")
        p.locator('a.open[data-problem-id=task-728]').click()
        detail.fill('400')
        expect(p.locator('#problem-score-limit')).to_have_text('/ 120')
        detail.press('Enter')
        assert not detail.evaluate('e=>e.validity.valid')
        assert p.evaluate("personal['task-728'].score===119.75")
        p.reload(wait_until='domcontentloaded')
        expect(detail).to_have_value('119.75');expect(p.locator('#problem-score-limit')).to_have_text('/ 120')
        assert not errors,errors
        print('PASS: catalog and editable My progress scores, keyboard, bilingual mobile, decimal/full/zero/clear, reload, notes, activity intent and group sync')
finally:
    srv.shutdown();srv.server_close()
