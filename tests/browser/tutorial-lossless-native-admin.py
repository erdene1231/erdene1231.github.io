"""Real Tutorial Editor, embedded Graph Studio and SQL private save/publish after a local batch.

Run CHROMIUM_PATH=/tmp/chromium python3 -u tests/browser/tutorial-lossless-native-admin.py.
Only the disposable PGlite bridge is reachable. No hosted account, lesson or draft is used.
"""
from copy import deepcopy
from functools import partial
from http.server import ThreadingHTTPServer
import json
import os
from pathlib import Path
import runpy
from threading import Thread
from urllib.parse import urlsplit

from playwright.sync_api import sync_playwright,expect
from tutorial_file_menu import click_tutorial_file_action
from graph_workbench_controls import inspector

ROOT=Path(__file__).resolve().parents[2]
SUPPORT=runpy.run_path(str(Path(__file__).with_name('tutorial-dual-reader-e2e.py')))
TEXT='Synthetic prose edit after reviewed conversion'
CELL='Updated $n^2$'
REJECTION='PUBLIC_READER_COMPATIBILITY_REQUIRED'


def open_editor(browser,base,bridge,width):
    info=bridge.info
    ctx=browser.new_context(viewport={'width':width,'height':900},is_mobile=width<600,has_touch=width<600)
    errors=[]
    def needs_interception(url):
        if url.startswith(base+'/'):
            return urlsplit(url).path in ('/app.js','/navigation.js')
        return not url.startswith(bridge.base+'/rest/v1/rpc/')
    def route(r):
        if r.request.url==SUPPORT['SDK_URL']:
            r.fulfill(content_type='text/javascript',headers={'Access-Control-Allow-Origin':'*'},body=SUPPORT['SDK'])
        elif r.request.url.startswith(base+'/'):
            r.fulfill(content_type='text/javascript',body='')
        else:r.abort()
    ctx.route(needs_interception,route)
    page=ctx.new_page();page.on('pageerror',lambda e:errors.append(str(e)))
    page.goto(base+'/?tutorial-editor='+info['id']+'&edition=mn#admin-tutorials',wait_until='domcontentloaded')
    page.evaluate('''async ({url,actor,token})=>{
      const {createClient}=await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm');
      const client=createClient(url,'sb_publishable_local_browser_fixture',{accessToken:async()=>token});
      const {setupTutorials}=await import('/tutorials.js?v=154');
      window.ui=setupTutorials({client:()=>client,user:()=>({id:actor}),learning:()=>null,problems:()=>[]});
      document.querySelector('#admin-tutorials').hidden=false;
      await ui.connected();
      window.readEdition=async (id,modern)=>{
        const query=client.rpc('get_published_tutorial',{p_id:id});
        const {data,error}=await (modern?query.setHeader('x-erdene-tutorial-reader','canonical-v1'):query);
        if(error)throw Error(error.message);return data;
      };
    }''',{'url':bridge.base,**info['editor']})
    page.wait_for_function("id=>document.querySelector('#tutorial-admin-id').value===id&&!document.querySelector('#tutorial-admin-title').disabled",arg=info['id'])
    return ctx,page,errors


def native_cell(page):
    button=page.locator('#tutorial-admin-sections [data-open-graph-studio]').first
    button.click()
    studio=page.locator('dialog.gs-dialog[open]')
    work=studio.locator('.gs-workspace')
    expect(work.locator('.gs-canvas [data-shape-type=table]')).to_be_visible()
    inspector(work)
    work.get_by_label('Засах элемент',exact=True).select_option('s0')
    work.locator('.gs-data-grid [data-field=B2]').click()
    return studio,work.locator('input[data-field=value]')


def editions(page,info,legacy,modern,revision):
    for canonical,body in [(False,legacy),(True,modern)]:
        row=page.evaluate('([id,modern])=>readEdition(id,modern)',[info['id'],canonical])
        assert row['revision']==revision and row['body']==body


def exercise(browser,width):
    bridge=SUPPORT['Bridge']();i=bridge.info
    assets=SUPPORT['Assets'](None)
    server=ThreadingHTTPServer(('127.0.0.1',0),partial(SUPPORT['Handler'],assets=assets,bridge=bridge))
    Thread(target=server.serve_forever,daemon=True).start()
    base=f'http://127.0.0.1:{server.server_port}'
    contexts=[]
    state=lambda:bridge._control('/__fixture_editor_state')
    try:
        assert bridge.migrate()['positions']==2
        migrated=state();initial=i['revision']+1;published=initial+1
        assert len(migrated['overlays'])==2 and len(migrated['history'])==1 and not migrated['drafts']
        ctx,page,errors=open_editor(browser,base,bridge,width);contexts.append(ctx)
        editions(page,i,i['original'],i['canonical'],initial)
        page.locator('#tutorial-admin-summary').fill(TEXT)
        msg=page.locator('#tutorial-admin-message')
        click_tutorial_file_action(page,'#tutorial-admin-save');expect(msg).to_contain_text('Ноорог хадгалагдлаа')
        private=state()
        assert private['catalog']==migrated['catalog'] and private['history']==migrated['history'] and private['overlays']==migrated['overlays']
        assert private['drafts'][0]['base_revision']==initial and private['drafts'][0]['body']['summary']==TEXT
        modern=deepcopy(i['canonical']);modern['summary']=TEXT
        legacy=deepcopy(i['original']);legacy['summary']=TEXT
        click_tutorial_file_action(page,'#tutorial-publish-review');expect(msg).to_contain_text('Хичээл нийтлэгдлээ',timeout=15000)
        after=state();assert after['catalog'][0]['body']==modern and after['catalog'][0]['revision']==published
        assert after['overlays']==migrated['overlays'] and after['history'][:-1]==migrated['history']
        assert after['history'][-1]=={'revision':published,'actor_id':i['editor']['actor'],'previous_body':i['canonical'],'new_body':modern}
        editions(page,i,legacy,modern,published)

        studio,cell=native_cell(page);expect(cell).to_have_value('22')
        cell.fill(CELL);cell.press('Tab')
        studio.get_by_role('button',name='Хэрэглэх',exact=True).click();expect(studio).to_have_count(0)
        click_tutorial_file_action(page,'#tutorial-admin-save');expect(msg).to_contain_text('Ноорог хадгалагдлаа')
        edited=state();row=edited['drafts'][0]
        expected=deepcopy(modern);expected['sections'][0]['blocks'][1]['shapes'][0]['rows'][1][1]=CELL
        assert {k:v for k,v in row['body'].items() if k!='_draftRelationsText'}==expected
        assert row['base_revision']==published and '__erdeneGraphWriter' not in row['body']
        block=row['body']['sections'][0]['blocks'][1]
        compact=page.evaluate('''async native=>{
          const {compactNativeLessonGrid}=await import('/tutorial-native-grid.js?v=151');
          return compactNativeLessonGrid(native);
        }''',block)
        expected_table=deepcopy(i['original']['sections'][0]['blocks'][1]);expected_table['rows'][1][1]=CELL
        assert compact==expected_table
        assert all(edited[k]==after[k] for k in ['catalog','history','overlays'])
        click_tutorial_file_action(page,'#tutorial-publish-review');expect(msg).to_contain_text(REJECTION,timeout=15000)
        denied=state()
        assert all(denied[k]==after[k] for k in ['catalog','history','overlays'])
        # Opening Publish flushes a fresh capture. Its new revision belongs only
        # to this exact private draft; rejected publication must retain the body.
        assert len(denied['drafts'])==1 and denied['drafts'][0]['body']==row['body']
        assert denied['drafts'][0]['base_revision']==published and denied['drafts'][0]['revision']>=row['revision']
        editions(page,i,legacy,modern,published)
        assert not errors,errors
        ctx.close();contexts.clear()
        # A fresh storage partition proves database recovery, independent of local cache.
        fresh,reopened,errors=open_editor(browser,base,bridge,width);contexts.append(fresh)
        studio,cell=native_cell(reopened);expect(cell).to_have_value(CELL)
        assert not errors,errors
        events=bridge.events()
        saves=[e for e in events if e.get('name')=='admin_save_tutorial_draft']
        pubs=[e for e in events if e.get('name')=='admin_publish_tutorial_draft']
        assert len(saves)>=2 and all(e['ok'] for e in saves)
        assert [e['ok'] for e in pubs]==[True,False] and pubs[-1]['message']==REJECTION and pubs[-1]['code']=='22023'
        assert (pubs[-1]['baseRevision'],pubs[-1]['draftRevision'])==(denied['drafts'][0]['base_revision'],denied['drafts'][0]['revision'])
        report={'width':width,'migratedPositions':2,'migratedRevision':initial,'proseRevision':published,
                'privateDraftRecoveredFromServer':True,'rejectedSqlState':pubs[-1]['code'],'rejectedMessage':REJECTION,
                'postRejectionPublicRevision':denied['catalog'][0]['revision'],'postRejectionHistoryRows':len(denied['history']),
                'postRejectionUnchangedOverlayRows':len(denied['overlays']),'nativeCellAndMathEdited':True,
                'rejectedDraftRevision':pubs[-1]['draftRevision'],'semanticProjectionStillLossless':True,
                'canonicalAndLegacyStayedExact':True}
        print('PASS '+json.dumps(report),flush=True);return report
    finally:
        for ctx in contexts:ctx.close()
        server.shutdown();server.server_close();assets.close();bridge.close()


if __name__=='__main__':
    os.environ['DUAL_READER_EDITOR_FIXTURE']='1'
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'),args=['--no-sandbox','--disable-dev-shm-usage'])
        try:reports=[exercise(browser,width) for width in (1280,390)]
        finally:browser.close()
    if os.environ.get('NATIVE_ADMIN_EVIDENCE'):
        Path(os.environ['NATIVE_ADMIN_EVIDENCE']).write_text(json.dumps(reports,indent=2)+'\n')
