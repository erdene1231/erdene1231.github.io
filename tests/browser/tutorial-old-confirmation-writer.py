"""Real immutable v150 Tutorial Editor confirmation vs the v152 writer guard.

The two editors are served on localhost, the old one entirely from Git object
 a91afab. Only a synthetic in-memory RPC backend is used. Its revision, actor,
format guard and history semantics mirror the proposed SQL; SQL itself is
exercised separately by tests/tutorial-graph-writer-v152.test.mjs.
"""
from copy import deepcopy
from functools import partial, lru_cache
from http.server import BaseHTTPRequestHandler, SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
import mimetypes
import os
from pathlib import Path
import subprocess
from threading import Thread
from urllib.parse import unquote, urlsplit

from playwright.sync_api import expect, sync_playwright
from tutorial_file_menu import click_tutorial_file_action

ROOT = Path(__file__).resolve().parents[2]
OLD = 'a91afab'
ACTOR = '00000000-0000-0000-0000-000000000097'
LESSON = 'old-confirmation-fixture'
MARKER = '__erdeneGraphWriter'
SHAPES = [dict(type='text', text=text, x=25+i*20, y=55, size=18)
          for i,text in enumerate(['First visible', 'Hidden second', 'Third visible'])]
PROTECTED = dict(type='diagram', kind='graph', nodes=[dict(id='a',label='A',x=20,y=25)],
                 edges=[],edgeStyles=[],artboard=dict(width=800,height=480),shapes=SHAPES,
                 layers=[dict(name='Hidden and locked',members=[['shape',1]],hidden=True,locked=True)])


def body(title, blocks=None):
    return dict(id=LESSON,title=title,summary='Synthetic fixture only',category='Test',
                levelKey='beginner',level='Анхан шат',order=1,related=[],prerequisiteIds=[],
                sections=[dict(title='Figure',blocks=deepcopy([PROTECTED] if blocks is None else blocks))])


def protected(doc):
    if not isinstance(doc,dict):return False
    candidates=[doc]
    for part in [doc,*doc.get('translations',{}).values()]:
        for section in part.get('sections',[]):candidates.extend(section.get('blocks',[]))
    for item in candidates:
        if item.get('type')!='diagram' or item.get('kind') not in ('graph','tree'):continue
        h=item.get('artboard',{}).get('heightUnits')
        if ('layers' in item or item.get('lessonGrid',{}).get('kind')=='table' or
            any('fixed' in node for node in item.get('nodes',[])) or
            (type(h) in (int,float) and (h<100 or h%1!=0))):return True
    return False


class ServerFixture:
    def __init__(self): self.reset(False)
    def reset(self, active):
        self.active=active
        self.current=dict(body=body('Previously published (currently hidden)'), revision=9,
                          published=False,updated_at='catalog-original')
        self.draft=dict(body=body('Private protected draft'),revision=4,base_revision=9,
                        tutorial_id=LESSON,updated_at='draft-original')
        self.history=[dict(revision=9,previous_body=body('Earlier edition',[]),
                           new_body=deepcopy(self.current['body']),actor_id=ACTOR)]
        self.requests=[]
    def snapshot(self):
        return deepcopy(dict(current=self.current,draft=self.draft,history=self.history))
    def rpc(self,name,args):
        if name=='is_admin':return {'data':True}
        if name=='admin_tutorial_workspace':
            return {'data':{'catalog':[dict(id=LESSON,title=self.current['body']['title'],published=self.current['published'],revision=self.current['revision'])],
                            'drafts':[dict(tutorial_id=LESSON,title=self.draft['body']['title'],revision=self.draft['revision'],base_revision=self.draft['base_revision'])] if self.draft else []}}
        if name=='admin_tutorial_document':
            assert args['p_id']==LESSON
            return {'data':deepcopy(dict(current=self.current,draft=self.draft))}
        if name=='get_my_studio_graph' and args.get('p_id') is None:
            return {'data':{'graphWriterProtocol':152}} if self.active else {'error':{'code':'P0002','message':'Graph not found'}}
        if name not in ('admin_save_tutorial_draft','admin_publish_tutorial_draft'):
            raise AssertionError(f'Unexpected fixture RPC: {name}')
        record=dict(name=name,args=deepcopy(args),active=self.active)
        self.requests.append(record)
        def error(code,message):
            record['error']=message
            return {'error':dict(code=code,message=message)}
        if args.get('p_actor')!=ACTOR:return error('42501','Admin/actor mismatch.')
        assert args['p_id']==LESSON and args['p_body']['id']==LESSON
        payload=deepcopy(args['p_body']);marked=False
        if MARKER in payload:
            marker=payload.pop(MARKER)
            if type(marker)!=int or marker!=152:return error('22023','INVALID_GRAPH_WRITER_PROTOCOL')
            marked=True
        base,revision=args['p_base_revision'],args['p_draft_revision']
        if name=='admin_save_tutorial_draft':
            if (self.draft or {}).get('revision',0)!=revision:return error('40001','REVISION_CONFLICT: draft changed.')
            if self.draft and self.draft['base_revision']!=base:return error('40001','REVISION_CONFLICT: draft base changed.')
        else:
            if not self.draft or self.draft['revision']!=revision or self.draft['base_revision']!=base or self.current['revision']!=base:
                return error('40001','REVISION_CONFLICT: draft or publication changed.')
        # Match SQL: guarded writers check incoming, existing owner draft and
        # current catalog only after authority and relevant revision checks.
        if self.active and not marked and (protected(payload) or protected((self.draft or {}).get('body')) or protected(self.current['body'])):
            return error('22023','GRAPH_WRITER_UPGRADE_REQUIRED')
        if name=='admin_save_tutorial_draft':
            self.draft=dict(body=payload,revision=revision+1,base_revision=base,
                            tutorial_id=LESSON,updated_at=f'draft-{revision+1}')
            return {'data':deepcopy(self.draft)}
        current_revision=base+1
        self.history.append(dict(revision=current_revision,previous_body=deepcopy(self.current['body']),
                                 new_body=deepcopy(payload),actor_id=ACTOR))
        self.current=dict(body=payload,revision=current_revision,published=True,updated_at=f'catalog-{current_revision}')
        if self.draft['body']==payload:self.draft=None
        else:self.draft={**self.draft,'base_revision':current_revision,'revision':revision+1,'updated_at':f'draft-{revision+1}'}
        return {'data':deepcopy({**self.current,'draft':self.draft})}


# Serve old code from Git's immutable tree, not the current checkout or a
# hand-written approximation. Paths are restricted to tracked old tree entries.
old_files=set(subprocess.check_output(['git','ls-tree','-r','--name-only',OLD],cwd=ROOT,text=True).splitlines())
old_requests=set()
@lru_cache(maxsize=200)
def old_bytes(path):
    return subprocess.check_output(['git','show',f'{OLD}:{path}'],cwd=ROOT)

class OldHandler(BaseHTTPRequestHandler):
    def log_message(self,*_):pass
    def do_GET(self):
        path=unquote(urlsplit(self.path).path).lstrip('/') or 'index.html'
        if path not in old_files:self.send_error(404);return
        data=old_bytes(path);old_requests.add(path)
        self.send_response(200);self.send_header('Content-Type',mimetypes.guess_type(path)[0] or 'application/octet-stream')
        self.send_header('Content-Length',str(len(data)));self.end_headers()
        try:self.wfile.write(data)
        except (BrokenPipeError,ConnectionResetError):pass

class CurrentHandler(SimpleHTTPRequestHandler):
    def log_message(self,*_):pass


def mount(browser,base,fixture,width,version):
    context=browser.new_context(viewport=dict(width=width,height=900),has_touch=width<700)
    errors=[];page=context.new_page();page.on('pageerror',lambda error:errors.append(str(error)))
    def route(r):
        url=r.request.url
        if url==base+'/__fixture_rpc':
            req=r.request.post_data_json
            response=fixture.rpc(req['name'],req.get('args',{}))
            r.fulfill(content_type='application/json',body=json.dumps(response,ensure_ascii=False))
        elif not url.startswith(base+'/'):r.abort()
        elif '/app.js?' in url or '/navigation.js?' in url:r.fulfill(content_type='text/javascript',body='')
        else:r.continue_()
    context.route('**/*',route)
    page.goto(base+'/index.html#admin-tutorials',wait_until='domcontentloaded',timeout=25000)
    page.evaluate('''async({version,actor})=>{
      window.MathJax={startup:{promise:Promise.resolve()},typesetPromise:async()=>{},typesetClear:()=>{}};
      const {setupTutorialEditor}=await import('/tutorial-editor.js?v='+version);
      window.fixtureRPCs=[];
      const client={rpc:async(name,args={})=>{
        const result=await (await fetch('/__fixture_rpc',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name,args})})).json();
        window.fixtureRPCs.push({name,args,result});return result;
      }};
      window.fixtureEditor=setupTutorialEditor({client:()=>client,user:()=>({id:actor}),topics:()=>[],learning:()=>null,ready:()=>true,saved:()=>{}});
      await window.fixtureEditor.accountChanged();
      // The real editor module controls form/section content. Reveal the shell
      // ancestors because application authentication/navigation is mocked.
      for(const section of document.querySelectorAll('main > section'))section.hidden=section.id!=='admin-tutorials';
      for(let el=document.querySelector('#tutorial-admin-form');el;el=el.parentElement)el.hidden=false;
    }''',dict(version=version,actor=ACTOR))
    expect(page.locator('#tutorial-admin-title')).not_to_have_value('',timeout=15000)
    expect(page.locator('#tutorial-admin-id')).to_have_value(LESSON)
    return context,page,errors


def remove_protected(page):
    block=page.locator('#tutorial-admin-sections .editor-block').first
    expect(block).to_be_visible()
    block.locator('.block-actions').get_by_role('button',name='Хасах',exact=True).click()
    expect(page.locator('#tutorial-admin-sections .editor-block')).to_have_count(0)


def before_activation(browser,old_base,fixture,width):
    fixture.reset(False)
    context,page,errors=mount(browser,old_base,fixture,width,150)
    try:
        expect(page.locator('#tutorial-admin-title')).to_have_value('Private protected draft')
        # Actual stale editor deletes a graph its old UI cannot preserve.
        remove_protected(page)
        page.locator('#tutorial-admin-title').fill('Old prepared publication')
        click_tutorial_file_action(page, '#tutorial-publish-review')
        confirm=page.locator('[data-publish-confirm]');expect(confirm).to_be_visible(timeout=15000)
        assert fixture.requests and all(r['name']=='admin_save_tutorial_draft' and not r['active'] for r in fixture.requests)
        assert fixture.draft['body']['title']=='Old prepared publication' and not protected(fixture.draft['body'])
        # Guard installation happens only after the actual old reviewed body
        # and exact current revision were captured. Do not advance revisions:
        # this specifically exercises the format gate, not ordinary CAS.
        before=fixture.snapshot();save_count=len(fixture.requests);fixture.active=True
        confirm.click()
        try:page.wait_for_function("fixtureRPCs.some(r=>r.name==='admin_publish_tutorial_draft')",timeout=10000)
        except Exception:
            print('Old confirmation RPCs',[(r['name'],r.get('error')) for r in fixture.requests], 'page errors',errors,flush=True)
            print('Old confirm state',confirm.evaluate('e=>({disabled:e.disabled,handler:!!e.onclick,rect:e.getBoundingClientRect().toJSON()})'),flush=True)
            raise
        assert len(fixture.requests)==save_count+1, 'confirm must not depend on a second draft save'
        attempt=fixture.requests[-1];args=attempt['args']
        assert attempt['name']=='admin_publish_tutorial_draft' and attempt['active'] and attempt['error']=='GRAPH_WRITER_UPGRADE_REQUIRED'
        assert args['p_base_revision']==before['current']['revision'] and args['p_draft_revision']==before['draft']['revision']
        assert MARKER not in args['p_body'] and not protected(args['p_body'])
        assert fixture.snapshot()==before, 'publication, revision, history and owner draft must remain exact'
        assert not errors,errors
        print(f'PASS {width}px actual a91afab confirmation opened before activation, exact-revision confirm rejected; no post-activation draft flush',flush=True)
    finally:context.close()


def fresh_old_then_modern(browser,old_base,current_base,fixture,width):
    fixture.reset(True)
    before=fixture.snapshot()
    context,page,errors=mount(browser,old_base,fixture,width,150)
    try:
        remove_protected(page)
        page.locator('#tutorial-admin-title').fill('Old fresh-revision edit')
        click_tutorial_file_action(page, '#tutorial-admin-save')
        page.wait_for_function("document.getElementById('tutorial-save-feedback')?.textContent.includes('Онлайн хадгалалт амжилтгүй')",timeout=10000)
        attempts=[r for r in fixture.requests if r['name']=='admin_save_tutorial_draft']
        assert attempts and all(r['error']=='GRAPH_WRITER_UPGRADE_REQUIRED' for r in attempts)
        for attempt in attempts:
            args=attempt['args'];assert args['p_base_revision']==before['current']['revision'] and args['p_draft_revision']==before['draft']['revision']
            assert MARKER not in args['p_body'] and not protected(args['p_body'])
        assert fixture.snapshot()==before and not errors,errors
        print(f'PASS {width}px fresh a91afab editor sends current revision without layers; rejected and exact prior rows/history preserved',flush=True)
    finally:context.close()
    fixture.requests=[]
    context,page,errors=mount(browser,current_base,fixture,width,152)
    try:
        page.locator('#tutorial-admin-title').fill('Current protocol publication')
        click_tutorial_file_action(page, '#tutorial-publish-review')
        confirm=page.locator('[data-publish-confirm]');expect(confirm).to_be_visible(timeout=15000)
        pre=fixture.snapshot()
        assert pre['draft']['revision']==before['draft']['revision']+1
        assert protected(pre['draft']['body'])
        confirm.click()
        expect(confirm).to_have_count(0,timeout=10000)
        after=fixture.snapshot();assert after['current']['revision']==before['current']['revision']+1
        assert after['current']['published'] and after['current']['body']['title']=='Current protocol publication'
        block=after['current']['body']['sections'][0]['blocks'][0]
        assert block['layers']==PROTECTED['layers'] and block['shapes']==PROTECTED['shapes']
        assert after['history'][:-1]==before['history'] and after['history'][-1]['previous_body']==before['current']['body']
        assert after['history'][-1]['new_body']==after['current']['body']
        assert MARKER not in json.dumps(after)
        assert all(r['args']['p_body'][MARKER]==152 for r in fixture.requests)
        assert fixture.requests[-1]['name']=='admin_publish_tutorial_draft'
        assert fixture.requests[-1]['args']['p_base_revision']==pre['current']['revision'] and fixture.requests[-1]['args']['p_draft_revision']==pre['draft']['revision']
        assert not errors,errors
        print(f'PASS {width}px actual v152 caller with current revisions publishes exactly once, preserves layers, marker absent from storage and history',flush=True)
    finally:context.close()


if __name__=='__main__':
    old_server=ThreadingHTTPServer(('127.0.0.1',0),OldHandler)
    current_server=ThreadingHTTPServer(('127.0.0.1',0),partial(CurrentHandler,directory=ROOT))
    for server in (old_server,current_server):Thread(target=server.serve_forever,daemon=True).start()
    old_base=f'http://127.0.0.1:{old_server.server_port}';current_base=f'http://127.0.0.1:{current_server.server_port}'
    try:
        with sync_playwright() as pw:
            browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'),args=['--no-sandbox','--disable-dev-shm-usage'])
            fixture=ServerFixture()
            for width in (1280,390):
                before_activation(browser,old_base,fixture,width)
                fresh_old_then_modern(browser,old_base,current_base,fixture,width)
            assert {'tutorial-editor.js','tutorial-publication.js','tutorial-drafts.js','tutorial-block-editor.js'}<=old_requests
            browser.close()
    finally:
        for server in (old_server,current_server):server.shutdown();server.server_close()
