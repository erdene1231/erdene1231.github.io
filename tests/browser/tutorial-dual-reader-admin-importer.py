"""Immutable v150 Admin import button against the migrated local dual-reader SQL.

Only the local public list goes to the HTTP bridge. A store selection is recorded
before the SDK sends it. No lesson, draft, account, or progress write is issued.
Run with CHROMIUM_PATH and the real SDK as for tutorial-dual-reader-e2e.py.
"""
from functools import partial
from http.server import ThreadingHTTPServer
import json
import os
from pathlib import Path
import runpy
from threading import Thread
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright

support=runpy.run_path(str(Path(__file__).with_name('tutorial-dual-reader-e2e.py')))
REF='a91afab06861d21787b32ef66a10dfbb058d50e8'
BLOB='9554f909070111080eff338b659bd2707c9fb9e4'
MISSING='synthetic-absent-import-candidate'
MODE='canonical-v1'


class ImporterHandler(support['Handler']):
    def do_GET(self):
        path=urlsplit(self.path).path
        if path=='/importer-fixture':
            data=b'<!doctype html><html lang="mn"><meta name="viewport" content="width=device-width, initial-scale=1"><body><main id="learning-admin-body"></main></body></html>'
            media='text/html'
        else:
            content={'/curriculum.json':{'order':[],'lessons':{},'backlog':[]},
                     '/study-plan.json':{'id':'fixture-plan','days':[{'required':[],'challenge':[]} for _ in range(100)]},
                     '/tutorial-editions.json':{'editions':{}},'/learning-problems.json':{'problems':[]}}
            if path not in content:return super().do_GET()
            data=json.dumps(content[path]).encode();media='application/json'
        self.send_response(200);self.send_header('Content-Type',media);self.send_header('Content-Length',str(len(data)))
        self.end_headers();self.wfile.write(data)


def exercise(browser,width,base,bridge):
    ctx=browser.new_context(viewport={'width':width,'height':900},has_touch=width<600,is_mobile=width<600)
    failures=[]
    def route(r):
        if r.request.url==support['SDK_URL']:
            r.fulfill(content_type='text/javascript',headers={'Access-Control-Allow-Origin':'*'},body=support['SDK'])
        else:
            failures.append(urlsplit(r.request.url).path);r.abort()
    ctx.route(lambda u:not (u.startswith(base+'/') or u==bridge.base+'/rest/v1/rpc/get_tutorials'),route)
    page=ctx.new_page()
    page.on('pageerror',lambda e:failures.append(str(e)))
    page.on('requestfailed',lambda r:failures.append((urlsplit(r.url).path,r.failure)))
    try:
        page.goto(base+'/importer-fixture#learning-admin',wait_until='domcontentloaded')
        i=bridge.info
        page.evaluate('''async({url,actor,token,mapped,control,missing})=>{
          window.THINK_CP_CONFIG={course100Version:2};
          const {createClient}=await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm');
          const {setupLearning}=await import('/learning.js?v=150');
          window.selections=[];
          window.reads=[];
          const client=createClient(url,'sb_publishable_local_browser_fixture',{
            accessToken:async()=>token,global:{fetch:async(input,init)=>{
              const path=new URL(input).pathname;
              if(path==='/rest/v1/rpc/admin_store_learning_tutorial'){
                const args=JSON.parse(init.body);
                selections.push({id:args.p_body.id,revision:args.p_revision});
                return Response.json({}); // No request leaves this browser.
              }
              if(path!=='/rest/v1/rpc/get_tutorials')throw Error('Unexpected SDK request');
              const response=await fetch(input,init);
              const rows=await response.clone().json();
              reads.push({ids:rows.map(r=>[r.body.id,r.body.order,r.revision]),
                optIn:new Headers(init.headers).get('x-erdene-tutorial-reader'),
                blockType:rows.find(r=>r.body.id===mapped.id)?.body.sections[0].blocks[1].type});
              return response;
            }}
          });
          // These candidates are supplied independently of the reader result.
          // A dropped mapped row must cause a visible duplicate selection.
          const all=[mapped,{...mapped,id:control,title:'Synthetic existing control',order:2}];
          const absent={...mapped,id:missing,title:'Synthetic new candidate',order:3};
          const store={get:()=>({}),all:()=>({}),accountChanged:async()=>{}};
          const ui=await setupLearning({isAdmin:()=>true,user:()=>({id:actor}),client:()=>client,
            problems:()=>[],progress:()=>({}),learningStore:store});
          ui.setTopics(all);
          window.includeAbsent=()=>ui.setTopics([...all,absent]);
          window.canonicalList=async()=>{
            const result=await client.rpc('get_tutorials').setHeader('x-erdene-tutorial-reader','canonical-v1');
            if(result.error)throw Error('Canonical control read failed');
          };
        }''',{'url':bridge.base,'actor':i['group']['actor'],'token':i['group']['token'],
              'mapped':i['original'],'control':i['control'],'missing':MISSING})
        add=page.get_by_role('button',name='Шинэ tutorial нэмэх',exact=True)
        status=page.locator('.learning-import-log')
        expect(add).to_be_visible()
        start=len(bridge.events())
        add.click()
        expect(status).to_contain_text('0 шинэ tutorial нэмлээ.')
        assert page.evaluate('selections')==[]
        page.evaluate('canonicalList()')
        page.evaluate('includeAbsent()')
        add.click()
        expect(status).to_contain_text('1 шинэ tutorial нэмлээ.')
        assert page.evaluate('selections')==[{'id':MISSING,'revision':0}]
        reads=page.evaluate('reads')
        expected=[[i['id'],1,i['revision']+1],[i['control'],2,3]]
        assert len(reads)==3 and all(r['ids']==expected for r in reads),reads
        assert [r['optIn'] for r in reads]==[None,MODE,None],reads
        assert [r['blockType'] for r in reads]==['table','diagram','table'],reads
        sql=[e for e in bridge.events()[start:] if not e.get('preflight')]
        assert [e['name'] for e in sql]==['get_tutorials']*3,sql
        assert [e['requestHeader'] for e in sql]==[None,MODE,None],sql
        assert all(e['role']=='authenticated' and e['uid']==i['group']['actor'] and e['phase']=='migrated' for e in sql),sql
        assert not failures,failures
        print(f'PASS {width}px v150 Admin importer: 2 matching ordered public (id, order, revision) tuples; migrated lesson retained, hidden lesson absent; no duplicate selection; only absent control selected with revision 0, zero write requests.',flush=True)
    finally:
        ctx.close()


if __name__=='__main__':
    os.environ['DUAL_READER_GROUPS_FIXTURE']='1'  # Existing synthetic authenticated SQL role in bridge.
    bridge=support['Bridge']()
    assets=support['Assets'](REF)
    server=ThreadingHTTPServer(('127.0.0.1',0),partial(ImporterHandler,assets=assets,bridge=bridge))
    Thread(target=server.serve_forever,daemon=True).start()
    try:
        assert assets.files['learning.js'].decode()==BLOB
        assert bridge.migrate()['positions']==6
        with sync_playwright() as pw:
            browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'),args=['--no-sandbox','--disable-dev-shm-usage'])
            for width in (1280,390):exercise(browser,width,f'http://127.0.0.1:{server.server_port}',bridge)
            browser.close()
        assert 'learning.js' in assets.served and 'tutorial-public-reader.js' not in assets.served
    finally:
        server.shutdown();server.server_close();assets.close();bridge.close()
