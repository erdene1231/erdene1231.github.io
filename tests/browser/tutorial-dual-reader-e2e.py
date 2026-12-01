"""Actual anonymous browser route through both v154 SQL readers, no live service.

Requires the locally pinned @supabase/supabase-js UMD bundle (real SDK),
Playwright/Chromium and the shared isolated PGlite fixture. Local CORS is
explicitly modeled; hosted CORS rollout is a separate release check.
"""
from functools import partial
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import hashlib
import json
import mimetypes
import os
from pathlib import Path
import subprocess
from threading import Lock, Thread
from urllib.parse import unquote, urlsplit
from urllib.request import Request, urlopen

from playwright.sync_api import expect, sync_playwright

ROOT=Path(__file__).resolve().parents[2]
OUT=Path(os.environ.get('DUAL_READER_EVIDENCE',ROOT/'audit/tutorial-dual-reader-rollout'))
SDK_URL='https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm'
PACKAGE=ROOT/'node_modules/@supabase/supabase-js'
SDK_VERSION=json.loads((PACKAGE/'package.json').read_text())['version']
# Use the real installed SDK code, not a rewritten .rpc or setHeader mock.
SDK=(PACKAGE/'dist/umd/supabase.js').read_text()+'\nexport const createClient=supabase.createClient;\n'
assert SDK_VERSION=='2.120.0',SDK_VERSION
HEADER='x-erdene-tutorial-reader';MODE='canonical-v1';ACK='x-erdene-tutorial-reader-mode'


class Bridge:
    def __init__(self):
        self.proc=subprocess.Popen(['node','tests/browser/tutorial-dual-reader-server.mjs'],cwd=ROOT,stdout=subprocess.PIPE,text=True)
        line=self.proc.stdout.readline()
        if not line:raise RuntimeError('Local SQL bridge initialization failed')
        self.info=json.loads(line);self.base=self.info['url']
    def _control(self,path,method='GET'):
        req=Request(self.base+path,method=method,headers={'x-fixture-control':self.info['token']})
        with urlopen(req,timeout=45) as r:return json.load(r)
    def events(self):return self._control('/__fixture_events')
    def migrate(self):return self._control('/__fixture_migrate','POST')
    def rollback(self):return self._control('/__fixture_rollback','POST')
    def stale_rollback(self):return self._control('/__fixture_stale_rollback','POST')
    def close(self):
        self.proc.terminate()
        try:self.proc.wait(timeout=15)
        except subprocess.TimeoutExpired:self.proc.kill();self.proc.wait()


class Assets:
    def __init__(self,ref):
        self.ref=ref;self.files={};self.cache={};self.lock=Lock();self.served=set();self.git=None
        if ref is not None:
            entries=subprocess.check_output(['git','ls-tree','-r','-z',ref],cwd=ROOT).split(b'\0')
            for entry in entries:
                if not entry:continue
                meta,path=entry.split(b'\t',1);_,typ,oid=meta.decode().split()
                if typ=='blob':self.files[path.decode()]=oid.encode()
            self.git=subprocess.Popen(['git','cat-file','--batch'],cwd=ROOT,stdin=subprocess.PIPE,stdout=subprocess.PIPE)
    def read(self,path):
        with self.lock:
            if self.ref is None:
                p=(ROOT/path).resolve()
                if not p.is_relative_to(ROOT) or not p.is_file():return None
                # Only public source assets are served in this synthetic test.
                if path.startswith(('.','node_modules/','supabase/','audit/','tests/','tools/')):return None
                out=p.read_bytes()
            else:
                if path not in self.files:return None
                if path not in self.cache:
                    self.git.stdin.write(self.files[path]+b'\n');self.git.stdin.flush()
                    h=self.git.stdout.readline().decode().split();assert h[1]=='blob',h
                    self.cache[path]=self.git.stdout.read(int(h[2]));assert self.git.stdout.read(1)==b'\n'
                out=self.cache[path]
            self.served.add(path);return out
    def close(self):
        if self.git:self.git.stdin.close();self.git.wait(timeout=5)


class Handler(BaseHTTPRequestHandler):
    def __init__(self,*args,assets,bridge,**kwargs):self.assets=assets;self.bridge=bridge;super().__init__(*args,**kwargs)
    def log_message(self,*_):pass
    def do_GET(self):
        path=unquote(urlsplit(self.path).path).lstrip('/') or 'index.html'
        if path=='config.js':
            # The real SDK calls our isolated CORS-enabled local SQL bridge.
            # The synthetic publishable string has no associated user/role.
            config=dict(supabaseUrl=self.bridge.base,supabaseKey='sb_publishable_local_browser_fixture',problemBackendVersion=32,
                        problemStatementStorage='catalog-inline-v1',problemEditorialStorage='catalog-inline-v1',nativeQuizVersion=1,
                        course100Version=2,learningActivityVersion=1,adminProfileEditorEnabled=True)
            data=('window.THINK_CP_CONFIG = '+json.dumps(config)+';').encode()
        else:data=self.assets.read(path)
        if data is None:self.send_error(404);return
        self.send_response(200);self.send_header('Content-Type',mimetypes.guess_type(path)[0] or 'application/octet-stream')
        self.send_header('Content-Length',str(len(data)));self.end_headers()
        try:self.wfile.write(data)
        except (BrokenPipeError,ConnectionResetError):pass


def mount(browser,base,bridge,width,lang):
    ctx=browser.new_context(viewport=dict(width=width,height=900),has_touch=width<700)
    def local(url):
        return url.startswith(base+'/') or url.startswith(bridge.base+'/rest/v1/rpc/') or url.startswith(bridge.base+'/auth/v1/')
    def route(r):
        if r.request.url==SDK_URL:r.fulfill(status=200,headers={'Content-Type':'application/javascript','Access-Control-Allow-Origin':'*'},body=SDK)
        else:r.abort()
    # Let local HTTP go through Chromium's own network stack; broad
    # Playwright request interception can suppress native CORS preflights.
    ctx.route(lambda url:not local(url),route)
    ctx.add_init_script(f"localStorage.setItem('erdene:site-language','{lang}');localStorage.setItem('erdene:tutorial-language','{lang}');localStorage.setItem('erdene-club:theme','light');")
    page=ctx.new_page();errors=[];wire=[];page.on('pageerror',lambda e:errors.append(str(e)))
    def response(r):
        name=urlsplit(r.url).path.split('/')[-1]
        if r.url.startswith(bridge.base+'/rest/v1/rpc/') and name in ('get_tutorials','get_published_tutorial') and r.request.method=='POST':
            h=r.headers;wire.append(dict(name=name,origin=base,requestHeader=r.request.headers.get(HEADER),status=r.status,
              mode=h.get(ACK),cacheControl=h.get('cache-control'),vary=h.get('vary'),preserved=h.get('x-fixture-preserved')))
    page.on('response',response)
    page.goto(base+'/#tutorial/'+bridge.info['id'],wait_until='domcontentloaded',timeout=30000)
    return ctx,page,errors,wire


def check_scene(page,info,lang,computed_height=False,capture=None):
    content=page.locator('#tutorial-content');expect(page.locator('#tutorial-reader')).to_be_visible(timeout=20000)
    expected_title=(info['original']['translations']['en'] if lang=='en' else info['original'])['title']
    expected_summary=(info['original']['translations']['en'] if lang=='en' else info['original'])['summary']
    expect(page.locator('#tutorial-title')).to_have_text(expected_title,timeout=20000)
    expect(page.locator('#tutorial-summary')).to_have_text(expected_summary)
    estimate='≈ 10 min reading' if lang=='en' else '≈ 10 минут унших'
    expect(page.locator('#tutorial-meta')).to_contain_text(estimate)
    assert page.locator('#tutorial-meta').is_visible()
    expect(content).to_contain_text(lang.upper()+'-UNCHANGED-BEFORE')
    expect(content).to_contain_text(lang.upper()+'-UNCHANGED-AFTER')
    # Both old original table and canonical native semantic projection must
    # produce the same accessible merged/colored HTML table, not an SVG copy.
    table=content.locator('.tutorial-table-wrap table');expect(table).to_have_count(1)
    expect(table.locator('th')).to_have_text(['State','Value'] if lang=='en' else ['Төлөв','Утга'])
    expect(table.locator('td')).to_have_text(['shared','Second' if lang=='en' else 'Хоёр','22'])
    expect(table.locator('td').first).to_have_attribute('colspan','2')
    svg=content.locator('svg.graph-artboard-view');expect(svg).to_have_count(2)
    expect(svg.nth(0)).to_have_attribute('viewBox','0 0 800 480')
    expect(svg.nth(1)).to_have_attribute('viewBox','0 0 800 804')
    # v151+ exposes the computed legacy height in its SVG too. Only the
    # actual SQL response body can distinguish legacy versus canonical; v150
    # omits this attribute on original artboards.
    height_attrs=[s.get_attribute('data-canvas-height') for s in [svg.nth(0),svg.nth(1)]]
    assert height_attrs==(['60','100.5'] if computed_height else [None,None]),height_attrs
    expect(page.locator('#tutorial-related a[href="#tutorial/'+info['control']+'"]')).to_have_count(1)
    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
    result=content.evaluate('''root=>({table:[...root.querySelectorAll('.tutorial-table-wrap th,.tutorial-table-wrap td')].map(e=>{
      const s=getComputedStyle(e),r=e.getBoundingClientRect();return {tag:e.tagName,text:e.textContent,colSpan:e.colSpan,rowSpan:e.rowSpan,background:s.backgroundColor,color:s.color,w:Math.round(r.width*100)/100,h:Math.round(r.height*100)/100};}),
      figures:[...root.querySelectorAll('svg.graph-artboard-view')].map(e=>{const r=e.getBoundingClientRect();return {viewBox:e.getAttribute('viewBox'),w:Math.round(r.width*100)/100,h:Math.round(r.height*100)/100,
       texts:[...e.querySelectorAll('text')].map(t=>{const tr=t.getBoundingClientRect(),s=getComputedStyle(t);return {text:t.textContent,x:Math.round((tr.x-r.x)*100)/100,y:Math.round((tr.y-r.y)*100)/100,fill:s.fill};})};})})''')
    result['heightAttributes']=height_attrs
    result['visibleReadingEstimate']=estimate
    if capture:content.screenshot(path=str(OUT/(capture+'.png')),animations='disabled',timeout=20000)
    return result


def compare_scene(a,b):
    assert a['visibleReadingEstimate']==b['visibleReadingEstimate']
    assert len(a['table'])==len(b['table']) and len(a['figures'])==len(b['figures'])
    for x,y in zip(a['table'],b['table']):
        assert {k:v for k,v in x.items() if k not in ('w','h')}=={k:v for k,v in y.items() if k not in ('w','h')},(x,y)
        assert abs(x['w']-y['w'])<=1 and abs(x['h']-y['h'])<=1,(x,y)
    for x,y in zip(a['figures'],b['figures']):
        assert x['viewBox']==y['viewBox'] and abs(x['w']-y['w'])<=1 and abs(x['h']-y['h'])<=1,(x,y)
        assert len(x['texts'])==len(y['texts'])
        for p,q in zip(x['texts'],y['texts']):
            assert p['text']==q['text'] and p['fill']==q['fill'] and abs(p['x']-q['x'])<=1 and abs(p['y']-q['y'])<=1,(p,q)


def switch_lang(page,lang):
    page.locator('#site-language').select_option(lang)
    expect(page.locator('#tutorial-language')).to_have_value(lang)


def public_reads(page,info,uses_helper,full=True):
    # Real SDK HTTP calls from the already loaded page, including the single
    # public reader helper (currently no single-get entry point in the UI).
    return page.evaluate('''async({url,id,unpublished,usesHelper,full})=>{
      const {createClient}=await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm');
      const client=createClient(url,'sb_publishable_local_browser_fixture',{auth:{autoRefreshToken:false,persistSession:false,detectSessionInUrl:false}});
      const helper=usesHelper?await import('/tutorial-public-reader.js?v=154'):null;
      const results=[];const run=async(name,mode,p_id=id)=>{
        let reply;if(mode==='helper')reply=name==='get_tutorials'?await helper.getPublicTutorials(client):await helper.getPublishedTutorial(client,p_id);
        else if(Array.isArray(mode)){
          // SDK setHeader replaces one value; use actual browser Headers
          // append to verify repeated-same and conflicting wire values.
          const headers=new Headers({'Content-Type':'application/json','apikey':'sb_publishable_local_browser_fixture'});
          for(const value of mode)headers.append('x-erdene-tutorial-reader',value);
          const res=await fetch(url+'/rest/v1/rpc/'+name,{method:'POST',headers,body:JSON.stringify(name==='get_tutorials'?{}:{p_id})});
          reply={status:res.status,data:await res.json(),error:res.ok?null:'HTTP request failed'};
        }
        else {const query=name==='get_tutorials'?client.rpc(name):client.rpc(name,{p_id});
          if(mode!==null)query.setHeader('x-erdene-tutorial-reader',mode);reply=await query;}
        results.push({name,mode,p_id,status:reply.status,error:reply.error,data:reply.data});
      };
      for(const name of ['get_tutorials','get_published_tutorial']){
        await run(name,null);if(helper)await run(name,'helper');
        if(full){await run(name,'');await run(name,'canonical-V1');await run(name,'canonical-v2');
          await run(name,['canonical-v1','canonical-v1']);await run(name,['canonical-v1','invalid']);
          if(helper)await run(name,'helper');await run(name,null);}
      }
      if(full){await run('get_published_tutorial',null,unpublished);if(helper)await run('get_published_tutorial','helper',unpublished);}
      return results;
    }''',dict(url=info['url'],id=info['id'],unpublished=info['unpublished'],usesHelper=uses_helper,full=full))


def assert_rpc_payloads(reads,info,revision=None,original=None,canonical=None):
    revision=info['revision']+1 if revision is None else revision
    original=info['original'] if original is None else original
    canonical=info['canonical'] if canonical is None else canonical
    canonical_replies=[];legacy_replies=[]
    for r in reads:
        assert r['status']==200 and r['error'] is None,r
        if r['p_id']==info['unpublished']:
            assert r['data'] is None;continue
        data=r['data']
        if r['name']=='get_tutorials':
            assert [x['body']['id'] for x in data]==[info['id'],info['control']]
            assert data[1]['revision']==3
            row=data[0]
        else:row=data
        expected=canonical if r['mode']=='helper' else original
        assert row['body']==expected,(r['name'],r['mode'])
        assert row['revision']==revision
        (canonical_replies if r['mode']=='helper' else legacy_replies).append(dict(name=r['name'],meta={k:v for k,v in row.items() if k!='body'}))
    for mode in canonical_replies:
        assert all(l['meta']==mode['meta'] for l in legacy_replies if l['name']==mode['name'])
    return {'canonicalReplies':canonical_replies,'legacyReplies':legacy_replies}


def capture_rpc_count(bridge,origin):return len([e for e in bridge.events() if e.get('name')=='get_tutorials' and e.get('origin')==origin])


def runtime_snapshot():
    files=['index.html','app.js','tutorials.js','graph-format.js','tutorial-public-reader.js','tutorial-model.js',
           'tutorial-block-renderer.js','tutorial-native-grid.js','graph-artboard.js','graph-height.js',
           'supabase/proposals/tutorial-publication-reader-gate-v153.sql','supabase/proposals/tutorial-dual-reader-v154.sql','supabase/proposals/tutorial-reader-publication-v154.sql',
           'tools/build-tutorial-dual-reader-v154.mjs','tools/tutorial-dual-reader-batch.mjs','tests/tutorial-dual-reader-database.mjs']
    files+=sorted(str(p.relative_to(ROOT)) for p in (ROOT/'supabase/proposals').glob('*reader*baseline*.sql'))
    return {f:hashlib.sha256((ROOT/f).read_bytes()).hexdigest() for f in files}


def exercise(browser,width):
    snapshot=runtime_snapshot()
    bridge=Bridge();assets=[Assets('a91afab'),Assets('ddefe8e'),Assets(None)]
    servers=[ThreadingHTTPServer(('127.0.0.1',0),partial(Handler,assets=a,bridge=bridge)) for a in assets]
    for s in servers:Thread(target=s.serve_forever,daemon=True).start()
    old_base,previous_base,new_base=[f'http://127.0.0.1:{s.server_port}' for s in servers]
    contexts=[];all_errors=[];all_wire=[]
    try:
        info=bridge.info;lang='mn' if width>=700 else 'en'
        pages=[];result={'width':width,'sdkVersion':SDK_VERSION,'sdkSha256':hashlib.sha256((PACKAGE/'dist/umd/supabase.js').read_bytes()).hexdigest(),'migrationPositions':info['positions'],'measurements':{},'runtimeFilesSha256':snapshot,'baselineSqlFingerprints':info['baselineSqlFingerprints'],'installedSqlFingerprints':info['sqlFingerprints']}
        for tag,base in [('old',old_base),('previous',previous_base),('new',new_base)]:
            ctx,page,errors,wire=mount(browser,base,bridge,width,lang);contexts.append(ctx);pages.append(page);all_errors.append(errors);all_wire.append(wire)
            result['measurements'][tag+'Before']=check_scene(page,info,lang,tag!='old', f'{width}-{tag}-before-{lang}')
        compare_scene(result['measurements']['oldBefore'],result['measurements']['previousBefore'])
        compare_scene(result['measurements']['oldBefore'],result['measurements']['newBefore'])
        old,previous,new=pages
        old_count=capture_rpc_count(bridge,old_base);assert old_count>=1
        assert bridge.migrate()=={'migrated':True,'revision':info['revision']+1,'positions':6,'overlays':6}
        # Loaded old tab hashes to list and back without refetch; it continues
        # presenting its exact original revision. Refresh/reopen is safe too.
        old.evaluate("()=>location.hash='#tutorials'")
        expect(old.locator('#tutorial-grid a.tutorial-card')).to_have_count(2)
        old.locator('#tutorial-grid a[href="#tutorial/'+info['id']+'"]').click()
        compare_scene(result['measurements']['oldBefore'],check_scene(old,info,lang,False))
        assert capture_rpc_count(bridge,old_base)==old_count
        for tag,base,page in [('old',old_base,old),('previous',previous_base,previous),('new',new_base,new)]:
            page.reload(wait_until='domcontentloaded',timeout=30000)
            result['measurements'][tag+'After']=check_scene(page,info,lang,tag!='old',f'{width}-{tag}-after-{lang}')
            compare_scene(result['measurements'][tag+'Before'],result['measurements'][tag+'After'])
        assert capture_rpc_count(bridge,old_base)>old_count
        reopened_ctx,reopened,reopened_err,reopened_wire=mount(browser,old_base,bridge,width,lang);contexts.append(reopened_ctx);all_errors.append(reopened_err);all_wire.append(reopened_wire)
        compare_scene(result['measurements']['oldBefore'],check_scene(reopened,info,lang,False,f'{width}-old-reopened-{lang}'))
        reopened_ctx.close();contexts.remove(reopened_ctx)
        # Alternate UI language; both projections keep all localized labels and
        # surrounding prose, while the modern native graph keeps true units.
        other='en' if lang=='mn' else 'mn'
        for tag,page in [('old',old),('previous',previous),('new',new)]:
            switch_lang(page,other);result['measurements'][tag+'OtherLocale']=check_scene(page,info,other,tag!='old',f'{width}-{tag}-after-{other}')
        compare_scene(result['measurements']['oldOtherLocale'],result['measurements']['previousOtherLocale'])
        compare_scene(result['measurements']['oldOtherLocale'],result['measurements']['newOtherLocale'])
        # Actual headerless old/current SDK and modern helper lists and single
        # rows, alternating valid/missing/invalid modes of the same RPC URLs.
        result['readAssertions']={}
        for tag,page in [('old',old),('previous',previous),('new',new)]:
            result['readAssertions'][tag]=assert_rpc_payloads(public_reads(page,info,tag=='new'),info)
        # Execute the reviewed generated rollback against exact mapped state:
        # both reader modes return the original body at the next revision.
        rolled=bridge.rollback();assert rolled=={'rolledBack':True,'revision':info['revision']+2,'overlays':0,'history':2}
        result['rollback']=rolled
        for tag,page in [('old',old),('new',new)]:
            page.reload(wait_until='domcontentloaded',timeout=30000);switch_lang(page,other)
            proof=check_scene(page,info,other,tag!='old',f'{width}-{tag}-rollback-{other}')
            compare_scene(result['measurements'][tag+'OtherLocale'],proof)
            result['measurements'][tag+'Rollback']=proof
            result['readAssertions'][tag+'Rollback']=assert_rpc_payloads(public_reads(page,info,tag=='new',False),info,
                revision=rolled['revision'],original=info['original'],canonical=info['original'])
        # Reapply using a fresh reviewed plan, make a legitimate ordinary
        # later edit, then prove that its previous reviewed rollback fails.
        stale=bridge.stale_rollback();assert stale['staleRollbackDenied'] and stale['revision']==info['revision']+4 and stale['overlays']==6 and stale['history']==4
        result['staleRollback']={k:v for k,v in stale.items() if k not in ('legacyEdited','canonicalEdited')}
        result['staleRollback']['laterEditSummary']=stale['legacyEdited']['summary']
        for tag,page in [('old',old),('new',new)]:
            result['readAssertions'][tag+'StaleRollback']=assert_rpc_payloads(public_reads(page,info,tag=='new',False),info,
                revision=stale['revision'],original=stale['legacyEdited'],canonical=stale['canonicalEdited'])
        # Actual public UI also reads the ordinary later edit after the stale
        # rollback denial (MN was edited; EN stays authored and unchanged).
        for tag,page in [('old',old),('new',new)]:
            page.reload(wait_until='domcontentloaded',timeout=30000);switch_lang(page,'mn')
            expect(page.locator('#tutorial-summary')).to_have_text('LATER-ORDINARY-EDIT',timeout=20000)
            edited_info={**info,'original':stale['legacyEdited']}
            proof=check_scene(page,edited_info,'mn',tag!='old',f'{width}-{tag}-stale-denied-mn')
            result['measurements'][tag+'StaleDenied']=proof
        events=bridge.events();rpc_events=[e for e in events if e.get('name') in ('get_tutorials','get_published_tutorial')]
        assert rpc_events and all(e['role']=='anon' and e['uid'] is None for e in rpc_events)
        # HTTP data confirms original/modern modes; no privileged token used.
        for e in rpc_events:
            expected_mode=MODE if e['requestHeader']==MODE else 'legacy'
            headers={k.lower():v.lower() for k,v in e['responseHeaders'].items()}
            assert headers.get(ACK)==expected_mode and headers.get('cache-control')=='no-store',e
            assert HEADER in headers.get('vary','') and 'x-fixture-dimension' in headers.get('vary','') and headers.get('x-fixture-preserved')=='retained',e
            if e['returnedRevision'] is None:continue
            assert e['modern']==(e['migrated'] and e['requestHeader']==MODE),(e,MODE)
            expected_revision=info['revision']+{'initial':0,'migrated':1,'rolled-back':2,'remigrated':3,'edited-later':4}[e['phase']]
            assert e['returnedRevision']==expected_revision,e
        wires=[r for group in all_wire for r in group];assert len(wires)==len(rpc_events),(len(wires),len(rpc_events))
        for r in wires:
            assert r['status']==200 and r['mode']==(MODE if r['requestHeader']==MODE else 'legacy'),r
            assert r['cacheControl']=='no-store' and HEADER in r['vary'].lower() and 'x-fixture-dimension' in r['vary'].lower() and r['preserved']=='retained',r
        for name in ('get_tutorials','get_published_tutorial'):
            for duplicate in ([MODE,MODE],[MODE,'invalid']):
                assert any(r['name']==name and [v.strip() for v in (r['requestHeader'] or '').split(',')]==duplicate and r['mode']=='legacy' for r in wires),(name,duplicate)
        result['actualWireHeaders']=wires
        for name in ('get_tutorials','get_published_tutorial'):
            assert any(e['name']==name and e['origin']==new_base and e['requestHeader']==MODE and e['modern'] for e in rpc_events)
            for origin in (old_base,previous_base):assert any(e['name']==name and e['origin']==origin and e['requestHeader'] is None and e['migrated'] for e in rpc_events)
        # Playwright/CDP may intercept and fulfill Fetch before exposing a
        # native OPTIONS request. Do not infer hosted/browser preflight from
        # this local fixture. Verify explicit local CORS responses separately.
        observed=[e for e in events if e.get('preflight')]
        result['browserPreflightObserved']=observed
        result['localExplicitPreflight']={}
        for name in ('get_tutorials','get_published_tutorial'):
            probe=Request(bridge.base+'/rest/v1/rpc/'+name,method='OPTIONS',headers={'Origin':new_base,
              'Access-Control-Request-Method':'POST','Access-Control-Request-Headers':HEADER+',apikey,authorization,content-type'})
            with urlopen(probe,timeout=15) as response:
                allowed=response.headers['Access-Control-Allow-Headers']
                assert response.status==204 and HEADER in allowed.lower()
                result['localExplicitPreflight'][name]={'status':response.status,'allowedHeaders':allowed}
        assert not any(all_errors),all_errors
        for asset in assets:assert {'app.js','tutorials.js','index.html','tutorial-block-renderer.js'}<=asset.served
        assert 'tutorial-public-reader.js' in assets[-1].served
        # Record only synthetic event summaries and dimensions, no auth data.
        result['rpcEvents']=rpc_events;result['sourceRefs']=['a91afab','ddefe8e','candidate worktree '+subprocess.check_output(['git','rev-parse','HEAD'],cwd=ROOT,text=True).strip()]
        assert runtime_snapshot()==snapshot, 'Candidate runtime changed during browser proof'
        print(f'PASS {width}px actual SDK {SDK_VERSION}: old/current headerless exact original, candidate canonical after atomic staged migration; both locales, both SQL endpoints as anon, exact wire mode acknowledgment, invalid/missing/duplicate headers, Cache-Control/Vary, rollback and stale denial',flush=True)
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
        for width in (1280,390):
            reports.append(exercise(browser,width));(OUT/'synthetic-dual-reader-proof.json').write_text(json.dumps(reports,ensure_ascii=False,indent=2)+'\n')
        browser.close()
