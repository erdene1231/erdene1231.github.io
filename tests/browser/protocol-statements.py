"""Exact v147 native reader + admin entry paths; synthetic Supabase only."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
import os
from pathlib import Path
import subprocess
from threading import Thread
from playwright.sync_api import expect, sync_playwright

ROOT=Path(__file__).resolve().parents[2]
fixtures=json.loads(subprocess.check_output(['node','--input-type=module','-e',"""
import fs from 'node:fs';
import {fixture,multiPhase,multiInstance} from './tests/protocol-statement-fixture.mjs';
const p=fixture({blocks:[multiPhase,multiInstance]});
const c={...fixture({mode:false,blocks:['literal input\\n','literal output\\n'],metadata:{level:'Practice'}}),
 id:'fixture-batch',number:9922,title:'Local batch fixture'};
const invalid={...fixture({metadata:{level:'Practice',tags:['dp']}}),id:'fixture-invalid',number:9923,title:'Invalid protocol fixture'};
const api={...c,...JSON.parse(fs.readFileSync('audit/apio-statements/2024-MAGIC-SHOW.json','utf8')),id:'task-1006',number:1006,title:'Magic Show',source:'APIO',ref:'APIO24_show',url:'https://oj.uz/problem/view/APIO24_show',tags:['communication']};
const combo={...api,...JSON.parse(fs.readFileSync('audit/ioi-statements/2018-COMBO.json','utf8')),id:'task-711',number:711,title:'IOI 2018 — Combo',source:'IOI',ref:'IOI18_combo',url:'https://oj.uz/problem/view/IOI18_combo',tags:['interactive']};
const doll={...api,...JSON.parse(fs.readFileSync('audit/ioi-statements/2018-DOLL.json','utf8')),id:'task-927',number:927,title:'Mechanical Doll',source:'IOI',ref:'IOI18_doll',url:'https://oj.uz/problem/view/IOI18_doll',tags:['constructive algorithms','bitmasks']};
console.log(JSON.stringify([p,c,invalid,api,combo,doll]));
"""],cwd=ROOT,text=True))
body_fields=['statement','statementProvenance']
meta=[{**{k:v for k,v in p.items() if k not in body_fields},'revision':1,'hasStatement':True} for p in fixtures]
bodies={p['id']:{'body':{k:p[k]for k in body_fields},'revision':1}for p in fixtures}
STUB=r'''
export function createClient(){return window.testClient;}
'''
INIT=r'''
window.calls=[];window.login=null;
window.testClient={
 auth:{getSession:async()=>({data:{session:window.login}}),onAuthStateChange(cb){window.authCb=cb;}},
 from(table){
  return {select(){return {eq(key,id){
    if(table==='problem_catalog')window.calls.push({name:'public-statement',id});
    return {maybeSingle:async()=>({data:table==='problem_catalog'?window.bodies[id]:null})};
  }};},upsert:async()=>({data:[]})};
 },
 async rpc(name,args){
  window.calls.push({name,args});
  if(name==='get_catalog')return {data:{problems:window.meta,knownIds:window.meta.map(p=>p.id)}};
  if(name==='is_admin')return {data:!!window.login};
  if(name==='get_admin_catalog')return {data:window.meta};
  if(name==='admin_import_learning_problems')return {error:{code:'22023',message:'Priority must be low, medium or high.'}};
  if(name==='admin_save_problem'){
   if(args.p_body.statementProvenance?.capabilityProbe)return {error:{code:'22023',message:'NATIVE_STATEMENT_PROVENANCE_WITHOUT_BODY'}};
   const p=window.meta.find(x=>x.number===args.p_number);
   window.lastSave=structuredClone(args.p_body);
   return {data:{...p,...args.p_body,hasStatement:true,revision:args.p_revision+1}};
  }
  return {data:[]};
 }
};
'''
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*a): pass

server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(ROOT)))
Thread(target=server.serve_forever,daemon=True).start()
base=f'http://127.0.0.1:{server.server_port}'
try:
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/usr/bin/chromium'),args=['--no-sandbox','--disable-dev-shm-usage','--disable-gpu','--renderer-process-limit=1'])
        for width,theme in [(1440,'dark'),(390,'light'),(1440,'light'),(390,'dark')]:
            page=browser.new_page(viewport={'width':width,'height':930},color_scheme=theme)
            page.add_init_script('window.meta='+json.dumps(meta)+';window.bodies='+json.dumps(bodies)+';'+INIT)
            errors=[];seen=[]
            page.on('pageerror',lambda e:errors.append(str(e)))
            page.on('request',lambda r:seen.append(r.url))
            def route(r):
                u=r.request.url
                if '@supabase/supabase-js' in u:r.fulfill(content_type='text/javascript',body=STUB)
                elif u.startswith(base+'/config.js'):r.fulfill(content_type='text/javascript',body='window.THINK_CP_CONFIG={supabaseUrl:"https://fixture.invalid",supabaseKey:"fixture",problemBackendVersion:32,problemStatementStorage:"catalog-inline-v1"};')
                elif not u.startswith(base):r.abort()
                else:r.continue_()
            page.route('**/*',route)
            page.goto(base+'/index.html#library',wait_until='domcontentloaded')
            page.wait_for_function("calls.some(x=>x.name==='get_catalog')")
            assert page.evaluate("!meta.some(x=>Object.hasOwn(x,'statement')) && !calls.some(x=>x.name==='public-statement')")
            for pid in ['fixture-protocol','fixture-batch','fixture-invalid','task-1006','task-711','task-927']:
                page.goto(base+'/index.html#problem/'+pid,wait_until='domcontentloaded')
                root=page.locator('#problem-statement')
                if pid=='fixture-invalid':
                    expect(root.get_by_role('status')).to_contain_text('ачаалсангүй')
                    assert not root.locator('pre code').count()
                    continue
                for lang in ('mn','en'):
                    root.locator('select').select_option(lang)
                    article=root.locator('article')
                    expect(article).to_have_attribute('lang',lang)
                    expect(article.locator('mjx-container').first).to_be_attached(timeout=15000)
                    assert not article.locator('mjx-merror,[data-mjx-error]').count()
                    ver=bodies[pid]['body']['statement']
                    if lang=='en':ver=ver['translations']['en']
                    expected=[b['text']for b in ver['sections'][4]['blocks']if b['type']=='code']
                    if pid in ('task-1006','task-711','task-927'):
                        trace=article.locator('section').nth(4).locator('tbody tr')
                        assert [row.locator('td').all_text_contents() for row in trace.all()]==next(b['rows'] for b in ver['sections'][4]['blocks'] if b['type']=='table')
                        assert not article.locator('section').nth(4).locator('pre code').count()
                        expect(root.get_by_role('status')).to_contain_text('Erdene Club')
                        assert article.get_by_role('link',name='oj.uz',exact=False).count()>0
                        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'),(pid,lang,width)
                        if pid=='task-927':
                            # Exercise the real typed graph renderer, not just the example data.
                            graphs=article.locator('.graph-artboard-view')
                            expect(graphs).to_have_count(4)
                            for graph in graphs.all():
                                graph.scroll_into_view_if_needed()
                                expect(graph.locator('.graph-shape').first).to_be_visible()
                            assert sorted(graphs.last.locator('text').all_text_contents()) == sorted(['0','1','2','3','4','-1','-2','X','Y','X','Y'])
                            assert article.locator('section').nth(5).locator('pre code').inner_text().strip()=='4 4\n1 2 1 3'
                            assert not article.locator('section').nth(4).locator('pre').count()
                            assert article.locator('a[href$=".jpg"]').count()==4
                        continue
                    assert article.locator('pre code').all_text_contents()==expected,(pid,lang)
                    assert article.locator('section').last.locator('a').get_attribute('rel')=='noopener noreferrer'
                    assert article.locator('section').last.locator('a').get_attribute('href')==fixtures[0]['url']
                    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'),(pid,lang,width)
                    if pid=='fixture-protocol':
                        expect(root.get_by_role('status')).to_contain_text('Erdene Club')
                        assert not root.get_by_role('button',name='Submit',exact=True).count()
                    else:expect(root.get_by_role('status')).to_have_text('')
            assert page.evaluate("!calls.some(c=>c.name.startsWith('admin_'))")
            for n in ('app','admin','problem-store','problem-statement','problem-statement-policy'):
                assert any(f'/{n}.js?v=147' in u for u in seen),n
                assert not any(f'/{n}.js?v=146' in u for u in seen),n
            if width==1440 and theme=='dark':
                page.evaluate("""window.login={user:{id:'00000000-0000-0000-0000-000000000001',email:'fixture@example.invalid'}};authCb('SIGNED_IN',login);""")
                page.locator('#admin-nav').wait_for(state='visible')
                page.evaluate("location.hash='#admin-section'")
                page.locator('#admin-section').wait_for(state='visible')
                page.get_by_role('button',name='Засах бодлого сонгох…',exact=True).click()
                chooser=page.get_by_role('dialog',name='Бодлого сонгох')
                chooser.get_by_role('checkbox',name='Local protocol fixture',exact=False).check()
                chooser.locator('[data-selection-apply]').click()
                editor=page.locator('#admin-statement-document')
                editor.locator('summary').first.click()
                picker=editor.locator('select[aria-describedby=admin-statement-example-mode-help]')
                expect(picker).to_have_value('protocol-v1')
                expect(editor.locator('#admin-statement-example-mode-help')).to_contain_text('[grader phase=1]')
                picker.select_option('grader-api-v1')
                expect(editor.locator('#admin-statement-example-mode-help')).to_contain_text('grader/program')
                picker.select_option('')
                expect(editor.locator('#admin-statement-example-mode-help')).to_be_hidden()
                picker.select_option('protocol-v1')
                expect(editor.locator('#admin-statement-example-mode-help')).to_be_visible()
                editor.locator('input[maxlength="200"]').fill('Reviewed in native admin')
                assert editor.locator('select').evaluate_all("(els)=>els.filter(x=>[...x.options].some(o=>o.value==='Text')).every(x=>x.value==='Text')")
                attest=editor.locator('input[type=checkbox]').first
                expect(attest).not_to_be_checked()
                attest.check()
                page.locator('#admin-save-statement').click()
                page.wait_for_function("window.lastSave?.statement?.title==='Reviewed in native admin'")
                saved=page.evaluate('lastSave')
                assert saved['statement']['exampleMode']=='protocol-v1'
                assert saved['statement']['translations']==fixtures[0]['statement']['translations']
                assert saved['statement']['sections']==fixtures[0]['statement']['sections']
            assert not errors,errors
            page.close()
        browser.close()
        print('PASS: native v147 public 40 valid locale/theme/size scenarios including all three API traces and four native Doll figures, exact readable protocol/batch, invalid format fails closed, no writes; authenticated native Editor saves protocol unchanged after re-review.')
finally:
    server.shutdown()
