"""Real Tutorial Editor, embedded Graph Studio and SQL private save/publish after a local batch.

Run CHROMIUM_PATH=/tmp/chromium python3 -u tests/browser/tutorial-native-table-publish.py.
Set NATIVE_TABLE_NEXT_BATCH_FIXTURE=1 to test a raw-PG batch after the native publication release.
Only the disposable PGlite bridge is reachable. No hosted account, lesson or draft is used.
"""
from copy import deepcopy
from functools import partial
from http.server import ThreadingHTTPServer
from hashlib import sha256
import json
import os
from pathlib import Path
import runpy
from threading import Thread
from urllib.parse import urlsplit

from playwright.sync_api import sync_playwright,expect
from tutorial_file_menu import click_tutorial_file_action
from graph_workbench_controls import inspector

SUPPORT=runpy.run_path(str(Path(__file__).with_name('tutorial-dual-reader-e2e.py')))
CELLS={'mn':'Зассан $h_i$','en':'Updated $h_i$'}
REJECTION='PUBLIC_READER_COMPATIBILITY_REQUIRED'


def open_editor(browser,base,bridge,width,assets_version=154):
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
    page.evaluate('''async ({url,actor,token,assetsVersion})=>{
      const {createClient}=await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm');
      const client=createClient(url,'sb_publishable_local_browser_fixture',{accessToken:async()=>token});
      const {setupTutorials}=await import('/tutorials.js?v='+assetsVersion);
      window.ui=setupTutorials({client:()=>client,user:()=>({id:actor}),learning:()=>null,problems:()=>[]});
      document.querySelector('#admin-tutorials').hidden=false;
      await ui.connected();
      window.readEdition=async (id,modern,list)=>{
        const query=list?client.rpc('get_tutorials'):client.rpc('get_published_tutorial',{p_id:id});
        const {data,error}=await (modern?query.setHeader('x-erdene-tutorial-reader','canonical-v1'):query);
        if(error)throw Error(error.message);return data;
      };
    }''',{'url':bridge.base,'assetsVersion':assets_version,**info['editor']})
    page.wait_for_function("id=>document.querySelector('#tutorial-admin-id').value===id&&!document.querySelector('#tutorial-admin-title').disabled",arg=info['id'])
    return ctx,page,errors


def block(body,lang):
    edition=body if lang=='mn' else body['translations']['en']
    return edition['sections'][1]['blocks'][2]


def select_cell(work):
    work.get_by_label('Засах элемент',exact=True).select_option('s0')
    work.locator('.gs-data-grid [data-field=B2]').click()
    return work.locator('input[data-field=value]')


def open_cell(page,lang):
    page.locator('#tutorial-admin-language').select_option(lang)
    section=page.locator('#tutorial-admin-sections .editor-section').nth(1)
    if section.get_attribute('open') is None:
        section.locator(':scope > summary').click()
    section.locator('[data-open-graph-studio]').click()
    studio=page.locator('dialog.gs-dialog[open]')
    work=studio.locator('.gs-workspace')
    expect(work.locator('.gs-canvas [data-shape-type=table]')).to_be_visible()
    inspector(work)
    return studio,work,select_cell(work)


def close_studio(studio,apply):
    studio.get_by_role('button',name='Хэрэглэх' if apply else 'Болих',exact=True).click()
    expect(studio).to_have_count(0)


def public_readers(page,info,legacy,canonical,revision):
    for modern,expected in [(False,legacy),(True,canonical)]:
        detail=page.evaluate('([id,mode])=>readEdition(id,mode,false)',[info['id'],modern])
        listed=page.evaluate('([id,mode])=>readEdition(id,mode,true)',[info['id'],modern])
        assert detail['body']==expected and detail['revision']==revision
        assert [(r['body']['id'],r['body']['order'],r['revision']) for r in listed]==[
            (info['id'],1,revision),(info['control'],2,3)]
        assert listed[0]['body']==detail['body']


def same_public_state(before,after):
    for key in ['catalog','history','overlays']:
        assert before[key]==after[key],key


def draft_body(row):
    return {k:v for k,v in row['body'].items() if k!='_draftRelationsText'}


def grid_value(work,address):
    work.locator('.gs-data-grid [data-field="'+address+'"]').click()
    return work.get_by_label('Нүдний утга',exact=True)


def enter(control,value):
    control.fill(value)
    control.press('Tab')


def structural_edit(axis,lang,page,fresh,save,publish,state,info,modern,legacy):
    before=state()
    revision=before['catalog'][0]['revision']
    pending=deepcopy(modern);shape=block(pending,lang)['shapes'][0]
    expected=deepcopy(legacy);table=block(expected,lang)
    studio,work,_=open_cell(page,lang)
    if axis=='row':
        work.get_by_role('button',name='Мөр нэмэх',exact=True).click()
        fields=[('A5','5'),('B5','$h_5$'),('C5',lang+' value')]
        for address,_ in fields:
            expect(grid_value(work,address)).to_have_value('')
        shape['rows'].append(['','',''])
    else:
        work.get_by_role('button',name='Багана нэмэх',exact=True).click()
        for index,row in enumerate(shape['rows'],1):
            value='$p_'+str(index)+'$'
            field=grid_value(work,'D'+str(index))
            expect(field).to_have_value('');enter(field,value);row.append(value)
        header=work.get_by_label('Баганын гарчиг',exact=True)
        expect(header).to_have_value('')
        shape['colLabels'].append('')
    close_studio(studio,True);save(page)
    saved=state()
    same_public_state(before,saved)
    assert draft_body(saved['drafts'][0])==pending
    page=fresh()
    studio,work,_=open_cell(page,lang)
    if axis=='row':
        for address,_ in fields:
            expect(grid_value(work,address)).to_have_value('')
    else:
        expect(grid_value(work,'D1')).to_have_value('$p_1$')
        expect(work.get_by_label('Баганын гарчиг',exact=True)).to_have_value('')
    close_studio(studio,False)
    publish(page,REJECTION)
    denied=state()
    same_public_state(before,denied)
    assert len(denied['drafts'])==1 and denied['drafts'][0]['body']==saved['drafts'][0]['body']
    assert denied['drafts'][0]['base_revision']==revision
    public_readers(page,info,legacy,modern,revision)
    # Fresh browser storage reads the rejected SQL draft for repair.
    page=fresh()
    studio,work,_=open_cell(page,lang)
    if axis=='row':
        for j,(address,value) in enumerate(fields):
            field=grid_value(work,address)
            expect(field).to_have_value('');enter(field,value)
            shape['rows'][-1][j]=value
        table['rows'].append(list(shape['rows'][-1]))
    else:
        expect(grid_value(work,'D1')).to_have_value('$p_1$')
        header=work.get_by_label('Баганын гарчиг',exact=True)
        expect(header).to_have_value('')
        enter(header,lang+' hash')
        shape['colLabels'][-1]=lang+' hash'
        table['headers'].append(shape['colLabels'][-1])
        for j,row in enumerate(table['rows']):
            row.append(shape['rows'][j][-1])
    close_studio(studio,True);save(page)
    repaired=state()
    assert draft_body(repaired['drafts'][0])==pending
    same_public_state(before,repaired)
    publish(page,'Хичээл нийтлэгдлээ')
    after=state()
    assert after['catalog'][0]['body']==pending and after['catalog'][0]['revision']==revision+1
    assert after['history'][:-1]==before['history']
    assert after['history'][-1]=={'revision':revision+1,'actor_id':info['editor']['actor'],
                                  'previous_body':modern,'new_body':pending}
    assert len(before['overlays'])==len(after['overlays'])==2
    for old,new in zip(before['overlays'],after['overlays'],strict=True):
        mapped_lang='en' if old['path'][0]=='translations' else 'mn'
        if mapped_lang==lang:
            assert new=={**old,'source_revision':revision,'source_block':table,'canonical_block':block(pending,lang)}
        else:
            assert old==new
    public_readers(page,info,expected,pending,revision+1)
    return page,after,pending,expected


def check_old_reader(browser,bridge,width,lang,legacy,revision):
    assets=SUPPORT['Assets']('a91afab')
    server=ThreadingHTTPServer(('127.0.0.1',0),partial(SUPPORT['Handler'],assets=assets,bridge=bridge))
    Thread(target=server.serve_forever,daemon=True).start()
    origin=f'http://127.0.0.1:{server.server_port}'
    ctx=None
    try:
        ctx,page,errors,wire=SUPPORT['mount'](browser,origin,bridge,width,lang)
        spec=block(legacy,lang)
        table=page.locator('#tutorial-content .tutorial-table-wrap table')
        expect(table).to_have_count(1,timeout=20000)
        expect(table.locator('th')).to_have_text(spec['headers'])
        expect(table.locator('tbody tr')).to_have_count(len(spec['rows']))
        row=table.locator('tbody tr').last
        expect(row.locator('td').first).to_have_text('5')
        expect(row.locator('td').nth(2)).to_have_text(lang+' value')
        # The old reader replaces TeX with MathJax nodes. Verify the actual
        # typeset sources for the changed B2 and the newly published B5.
        for index,formula in [(1,'h_i'),(4,'h_5')]:
            page.wait_for_function("""([index,formula])=>{
              const cell=document.querySelectorAll('#tutorial-content .tutorial-table-wrap tbody tr')[index]?.cells[1];
              return Array.from(window.MathJax?.startup?.document?.math??[]).some(
                item=>item.math===formula&&cell?.contains(item.typesetRoot));
            }""",arg=[index,formula],timeout=20000)
        listing=[r for r in wire if r['name']=='get_tutorials']
        assert listing and all(r['status']==200 and r['requestHeader'] is None and r['mode']=='legacy' for r in listing)
        events=[e for e in bridge.events() if e.get('origin')==origin and e.get('name')=='get_tutorials']
        assert events and all(e['role']=='anon' and e['returnedRevision']==revision and not e['modern'] for e in events)
        assert not errors,errors
        return {'assetRef':'a91afab','edition':lang,'revision':revision,'headerlessAnonymousList':True,
                'editedCellAndNewRowMathRendered':True,'visibleRows':len(spec['rows']),'columnHeaders':len(spec['headers'])}
    finally:
        if ctx:ctx.close()
        server.shutdown();server.server_close();assets.close()


def exercise(browser,width):
    bridge=SUPPORT['Bridge']();info=bridge.info
    assets=SUPPORT['Assets'](None)
    server=ThreadingHTTPServer(('127.0.0.1',0),partial(SUPPORT['Handler'],assets=assets,bridge=bridge))
    Thread(target=server.serve_forever,daemon=True).start()
    base=f'http://127.0.0.1:{server.server_port}'
    state=lambda:bridge._control('/__fixture_editor_state')
    contexts=[]
    next_batch=os.environ.get('NATIVE_TABLE_NEXT_BATCH_FIXTURE')=='1'
    assets_version=155 if next_batch else 154
    def fresh():
        for ctx,page,errors in contexts:
            assert not errors,errors
            ctx.close()
        contexts.clear()
        entry=open_editor(browser,base,bridge,width,assets_version=assets_version)
        contexts.append(entry)
        if next_batch:
            resources=entry[1].evaluate("performance.getEntriesByType('resource').map(e=>new URL(e.name).pathname+new URL(e.name).search)")
            assert all('/'+asset+'.js?v=155' in resources for asset in ('tutorials','tutorial-editor','tutorial-publication','tutorial-native-table-guidance'))
        return entry[1]
    def save(page):
        click_tutorial_file_action(page, '#tutorial-admin-save')
        expect(page.locator('#tutorial-admin-message')).to_contain_text('Ноорог хадгалагдлаа')
    def publish(page,expected):
        click_tutorial_file_action(page, '#tutorial-publish-review')
        expect(page.locator('#tutorial-admin-message')).to_contain_text(expected,timeout=15000)
    try:
        migration=bridge.migrate()
        assert migration['positions']==2
        if next_batch:
            assert migration['schemaProfile']=='native-table-publish'
            assert migration['installedGuardBeforeMigration']=='4066ee017a712da89b84904b8109c3b8'
        migrated=state();initial=info['revision']+1
        assert len(migrated['overlays'])==2 and len(migrated['history'])==1 and not migrated['drafts']
        page=fresh()
        public_readers(page,info,info['original'],info['canonical'],initial)
        modern=deepcopy(info['canonical']);legacy=deepcopy(info['original'])
        languages=['mn'] if width>=600 else ['mn','en']
        for lang in languages:
            studio,work,cell=open_cell(page,lang)
            old=block(legacy,lang)['rows'][1][1]
            expect(cell).to_have_value(old)
            cell.fill(CELLS[lang]);cell.press('Tab')
            work.get_by_role('button',name='Буцаах',exact=True).click()
            expect(select_cell(work)).to_have_value(old)
            work.get_by_role('button',name='Сэргээх',exact=True).click()
            expect(select_cell(work)).to_have_value(CELLS[lang])
            close_studio(studio,True)
            block(modern,lang)['shapes'][0]['rows'][1][1]=CELLS[lang]
            block(legacy,lang)['rows'][1][1]=CELLS[lang]
        save(page)
        private=state()
        assert len(private['drafts'])==1 and private['drafts'][0]['base_revision']==initial
        assert draft_body(private['drafts'][0])==modern
        same_public_state(migrated,private)
        page=fresh()
        for lang in languages:
            studio,work,cell=open_cell(page,lang)
            expect(cell).to_have_value(CELLS[lang])
            math=work.locator('.gs-canvas [data-cell-text="1,1"]')
            expect(math).to_have_attribute('aria-label',CELLS[lang])
            expect(math).to_have_attribute('data-math-ready','true',timeout=15000)
            close_studio(studio,False)
        if os.environ.get('NATIVE_TABLE_PUBLISH_PREIMAGE')=='1':
            publish(page,REJECTION)
            denied=state()
            same_public_state(migrated,denied)
            assert draft_body(denied['drafts'][0])==modern
            public_readers(page,info,info['original'],info['canonical'],initial)
            rejected=[e for e in bridge.events() if e.get('name')=='admin_publish_tutorial_draft']
            assert len(rejected)==1 and rejected[0]['code']=='22023' and rejected[0]['message']==REJECTION
            return {'width':width,'preimageRejectedSupportedCellEdit':True,'publicRevision':initial,
                    'rejectedMessage':REJECTION,'savedDraftRecovered':True}
        publish(page,'Хичээл нийтлэгдлээ')
        after=state();revision=initial+1
        assert after['catalog'][0]['body']==modern and after['catalog'][0]['revision']==revision
        assert after['history'][:-1]==migrated['history']
        assert after['history'][-1]=={'revision':revision,'actor_id':info['editor']['actor'],
                                      'previous_body':info['canonical'],'new_body':modern}
        assert len(after['overlays'])==2
        for old,new in zip(migrated['overlays'],after['overlays'],strict=True):
            lang='en' if old['path'][0]=='translations' else 'mn'
            assert new['path']==old['path']
            assert new['source_block']==block(legacy,lang) and new['canonical_block']==block(modern,lang)
            if lang in languages:
                assert new['source_revision']==initial
            else:
                assert new==old
        public_readers(page,info,legacy,modern,revision)
        cell_revision=revision
        structural_lang='mn' if width>=600 else 'en'
        track_revisions={}
        for axis in ('row','column'):
            page,after,modern,legacy=structural_edit(axis,structural_lang,page,fresh,save,publish,state,info,modern,legacy)
            revision=after['catalog'][0]['revision']
            track_revisions[axis]=revision

        studio,work,_=open_cell(page,'mn')
        work.get_by_role('button',name='Нүд тодруулах',exact=True).click()
        expect(work.locator('[data-field=B2]')).to_have_attribute('data-cell-highlight','')
        work.get_by_role('button',name='Буцаах',exact=True).click()
        expect(select_cell(work)).to_have_value(CELLS['mn'])
        expect(work.locator('[data-field=B2][data-cell-highlight]')).to_have_count(0)
        work.get_by_role('button',name='Сэргээх',exact=True).click()
        select_cell(work)
        expect(work.locator('[data-field=B2]')).to_have_attribute('data-cell-highlight','')
        close_studio(studio,True);save(page)
        protected=deepcopy(modern);block(protected,'mn')['shapes'][0]['cellHighlights']=['1,1']
        unsupported=state();saved=unsupported['drafts'][0]
        assert draft_body(saved)==protected and saved['base_revision']==revision
        same_public_state(after,unsupported)
        publish(page,REJECTION)
        denied=state()
        same_public_state(after,denied)
        assert len(denied['drafts'])==1 and denied['drafts'][0]['body']==saved['body']
        public_readers(page,info,legacy,modern,revision)
        page=fresh()
        studio,work,cell=open_cell(page,'mn')
        expect(cell).to_have_value(CELLS['mn'])
        expect(work.locator('[data-field=B2]')).to_have_attribute('data-cell-highlight','')
        close_studio(studio,False)
        events=bridge.events()
        saves=[e for e in events if e.get('name')=='admin_save_tutorial_draft']
        publishes=[e for e in events if e.get('name')=='admin_publish_tutorial_draft']
        assert len(saves)>=2 and all(e['ok'] for e in saves)
        assert [e['ok'] for e in publishes]==[True,False,True,False,True,False]
        for denied_publish in publishes[1::2]:
            assert denied_publish['code']=='22023' and denied_publish['message']==REJECTION
        assert (publishes[-1]['baseRevision'],publishes[-1]['draftRevision'])==(
            denied['drafts'][0]['base_revision'],denied['drafts'][0]['revision'])
        next_proof={}
        if next_batch:
            next_proof={'editorAssetsVersion':assets_version,'releaseBeforeMigration':migration,
                        'oldReader':check_old_reader(browser,bridge,width,structural_lang,legacy,revision)}
        return {**next_proof,'width':width,'editedEditions':languages,'undoRedo':True,'serverDraftReload':True,'nativeMathJaxRendered':True,
                'cellPublishRevision':cell_revision,'structuralEdition':structural_lang,
                'emptyRowDraftRecoveredAndRejected':True,'filledRowPublishRevision':track_revisions['row'],
                'emptyColumnHeaderAloneRejected':True,'filledColumnHeaderPublishRevision':track_revisions['column'],
                'publishedRevision':revision,'historyRows':len(after['history']),
                'exactOverlayRows':len(after['overlays']),'listAndSingleBothDialects':True,
                'unsupportedDraftReload':True,'unsupportedPublicStateUnchanged':True,
                'unsupportedSqlState':publishes[1]['code'],'unsupportedMessage':REJECTION}
    finally:
        for ctx,_,errors in contexts:
            ctx.close()
            assert not errors,errors
        server.shutdown();server.server_close();assets.close();bridge.close()


if __name__=='__main__':
    os.environ['NATIVE_TABLE_EDITOR_FIXTURE']='1'
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'),args=['--no-sandbox','--disable-dev-shm-usage'])
        try:
            reports=[]
            for width in (1280,390):
                reports.append(exercise(browser,width))
                print('PASS '+json.dumps(reports[-1]),flush=True)
        finally:browser.close()
    if os.environ.get('NATIVE_TABLE_PUBLISH_EVIDENCE'):
        root=Path(__file__).resolve().parents[2]
        evidence={'format':1,'viewports':reports}
        if os.environ.get('NATIVE_TABLE_PUBLISH_PREIMAGE')!='1':
            evidence['releaseSqlSha256']=sha256((root/'audit/tutorial-native-table-publish/release.sql').read_bytes()).hexdigest()
            evidence['publicationComponentSha256']=sha256((root/'supabase/proposals/tutorial-native-table-publish.sql').read_bytes()).hexdigest()
        Path(os.environ['NATIVE_TABLE_PUBLISH_EVIDENCE']).write_text(json.dumps(evidence,indent=2)+'\n')
