"""Real old/current guest readers and signed-in Groups after native table publish.

Actual immutable v150, current v154 public app/Groups modules, real local SDK,
candidate guarded SQL, synthetic activity RLS. Only Group/report read fixtures
are modeled. All data and writes are confined to one disposable PGlite DB.
"""
from functools import partial
from http.server import ThreadingHTTPServer
import hashlib
import importlib.util
import json
import os
from pathlib import Path
import subprocess
from threading import Thread
from playwright.sync_api import expect,sync_playwright

ROOT=Path(__file__).resolve().parents[2]
NEXT_BATCH=os.environ.get('NATIVE_TABLE_NEXT_BATCH_FIXTURE')=='1'
OUT=ROOT/('audit/tutorial-lossless-rebind' if NEXT_BATCH else 'audit/tutorial-native-table-publish')
def load(name):
    spec=importlib.util.spec_from_file_location(name,Path(__file__).with_name(name+'.py'))
    mod=importlib.util.module_from_spec(spec);spec.loader.exec_module(mod);return mod
shared=load('tutorial-dual-reader-e2e')
groups=load('tutorial-dual-reader-groups')
groups.OUT=OUT

class Bridge(shared.Bridge):
    def __init__(self):
        self.proc=subprocess.Popen(['node','tests/browser/tutorial-native-table-reader-server.mjs'],cwd=ROOT,stdout=subprocess.PIPE,text=True)
        line=self.proc.stdout.readline()
        if not line:raise RuntimeError('Local candidate SQL native table bridge could not initialize')
        self.info=json.loads(line);self.base=self.info['url']
    def publish(self):return self._control('/__fixture_publish','POST')
    def prepare_blocked_publish(self):return self._control('/__fixture_prepare_blocked_publish','POST')
    def cleanup_blocked_publish(self):return self._control('/__fixture_cleanup_blocked_publish','POST')

def scene(page,doc,lang,width,capture=None):
    edition=doc if lang=='mn' else doc['translations']['en']
    expect(page.locator('#tutorial-reader')).to_be_visible(timeout=20000)
    expect(page.locator('#tutorial-title')).to_have_text(edition['title'],timeout=20000)
    expect(page.locator('#tutorial-summary')).to_have_text(edition['summary'])
    content=page.locator('#tutorial-content')
    for marker in [lang.upper()+'-UNCHANGED-BEFORE',lang.upper()+'-UNCHANGED-AFTER']:
        expect(content).to_contain_text(marker)
    estimate='≈ 10 min reading' if lang=='en' else '≈ 10 минут унших'
    expect(page.locator('#tutorial-meta')).to_contain_text(estimate)
    spec=edition['sections'][0]['blocks'][1]
    assert spec['type']=='table'
    table=content.locator('.tutorial-table-wrap table');expect(table).to_have_count(1)
    expect(table.locator('th')).to_have_text(spec['headers'])
    covered=set()
    for merge in spec['gridPresentation']['merges']:
        for r in range(merge['row'],merge['row']+merge['rowSpan']):
            for c in range(merge['col'],merge['col']+merge['colSpan']):
                if (r,c)!=(merge['row'],merge['col']):covered.add((r,c))
    values=[value for r,row in enumerate(spec['rows']) for c,value in enumerate(row) if (r,c) not in covered]
    expect(table.locator('td')).to_have_text(values)
    expect(table.locator('tbody tr')).to_have_count(len(spec['rows']))
    expect(table.locator('td').first).to_have_attribute('colspan','2')
    expect(content.locator('svg.graph-artboard-view')).to_have_count(1)
    expect(content.locator('svg.graph-artboard-view')).to_have_attribute('viewBox','0 0 800 480')
    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
    result=content.evaluate('''root=>({cells:[...root.querySelectorAll('.tutorial-table-wrap th,.tutorial-table-wrap td')].map(e=>{
      const s=getComputedStyle(e),r=e.getBoundingClientRect();return {tag:e.tagName,text:e.textContent,colSpan:e.colSpan,rowSpan:e.rowSpan,background:s.backgroundColor,color:s.color,w:Math.round(r.width*100)/100,h:Math.round(r.height*100)/100};}),
      graph:[...root.querySelectorAll('svg.graph-artboard-view')].map(e=>{const r=e.getBoundingClientRect();return {viewBox:e.getAttribute('viewBox'),w:Math.round(r.width*100)/100,h:Math.round(r.height*100)/100,
       texts:[...e.querySelectorAll('text')].map(t=>{const tr=t.getBoundingClientRect();return {text:t.textContent,x:Math.round((tr.x-r.x)*100)/100,y:Math.round((tr.y-r.y)*100)/100,fill:getComputedStyle(t).fill};})};})})''')
    expected_color=spec['gridPresentation']['colors'][0]['color'].lstrip('#')
    expected_rgb='rgb('+', '.join(str(int(expected_color[i:i+2],16)) for i in (0,2,4))+')'
    assert any(c['background']==expected_rgb for c in result['cells']),result['cells']
    result['visibleReadingEstimate']=estimate
    if capture:content.screenshot(path=str(OUT/(capture+'.png')),animations='disabled',timeout=20000)
    return result

def parity(a,b):
    a={'table':a['cells'],'figures':a['graph'],'visibleReadingEstimate':a['visibleReadingEstimate']}
    b={'table':b['cells'],'figures':b['graph'],'visibleReadingEstimate':b['visibleReadingEstimate']}
    shared.compare_scene(a,b)

def exact_rpc_reads(page,bridge,legacy,canonical,revision):
    info=bridge.info
    replies=page.evaluate('''async({url,id,hidden})=>{
      const {createClient}=await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm');
      const client=createClient(url,'sb_publishable_synthetic_native_reader',{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});
      const summary=[];
      for(const name of ['get_tutorials','get_published_tutorial']){
        for(const canonical of [false,true]){
          let q=name==='get_tutorials'?client.rpc(name):client.rpc(name,{p_id:id});
          if(canonical)q=q.setHeader('x-erdene-tutorial-reader','canonical-v1');
          const r=await q;summary.push({name,canonical,status:r.status,error:r.error,data:r.data});
        }
      }
      for(const canonical of [false,true]){
        let q=client.rpc('get_published_tutorial',{p_id:hidden});if(canonical)q=q.setHeader('x-erdene-tutorial-reader','canonical-v1');
        const r=await q;summary.push({name:'hidden',canonical,status:r.status,error:r.error,data:r.data});
      }
      return summary;
    }''',dict(url=bridge.base,id=info['id'],hidden=info['unpublished']))
    assert all(r['status']==200 and r['error'] is None for r in replies),replies
    meta={}
    for r in replies:
        if r['name']=='hidden':assert r['data'] is None;continue
        expected=canonical if r['canonical'] else legacy
        if r['name']=='get_tutorials':
            assert [x['body']['id'] for x in r['data']]==[info['id'],info['control']]
            assert [(x['body']['order'],x['revision']) for x in r['data']]==[(1,revision),(2,3)]
            row=r['data'][0]
        else:row=r['data']
        assert row['body']==expected and row['revision']==revision
        value={k:v for k,v in row.items() if k!='body'}
        if r['name'] in meta:assert value==meta[r['name']]
        else:meta[r['name']]=value
    return {'revision':revision,'listOrder':[info['id'],info['control']],'hiddenAbsent':True,'exactBothBodies':True,'metadata':meta}

def old_writer_guard(page,bridge,legacy,revision):
    group=bridge.info['group']
    def old_rpc(rpc,draft_revision):
        return page.evaluate('''async({url,group,body,revision,rpc,draftRevision})=>{
          const {createClient}=await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm');
          const client=createClient(url,'sb_publishable_synthetic_native_reader',{accessToken:async()=>group.token});
          // Immutable old request envelope: no writer marker, current revision
          // and, for Publish, a legitimate existing saved draft token.
          const r=await client.rpc(rpc,{p_id:body.id,p_body:body,p_base_revision:revision,p_draft_revision:draftRevision,p_actor:group.actor});
          return {rpc,status:r.status,code:r.error?.code,message:r.error?.message};
        }''',dict(url=bridge.base,group=group,body=legacy,revision=revision,rpc=rpc,draftRevision=draft_revision))
    saved=old_rpc('admin_save_tutorial_draft',0)
    draft=bridge.prepare_blocked_publish();assert draft['draftRevision']>=1
    try:published=old_rpc('admin_publish_tutorial_draft',draft['draftRevision'])
    finally:assert bridge.cleanup_blocked_publish()=={'cleared':True}
    result=[saved,published]
    assert all(r['status']==400 and 'GRAPH_WRITER_UPGRADE_REQUIRED' in r['message'] for r in result),result
    return result

def runtime_fingerprints():
    files=['supabase/proposals/tutorial-native-table-projector.sql','supabase/proposals/tutorial-native-table-publish.sql',
           'tests/tutorial-native-table-publish-database.mjs','index.html','app.js','tutorials.js','tutorial-block-renderer.js',
           'tutorial-public-reader.js','groups.js','report-activity.js','tutorial-native-grid.js']
    if NEXT_BATCH:files+=['tools/build-tutorial-native-table-publish.mjs','tools/tutorial-lossless-native-schema.mjs',
      'tools/tutorial-jsonb-lossless-batch.mjs','tools/tutorial-jsonb-reconciliation.mjs']
    return {f:hashlib.sha256((ROOT/f).read_bytes()).hexdigest() for f in files}

def exercise(browser,width):
    fingerprints=runtime_fingerprints()
    bridge=Bridge();assets=[shared.Assets('a91afab'),shared.Assets(None)]
    servers=[ThreadingHTTPServer(('127.0.0.1',0),partial(shared.Handler,assets=a,bridge=bridge)) for a in assets]
    for s in servers:Thread(target=s.serve_forever,daemon=True).start()
    bases=[f'http://127.0.0.1:{s.server_port}' for s in servers];contexts=[];wires=[];errors=[]
    try:
        info=bridge.info;lang='mn' if width>=700 else 'en';other='en' if lang=='mn' else 'mn';pages=[]
        result={'width':width,'sdkVersion':shared.SDK_VERSION,'measurements':{},'rawChecks':{}}
        if NEXT_BATCH:
            owner=info['ownerMigration'];assert owner['schemaProfile']=='native-table-publish' and owner['exactRawBody']
            assert owner['revision']==info['revision'] and owner['overlays']==2 and owner['history']==1
            result['ownerMigration']=owner
        for tag,base in zip(['old','current'],bases):
            ctx,page,error,wire=shared.mount(browser,base,bridge,width,lang);contexts.append(ctx);pages.append(page);errors.append(error);wires.append(wire)
            result['measurements'][tag+'Before']=scene(page,info['original'],lang,width,f'reader-{width}-{tag}-before-{lang}')
        parity(result['measurements']['oldBefore'],result['measurements']['currentBefore'])
        old,current=pages
        result['rawChecks']['before']=exact_rpc_reads(old,bridge,info['original'],info['canonical'],info['revision'])
        assert bridge.publish()=={'published':True,'revision':info['revision']+1,'overlays':2,'history':2,'drafts':0}
        # Initially loaded old tab remains the old revision in memory. Pure
        # internal navigation must not mix new canonical and old table data.
        old_reads=shared.capture_rpc_count(bridge,bases[0])
        old.evaluate("()=>location.hash='#tutorials'")
        expect(old.locator('#tutorial-grid a.tutorial-card')).to_have_count(2)
        old.locator('#tutorial-grid a[href="#tutorial/'+info['id']+'"]').click()
        parity(result['measurements']['oldBefore'],scene(old,info['original'],lang,width))
        assert shared.capture_rpc_count(bridge,bases[0])==old_reads
        for tag,page in zip(['old','current'],pages):
            page.reload(wait_until='domcontentloaded',timeout=30000)
            result['measurements'][tag+'After']=scene(page,info['editedLegacy'],lang,width,f'reader-{width}-{tag}-after-{lang}')
        parity(result['measurements']['oldAfter'],result['measurements']['currentAfter'])
        # Only table content/style/structure changed; the surrounding graph
        # retains geometry and labels, independent of layout below the table.
        for tag in ['old','current']:
            assert result['measurements'][tag+'Before']['graph']==result['measurements'][tag+'After']['graph']
        for tag,base in zip(['old','current'],bases):
            ctx,page,error,wire=shared.mount(browser,base,bridge,width,lang);contexts.append(ctx);errors.append(error);wires.append(wire)
            parity(result['measurements'][tag+'After'],scene(page,info['editedLegacy'],lang,width,f'reader-{width}-{tag}-reopened-{lang}'))
            ctx.close();contexts.remove(ctx)
        for tag,page in zip(['old','current'],pages):
            shared.switch_lang(page,other)
            result['measurements'][tag+'OtherLocale']=scene(page,info['editedLegacy'],other,width,f'reader-{width}-{tag}-after-{other}')
        parity(result['measurements']['oldOtherLocale'],result['measurements']['currentOtherLocale'])
        for tag,page in zip(['old','current'],pages):
            result['rawChecks'][tag+'After']=exact_rpc_reads(page,bridge,info['editedLegacy'],info['editedNative'],info['revision']+1)
        result['oldWriterGuard']=old_writer_guard(old,bridge,info['editedLegacy'],info['revision']+1)
        assert not any(errors),errors
        events=bridge.events()
        public=[e for e in events if e.get('name') in ('get_tutorials','get_published_tutorial')]
        assert all(e['role']=='anon' and e['uid'] is None for e in public)
        for origin,mode in zip(bases,[None,'canonical-v1']):
            for phase,revision in [('mapped-before-edit',info['revision']),('native-table-published',info['revision']+1)]:
                assert any(e['name']=='get_tutorials' and e['origin']==origin and e['requestHeader']==mode and e['phase']==phase and e['returnedRevision']==revision for e in public)
        actual=[x for group in wires for x in group]
        assert len(actual)==len(public),(len(actual),len(public))
        for x in actual:
            assert x['status']==200 and x['mode']==('canonical-v1' if x['requestHeader']=='canonical-v1' else 'legacy')
            assert x['cacheControl']=='no-store' and shared.HEADER in x['vary'].lower()
        writer=[e for e in events if e.get('oldWriterRejected')]
        assert len(writer)==2 and all(x['stateUnchanged'] for x in writer)
        result['wireHeaders']=actual;result['publicEvents']=public;result['guardEvents']=writer
        for asset in assets:assert {'app.js','tutorials.js','index.html','tutorial-block-renderer.js'}<=asset.served
        for ctx in contexts:ctx.close()
        contexts.clear()
        # Reuse the existing real Groups integration (immutable modules, real
        # SDK, owner activity SQL) on the new *published* projections.
        bridge.info={**info,'original':info['editedLegacy'],'canonical':info['editedNative']}
        result['groups']=[groups.exercise(browser,bridge,'a91afab',width),groups.exercise(browser,bridge,None,width)]
        assert runtime_fingerprints()==fingerprints,'Candidate changed during actual browser run'
        result['runtimeFilesSha256']=fingerprints
        result['sourceRefs']=['a91afab','v154 '+subprocess.check_output(['git','rev-parse','HEAD'],cwd=ROOT,text=True).strip()]
        print(f'PASS {width}px native-table publish, old/current reader cache/reload/reopen, both locales, exact dual RPCs, old writer guard, both Groups dialects',flush=True)
        return result
    finally:
        for ctx in contexts:ctx.close()
        for s in servers:s.shutdown();s.server_close()
        for a in assets:a.close()
        bridge.close()

if __name__=='__main__':
    OUT.mkdir(parents=True,exist_ok=True)
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'),args=['--no-sandbox','--disable-dev-shm-usage'])
        reports=[]
        for width in [1280,390]:
            reports.append(exercise(browser,width))
            (OUT/('synthetic-native-next-batch-reader-proof.json' if NEXT_BATCH else 'synthetic-native-reader-proof.json')).write_text(json.dumps(reports,ensure_ascii=False,indent=2)+'\n')
        browser.close()
