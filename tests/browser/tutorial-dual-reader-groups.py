"""Immutable v150 signed-in Groups report, real SDK and local dual-reader SQL.

Only the synthetic fixture's group/report reads are mocked. Learning-record
owner isolation uses the repository's actual RLS schema and public tutorial
list/single reads use the actual proposed SQL as authenticated. Never saves.
"""
import importlib.util
import json
import os
from functools import partial
from threading import Thread
from http.server import ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import expect, sync_playwright

ROOT=Path(__file__).resolve().parents[2]
shared=importlib.util.spec_from_file_location('dual_reader_e2e',Path(__file__).with_name('tutorial-dual-reader-e2e.py'))
mod=importlib.util.module_from_spec(shared);shared.loader.exec_module(mod)
OUT=ROOT/'audit/tutorial-dual-reader-rollout'
os.environ['DUAL_READER_GROUPS_FIXTURE']='1'

def exercise(browser,bridge,ref,width):
    source=mod.Assets(ref)
    server=ThreadingHTTPServer(('127.0.0.1',0),partial(mod.Handler,assets=source,bridge=bridge))
    Thread(target=server.serve_forever,daemon=True).start()
    base=f'http://127.0.0.1:{server.server_port}'
    info=bridge.info;group=info['group'];tag='old-v150' if ref else 'candidate'
    expected_mode='legacy' if ref else 'canonical-v1'
    ctx=browser.new_context(viewport={'width':width,'height':900},has_touch=width<700)
    def local(url):
        return url.startswith(base+'/') or url.startswith(bridge.base+'/rest/v1/')
    def intercepted(url):
        return not local(url) or (url.startswith(base+'/') and urlsplit(url).path in ('/app.js','/navigation.js'))
    def route(r):
        if r.request.url==mod.SDK_URL:
            r.fulfill(status=200,headers={'Content-Type':'application/javascript','Access-Control-Allow-Origin':'*'},body=mod.SDK)
        elif r.request.url.startswith(base+'/'):
            # Same as the existing Groups browser fixture: isolate real Groups
            # initialization from unrelated app/account services. The module,
            # template and event handlers themselves remain immutable.
            r.fulfill(status=200,content_type='text/javascript',body='')
        else:r.abort()
    ctx.route(intercepted,route)
    page=ctx.new_page();errors=[];wire=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    def response(r):
        if r.request.method=='POST' and '/rest/v1/rpc/get_tutorials' in r.url:
            wire.append({'mode':r.headers.get(mod.ACK),'requestHeader':r.request.headers.get(mod.HEADER),'status':r.status})
    page.on('response',response)
    ctx.add_init_script("""const RealDate=Date;window.clock='2026-10-31T12:00:00Z';window.Date=class extends RealDate{constructor(...a){super(...(a.length?a:[clock]));}static now(){return new RealDate(clock).getTime();}};
      localStorage.setItem('erdene:site-language','mn');localStorage.setItem('erdene:tutorial-language','mn');""")
    before_events=len(bridge.events())
    try:
        page.goto(base+'/index.html#groups/'+group['id'],wait_until='domcontentloaded',timeout=30000)
        page.evaluate('''async({info,group,version})=>{
          const {setupGroups}=await import('/groups.js?v='+version);
          const {createClient}=await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm');
          window.client=createClient(info.url,'sb_publishable_local_groups_fixture',{accessToken:async()=>group.token});
          window.groupsUI=setupGroups({client:()=>client,user:()=>({id:group.actor}),problems:()=>[],openAccount:()=>{}});
          document.getElementById('groups').hidden=false;
        }''',dict(info={'url':info['url']},group=group,version='150' if ref else '154'))
        own=page.locator('#group-own-report');expect(own).to_be_enabled(timeout=20000);own.click()
        dialog=page.locator('#group-report-editor');expect(dialog).to_be_visible()
        button=page.locator('#group-report-add-tutorials');expect(button).to_be_visible()
        topics=page.locator('#group-report-topics');manual=group['report']['topics'];assert topics.input_value()==manual
        button.click();expect(button).to_be_enabled(timeout=20000)
        current_title=info['original']['title'];link=base+'/index.html#tutorial/'+info['id']
        expected=manual+current_title+' — '+link
        assert topics.input_value()==expected,topics.input_value()
        expect(page.locator('#group-report-today-message')).to_contain_text('1 мөр')
        button.click();expect(button).to_be_enabled(timeout=20000)
        assert topics.input_value()==expected and topics.input_value().count('#tutorial/'+info['id'])==1
        assert info['control'] not in topics.input_value()
        expect(page.locator('#group-report-today-message')).to_contain_text('давхардаагүй')
        for field,key in [('problems','solved_problems'),('difficulty','difficulty'),('notes','notes')]:
            assert page.locator('#group-report-'+field).input_value()==group['report'][key]
        assert page.locator('#group-report-count').input_value()=='9'
        assert not any(errors),errors
        events=bridge.events()[before_events:]
        group_rpcs=[e for e in events if e.get('name')=='get_tutorials']
        owner_reads=[e for e in events if e.get('name')=='group-owner-activity']
        assert len(group_rpcs)==len(wire)==len(owner_reads)==2,(group_rpcs,wire,owner_reads)
        assert all(e['role']=='authenticated' and e['uid']==group['actor'] and e['returnedRevision']==info['revision']+1
               and e['requestHeader']==(None if ref else 'canonical-v1') and e['modern']==(not ref) for e in group_rpcs),group_rpcs
        assert all(r['mode']==expected_mode and r['status']==200 and r['requestHeader']==(None if ref else 'canonical-v1') for r in wire),wire
        assert all(e['role']=='authenticated' and e['uid']==e['filter']==group['actor'] and e['kind']=='tutorial' and
                   e['fields']=='kind,key,value' and e['offset']==0 and e['limit']==500 and set(e['keys'])=={info['id'],info['control']} for e in owner_reads),owner_reads
        assert not any(e.get('write') for e in events),events
        dialog.screenshot(path=str(OUT/f'groups-{tag}-{width}.png'),animations='disabled')
        # Closing and reopening does not persist the textarea append. Never
        # click Save. The same previously loaded report remains unchanged.
        page.locator('[data-group-close="group-report-editor"]').click();expect(dialog).not_to_be_visible()
        own.click();expect(dialog).to_be_visible();assert topics.input_value()==manual
        page.locator('[data-group-close="group-report-editor"]').click()
        # Real SDK reads both projections using the same signed-in synthetic
        # actor. Compare IDs, titles, order, whole metadata and revisions.
        reads=page.evaluate('''async({id,otherActor})=>{
          const list1=await client.rpc('get_tutorials');
          const list2=await client.rpc('get_tutorials').setHeader('x-erdene-tutorial-reader','canonical-v1');
          const one1=await client.rpc('get_published_tutorial',{p_id:id});
          const one2=await client.rpc('get_published_tutorial',{p_id:id}).setHeader('x-erdene-tutorial-reader','canonical-v1');
          const other=await client.from('learning_records').select('kind,key,value').eq('user_id',otherActor).eq('kind','tutorial').order('key').range(0,499);
          return [list1,list2,one1,one2,other].map(r=>({status:r.status,error:r.error,data:r.data}));
        }''',dict(id=info['id'],otherActor=group['otherActor']))
        assert all(r['status']==200 and r['error'] is None for r in reads),reads
        legacy,canonical,single_legacy,single_canonical,rls=reads
        assert [r['body']['id'] for r in legacy['data']]==[info['id'],info['control']]
        def metas(data):
            return [{**{k:v for k,v in r.items() if k!='body'},'id':r['body']['id'],'title':r['body']['title'],'order':r['body']['order']} for r in data]
        assert metas(legacy['data'])==metas(canonical['data'])
        assert legacy['data'][0]['body']==single_legacy['data']['body']==info['original']
        assert canonical['data'][0]['body']==single_canonical['data']['body']==info['canonical']
        assert metas([single_legacy['data']])==metas([single_canonical['data']]) # Endpoint-specific metadata shapes are stable.
        assert all(metas([single_legacy['data']])[0][k]==metas(legacy['data'])[0][k] for k in ('id','title','order','revision'))
        assert rls['data']==[]  # Another synthetic author's today's record is not readable.
        end_events=bridge.events()[before_events:]
        assert all(not e.get('write') for e in end_events)
        assert any(e.get('name')=='group-owner-activity' and e['filter']==group['otherActor'] and e['uid']==group['actor'] and e['keys']==[] for e in end_events)
        assert 'groups.js' in source.served and 'report-activity.js' in source.served
        print(f'PASS {tag} {width}px: signed-in actual Groups added current tutorial once; two click reads scoped to owner, no report write, dual metadata and real RLS parity',flush=True)
        return {'ref':ref or 'candidate worktree','width':width,'sdkVersion':mod.SDK_VERSION,
                'groupWorkflowReads':group_rpcs,'groupWireHeaders':wire[:2],'ownerReads':owner_reads,'foreignOwnerRows':0,
                'legacyCanonicalMetadata':metas(legacy['data']),'noReportWrites':True,'unchangedAfterClose':True,
                'addedTitle':current_title,'addedFragment':'#tutorial/'+info['id'],'addedExactlyOnce':True}
    finally:
        ctx.close();server.shutdown();server.server_close();source.close()

if __name__=='__main__':
    OUT.mkdir(parents=True,exist_ok=True)
    bridge=mod.Bridge()
    try:
        migration=bridge.migrate();assert migration=={'migrated':True,'revision':8,'positions':6,'overlays':6}
        results=[]
        with sync_playwright() as pw:
            browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'),args=['--no-sandbox','--disable-dev-shm-usage'])
            for ref,width in [('a91afab',1280),('a91afab',390),(None,1280)]:
                results.append(exercise(browser,bridge,ref,width))
            browser.close()
        (OUT/'synthetic-groups-reader-proof.json').write_text(json.dumps({'migration':migration,'results':results},ensure_ascii=False,indent=2)+'\n')
    finally:bridge.close()
