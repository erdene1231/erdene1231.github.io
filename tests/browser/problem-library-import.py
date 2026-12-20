"""Problem Studio library import on native config v32; all server writes use fixtures."""
import json
import os
from pathlib import Path
import runpy

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[2]
helper = runpy.run_path(str(Path(__file__).with_name('design-routes.py')))
golden = helper['golden']
user = {'id': '00000000-0000-4000-8000-000000000001', 'email': 'studio@example.invalid'}
catalog = golden.fixture(ROOT)
catalog['problems'] = [dict(p, revision=1, ratingBasis='Fixture rating', archived=False) for p in catalog['problems']]
archived = dict(catalog['problems'][0], title='Archived fixture', id='task-88', number=88, ref='Archive', url='https://example.org/88', archived=True)
sections = [{'title': title, 'blocks': [{'type': 'p', 'text': 'Fixture condition.'}]} for title in ['Task', 'Input', 'Output', 'Constraints', 'Examples']]
sections[-1]['blocks'] = [{'type': 'code', 'language': 'Input', 'text': '3'}, {'type': 'code', 'language': 'Output', 'text': '4'}]
statement = {'id': 'problem-statement-fixture', 'title': 'Fixture statement', 'levelKey': 'intermediate', 'order': 1, 'category': 'Statement',
             'sections': sections, 'translations': {'en': {'title': 'English statement', 'sections': sections}}}
provenance = {'sourceUrl': 'https://example.org/1', 'sourceSha256': 'a'*64, 'rightsBasis': 'original-functional-restatement',
              'reviewedAt': '2026-12-15', 'checks': dict.fromkeys(['task', 'input', 'output', 'constraints', 'samples', 'translation', 'rights'], True)}
editorial = {'id': 'problem-editorial-fixture', 'title': 'Fixture editorial', 'levelKey': 'intermediate', 'order': 1, 'category': 'Editorial', 'sections': sections[:1], 'translations': {'en': {'title': 'English editorial', 'sections': sections[:1]}}}
data = {'catalog': catalog, 'user': user, 'member': {'user_id': user['id'], 'username': 'fixture', 'full_name': 'Fixture Studio'},
        'lesson': {}, 'group': {}, 'set': {}, 'statement': statement, 'provenance': provenance, 'editorial': editorial, 'archived': archived}

sdk = helper['SDK'].replace('const {catalog,lesson,user,group,member,set}=window.designFixture;', '''
const {catalog,lesson,user,group,member,set,statement,provenance,editorial,archived}=window.designFixture;
const rows=[...catalog.problems,archived];
rows[0]={...rows[0],statement,statementProvenance:provenance,editorial};
''').replace("if(name==='is_admin')return {data:true};", "if(name==='is_admin')return {data:!window.designDenied};").replace(
"if(name==='get_catalog')return {data:catalog};", """
   if(name==='get_catalog')return {data:catalog};
   if(name==='get_admin_catalog'){
     window.adminReads++;
     return {data:rows.map(({statement,statementProvenance, ...p})=>({...p,hasStatement:!!statement}))};
   }
   if(name==='admin_save_problem'){
     if(args.p_body.statementProvenance?.capabilityProbe)return {error:{code:'22023',message:'NATIVE_STATEMENT_PROVENANCE_WITHOUT_BODY'}};
     if(args.p_body.editorial?.__nativeEditorialProbe)return {error:{code:'22023',message:'NATIVE_EDITORIAL_VALIDATOR_READY'}};
     window.saveWrites.push(args);
     return {error:{code:'22023',message:'Unexpected single save during import'}};
   }
   if(name==='admin_import_problems'){
     window.libraryWrites.push(args.p_problems);
     await new Promise(resolve=>{ window.finishLibraryImport=resolve; });
     if(window.libraryFailure==='unavailable')return {error:{code:'PGRST202',message:'RPC missing'}};
     if(window.libraryFailure)return {error:{code:'22023',message:'Problem 100: fixture transaction rolled back'}};
     const saved=args.p_problems.map((p,i)=>({...p,id:'bulk-'+(i+1),number:1000+i,revision:1,archived:false}));
     rows.push(...saved);catalog.problems.push(...saved);
     return {data:saved};
   }
   if(name==='admin_add_source'){window.sourceWrites.push(args.p_name);return {data:args.p_name};}
""").replace("return {data:table==='profiles'?member:null}", """return {data:table==='profiles'?member:table==='problem_catalog'?{body:rows[0],revision:rows[0].revision}:null}""")



def action(page, key):
    page.locator('#ps-file-label').click()
    page.locator('#ps-'+key).click()


def bulk_import(browser, origin):
    context=browser.new_context(viewport={'width':390,'height':844})
    context.route('**/*',lambda r:r.fulfill(content_type='text/javascript',body=sdk) if '@supabase/supabase-js' in r.request.url else r.continue_() if r.request.url.startswith(origin+'/') else r.abort())
    context.add_init_script('window.designFixture='+json.dumps(data)+';window.saveWrites=[];window.libraryWrites=[];window.adminReads=0;localStorage.setItem("erdene:site-language","en");')
    page=context.new_page()
    errors=[]
    page.on('pageerror',lambda error:errors.append(str(error)))
    page.goto(origin+'/?studio=problem#admin-section')
    expect(page.locator('#ps-catalog')).to_be_visible()
    expected_rows=len(catalog['problems'])
    action(page,'new')
    title=page.locator('#admin-title')
    title.fill('An existing unsaved draft')
    original_tabs=page.locator('#ps-tabs .ts-tab').count()
    action(page,'import-library')
    dialog=page.locator('#ps-dialog')
    status=page.locator('#ps-library-import-status')
    file=dialog.locator('input[type=file]')
    submit=dialog.get_by_role('button',name='Confirm and add to library')
    preview=page.locator('#ps-library-import-preview li')
    fixture=[]
    for i in range(100):
        url=f'https://example.org/original/{i+1}'
        fixture.append(dict(catalog['problems'][0],source='Original',ref=f'fixture-{i+1}',title=f'Original fixture {i+1}',url=url,rating=800,
            ratingKind='estimated',ratingConfidence='rough',ratingBasis='Local fixture curriculum',ratingEstimatedAt='2026-12-15',ratingSource=url,
            statement=statement,editorial=editorial,statementProvenance=dict(provenance,sourceUrl=url)))
    def upload(items):
        file.set_input_files({'name':'fixture.json','mimeType':'application/json','buffer':json.dumps({'problems':items}).encode()})

    if os.environ.get('PROBLEM_STUDIO_IMPORT_FILE'):
        fixture=json.loads(Path(os.environ['PROBLEM_STUDIO_IMPORT_FILE']).read_text())['problems']
        if any(not p['editorial'].get('translations',{}).get('en') for p in fixture):
            upload(fixture)
            expect(status).to_contain_text('needs a title and content in Mongolian and English')
            expect(submit).to_be_disabled()
            assert page.evaluate('libraryWrites.length')==0
            # Corrected shape for the local integration fixture only.
            for p in fixture:
                p['editorial'].setdefault('translations',{}).setdefault('en',editorial['translations']['en'])
    incomplete=dict(fixture[0],editorial={k:v for k,v in fixture[0]['editorial'].items() if k!='translations'})
    upload([incomplete])
    expect(status).to_contain_text('needs a title and content in Mongolian and English')
    expect(submit).to_be_disabled()
    invalid=dict(fixture[0],statementProvenance=dict(fixture[0]['statementProvenance'],checks={}))
    upload([invalid])
    expect(status).to_contain_text('review')
    expect(submit).to_be_disabled()
    upload([dict(fixture[0],source=archived['source'],ref=archived['ref'])])
    expect(status).to_contain_text('including archived problems')
    expect(submit).to_be_disabled()
    upload(fixture)
    expect(preview).to_have_count(100)
    expect(status).to_have_text('100 problems · Original')
    expect(submit).to_be_enabled()
    assert page.evaluate('libraryWrites.length')==0
    page.keyboard.press('Escape')
    expect(dialog).to_be_hidden()
    expect(title).to_have_value('An existing unsaved draft')
    assert page.evaluate('libraryWrites.length')==0
    action(page,'import-library')

    for index,failure in enumerate(('rollback','unavailable',''),1):
        page.evaluate('(failure)=>{window.libraryFailure=failure;window.finishLibraryImport=null;}',failure)
        upload(fixture)
        expect(submit).to_be_enabled()
        submit.click()
        page.wait_for_function('typeof finishLibraryImport==="function"')
        expect(submit).to_be_disabled()
        expect(file).to_be_disabled()
        page.keyboard.press('Escape')
        expect(dialog).to_be_visible()
        submit.evaluate('(button)=>button.click()')
        assert page.evaluate('libraryWrites.length')==index
        page.evaluate('finishLibraryImport()')
        if failure=='rollback':
            expect(status).to_contain_text('Problem 100: fixture transaction rolled back')
        elif failure=='unavailable':
            expect(status).to_contain_text('server does not offer Problem Library bulk import')
        else:
            expect(status).to_have_text('100 problems added to the library.')
        assert page.evaluate('designFixture.catalog.problems.length')==expected_rows+(0 if failure else 100)
        expect(submit).to_be_disabled()
        expect(file).to_be_enabled()

    page.keyboard.press('Escape')
    expect(title).to_have_value('An existing unsaved draft')
    expect(page.locator('#ps-tabs .ts-tab')).to_have_count(original_tabs)
    assert page.evaluate('saveWrites.length')==0
    assert page.evaluate('libraryWrites.every(items=>items.length===100&&items.every(p=>p.source==="Original"))')
    assert not errors,errors
    print('PASS native-v32 Studio bulk import: 100-row preview, no draft/write before confirmation, strict validation, archived duplicate, one submission, rollback/unavailable feedback, 100 committed rows, existing draft intact')
    context.close()

    context=browser.new_context()
    context.route('**/*',lambda r:r.fulfill(content_type='text/javascript',body=sdk) if '@supabase/supabase-js' in r.request.url else r.continue_() if r.request.url.startswith(origin+'/') else r.abort())
    context.add_init_script('window.designFixture='+json.dumps(data)+';window.adminReads=0;window.designDenied=true;')
    page=context.new_page()
    page.goto(origin+'/?studio=problem#admin-section',wait_until='networkidle')
    expect(page.locator('#route-message')).to_be_visible()
    expect(page.locator('#ps-import-library')).to_be_hidden()
    expect(page.locator('#ps-import-library')).to_be_disabled()
    assert page.evaluate('adminReads')==0
    print('PASS non-admin cannot open import or read the admin catalog')
    context.close()


with sync_playwright() as pw, golden.serve(ROOT) as origin:
    browser=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/tmp/gs-chromium'),args=['--no-sandbox'])
    bulk_import(browser,origin)
    browser.close()
