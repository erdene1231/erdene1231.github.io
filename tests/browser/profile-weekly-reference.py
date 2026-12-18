"""Weekly profile route vs the supplied interactive demo, with read-only local fixtures.

CHROMIUM_PATH=/tmp/chromium WEEKLY_REFERENCE=/path/to/extracted/archive \
WEEKLY_OUTPUT=/tmp/weekly-qa python tests/browser/profile-weekly-reference.py
"""
import base64
import gzip
import json
import os
from pathlib import Path

from playwright.sync_api import expect, sync_playwright
from design_golden import serve

ROOT = Path(__file__).resolve().parents[2]
A = '00000000-0000-0000-0000-000000000001'
B = '00000000-0000-0000-0000-000000000002'
SAMPLES = [('Inflation',1800),('Apple Division',1200),('Increasing Subsequence',1600),
           ('Array Description',1600),('IOI 2016 — Detecting Molecules',1800),('Railway',1800),
           ('Ferris Wheel',1400),('Elections',800),('Macaron',1000),('Voting',1200),
           ('This extremely long unrated problem title still opens after truncation '*2,None),
           ('Previous week: additional solve 1',1400),('Previous week: additional solve 2',1300),('Brand new attempt',1000),('Older comparison solve',900),
           ('Eleventh solve (only in the full list)',None)]
seed = json.loads((ROOT/'problems.json').read_text())['problems'][0]
problems = [{**seed,'id':f'task-{index+9001}','number':index+9001,'source':'Codeforces' if name=='Elections' else 'Fixture','ref':str(index+1),
    'title':name,'rating':rating,'ratingKind':'unrated' if rating is None else 'official' if name=='Elections' else 'estimated',
    'url':f'https://example.invalid/{index+1}','tags':['dp']} for index,(name,rating) in enumerate(SAMPLES)]
stamps = ['2026-12-13T16:00:00Z']*10 + ['2026-12-10T09:00:00Z']*3 + [None,'2026-11-25T03:00:00Z','2026-12-18T09:00:00Z']
progress = [{'problem_id':problem['id'],'status':'trying' if i==13 else 'solved','notes':'',
             'first_solved_at':stamps[i],
             'first_attempted_at':stamps[i] if i!=13 else '2026-12-17T02:00:00Z'} for i,problem in enumerate(problems)]
records = [{'kind':'tutorial','key':'read','value':{'viewedAt':'2026-12-17T02:00:00Z','viewedDays':['2026-12-14','2026-12-17'],'completedAt':'2026-12-18T02:00:00Z'}}]
records += [{'kind':'tutorial','key':f'undated-{i}','value':{'readSections':[1]}} for i in range(3)]
plan = {'id':'olympiad-100-v1','version':2,'days':[{'day':i+1,'required':['missing-key'],'priority':[],
        'challenge':[],'tutorials':[],'checklist':['Study']} for i in range(100)]}
fixture = {'alice':A,'bob':B,'catalog':{'problems':problems,'knownIds':[p['id'] for p in problems]},
    'progress':progress,'records':records,'plan':base64.b64encode(gzip.compress(json.dumps(plan).encode())).decode()}
SDK = """
const {alice,bob,catalog,progress,records,plan}=window.weekFixture;
const profile=id=>({user_id:id,username:id===alice?'alice':'bob',full_name:id===alice?'Alice fixture':'Bob fixture'});
export const createClient=()=>({
 auth:{onAuthStateChange(){},getSession:async()=>({data:{session:{user:{id:alice,email:'fixture@example.invalid'}}}})},
 from(table){return {select(){return {eq(_,id){
  if(table==='learning_records')window.privateReads.push(id);
  return Object.assign(Promise.resolve({data:table==='progress'?progress:table==='learning_records'?records:[]}),
   {maybeSingle:async()=>({data:table==='private_course_assets'?(id==='olympiad-100-v1'?{gzip_base64:plan}:null):profile(id)}),
     order(){return this},range(){return this}});
 }}},upsert(){window.writes++;throw Error('unexpected write');},update(){window.writes++;throw Error('unexpected write');}};},
 async rpc(name,args={}){
  if(name==='get_catalog')return {data:catalog};
  if(name==='get_profile_id')return {data:args.p_username==='bob'?bob:alice};
  if(name==='get_learning_profile'){
    while(window.holdProfile)await new Promise(resolve=>setTimeout(resolve,30));
    return window.failProfile
      ? {error:{message:'fixture offline'}}
      : {data:{profile:profile(args.p_user_id),progress:args.p_user_id===alice?progress:[progress[0]]}};
  }
  if(name==='get_public_profile'||name==='get_public_progress')return {error:{message:'fixture offline'}};
  if(name==='is_admin')return {data:true};
  return {data:[]};
 }
});
"""
REF = Path(os.getenv('WEEKLY_REFERENCE',ROOT))
OUT = Path(os.getenv('WEEKLY_OUTPUT','/tmp/week-reference'))
OUT.mkdir(parents=True,exist_ok=True)
measure = """(e,sels)=>Object.fromEntries(Object.entries(sels).map(([key,sel])=>[
 key,[...e.querySelectorAll(sel)].map(x=>{const p=e.getBoundingClientRect(),r=x.getBoundingClientRect();
   return {x:Math.round(r.x-p.x),y:Math.round(r.y-p.y),w:Math.round(r.width),h:Math.round(r.height)}})
]))"""
real_sel = dict(header='.profile-week-heading',kpi='.weekly-kpi',cards='.weekly-card',
                list='.weekly-solved-list',method='.profile-week-method')
demo_sel = dict(header='.whead',kpi='.kpi',cards='.metric-card',list='.plist',method='.method')
has_demo = (REF/'weekly.html').is_file()
results = []

with sync_playwright() as pw, serve(ROOT) as origin, serve(REF) as demo:
    browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/usr/bin/chromium'),args=['--no-sandbox'])
    for width in map(int,os.getenv('WEEKLY_WIDTHS','320,360,390,768,1024,1440').split(',')):
      for theme in ('light','dark'):
        for locale in ('mn','en'):
          size={'width':width,'height':960 if width>=1000 else 844}
          page=browser.new_page(viewport=size,color_scheme=theme,has_touch=width<768)
          errors=[];page.on('pageerror',lambda error:errors.append(str(error)))
          def route(r):
            url=r.request.url
            if '@supabase/supabase-js' in url:r.fulfill(content_type='text/javascript',body=SDK)
            elif url.startswith(origin):r.continue_()
            else:r.abort()
          page.route('**/*',route)
          page.add_init_script('window.weekFixture='+json.dumps(fixture)+';'
              +f'localStorage.setItem("erdene:site-language","{locale}");'
              +'''window.writes=0;window.privateReads=[];window.holdProfile=true;window.testNow='2026-12-18T10:00:00Z';
              const RealDate=Date;window.Date=class extends RealDate{constructor(...a){super(...(a.length?a:[window.testNow]));}
               static now(){return new RealDate(window.testNow).getTime();}};''')
          page.goto(origin+'/#profile/'+A,wait_until='domcontentloaded')
          panel=page.locator('.weekly-progress');expect(panel).to_have_attribute('aria-busy','true',timeout=10000)
          expect(panel.locator('.weekly-kpi dd').first).to_have_text('—')
          page.evaluate('window.holdProfile=false')
          expect(panel.locator('.weekly-days')).to_have_text('0/100',timeout=15000)
          expect(panel.locator('.weekly-kpi dd')).to_have_text(['12','11','+8'])
          expect(panel.locator('.weekly-metric-value')).to_have_text(['1420','1','1'])
          expect(panel.locator('.weekly-highest')).to_have_attribute('href','/#problem/task-9001')
          expect(panel.locator('.weekly-highest')).to_contain_text('Inflation')
          expect(panel.locator('.weekly-highest')).to_contain_text('≈ 1800')
          widths = page.locator('.weekly-progress,.profile-stat-charts,.profile-problem-lists').evaluate_all(
              'elements=>elements.map(el=>{const r=el.getBoundingClientRect();return [r.left,r.width]})')
          assert len(widths)==3 and widths[0]==widths[1]==widths[2],widths
          preview=panel.locator('.weekly-solved-list li:visible')
          expect(preview).to_have_count(10 if width>760 else 5)
          preview_links=preview.locator('a').evaluate_all('links=>links.map(a=>a.getAttribute("href"))')
          row_positions=preview.evaluate_all('rows=>rows.map(r=>r.getBoundingClientRect().top)')
          if width>760:
            assert row_positions[::2]==row_positions[1::2] and len(set(row_positions))==5,row_positions
          else:
            assert len(set(row_positions))==5,row_positions
          expand=panel.locator('.weekly-list-actions button[aria-haspopup="dialog"]')
          expand.click()
          dialog=page.locator('.profile-list-dialog[open]')
          expect(dialog).to_be_visible()
          expect(dialog.locator('.profile-list-count')).to_have_text('11')
          full_links=dialog.locator('.profile-problem-row').evaluate_all('links=>links.map(a=>a.getAttribute("href"))')
          assert len(set(full_links))==11 and preview_links==full_links[:len(preview_links)]
          expect(dialog.get_by_text(SAMPLES[-1][0],exact=True)).to_be_visible()
          page.keyboard.press('Escape')
          expect(dialog).to_have_count(0)
          expect(expand).to_be_focused()
          expect(panel.locator('.weekly-period time')).to_have_text(['2026.12.14','12.20'])
          expect(panel.locator('progress')).to_have_attribute('value','0')
          expect(panel.locator('#profile-week-next')).to_be_disabled()
          assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'), (width,theme,locale)
          summary=panel.locator('summary')
          expect(summary).to_contain_text('Огноогүй уншилт: 3' if locale=='mn' else 'Undated reads: 3')
          expect(panel.locator('.weekly-method-copy')).to_be_hidden()
          record={'width':width,'theme':theme,'locale':locale,'closed':panel.evaluate(measure,real_sel)}
          if has_demo and locale=='mn':
            ref=browser.new_page(viewport=size,color_scheme=theme)
            ref.goto(demo+'/index.html',wait_until='domcontentloaded')
            ref.locator('a[href="weekly.html"]').first.click()
            ref.evaluate('theme=>setup(theme)',theme)
            demoPanel=ref.locator('.weekly')
            record['demo-closed']=demoPanel.evaluate(measure,demo_sel)
            panel.screenshot(path=str(OUT/f'{width}-{theme}-closed-app.png'),style='body>header.top {visibility:hidden!important}')
            demoPanel.screenshot(path=str(OUT/f'{width}-{theme}-closed-demo.png'),style='.sitehead {visibility:hidden!important}')
            ref.locator('.method-toggle').press('Enter')
            expect(ref.locator('.method-copy')).to_be_visible()
            record['demo-open']=demoPanel.evaluate(measure,demo_sel)
            demoPanel.screenshot(path=str(OUT/f'{width}-{theme}-open-demo.png'),style='.sitehead {visibility:hidden!important}')
            ref.locator('[data-act=prev]').click();expect(ref.locator('[data-act=next]')).to_be_enabled()
            ref.close()
          summary.press('Enter')
          expect(panel.locator('.weekly-method-copy')).to_be_visible()
          record['open']=panel.evaluate(measure,real_sel)
          if has_demo and locale=='mn':panel.screenshot(path=str(OUT/f'{width}-{theme}-open-app.png'),style='body>header.top {visibility:hidden!important}')
          prev=panel.locator('#profile-week-prev');prev.click();expect(prev).to_be_focused()
          expect(panel.locator('.weekly-method-copy')).to_be_visible()
          expect(panel.locator('.weekly-kpi dd')).to_have_text(['3','3','+3'])
          expect(panel.locator('.weekly-days')).to_have_text('0/100')
          expand.click()
          expect(dialog.locator('.profile-list-count')).to_have_text('3')
          dialog.locator('button').click()
          expect(dialog).to_have_count(0)
          expect(panel.locator('.profile-problem-rating').first).to_have_text('—')
          expect(panel.locator('.profile-problem-title').first).to_have_attribute('title',SAMPLES[10][0])
          assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
          prev.click();expect(panel.locator('.weekly-kpi dd')).to_have_text(['0','0','-1'])
          expect(panel.locator('.weekly-negative')).to_be_visible()
          expect(panel.locator('.weekly-metric-value').first).to_have_text('—')
          expect(panel.locator('.weekly-list-empty')).to_be_visible()
          expect(expand).to_have_count(0)
          panel.locator('#profile-week-current').click()
          expect(panel.locator('.weekly-kpi dd')).to_have_text(['12','11','+8'])
          expect(prev).to_be_focused()
          results.append(record)
          if width==390 and theme=='dark' and locale=='mn':
            page.evaluate("window.testNow='2027-01-01T12:00:00Z';location.hash='#profile/bob'")
            expect(page.locator('#profile-identity')).to_have_text('Bob fixture')
            expect(panel.locator('.weekly-period time')).to_have_text(['2026.12.28','2027.01.03'])
            expect(panel.locator('.weekly-days')).to_have_text('—')
            expect(panel.locator('.weekly-metric-value').last).to_have_text('Хувийн мэдээлэл')
            expect(panel.locator('summary')).not_to_contain_text('Огноогүй уншилт')
            page.evaluate("window.failProfile=true;location.hash='#profile/alice'")
            expect(page.get_by_role('button',name='Дахин ачаалах')).to_be_visible()
            assert page.evaluate('privateReads.every(id=>id===weekFixture.alice)')
          assert page.evaluate('window.writes===0') and not errors,errors
          page.close()
    browser.close()
(OUT/'geometry.json').write_text(json.dumps(results,indent=2))
print(f'PASS: {len(results)} profile route viewport/theme/language combinations. Demo comparison: {has_demo}.')
