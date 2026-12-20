"""Problem Studio window and draft lifecycle; all role checks and writes are fixtures."""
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
editorial = {'id': 'problem-editorial-fixture', 'title': 'Fixture editorial', 'levelKey': 'intermediate', 'order': 1, 'category': 'Editorial', 'sections': sections[:1]}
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
   if(name==='admin_import_learning_problems')return {error:{code:'22023',message:'Priority must be low, medium or high.'}};
   if(name==='admin_save_problem'){
     if(args.p_body.statementProvenance?.capabilityProbe)return {error:{code:'22023',message:'NATIVE_STATEMENT_PROVENANCE_WITHOUT_BODY'}};
     if(args.p_body.editorial?.__nativeEditorialProbe)return {error:{code:'22023',message:'NATIVE_EDITORIAL_VALIDATOR_READY'}};
     window.saveWrites.push(args);
     const i=rows.findIndex(p=>p.number===args.p_number);
     if(i>=0&&rows[i].revision!==args.p_revision)return {error:{message:'REVISION_CONFLICT'}};
     const saved={...(rows[i]||{id:'task-99',number:99,revision:0}),...args.p_body,revision:(rows[i]?.revision||0)+1};
     if(i<0)rows.push(saved);else rows[i]=saved;
     return {data:saved};
   }
   if(name==='admin_add_source'){window.sourceWrites.push(args.p_name);return {data:args.p_name};}
""").replace("return {data:table==='profiles'?member:null}", """return {data:table==='profiles'?member:table==='problem_catalog'?{body:rows[0],revision:rows[0].revision}:null}""")


def action(page, key):
    page.locator('#ps-file-label').click()
    page.locator('#ps-'+key).click()


def library_actions(page, width, height):
    row=page.locator('#problems .problem').first
    trigger=row.locator('.studio-row-trigger')
    assert trigger.get_attribute('aria-label') and row.locator('.open .studio-row-trigger').count()==0
    assert row.locator('.open').get_attribute('href').startswith('/?studio=problem&edit=')
    assert min(trigger.bounding_box()[key] for key in ('height','width'))>=(44 if width<700 else 40)
    if width<700:trigger.tap()
    else:trigger.hover();trigger.click()
    menu=row.locator('[role=menu]')
    expect(menu).to_be_visible()
    items=menu.locator('[role=menuitem]')
    expect(items.first).to_be_focused()
    expect(items.last).to_have_attribute('target','_blank')
    assert 'noopener' in items.last.get_attribute('rel')
    box=menu.bounding_box()
    assert box['x']>=0 and box['y']>=0 and box['x']+box['width']<=width and box['y']+box['height']<=height,box
    page.keyboard.press('Escape')
    expect(trigger).to_be_focused()
    expect(menu).to_be_hidden()
    expect(page.locator('#ps-catalog')).to_be_visible()
    trigger.press('ArrowDown')
    expect(items.first).to_be_focused()
    page.keyboard.press('ArrowDown');page.keyboard.press('Enter')
    form=page.locator('#ps-dialog .ps-name-form')
    title=form.locator('input')
    submit=form.locator('[type=submit]')
    expect(title).to_be_focused()
    assert title.evaluate('e=>e.selectionStart===0&&e.selectionEnd===e.value.length')
    expect(submit).to_be_disabled()
    title.fill('   ')
    expect(submit).to_be_disabled();expect(form.locator('[role=alert]')).to_be_visible()
    title.fill('  APARTMENTS  ')
    expect(submit).to_be_disabled();expect(form.locator('[role=alert]')).to_be_visible()
    page.keyboard.press('Escape')
    expect(trigger).to_be_focused()
    trigger.click();items.nth(1).click()
    title.fill('  Review title  ');submit.click()
    expect(page.locator('#admin-title')).to_have_value('Review title')
    expect(page.locator('#admin-title')).to_be_focused()
    expect(page.locator('#admin-ref')).to_have_value(catalog['problems'][0]['ref'])
    assert page.evaluate('saveWrites.length')==0
    page.once('dialog',lambda d:d.accept())
    page.locator('#ps-tabs .ts-tab-close').click()
    expect(row.locator('h3')).to_have_text('Breadth First Search')
    trigger.click();items.nth(2).click()
    expect(title).to_be_focused()
    title.fill('Independent draft');submit.click()
    expect(page.locator('#admin-title')).to_have_value('Independent draft')
    expect(page.locator('#admin-ref')).to_be_focused()
    expect(page.locator('#admin-ref')).to_have_value('')
    expect(page.locator('#admin-url')).to_have_value('')
    action(page,'save-as')
    with page.expect_download() as export:
        page.locator('#ps-dialog form button[type=submit]').click()
    draft=json.loads(Path(export.value.path()).read_text())
    assert not set(draft).intersection({'id','number','revision','archived','progress','score'})
    assert draft['statement']['id']!=statement['id'] and draft['editorial']['id']!=editorial['id']
    assert draft['statement']['translations']['en']['title']=='English statement'
    assert draft['statementProvenance']['rightsBasis']==provenance['rightsBasis']
    assert draft['statementProvenance']['sourceSha256']==provenance['sourceSha256']
    assert not any(draft['statementProvenance']['checks'].values())
    assert page.evaluate('saveWrites.length')==0
    page.once('dialog',lambda d:d.accept())
    page.locator('#ps-tabs .ts-tab-close').click()
    expect(page.locator('#ps-catalog')).to_be_visible()
    assert page.evaluate('document.documentElement.scrollWidth===innerWidth')


with sync_playwright() as pw, golden.serve(ROOT) as origin:
    browser = pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH', '/tmp/gs-chromium'), args=['--no-sandbox'])
    viewports=[(320,568,'dark','en'),(390,844,'light','mn'),(568,320,'light','mn'),(834,1000,'light','en'),(1440,900,'dark','mn')]
    for width,height,theme,language in ([] if os.environ.get('PROBLEM_DRAFT_ONLY') else viewports):
        context = browser.new_context(viewport={'width': width,'height': height}, color_scheme=theme, has_touch=width<650)
        context.route('**/*',lambda r:r.fulfill(content_type='text/javascript',body=sdk) if '@supabase/supabase-js' in r.request.url else r.continue_() if r.request.url.startswith(origin+'/') else r.abort())
        context.add_init_script('window.designFixture='+json.dumps(data)+';window.saveWrites=[];window.sourceWrites=[];window.adminReads=0; window.designDenied=location.search.includes("denied");try{localStorage.setItem("erdene:site-language",'+json.dumps(language)+');}catch{}')
        hub=context.new_page()
        errors=[]
        hub.on('pageerror',lambda e:errors.append(str(e)))
        hub.goto(origin+'/#admin',wait_until='domcontentloaded')
        link=hub.locator('a[href="/?studio=problem#admin-section"]')
        with hub.expect_popup() as launch:
            link.click()
        page=launch.value
        page.on('pageerror',lambda e:errors.append(str(e)))
        expect(page.locator('#ps-catalog')).to_be_visible()
        expect(page.locator('.ps-actions #site-language-toggle')).to_be_visible()
        expect(page.locator('#problems .problem')).to_have_count(len(catalog['problems']))
        expect(page.locator('#ps-tabs')).to_be_hidden()
        if width in (320,390,1440):library_actions(page,width,height)
        if width<=600:
            page.locator('#ps-file-label').click();page.locator('.ps-mobile-file-action').first.click()
        else:page.locator('#ps-library').click()
        library=page.locator('#ps-library-sheet');expect(library).to_be_visible()
        expect(library.locator('.studio-ref-row')).to_have_count(len(catalog['problems'])+1)
        for control in [library.locator('header button'),library.locator('.studio-ref-sort')]:
            box=control.bounding_box()
            assert min(box['width'],box['height'])>=44,box
            assert control.get_attribute('aria-label')
            expect(control.locator('svg')).to_have_attribute('aria-hidden','true')
        page.keyboard.press('ArrowDown')
        expect(library.locator('.studio-ref-row').first).to_be_focused()
        library.locator('[data-scope=archived]').click()
        expect(library.locator('.studio-ref-row')).to_have_count(1)
        assert library.locator('.studio-ref-row').inner_text().startswith('Archived fixture')
        trigger=library.locator('.studio-row-trigger')
        trigger.click()
        expect(library.locator('[role=menuitem]').first).to_be_focused()
        expect(library.locator('[role=menuitem]:disabled')).to_have_count(3)
        page.keyboard.press('Escape')
        expect(trigger).to_be_focused();expect(library).to_be_visible()
        library.locator('input[type=search]').fill('no results')
        expect(library.locator('.studio-ref-empty')).to_be_visible()
        page.keyboard.press('Escape');expect(library).to_be_hidden()
        assert page.evaluate('document.documentElement.scrollWidth===innerWidth')
        page.locator('#ps-file-label').click()
        menu=page.locator('#ps-menu .ts-file-actions')
        box=menu.bounding_box()
        assert box['x']>=0 and box['x']+box['width']<=width+1 and box['y']+box['height']<=height+1,box
        page.locator('#ps-file-label').click()
        page.locator('#admin-show-archived').check()
        expect(page.locator('#problems .problem')).to_have_count(len(catalog['problems'])+1)
        page.locator('#search').fill('Breadth')
        expect(page.locator('#problems .problem')).to_have_count(1)
        page.locator('#problems .open').click()
        expect(page.locator('#admin-title')).to_have_value('Breadth First Search')
        panel_width=page.locator('#ps-panels').bounding_box()['width']
        if width<=600:
            assert abs(panel_width-page.locator('#admin-title').bounding_box()['width'])<=1
        expect(page.locator('.ps-source-link')).to_have_attribute('target','_blank')
        page.locator('#admin-title').fill('Changed BFS')
        page.locator('[data-panel=statement]').click()
        expect(page.locator('#admin-statement-document .editor-section')).to_have_count(5)
        assert abs(panel_width-page.locator('#ps-panels').bounding_box()['width'])<=1
        toolbar=page.locator('#admin-statement-document .block-editor-actions').bounding_box()
        assert 44<=toolbar['height']<=48,toolbar
        expect(page.locator('#admin-statement-document input[type=checkbox]')).to_have_count(0)
        source_review=page.locator('#admin-statement-document .ps-source-review')
        expect(source_review).to_be_visible();expect(source_review.locator('fieldset')).to_be_hidden()
        source_review.locator('summary').click();expect(source_review.locator('input[maxlength="64"]')).to_have_value('a'*64)
        expect(source_review.locator('a.ps-review-field-action').first).to_have_attribute('target','_blank')
        expect(source_review.locator('button.ps-review-field-action svg')).to_have_attribute('data-icon','copy')
        source_review.locator('summary').click();expect(source_review.locator('fieldset')).to_be_hidden()
        statement_title=page.locator('#admin-statement-document input[maxlength="200"]')
        statement_title.fill('Adjusted fixture statement')
        sticky=page.locator('#admin-save-statement')
        rect=sticky.bounding_box();assert rect['y']>=0 and rect['y']+rect['height']<=height+1 and rect['height']>=44,rect
        page.locator('#admin-statement-document [data-problem-preview]').click()
        preview=page.locator('#ps-document-preview')
        expect(preview).to_be_visible()
        expect(preview.locator('article > h2').first).to_have_text('Adjusted fixture statement')
        assert page.evaluate('window.saveWrites.length')==0
        page.keyboard.press('Escape');expect(preview).to_be_hidden()
        expect(statement_title).to_have_value('Adjusted fixture statement')
        if language=='en':
            page.locator('#site-language-toggle').click()
            expect(statement_title).to_have_value('Fixture statement')
            page.locator('#site-language-toggle').click()
            expect(statement_title).to_have_value('Adjusted fixture statement')
        page.locator('#admin-statement-document [data-open-block-picker]').first.click()
        expect(page.locator('dialog[open] [data-block-option=graph-studio]')).to_have_count(1)
        page.keyboard.press('Escape')
        expect(page.locator('#admin-statement-document [data-open-block-picker]').first).to_be_focused()
        action(page, 'new')
        page.locator('#admin-title').fill('Second draft')
        expect(page.locator('#ps-tabs .ts-tab')).to_have_count(2)
        page.locator('#ps-tabs .ts-tab-label').first.click()
        expect(statement_title).to_have_value('Adjusted fixture statement')
        assert len(page.evaluate('saveWrites'))==0
        page.once('dialog',lambda dialog:dialog.dismiss())
        page.locator('#ps-file-label').click()
        page.locator('#ps-save').click()
        assert len(page.evaluate('saveWrites'))==0
        page.once('dialog',lambda dialog:dialog.accept())
        action(page,'save')
        expect(page.locator('#admin-message')).to_contain_text('#1')
        saved=page.evaluate('saveWrites.at(-1)')
        assert saved['p_number']==1 and saved['p_revision']==1
        written=saved['p_body']['statement']
        assert (written['translations']['en'] if language=='en' else written)['title']=='Adjusted fixture statement'
        assert (written if language=='en' else written['translations']['en'])['title']==('Fixture statement' if language=='en' else 'English statement')
        assert 'editorial' not in saved['p_body']
        page.locator('[data-panel=editorial]').click()
        assert abs(panel_width-page.locator('#ps-panels').bounding_box()['width'])<=1
        editorial_title=page.locator('#admin-editorial-document input[maxlength="200"]')
        expect(editorial_title).to_have_value('' if language=='en' else 'Fixture editorial')
        if language=='en':page.locator('#site-language-toggle').click()
        expect(editorial_title).to_have_value('Fixture editorial')
        editorial_title.fill('New editorial title')
        action(page,'save')
        expect(page.locator('#admin-message')).to_contain_text('#1')
        saved=page.evaluate('saveWrites.at(-1)')
        assert saved['p_revision']==2 and saved['p_body']['editorial']['title']=='New editorial title'
        assert 'statement' not in saved['p_body']
        action(page,'save-as')
        with page.expect_download() as dl:
            page.locator('#ps-dialog form button[type=submit]').click()
        saved_file=json.loads(Path(dl.value.path()).read_text())
        assert saved_file['title']=='Changed BFS' and 'id' not in saved_file and 'revision' not in saved_file
        action(page,'copy')
        expect(page.locator('#ps-tabs .ts-tab')).to_have_count(3)
        expect(page.locator('#admin-ref')).to_have_value('')
        expect(page.locator('#admin-url')).to_have_value('')
        action(page,'source')
        page.locator('#admin-source-name').fill('Fixture source')
        page.locator('#admin-source-add').click()
        expect(page.locator('#admin-source-message')).to_contain_text('Fixture source')
        page.locator('#ps-dialog-close').click()
        action(page,'import')
        imported=dict(saved_file, title='Imported fixture', ref='Unique', url='https://example.com/unique')
        page.locator('#ps-dialog input[type=file]').set_input_files({'name':'draft.json','mimeType':'application/json','buffer':json.dumps(imported).encode()})
        expect(page.locator('#admin-title')).to_have_value('Imported fixture')
        assert len(page.evaluate('saveWrites'))==2
        page.on('dialog',lambda dialog:dialog.accept())
        while page.locator('#ps-tabs .ts-tab').count():
            page.locator('#ps-tabs .ts-tab-close').first.click()
        expect(page.locator('#ps-catalog')).to_be_visible()
        expect(page.locator('#search')).to_have_value('Breadth')
        assert 'edit=' not in page.url
        assert not errors,errors
        print(f'PASS {width}×{height} {language}/{theme}: native catalog, File, tabs, review, CAS saves, save-as, source, import, last tab')
        context.close()
    context=browser.new_context(viewport={'width':1280,'height':900})
    context.route('**/*',lambda r:r.fulfill(content_type='text/javascript',body=sdk) if '@supabase/supabase-js' in r.request.url else r.continue_() if r.request.url.startswith(origin+'/') else r.abort())
    context.add_init_script('window.designFixture='+json.dumps(data)+';window.saveWrites=[];window.adminReads=0;localStorage.setItem("erdene:site-language","en");')
    page=context.new_page()
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    settings=context.new_page()
    settings.goto(origin+'/',wait_until='domcontentloaded')
    route=origin+'/?studio=problem&edit=task-1#admin-section'
    key='erdene:problem-studio-draft:v1:'+user['id']+':problem%3Atask-1'
    page.goto(route,wait_until='domcontentloaded')
    title=page.locator('#admin-title')
    indicator=page.locator('.ps-save-indicator')
    expect(title).to_have_value('Breadth First Search')
    title.fill('Private BFS draft')
    page.locator('[data-panel=statement]').click()
    statement_title=page.locator('#admin-statement-document input[maxlength="200"]')
    statement_title.fill('Private statement draft')
    expect(indicator).to_have_text('Draft saved in this browser')
    draft=page.evaluate('(key)=>JSON.parse(localStorage.getItem(key))',key)
    assert draft['edits']['fields']['admin-title']=='Private BFS draft'
    assert 'statement' in draft['edits']['docs']
    assert page.evaluate('saveWrites.length')==0
    page.reload(wait_until='domcontentloaded')
    expect(page.locator('#ps-dialog')).to_be_visible()
    page.keyboard.press('Escape')
    expect(page.locator('#ps-dialog')).to_be_hidden()
    assert page.evaluate('(key)=>JSON.parse(localStorage.getItem(key))',key)==draft
    title.fill('Newer browser draft')
    expect(indicator).to_have_text('Draft saved in this browser')
    page.reload(wait_until='domcontentloaded')
    page.get_by_role('button',name='Restore draft',exact=True).click()
    expect(title).to_have_value('Newer browser draft')
    title.fill('Private BFS draft')
    rating=page.locator('#admin-rating')
    rating.fill('')
    page.locator('[data-panel=statement]').click()
    statement_title.fill('Private statement draft')
    review=page.locator('#admin-statement-document .ps-source-review')
    review.locator('summary').click()
    source_url=review.locator('input[type=url]').first
    review_date=review.locator('input[type=date]')
    expect(source_url).not_to_have_value('')
    expect(review_date).not_to_have_value('')
    source_url.fill('')
    review_date.fill('')
    expect(indicator).to_have_text('Draft saved in this browser')
    page.reload(wait_until='domcontentloaded')
    expect(page.locator('#ps-dialog')).to_be_visible()
    if os.environ.get('PROBLEM_DRAFT_SCREENSHOT'):
        page.screenshot(path=os.environ['PROBLEM_DRAFT_SCREENSHOT'])
    page.get_by_role('button',name='Restore draft',exact=True).click()
    expect(title).to_have_value('Private BFS draft')
    expect(rating).to_have_value('')
    assert not rating.evaluate('(input)=>input.validity.valid')
    page.locator('[data-panel=statement]').click()
    expect(statement_title).to_have_value('Private statement draft')
    expect(source_url).to_have_value('')
    expect(review_date).to_have_value('')
    page.reload(wait_until='domcontentloaded')
    page.get_by_role('button',name='Discard draft',exact=True).click()
    expect(title).to_have_value('Breadth First Search')
    assert page.evaluate('(key)=>localStorage.getItem(key)',key) is None
    page.locator('[data-panel=statement]').click()
    statement_title.fill('Draft to reload')
    expect(indicator).to_have_text('Draft saved in this browser')
    page.once('dialog',lambda d:d.accept())
    page.locator('#admin-reload-statement').evaluate('(button)=>button.click()')
    expect(indicator).to_have_text('Saved')
    assert page.evaluate('(key)=>localStorage.getItem(key)',key) is None
    page.locator('[data-panel=metadata]').click()
    title.fill('Not checkpointed')
    settings.evaluate('localStorage.setItem("erdene:editor-autosave","off")')
    expect(indicator).to_have_text('Unsaved · Autosave off')
    page.wait_for_timeout(650)
    assert page.evaluate('(key)=>localStorage.getItem(key)',key) is None
    assert page.evaluate('saveWrites.length')==0
    settings.evaluate('localStorage.setItem("erdene:editor-autosave","on")')
    expect(indicator).to_have_text('Draft saved in this browser')
    assert page.evaluate('saveWrites.length')==0
    action(page,'save')
    page.wait_for_function('(key)=>saveWrites.length===1 && localStorage.getItem(key)===null',arg=key)
    expect(indicator).to_have_text('Saved')
    assert not errors,errors
    print('PASS Problem Studio: private autosave, restore/discard, live cross-tab setting, and manual Save cleanup')
    context.close()
    page=browser.new_page()
    page.route('**/*',lambda r:r.fulfill(content_type='text/javascript',body=sdk) if '@supabase/supabase-js' in r.request.url else r.continue_() if r.request.url.startswith(origin+'/') else r.abort())
    page.add_init_script('window.designFixture='+json.dumps(data)+';window.adminReads=0;window.designDenied=true;')
    page.goto(origin+'/?studio=problem&edit=task-1#admin-section',wait_until='networkidle')
    expect(page.locator('#admin-section')).to_be_hidden()
    expect(page.locator('#route-message')).to_be_visible()
    assert page.evaluate('adminReads')==0
    print('PASS non-admin deep link does not read the private catalog')
    browser.close()
