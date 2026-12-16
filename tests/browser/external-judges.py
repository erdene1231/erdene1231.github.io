"""Verify external imports against the actual profile/catalog UI with isolated fixtures."""
import functools
import http.server
import json
import os
from pathlib import Path
import threading
from playwright.sync_api import expect, sync_playwright

root = Path(__file__).resolve().parents[2]
seed = json.loads((root / 'problems.json').read_text())['problems'][0]
user = '00000000-0000-0000-0000-000000000001'
problems = [
    {**seed, 'id': k, 'source': source, 'url': url, 'ref': k, 'number': n,
     'ratingKind': 'estimated', 'rating': 1400, 'title': title,
     'priorityLevel': ('high', 'medium', 'medium', 'low')[n-1]}
    for n, k, title, source, url in [
        (1,'cf','CF Alpha','Codeforces','https://codeforces.com/contest/123/problem/A'),
        (2,'ac','AC Alpha','AtCoder','https://atcoder.jp/contests/abc100/tasks/abc100_a'),
        (3,'manual','Manual','CSES','https://cses.fi/problemset/task/1068'),
        (4,'rejected','CF Rejected','Codeforces','https://codeforces.com/contest/123/problem/B'),
    ]
]
fixture = json.dumps({'problems': problems, 'knownIds': [p['id'] for p in problems]})
sdk = f'''
const id={json.dumps(user)};
const profile={{user_id:id,username:'fixture',full_name:'Fixture profile'}};
const manual={{problem_id:'manual',status:'solved',notes:'Keep',score:100,max_score:100,first_solved_at:new Date().toISOString()}};
const read=()=>JSON.parse(localStorage.getItem('fixture:judge')||'{{}}');
const put=rows=>localStorage.setItem('fixture:judge',JSON.stringify(rows));
const challengeId='00000000-0000-4000-8000-000000000009';
const handles={{codeforces:'cf_demo',atcoder:'ac_demo'}};
const tasks={{codeforces:'https://codeforces.com/problemset/problem/4/A',atcoder:'https://atcoder.jp/contests/abc100/tasks/abc100_a'}};
let checks={{codeforces:0,atcoder:0}};
window.verified=JSON.parse(localStorage.getItem('fixture:verified')||'{{}}');
const publicSolves=()=>JSON.parse(localStorage.getItem('fixture:public-solves')||'[]');
const saveVerified=()=>localStorage.setItem('fixture:verified', JSON.stringify(window.verified));
window.challenges=[];
export const createClient=()=>({{
 auth:{{getSession:async()=>({{data:{{session:localStorage.getItem('fixture:guest')?null:{{user:{{id,email:'fixture@example.invalid'}}}}}}}}),onAuthStateChange(){{}}}},
 functions:{{async invoke(name,{{body}}){{
  if(name!=='verify-judge-account'||body.provider!=='codeforces')throw Error('unexpected challenge call');
  const p=body.provider;window.challenges.push(body);
  if(body.action==='start'){{
   if(body.handle!==handles[p])throw Error('wrong linking handle');
   return {{data:{{status:'challenge',handle:body.handle,challenge:challengeId,url:tasks[p],expires:Date.now()+900000}}}};
  }}
  if(body.action==='unlink'){{
   const rows=read();delete rows[p];put(rows);delete window.verified[p];saveVerified();localStorage.removeItem('fixture:public-solves');
   return {{data:{{status:'unlinked'}}}};
  }}
  if(body.action==='status')return {{data:{{status:'idle'}}}};
  if(body.action==='sync'){{
   if(!window.verified[p])return {{data:{{status:'unlinked'}}}};
   const solves={{cf:null}};put({{...read(),[p]:{{provider:p,handle:handles[p],solves}}}});
   localStorage.setItem('fixture:public-solves',JSON.stringify(Object.keys(solves)));
   return {{data:{{status:'synced',solves}}}};
  }}
  if(body.action!=='check'||body.challenge!==challengeId)throw Error('invalid challenge proof request');
  if(++checks[p]===1&&p==='codeforces')return {{data:{{status:'missing'}}}};
  window.verified[p]=true;saveVerified();
  return {{data:{{status:'verified'}}}};
 }}}},
 from(table){{return {{
  select(){{const q={{eq(){{return q;}},order(){{return q;}},maybeSingle:async()=>({{data:profile}}),
   range:async()=>({{data:table==='progress'?[manual]:[]}}),
   then(cb){{return Promise.resolve({{data:table==='external_judge_progress'?Object.values(read()):[]}}).then(cb);}}
  }};return q;}},
  upsert:async()=>{{throw Error('browser must not write verified Codeforces solves');}},
  delete(){{return {{eq(){{return {{eq(_,p){{const rows=read();delete rows[p];put(rows);return {{error:null}};}}}};}}}};}}
 }};}},
 rpc:async(name,args)=>{{
   if(name==='get_catalog')return {{data:{fixture}}};
   if(name==='external_judge_leaderboard_preferences')throw Error('Legacy opt-in should not be requested');
   if(name==='get_leaderboard')return {{data:[{{...profile,solved_count:1+publicSolves().length,rank:1,total_count:2}},{{user_id:'another-fixture',full_name:'Another member',username:'other',solved_count:1,rank:1,total_count:2}}]}};
   if(name==='get_learning_profile')return {{data:{{profile,progress:[manual,...publicSolves().map(problem_id=>({{problem_id,status:'solved',first_solved_at:null}}))]}}}};
   if(name==='save_scored_progress'||name==='study_save_teacher_note')throw Error('unexpected write');
   return {{data:name==='is_admin'?false:[]}};
 }}
}});'''

class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*args): pass

server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(root)))
threading.Thread(target=server.serve_forever,daemon=True).start()
base=f'http://127.0.0.1:{server.server_port}'
cors={'access-control-allow-origin':'*'}
try:
    with sync_playwright() as play:
        browser=play.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/usr/bin/chromium'),args=['--no-sandbox'])
        for width in [375,1300]:
            page=browser.new_page(viewport={'width':width,'height':880})
            def route(r):
                url=r.request.url
                if '@supabase/supabase-js' in url: r.fulfill(content_type='text/javascript',body=sdk)
                elif url.startswith(base): r.continue_()
                elif url.startswith('https://codeforces.com/api/user.status'):
                    raise AssertionError('Codeforces accepted status must be fetched by the edge worker')
                elif url.startswith('https://kenkoooo.com/atcoder/atcoder-api/'):
                    raise AssertionError('AtCoder must not be queried')
                else: r.abort()
            page.route('**/*',route)
            page.add_init_script('''
                if(!localStorage.getItem('fixture:judge')){
                  localStorage.setItem('fixture:judge',JSON.stringify({atcoder:{provider:'atcoder',handle:'ac_demo',solves:{ac:250}}}));
                  localStorage.setItem('fixture:verified',JSON.stringify({atcoder:true}));
                }
            ''')
            page.goto(base+'/#profile')
            page.locator('#site-language').select_option('en', force=True)
            editor=page.locator('#auth')
            open_editor=page.locator('.profile-page-head button').nth(1)
            pane=editor.locator('#external-judge-progress')
            expect(page.locator('#profile #external-judge-progress')).to_have_count(0)
            expect(pane).to_be_hidden()
            open_editor.click()
            expect(pane.locator('#external-account-title')).to_be_visible()
            expect(editor.locator('#profile-form #external-judge-progress')).to_have_count(0)
            assert editor.evaluate('e=>e.scrollWidth<=e.clientWidth')
            cf=pane.locator('input[aria-label="Codeforces username"]')
            ac=pane.get_by_role('textbox',name='AtCoder username')
            expect(cf).to_be_enabled()
            expect(ac).to_have_count(0)
            expect(pane.locator("form")).to_have_count(1)
            activity=page.locator('.profile-activity')
            expect(activity.locator('.activity-total')).to_be_visible(timeout=15000)
            previous=activity.inner_text()
            cf_form=cf.locator('xpath=ancestor::form')
            cf.fill('cf_demo');cf_form.locator('button[type=submit]').click()
            expect(cf_form.locator('.judge-challenge')).to_contain_text('cf_demo')
            expect(cf_form.locator('.judge-challenge')).to_contain_text('last 50')
            expect(cf_form.get_by_role('link',name='Open verification problem')).to_have_attribute('href','https://codeforces.com/problemset/problem/4/A')
            expect(page.locator('#solved')).to_have_text('2')
            cf_form.get_by_role('button',name='Check',exact=True).click()
            expect(cf_form.locator('small[role=status]')).to_contain_text('No matching Compilation Error')
            expect(page.locator('#solved')).to_have_text('2')
            cf_form.get_by_role('button',name='Check',exact=True).click()
            expect(pane.get_by_text('Synced.',exact=True)).to_have_count(1)
            expect(cf_form.locator('.judge-challenge')).to_be_hidden()
            expect(page.locator('#solved')).to_have_text('3')
            assert activity.inner_text()==previous
            assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
            page.reload()
            expect(pane).to_be_hidden()
            open_editor.click()
            expect(cf).to_have_value('cf_demo')
            expect(ac).to_have_count(0)
            expect(page.locator('#solved')).to_have_text('3')
            editor.locator('[data-close=auth]').click()
            page.evaluate("localStorage.setItem('fixture:guest','1')")
            page.goto(base+'/?guest=1#profile/'+user)
            expect(page.locator('.profile-summary-stats .learning-stat strong').first).to_have_text('2')
            expect(page.locator('.profile-problem-lists a').filter(has_text='CF Alpha')).to_have_count(1)
            expect(page.locator('.profile-problem-lists a').filter(has_text='AC Alpha')).to_have_count(0)
            expect(page.locator('.profile-activity .activity-total')).to_contain_text('1 recorded solve')
            assert 'cf_demo' not in page.locator('main').inner_text()
            page.evaluate("localStorage.removeItem('fixture:guest')")
            page.goto(base+'/#profile')
            page.locator('#site-menu summary').click()
            page.locator('.site-nav [data-route="community"]').click()
            owner=page.locator('#leaderboard-list li').filter(has_text='Fixture profile')
            other=page.locator('#leaderboard-list li').filter(has_text='Another member')
            expect(owner.locator('.person-score')).to_have_text('3 problems')
            expect(owner.locator('.community-rank')).to_have_text('#1')
            expect(other.locator('.person-score')).to_have_text('1 solved')
            note=page.locator('#leaderboard-import-note')
            expect(note).to_be_visible()
            note.get_by_role('button',name='Connect accounts').click()
            expect(editor).to_be_visible()
            expect(cf_form.get_by_role('checkbox')).to_have_count(0)
            assert page.evaluate("window.challenges.every(r=>r.provider==='codeforces')")
            assert page.evaluate("window.challenges.some(r=>r.action==='sync' && r.ifStale)")
            editor.locator('[data-close=auth]').click()
            expect(owner.locator('.person-score')).to_have_attribute('title','Your total. Public rank uses 2 solves.')
            expect(owner.locator('.person-score')).to_have_text('3 problems')
            if os.getenv('JUDGE_LINKS_FOCUSED')=='1':
                page.goto(base+'/#profile')
                open_editor.click()
                pane.get_by_role('button',name='Disconnect').first.click()
                pane.get_by_role('dialog').get_by_role('button',name='Disconnect',exact=True).click()
                expect(page.locator('#solved')).to_have_text('2')
                expect(activity.locator('.activity-total')).to_contain_text('1 recorded solve')
                page.close()
                continue
            page.locator('#site-menu summary').click()
            page.locator('.site-nav [data-route="library"]').click()
            density=page.locator('#problem-density')
            expect(density).to_have_value('minimalist')
            expect(page.locator('#problems')).to_have_class('problem-list minimalist')
            if width==375:
                density.select_option('compact')
                page.reload()
                expect(density).to_have_value('compact')
                expect(page.locator('#problems')).to_have_class('problem-list compact')
                density.select_option('minimalist')
            expect(page.locator('[data-problem-id=cf].catalog-status-select')).to_have_value('solved')
            expect(page.locator('[data-problem-id=ac].catalog-status-select')).to_have_value('solved')
            expect(page.locator('[data-problem-id=rejected].catalog-status-select')).to_have_value('new')
            page.locator('#problem-density').select_option('minimalist')
            def dot(problem):
                return page.locator(f'.minimal-status:has([data-problem-id={problem}])').evaluate(
                    "el => getComputedStyle(el, '::before').backgroundColor")
            page.evaluate("document.documentElement.dataset.theme='light'")
            assert dot('rejected') == 'rgb(227, 231, 236)'
            assert dot('cf') == 'rgb(35, 122, 65)'
            page.evaluate("document.documentElement.dataset.theme='dark'")
            assert dot('rejected') == 'rgb(37, 59, 89)'
            assert dot('cf') == 'rgb(35, 122, 65)'
            if width <= 700:
                for narrow in [320, width]:
                    page.set_viewport_size({'width':narrow,'height':880})
                    marker=page.locator('.minimal-status:has([data-problem-id=rejected])')
                    marker.scroll_into_view_if_needed()
                    assert marker.evaluate('''label=>{
                        const card=label.closest('.problem').getBoundingClientRect();
                        const title=label.closest('.problem').querySelector('h3').getBoundingClientRect();
                        const dot=label.getBoundingClientRect();
                        const score=label.nextElementSibling.getBoundingClientRect();
                        return dot.top-card.top<22 && card.right-dot.right<24 &&
                            title.right<=dot.left && score.top>=dot.bottom &&
                            document.elementFromPoint(dot.left+22,dot.top+22)===label.querySelector('select');
                    }''')
            assert page.evaluate('''()=>{
                const r=document.querySelector('#site-refresh');
                const t=document.querySelector('#theme-toggle');
                const a=r.getBoundingClientRect();
                const b=t.getBoundingClientRect();
                const l=document.querySelector('#site-language').getBoundingClientRect();
                return a.width>0 && a.width===b.width && a.height===b.height && b.height===l.height &&
                    a.top===b.top && b.top===l.top;
            }''')
            page.locator('#catalog-filter-panel').evaluate('el=>el.open=true')
            assert page.evaluate("""()=>{
                const panel=document.querySelector('#catalog-filter-panel');
                const row=document.querySelector('.catalog-search-row');
                const stat=document.querySelector('.stats');
                const bar=document.querySelector('#progress');
                const label=document.querySelector('.catalog-density-label span');
                const dot=document.querySelector('.minimal-status');
                const mark=getComputedStyle(dot,'::before');
                const gap=row.getBoundingClientRect().top-panel.getBoundingClientRect().bottom;
                const topGap=panel.getBoundingClientRect().top-stat.getBoundingClientRect().bottom;
                return topGap>=12 && topGap<=16 && panel.nextElementSibling===row && gap>=20 && gap<=24 &&
                    parseFloat(getComputedStyle(stat).paddingTop)<=16 &&
                    bar.getBoundingClientRect().height>=8 && getComputedStyle(bar).borderRadius==='999px' &&
                    getComputedStyle(label).whiteSpace==='nowrap' && label.getClientRects().length===1 &&
                    parseFloat(mark.width)===28 && dot.getBoundingClientRect().width>=44;
            }""")

            if width>700:
                assert page.evaluate('''()=>{
                    const top=['#source','#status-filter','#tag-filter'].map(s=>document.querySelector(s).offsetTop);
                    const bottom=['#priority-filter','#min-rating','#max-rating','#sort'].map(s=>document.querySelector(s).closest('label,.catalog-facet').offsetTop);
                    return top.every(y=>y===top[0]) && bottom.every(y=>y===bottom[0]) && top[0]<bottom[0];
                }''')
            status=page.locator('#status-filter')
            priority=page.locator('#priority-filter')
            status.locator('.facet-trigger').click()
            expect(status.get_by_role('checkbox',name='In progress')).to_be_visible()
            status.get_by_role('checkbox',name='In progress').check()
            status.get_by_role('checkbox',name='Solved',exact=True).check()
            page.keyboard.press('Escape')
            expect(status.locator('.facet-chip')).to_have_count(2)
            expect(page.locator('#problems .problem')).to_have_count(3)
            priority.locator('.facet-trigger').click()
            priority.get_by_role('checkbox',name='High',exact=True).check()
            priority.get_by_role('checkbox',name='Low',exact=True).check()
            page.keyboard.press('Escape')
            expect(priority.locator('.facet-chip')).to_have_count(2)
            expect(page.locator('#problems .problem')).to_have_count(1)
            page.locator('#problems a[data-problem-id=cf]').click()
            page.go_back()
            expect(priority.locator('.facet-chip')).to_have_count(2)
            expect(status.locator('.facet-chip')).to_have_count(2)
            expect(page.locator('#problems .problem')).to_have_count(1)
            page.locator('#reset-filters').click()
            expect(priority.locator('.facet-chip')).to_have_count(0)
            expect(status.locator('.facet-chip')).to_have_count(0)
            page.locator('#catalog-filter-panel').evaluate('el=>el.open=false')
            search=page.locator('#search')
            expect(search).to_be_visible()
            expect(page.locator('#problems .tag-chips')).to_have_count(0)
            ids=lambda: page.locator('#problems a[data-problem-id]').evaluate_all(
                'els=>els.map(a=>a.dataset.problemId)')
            search.fill('CF')
            assert set(ids())=={'cf','rejected'}
            shuffle=page.get_by_role('button',name='Shuffle results',exact=True)
            clear=page.get_by_role('button',name='Clear filters',exact=True)
            for button in [shuffle,clear]:
                expect(button.locator('svg')).to_be_visible()
                assert not button.inner_text().strip()
            expected=ids()
            # Inject a deterministic seed whose first two-item draw swaps the list.
            page.evaluate('()=>{crypto.getRandomValues=a=>{a[0]=1;return a}}')
            shuffle.click()
            assert ids()==list(reversed(expected))
            expect(search).to_have_value('CF')
            page.locator('#problems a[data-problem-id=rejected]').click()
            expect(page.locator('#reveal-detail-tags')).to_be_visible()
            expect(page.locator('#problem-topics-hidden')).to_have_count(0)
            page.go_back()
            expect(search).to_have_value('CF')
            expect(page.locator('#problems a[data-problem-id]').first).to_have_attribute('data-problem-id',expected[-1])
            clear.click()
            expect(search).to_have_value('')
            assert set(ids())=={'cf','ac','manual','rejected'}
            page.locator('#problems a[data-problem-id=ac]').click()
            expect(page.locator('#problem-judge-status')).to_contain_text('250')
            expect(page.locator('#problem-status')).to_have_value('solved')
            page.locator('#site-menu summary').click()
            page.locator('.site-nav [data-route="profile"]').click()
            open_editor.click()
            pane.get_by_role('button',name='Disconnect').first.click()
            pane.get_by_role('dialog').get_by_role('button',name='Disconnect',exact=True).click()
            expect(page.locator('#solved')).to_have_text('2')
            expect(ac).to_have_count(0)
            assert activity.inner_text()==previous
            editor.locator('[data-close=auth]').click()
            page.locator('#site-language').select_option('mn', force=True)
            open_editor.click()
            expect(pane.locator('#external-account-title')).to_be_visible()
            page.close()
        browser.close()
finally:
    server.shutdown()
print('Codeforces ownership, verified automatic sync, no visibility opt-in, and disconnect, retained AtCoder scores, and unchanged daily activity passed on mobile and desktop.')
