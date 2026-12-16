"""Native profile hash routes, synthetic dates and account, zero write path."""
import functools
import math
import http.server
import json
import os
from pathlib import Path
import threading

from playwright.sync_api import expect, sync_playwright

ROOT=Path(__file__).resolve().parents[2]
A='00000000-0000-0000-0000-000000000001'
B='00000000-0000-0000-0000-000000000002'
seed=json.loads((ROOT/'problems.json').read_text())['problems'][0]
stamps={'now':'2026-11-07T16:00:00Z','yesterday':'2026-11-07T15:59:59Z',
        'week':'2026-11-01T16:00:00Z','older':'2026-11-01T15:59:59Z',
        'month':'2026-10-10T00:00:00Z','older-month':'2026-10-09T00:00:00Z',
        'year':'2025-11-09T00:00:00Z','older-year':'2025-11-08T00:00:00Z',
        'leap':'2020-02-29T00:00:00Z','unknown':None,'bob':'2023-07-13T00:00:00Z'}
rows={k:{'problem_id':'task-'+k,'status':'solved','notes':'','first_solved_at':v} for k,v in stamps.items()}
catalog={'problems':[{**seed,'id':'task-'+k,'number':i+1,'source':'Fixture','ratingKind':'estimated','ref':str(i+1),
                      'title':'Problem '+k,'url':f'https://example.invalid/{k}',
                      'tags':{'now':['dp','graph'],'yesterday':['dp'],'week':['graph','constructive algorithms']}[k]} for i,k in enumerate(stamps) if k in ('now','yesterday','week')],
         'knownIds':['task-'+k for k in stamps]}
fixture={'alice':A,'bob':B,'rows':rows,'catalog':catalog}
sdk="""
const {alice,bob,rows,catalog}=window.fixture;
const makeProfile=id=>({user_id:id,full_name:id===alice?'Номин Эрдэнэ':'Бат Дорж',
 username:id===alice?'alice':'bob',school:id===alice?'МУИС':'ШУТИС',joined_at:'2026-10-05T00:00:00Z',bio:id===alice?'Бие даан бэлддэг.':''});
export const createClient=()=>({
 auth:{onAuthStateChange(){},getSession:async()=>({data:{session:{user:{id:alice,email:'sample@example.invalid'}}}})},
 from(table){return {select(){return {eq(_,id){
  if(table==='learning_records')window.privateReads.push(id);
  return Object.assign(Promise.resolve({data:table==='progress'?Object.entries(rows).filter(([k])=>k!=='bob').map(([,row])=>row):[]}),
   {maybeSingle:async()=>({data:makeProfile(id)}),order(){return this},range(){return this}});
 }}},upsert(){window.writes++;throw Error('unexpected write');},update(){window.writes++;throw Error('unexpected write');}};},
 async rpc(name,args={}){
  window.calls.push(name);
  const id=args.p_user_id;
  if(name==='get_catalog')return {data:catalog};
  if(name==='get_learning_profile')return {data:{profile:makeProfile(id),
   progress:id===alice?Object.entries(rows).filter(([k])=>k!=='bob').map(([,row])=>row):[rows.bob],plan:{completedDays:0}}};
  if(name==='is_admin')return {data:false};
  return {data:[]};
 }
});
"""
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*args):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(ROOT)))
threading.Thread(target=server.serve_forever,daemon=True).start()
base=f'http://127.0.0.1:{server.server_port}'

try:
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/usr/bin/chromium'),args=['--no-sandbox'])
        for width,theme in [(320,'light'),(390,'light'),(390,'dark'),(1348,'light'),(1348,'dark')]:
            page=browser.new_page(viewport={'width':width,'height':844 if width<700 else 926},color_scheme=theme,has_touch=width<700,reduced_motion='reduce')
            errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
            def route(r):
                url=r.request.url
                if '@supabase/supabase-js' in url:r.fulfill(content_type='text/javascript',body=sdk)
                elif url.startswith(base) and '/config.js' in url:r.fulfill(content_type='text/javascript',body='window.THINK_CP_CONFIG={supabaseUrl:"https://fixture.invalid",supabaseKey:"browser-fixture"};')
                elif url.startswith(base):r.continue_()
                else:r.abort()
            page.route('**/*',route)
            page.add_init_script('window.fixture='+json.dumps(fixture)+''';window.writes=0;window.calls=[];window.privateReads=[];
                const RealDate=Date;window.Date=class extends RealDate{constructor(...a){super(...(a.length?a:['2026-11-07T16:00:10Z']));}
                  static now(){return new RealDate('2026-11-07T16:00:10Z').getTime();}};
            ''')
            page.goto(base+'/#profile/'+A)
            activity=page.locator('.profile-activity')
            year=activity.get_by_role('combobox',name='Харах он',exact=True)
            cells=activity.locator('.activity-grid [data-date]')
            summary=activity.locator('.activity-total')
            expect(summary).to_have_text('Харагдаж буй хугацаанд: 6 огноотой бодолт',timeout=15000)
            expect(activity.get_by_role('combobox')).to_have_count(1)
            expect(year).to_have_value('')
            expect(cells).to_have_count(365)
            expect(year).to_be_visible()
            expect(activity).to_contain_text('Баталгаатай огноогүй бодолт: 1.')
            head=page.locator('.profile-page-head')
            expect(head.get_by_role('button',name='Профайл засах')).to_be_visible()
            expect(head.get_by_role('button',name='Тохиргоо')).to_be_visible()
            expect(head.locator('.profile-identity-meta')).to_contain_text('2026-10-05')
            stats=page.locator('.profile-summary-stats')
            assert stats.locator('.learning-stat').count()==3
            # The owner-only 100-day tile appears when the course is available.
            # Use a fourth visual fixture without enabling the course or writing progress.
            bounds=stats.evaluate("""e=>{
             const tiles=[...e.children], extra=tiles[0].cloneNode(true);
             tiles[2].querySelector('strong').textContent='53 / 388';
             extra.querySelector('.profile-stat-label').textContent='100 хоног';
             extra.querySelector('strong').textContent='0/100';
             e.append(extra);
             const boxes=[...e.querySelectorAll('.learning-stat>strong')].map(n=>{
               const r=n.getBoundingClientRect();return [r.top,r.bottom,n.scrollWidth,n.clientWidth];
             });
             extra.remove();tiles[2].querySelector('strong').textContent='0 / 0';
             return boxes;
            }""")
            assert max(x[0] for x in bounds)-min(x[0] for x in bounds)<1,(width,bounds)
            assert max(x[1] for x in bounds)-min(x[1] for x in bounds)<1,(width,bounds)
            assert all(x[2]<=x[3]+1 for x in bounds),(width,bounds)
            assert head.locator('.profile-head-actions button').first.bounding_box()['height']==44
            out=os.environ.get('PROFILE_SCREENSHOTS')
            if out:
                dest=Path(out);dest.mkdir(parents=True,exist_ok=True)
                page.evaluate('window.scrollTo(0,0)');page.screenshot(path=str(dest/f'profile-{width}-{theme}.png'))
                activity.evaluate("e=>e.scrollIntoView({block:'start',behavior:'instant'})")
                page.screenshot(path=str(dest/f'activity-{width}-{theme}.png'))
                page.locator('.weekly-progress').evaluate("e=>e.scrollIntoView({block:'start',behavior:'instant'})")
                page.screenshot(path=str(dest/f'week-{width}-{theme}.png'))
            week=page.locator('.weekly-progress')
            if width<700:
                page.locator('.profile-section-jumps button').last.click()
                expect(week.locator('h3')).to_be_focused()
                week.locator('.profile-section-back').click()
                expect(head.locator('h2')).to_be_focused()
            before=week.locator('.learning-nav strong').text_content()
            week.get_by_role('button',name='Өмнөх 7 хоног').click()
            expect(week.get_by_role('button',name='Өмнөх 7 хоног')).to_be_focused()
            expect(week.locator('.learning-nav strong')).not_to_have_text(before)
            week.get_by_role('button',name='Дараагийн 7 хоног').click()
            expect(week.locator('.learning-nav strong')).to_have_text(before)
            expect(week.get_by_role('button',name='Дараагийн 7 хоног')).to_be_disabled()
            tags=page.locator('.tag-chart')
            expect(tags.locator('li')).to_have_count(3)
            assert tags.locator('li strong').all_text_contents()==['2','2','1']
            assert tags.locator('li .tag-chart-swatch').count()==3
            assert tags.locator('li .tag-chart-swatch').evaluate_all('(xs)=>new Set(xs.map(x=>getComputedStyle(x).backgroundColor)).size')==3
            expect(tags.locator('.tag-donut')).to_have_attribute('aria-hidden','true')
            ring=tags.locator('.tag-donut')
            ring.scroll_into_view_if_needed()
            size=ring.bounding_box(); cx=size['x']+size['width']/2; cy=size['y']+size['height']/2
            def point(a):
                rad=math.radians(a); rr=size['width']/2-8
                return round(cx+rr*math.sin(rad)),round(cy-rr*math.cos(rad))
            tip=tags.locator('.tag-chart-tooltip')
            for angle,label in [(30,'dp: 2'),(200,'graph: 2'),(330,'constructive algorithms: 1')]:
                x,y=point(angle)
                if width<700: page.touchscreen.tap(x,y)
                else: page.mouse.move(x,y)
                expect(tip).to_have_text(label);expect(tip).to_be_visible()
                assert tip.evaluate("""(e)=>{const text=e.querySelector('span:last-child'),r=document.createRange();r.selectNodeContents(text);const lines=r.getClientRects().length;const box=e.getBoundingClientRect(),plot=e.closest('.tag-chart').getBoundingClientRect();return lines===1&&box.left>=plot.left-1&&box.right<=plot.right+1;} """)
            right=point(90)
            if width<700:page.touchscreen.tap(*right)
            else:page.mouse.move(*right)
            expect(tip).to_have_text('dp: 2')
            assert tip.bounding_box()['height']<32
            if width<700:page.touchscreen.tap(round(cx),round(cy))
            else:page.mouse.move(cx,cy)
            expect(tip).to_be_hidden()
            if width>=700:
                x,y=point(30);page.mouse.move(x,y);expect(tip).to_be_visible()
                page.mouse.move(size['x']+size['width']+8,cy);expect(tip).to_be_hidden()

            expect(page.locator('.tag-chart-total')).to_have_text('Нийт 10 бодсон бодлогоос 3 нь шошготой. Нийт шошгоны тэмдэглэгээ: 5.')
            expect(activity.locator('.learning-stat strong')).to_have_text(['2','2'])
            expect(activity.locator('.profile-stat-label')).to_have_text(['Дараалан бодсон хоног','Дараалан бодсон хамгийн олон хоног'])
            panels=page.locator('.profile-stat-charts > .profile-panel')
            expect(panels).to_have_count(2)
            first,second=[x.bounding_box() for x in panels.all()]
            if width>=700:assert abs(first['y']-second['y'])<1 and second['x']>=first['x']+first['width']
            else:assert second['y']>=first['y']+first['height']
            assert abs(first['width']-second['width'])<1
            assert cells.first.get_attribute('data-date')=='2025-12-09'
            assert cells.last.get_attribute('data-date')=='2026-12-08'
            expect(cells.nth(334)).to_have_attribute('data-today','')
            expect(cells.nth(334)).to_have_attribute('data-solved','1')
            expect(activity.locator('.activity-grid [data-date].activity-future')).to_have_count(30)
            expect(cells.last).to_have_attribute('title','2026-12-08 · Ирээдүйн өдөр')
            assert activity.locator('.activity-weekday').all_text_contents()==['Дав','Лха','Баа']
            assert activity.locator('[data-activity-month="2026-01"]').text_content()=='1 сар'
            assert cells.nth(334).evaluate("(e)=>getComputedStyle(e).gridRowStart")=='8'
            assert activity.locator('[data-activity-month="2026-02"]').evaluate("(e)=>getComputedStyle(e).gridColumnStart") == activity.locator('[data-date="2026-02-01"]').evaluate("(e)=>getComputedStyle(e).gridColumnStart")

            assert cells.nth(335).get_attribute('data-date')=='2026-11-09'
            year.focus();page.keyboard.press('Tab')
            expect(cells.nth(334)).to_be_focused();page.keyboard.press('ArrowUp')
            expect(cells.nth(333)).to_be_focused()
            expect(activity.locator('.activity-date')).to_have_text('2026-11-07 · 1 бодлого')
            page.keyboard.press('Home');expect(cells.first).to_be_focused()
            page.keyboard.press('End');expect(cells.last).to_be_focused()
            assert year.locator('option').all_text_contents()==['Үндсэн харагдац (365 хоног)','2026','2025','2020']
            year.select_option('2020')
            expect(cells).to_have_count(366)
            expect(activity.locator('.activity-bounds')).to_contain_text('2020-01-01 – 2020-12-31')
            expect(summary).to_have_text('Харагдаж буй хугацаанд: 1 огноотой бодолт')
            leap=activity.locator('.activity-grid [data-date="2020-02-29"]')
            expect(leap).to_have_attribute('title','2020-02-29 · 1 бодлого')
            if width<700:leap.tap()
            else:leap.click()
            expect(activity.locator('.activity-date')).to_have_text('2020-02-29 · 1 бодлого')
            assert page.evaluate('document.documentElement.scrollWidth<=document.documentElement.clientWidth')
            page.locator('#site-language-toggle').click()
            expect(page.locator('.tag-chart-total')).to_have_text('3 of 10 solved problems are tagged. Total tag assignments: 5.')
            expect(activity.get_by_role('combobox',name='Display year',exact=True)).to_have_value('2020')
            assert activity.locator('.activity-weekday').all_text_contents()==['Mon','Wed','Fri']
            assert activity.locator('[data-activity-month="2020-02"]').text_content()=='Feb'

            expect(summary).to_have_text('Displayed period: 1 recorded solve')
            expect(activity.locator('.activity-date')).to_have_text('2020-02-29 · 1 problem')
            expect(leap).to_have_attribute('title','2020-02-29 · 1 problem')
            expect(page.locator('.profile-page-head')).to_contain_text('МУИС')
            expect(page.locator('.profile-page-head h2')).to_have_text('Номин Эрдэнэ')
            assert page.evaluate('document.documentElement.scrollWidth<=document.documentElement.clientWidth')
            assert page.evaluate('document.documentElement.dataset.theme')==theme
            page.evaluate("(uid)=>location.hash='#profile/'+uid",B)
            expect(page.locator('.profile-page-head h2')).to_have_text('Бат Дорж')
            expect(summary).to_have_text('Displayed period: 0 recorded solves')
            expect(page.get_by_text('No tags to show yet.',exact=True)).to_be_visible()
            expect(page.locator('.tag-chart')).to_have_count(0)
            selector=activity.get_by_role('combobox',name='Display year',exact=True)
            expect(selector).to_have_value('')
            expect(cells.last).to_have_attribute('title','2026-12-08 · Future day')
            assert selector.locator('option').all_text_contents()==['Rolling calendar (365 days)','2026','2023']
            selector.select_option('2023')
            expect(summary).to_have_text('Displayed period: 1 recorded solve')
            expect(cells).to_have_count(365)
            expect(activity.locator('.activity-grid [data-date="2023-07-13"]')).to_have_attribute('data-solved','1')
            assert page.evaluate('privateReads.every(x=>x===fixture.alice)&&writes===0')
            assert not errors,errors
            print(f'{width}px {theme} PASS: native account/profile isolation, 335+30, exact years, responsive charts, dated totals, leap/day boundaries, keyboard/touch and MN/EN',flush=True)
            page.close()
        browser.close()
finally:
    server.shutdown()
