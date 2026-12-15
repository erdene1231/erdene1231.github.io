"""Actual v155 English/Mongolian editor failure status after a synthetic SQL hold."""
from functools import partial
from http.server import ThreadingHTTPServer
import json
import os
from pathlib import Path
import runpy
from threading import Thread

from playwright.sync_api import expect,sync_playwright
from tutorial_file_menu import click_tutorial_file_action

EDITOR=runpy.run_path(str(Path(__file__).with_name('tutorial-native-table-publish.py')))
SUPPORT=EDITOR['SUPPORT']
HELD=EDITOR['REJECTION']
WORDS={
    'mn':{'row':'Хоосон нүд: A5, B5, C5. Нүдний утгыг бөглөнө үү.',
          'column':'Хоосон баганын толгой: D. Толгойг бөглөнө үү.',
          'merge':'Нэгтгэлийн үндсэн нүд A1, хамрагдсан нүд A2: бичвэр, үсгийн хэмжээ ялгаатай.',
          'location':'Монгол хувилбар · 2-р хэсэг · 3-р блок'},
    'en':{'row':'Blank body cells: A5, B5, C5. Fill in the cells.',
          'column':'Blank column headers: D. Fill in the headers.',
          'merge':'Merge anchor A1, covered cell A2: text and font size differ.',
          'location':'English edition · Section 2 · Block 3'}
}


def exercise(browser,width,locale):
    bridge=SUPPORT['Bridge']()
    assets=SUPPORT['Assets'](None)
    server=ThreadingHTTPServer(('127.0.0.1',0),partial(SUPPORT['Handler'],assets=assets,bridge=bridge))
    Thread(target=server.serve_forever,daemon=True).start()
    base=f'http://127.0.0.1:{server.server_port}'
    state=lambda:bridge._control('/__fixture_editor_state')
    current=[];observed=[]
    def fresh():
        for ctx,_,errors in current:
            assert not errors,errors
            ctx.close()
        current.clear()
        entry=EDITOR['open_editor'](browser,base,bridge,width,assets_version=155)
        current.append(entry)
        return entry[1]
    def save(page):
        click_tutorial_file_action(page, '#tutorial-admin-save')
        expect(page.locator('#tutorial-admin-message')).to_contain_text('Ноорог хадгалагдлаа')
    def publish(page,expected):
        if expected==HELD:
            page.locator('#site-language').select_option(locale)
            expect(page.locator('html')).to_have_attribute('lang',locale)
            expect(page.locator('#tutorial-admin-language')).to_have_value(locale)
        with page.expect_response(lambda r:r.url.endswith('/rpc/admin_publish_tutorial_draft')) as received:
            click_tutorial_file_action(page, '#tutorial-publish-review')
        response=received.value
        if expected!=HELD:
            assert response.status==200
            expect(page.locator('#tutorial-admin-message')).to_contain_text(expected)
            return
        assert response.status==400 and response.json()=={'code':'22023','message':HELD}
        for selector in ['#tutorial-admin-message','#tutorial-save-feedback']:
            status=page.locator(selector)
            expect(status).to_contain_text(HELD)
            expect(status).to_contain_text(WORDS[locale]['location'])
            expect(status).to_contain_text(WORDS[locale][case])
            expect(status).to_have_css('white-space','pre-line')
            assert '\n' in status.text_content()
        observed.append(case)
    try:
        bridge.migrate()
        info=bridge.info
        page=fresh();modern=info['canonical'];legacy=info['original']
        for case in ('row','column'):
            page,_,modern,legacy=EDITOR['structural_edit'](
                case,locale,page,fresh,save,publish,state,info,modern,legacy)
        case='merge'
        before=state()
        studio,work,_=EDITOR['open_cell'](page,locale)
        field=EDITOR['grid_value'](work,'A2');EDITOR['enter'](field,'1')
        work.locator('.gs-data-grid [data-field=A1]').click()
        work.locator('.gs-data-grid [data-field=A2]').click(modifiers=['Shift'])
        work.get_by_role('button',name='Сонгосон нүдний үсгийн хэмжээ',exact=True).click()
        EDITOR['enter'](work.locator('.gs-typography input[type=number]'),'18')
        work.locator('.gs-data-grid [data-field=A1]').click()
        work.locator('.gs-data-grid [data-field=A2]').click(modifiers=['Shift'])
        work.get_by_role('button',name='Нүд нэгтгэх',exact=True).click()
        # B2 remains independently selectable and inserting above it extends the A1:A2 merge.
        EDITOR['grid_value'](work,'B2')
        work.get_by_role('button',name='Дээр нь мөр оруулах',exact=True).click()
        for col in 'BCD':
            field=EDITOR['grid_value'](work,col+'2');EDITOR['enter'](field,col+' inserted')
        EDITOR['close_studio'](studio,True);save(page)
        saved=state();shape=EDITOR['block'](saved['drafts'][0]['body'],locale)['shapes'][0]
        assert shape['merges']==[[0,0,3,1]]
        assert [row[0] for row in shape['rows'][:3]]==['1','','1']
        assert shape['cellFontSizes']=={'0,0':18,'2,0':18}
        # Select this edition again in a fresh context to verify the persisted draft.
        page=fresh();studio,_,_=EDITOR['open_cell'](page,locale);EDITOR['close_studio'](studio,False)
        publish(page,HELD)
        after=state()
        EDITOR['same_public_state'](before,after)
        assert after['drafts'][0]['body']==saved['drafts'][0]['body']
        EDITOR['public_readers'](page,info,legacy,modern,before['catalog'][0]['revision'])
        pubs=[e['ok'] for e in bridge.events() if e.get('name')=='admin_publish_tutorial_draft']
        assert pubs==[False,True,False,True,False] and observed==['row','column','merge']
        resources=page.evaluate("performance.getEntriesByType('resource').map(e=>new URL(e.name).pathname+new URL(e.name).search)")
        assert all('/'+asset+'.js?v=155' in resources for asset in
                   ('tutorials','tutorial-editor','tutorial-publication','tutorial-native-table-guidance'))
        return {'width':width,'siteLocale':locale,'lessonEdition':locale,'assetVersion':155,
                'serverSqlState':'22023','serverSentinel':HELD,'matchedMessages':WORDS[locale],
                'savedDraftRecovered':True,'exactReaderBodiesAfterRepair':True,'publishRpcAttempts':len(pubs)}
    finally:
        for ctx,_,errors in current:
            ctx.close()
            assert not errors,errors
        server.shutdown();server.server_close();assets.close();bridge.close()


if __name__=='__main__':
    os.environ['NATIVE_TABLE_EDITOR_FIXTURE']='1'
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'),args=['--no-sandbox','--disable-dev-shm-usage'])
        try:
            results=[]
            for width,locale in [(1280,'mn'),(390,'en')]:
                results.append(exercise(browser,width,locale))
                print(f'PASS v155 {width} {locale}: localized row, column header and extended merge holds',flush=True)
        finally:browser.close()
    if os.environ.get('NATIVE_TABLE_GUIDANCE_EVIDENCE'):
        Path(os.environ['NATIVE_TABLE_GUIDANCE_EVIDENCE']).write_text(json.dumps(results,ensure_ascii=False,indent=2)+'\n')
