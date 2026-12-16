"""Full/Focus chrome, native editing state, resizers, drawers and save status."""
import json
import os
import runpy
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

HERE=Path(__file__).resolve().parent
ROOT=HERE.parents[1]
fixtures=runpy.run_path(str(HERE/'design-routes.py'))
golden=fixtures['golden']
sdk=fixtures['SDK'].replace("   if(name==='get_catalog')","""   if(name==='admin_save_tutorial_draft'){
     await new Promise(r=>setTimeout(r,90));
     if(window.failDraft)return {error:{message:'Fixture offline'}};
     return {data:{revision:++window.draftRevision}};
   }
   if(name==='get_catalog')""")
def data():
    user={'id':'00000000-0000-4000-8000-000000000001','email':'fixture@example.invalid'}
    sections=[]
    for i in range(3):
        sections.append({'key':f'00000000-0000-4000-8000-00000000001{i}','title':f'Section {i+1}',
                         'blocks':[{'type':'rich','key':f'00000000-0000-4000-8000-00000000002{i}',
                                    'content':[{'text':f'Example content for section {i+1}.','marks':[]}]}]})
    lesson={'id':'fixture-lesson','title':'Fixture Lesson','summary':'Graph basics','prerequisites':'Sets',
            'order':1,'levelKey':'beginner','category':'Algorithms','related':[], 'prerequisiteIds':[],'sections':sections,'translations':{'en':{'title':'Fixture Lesson','sections':sections}}}
    return {'catalog':golden.fixture(ROOT),'lesson':lesson,'user':user,'group':{},'member':{'user_id':user['id'],'username':'fixture'},'set':{}}

def exercise(browser,origin,width,theme,lang):
    page=browser.new_page(viewport={'width':width,'height':850},color_scheme=theme,has_touch=width<600)
    errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    page.route('**/*',lambda r:r.fulfill(content_type='text/javascript',body=sdk) if '@supabase/supabase-js' in r.request.url else r.continue_() if r.request.url.startswith(origin+'/') else r.abort())
    page.add_init_script('window.designFixture='+json.dumps(data())+';window.draftRevision=0;localStorage.setItem("erdene:site-language",'+json.dumps(lang)+');')
    page.goto(origin+'/index.html?studio=tutorial&tutorial-editor=fixture-lesson#admin-tutorials',wait_until='domcontentloaded')
    form=page.locator('#tutorial-admin-form');field=form.locator('#tutorial-admin-title')
    expect(field).to_have_value('Fixture Lesson',timeout=14000)
    layout=form.locator('.ts-layout');outline=form.locator('#tutorial-studio-outline');settings=form.locator('#tutorial-studio-inspector')
    toggle=page.locator('#tutorial-focus-toggle');status=page.locator('.ts-save-indicator')
    expect(toggle).to_have_count(1)
    expect(page.locator('#tutorial-reader-focus-toggle')).to_have_count(1)
    expect(toggle).to_be_visible();expect(status).to_have_attribute('data-state','saved')
    if width>=850:
        expect(layout).to_have_attribute('data-ts-pane-mode','desktop')
        expect(outline).to_be_visible();expect(settings).to_be_visible()
        handle=form.locator('[data-ts-pane-resize=outline]')
        before=int(handle.get_attribute('aria-valuenow'))
        handle.press('ArrowRight')
        expect(handle).to_have_attribute('aria-valuenow',str(before+8))
        box=handle.bounding_box();x=box['x']+box['width']/2;y=box['y']+20
        page.mouse.move(x,y);page.mouse.down();page.mouse.move(x+24,y,steps=4);page.mouse.up()
        expect(handle).to_have_attribute('aria-valuenow',str(before+32))
        outline_toggle=form.locator('[data-ts-pane-toggle=outline]')
        outline_toggle.click();expect(outline).to_be_hidden()
        outline_toggle.click();expect(outline).to_be_visible()
    else:
        expect(layout).to_have_attribute('data-ts-pane-mode','drawer')
        expect(outline).to_be_hidden();expect(settings).to_be_hidden()
        outline_toggle=form.locator('[data-ts-pane-toggle=outline]')
        settings_toggle=form.locator('[data-ts-pane-toggle=inspector]')
        settings_toggle.click();expect(settings).to_be_visible()
        page.keyboard.press('Escape');expect(settings).to_be_hidden();expect(settings_toggle).to_be_focused()
        outline_toggle.click();expect(outline).to_be_visible()
        outline.locator('.ts-outline-list button').first.click();expect(outline).to_be_hidden()
    rich=form.locator('.block-rich-input').first
    original=rich.text_content()
    rich.click();rich.evaluate("e=>{const r=document.createRange();r.selectNodeContents(e);r.collapse(false);const s=getSelection();s.removeAllRanges();s.addRange(r);e.dispatchEvent(new MouseEvent('mouseup'));}")
    form.locator('[data-editor-icon=formula]').first.click()
    formula=form.get_by_role('textbox',name='TeX formula' if lang=='en' else 'TeX томьёо')
    formula.fill('2+2');formula.press('Enter')
    assert rich.text_content()==original+'$2+2$'
    form.locator('[data-undo]').click()
    assert rich.text_content()==original
    if width<=600:
        header=page.locator('#admin-tutorials .ts-workspace-header').bounding_box()
        assert header['height']<=60,header
    field.fill('Edited title preserved');field.evaluate("e=>e.setSelectionRange(2,8,'forward')")
    expect(status).to_have_attribute('data-state','dirty')
    toggle.click()
    expect(layout).to_have_class('ts-layout ts-focused');expect(outline).to_be_hidden();expect(settings).to_be_hidden()
    expect(form.locator('.ts-canvas-head')).to_be_hidden()
    assert form.locator('.ts-optional-writing[open]').count()==0
    expect(field).to_be_focused()
    assert field.evaluate('e=>[e.selectionStart,e.selectionEnd]')==[2,8]
    toggle.click();expect(layout).to_have_class('ts-layout');expect(field).to_have_value('Edited title preserved')
    assert field.evaluate('e=>[e.selectionStart,e.selectionEnd]')==[2,8]
    if width>=850:
        expect(outline).to_be_visible();expect(settings).to_be_visible()
    change_lang=page.locator('#site-language-toggle')
    expect(change_lang).to_be_visible()
    change_lang.click()
    expect(field).to_have_value('Fixture Lesson')
    change_lang.click()
    expect(field).to_have_value('Edited title preserved')
    page.locator('.ts-file-menu summary').click()
    expect(page.locator('.ts-file-actions #tutorial-backup-export')).to_be_visible()
    expect(page.locator('.ts-file-actions #tutorial-backup-import')).to_be_visible()
    page.keyboard.press('Escape')
    reader_trigger=page.locator('.ts-mobile-preview' if width<=600 else '.ts-preview-trigger')
    revision=page.evaluate('window.draftRevision')
    reader_trigger.click()
    overlay=page.locator('#tutorial-preview')
    expect(overlay).to_be_visible()
    expect(overlay.locator('#tutorial-reader-preview-content > h2')).to_have_text('Edited title preserved')
    expect(overlay.get_by_text('Example content for section 1.')).to_be_visible()
    expect(page.locator('#tutorial-studio-preview')).to_be_hidden()
    box=overlay.bounding_box()
    assert box['x']>=0 and box['x']+box['width']<=width and box['y']+box['height']<=850,box
    page.keyboard.press('Escape');expect(overlay).to_be_hidden();expect(reader_trigger).to_be_focused()
    assert page.evaluate('window.draftRevision')==revision
    field.focus();page.keyboard.press('Control+Enter')
    reader=page.locator('#tutorial-studio-preview');expect(reader).to_be_visible()
    expect(reader.locator('#tutorial-preview-content > h2')).to_have_text('Edited title preserved')
    expect(reader.get_by_text('Example content for section 1.')).to_be_visible()
    if width>=850:
        expect(field).to_be_visible()
        edit_box=layout.locator('.ts-canvas').bounding_box(); preview_box=reader.bounding_box()
        assert abs(edit_box['y']-preview_box['y'])<1 and abs(edit_box['width']-preview_box['width'])<1
        assert abs(preview_box['x']-edit_box['x']-edit_box['width']-20)<1
    else:
        expect(field).to_be_hidden()
        form.locator('.ts-split-tools button').first.click()
        expect(field).to_be_visible();expect(reader).to_be_hidden()
    field.fill('Live split preview title')
    if width<850:form.locator('.ts-split-tools button').nth(1).click()
    expect(reader.locator('#tutorial-preview-content > h2')).to_have_text('Live split preview title')
    page.locator('.ts-split-tools button').nth(2).click()
    expect(field).to_have_value('Live split preview title');expect(reader).to_be_hidden()
    page.evaluate('window.failDraft=true')
    field.focus();page.keyboard.press('Control+s')
    expect(status).to_have_attribute('data-state','error',timeout=8000)
    expect(page.locator('#tutorial-admin-message')).to_be_visible()
    page.evaluate('window.failDraft=false')
    field.focus();page.keyboard.press('Control+s')
    expect(status).to_have_attribute('data-state','saved',timeout=8000)
    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
    assert not errors,errors
    print(f'PASS {width}px {theme} {lang}: Full/Focus, pane controls, caret, drafts and file actions',flush=True)
    page.close()

def compact_controls(browser,origin):
    for width,height in [(568,320),(390,568)]:
        page=browser.new_page(viewport={'width':width,'height':height},has_touch=True)
        page.route('**/*',lambda r:r.fulfill(content_type='text/javascript',body=sdk) if '@supabase/supabase-js' in r.request.url else r.continue_() if r.request.url.startswith(origin+'/') else r.abort())
        page.add_init_script('window.designFixture='+json.dumps(data())+';window.draftRevision=0;localStorage.setItem("erdene:site-language","en");')
        page.goto(origin+'/index.html?studio=tutorial&tutorial-editor=fixture-lesson#admin-tutorials',wait_until='domcontentloaded')
        expect(page.locator('#tutorial-admin-title')).to_have_value('Fixture Lesson',timeout=14000)
        if width==568:
            page.locator('.ts-file-menu>summary').click()
            popup=page.locator('.ts-file-actions')
            expect(popup).to_be_visible()
            assert popup.evaluate('e=>e.scrollHeight>e.clientHeight && e.getBoundingClientRect().bottom<=innerHeight'),popup.bounding_box()
            popup.hover()
            page.mouse.wheel(0,800)
            for name in ['tutorial-backup-import','tutorial-backup-export']:
                expect(popup.locator('#'+name)).to_be_in_viewport()
            page.keyboard.press('Escape')
            expect(popup).to_be_hidden()
        else:
            outline=page.locator('[data-ts-pane-toggle=outline]')
            inspector=page.locator('[data-ts-pane-toggle=inspector]')
            expect(outline.locator('svg')).to_be_visible()
            expect(inspector.locator('svg')).to_be_visible()
            inspector.click()
            close=page.locator('#tutorial-studio-inspector .ts-pane-close')
            expect(close).to_be_visible();close.click();expect(inspector).to_be_focused()
            undo=page.locator('button[data-undo]');redo=page.locator('button[data-redo]')
            for button,label in [(undo,'Undo'),(redo,'Redo')]:
                expect(button.locator('svg')).to_be_visible();expect(button).to_have_attribute('aria-label',label)
            insert=page.locator('.editor-section[open] [data-open-block-picker]').first
            insert.click()
            picker=page.locator('dialog[open]')
            expect(picker.get_by_role('heading',name='Add block')).to_be_visible()
            row=picker.locator('[data-block-option]').first
            assert row.bounding_box()['width']>=110 and row.bounding_box()['height']>=44,row.bounding_box()
            expect(picker.locator('[data-block-option=graph-studio]')).to_have_count(1)
            page.keyboard.press('Escape')
            expect(insert).to_be_focused()
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
        print(f'PASS {width}x{height} English: short File menu or readable insert pickers',flush=True)
        page.close()

if __name__=='__main__':
    with sync_playwright() as playwright,golden.serve(ROOT) as origin:
        b=playwright.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/tmp/gs-chromium'),args=['--no-sandbox'])
        for width,theme,lang in [(1440,'light','mn'),(1440,'dark','en'),(390,'light','en'),(390,'dark','mn')]:
            exercise(b,origin,width,theme,lang)
        compact_controls(b,origin)
        b.close()
