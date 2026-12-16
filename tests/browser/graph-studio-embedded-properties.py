"""Standalone-parity checks from the real Tutorial Studio graph edit button."""
import json
import os
from copy import deepcopy
from pathlib import Path
import runpy
from playwright.sync_api import sync_playwright,expect
path=Path(__file__).parent
library={'__file__':str(path/'tutorial-graph-library.py')}
fixture_source=(path/'tutorial-graph-library.py').read_text()
exec(fixture_source.split('\ndef run():',1)[0],library)
workbench=runpy.run_path(str(path/'graph-mobile-workspace.py'))
native={'type':'diagram','kind':'graph','artboard':{'width':320,'height':320,'heightUnits':100},
        'nodes':[{'id':'a','label':'A','x':13,'y':15},{'id':'b','label':'B','x':70,'y':14}],
        'edges':[['a','b']],'edgeStyles':[{'label':'3'}],
        'shapes':[{'type':'table','x':12,'y':25,'w':73,'h':43,
                   'rows':[['0','1','2','3'],['4','5','6','7']],'merges':[],
                   'cellColors':{'1,3':'#b8e7de'}}]}
with workbench['serve']() as base,sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"),args=["--no-sandbox","--disable-dev-shm-usage"])
    for width,height,lang,theme in [(390,844,"mn","light"),(1363,936,"en","dark")]:
        phone=width<=700; ctx=workbench['new_context'](browser,width,height,lang,theme,phone)
        data=deepcopy(library['fixture'])
        for body in (data,data['translations']['en']):
            body['sections'][0]['blocks']=[dict(native,key='native-svg-fixture',studioVisual=True)]
        ctx.add_init_script('window.calls=[];window.lesson='+json.dumps(data)+';delete window.lesson.learningRelations;')
        ctx.route("https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm",lambda r:r.fulfill(content_type='application/javascript',body=library['sdk']))
        page=ctx.new_page();errors=[];page.on('pageerror',lambda err:errors.append(str(err)))
        page.set_default_timeout(8000)
        page.goto(base+'/index.html?tutorial-editor=studio-sample#admin-tutorials')
        expect(page.locator('#tutorial-admin-title')).to_have_value('Studio sample' if lang=='mn' else 'English Studio sample',timeout=18000)
        section=page.locator('.editor-section').first
        expect(section).to_be_visible()
        if not section.evaluate('s=>s.open'):section.locator('summary').first.click()
        edit=section.locator('.editor-visual-actions button[aria-haspopup=dialog]').first
        expect(edit).to_be_visible()
        edit.click()
        library_picker=page.locator("dialog.graph-library-picker[open]").first
        continue_edit=library_picker.get_by_role("button",name="Graph Studio-ийн засварыг үргэлжлүүлэх" if lang=="mn" else "Resume in Graph Studio",exact=True)
        expect(continue_edit).to_be_visible()
        continue_edit.click()
        modal=page.locator(".gs-lesson-dialog")
        expect(modal).to_be_visible()
        stage=modal.locator(".gs-canvas")
        pane=modal.locator(".gs-properties-window")
        toggle=modal.locator(".gs-inspector-toggle")
        stage.locator("[data-node-value=a]").click()
        if phone and not pane.is_visible():toggle.click()
        edit_value=pane.locator('[data-typography-text]').first
        expect(edit_value).to_have_value('A')
        for field,title in [('label','Оройн нэр' if lang=='mn' else 'Vertex label'),('annotation','Оройн тайлбар' if lang=='mn' else 'Vertex annotation')]:
            entry=pane.get_by_role('textbox',name=title,exact=True)
            entry.fill('Root' if field=='label' else 'Above');entry.press('Enter')
            number=pane.locator('[data-vertex-size='+field+']')
            number.fill('17' if field=='label' else '13');number.press('Enter')
        expect(stage.locator('[data-note=a]')).to_contain_text('Above')
        expect(stage.locator('[data-node-value=a]')).to_contain_text('Root')
        topology=pane.locator("[data-graph-topology]")
        expect(topology.locator('.gs-property-count')).to_have_text('2 · 1')
        expect(topology.locator('textarea').first).to_be_hidden()
        topology.locator('summary').click()
        expect(topology.locator('[data-topology-list=edges]')).to_have_value('1 2 3')
        if phone:toggle.click()
        stage.locator('[data-cell="1,3"]').click()
        if phone:toggle.click()
        expect(pane.locator('[data-table-selection]')).to_have_text('D2')
        value=pane.locator('input[data-field=value]')
        expect(value).to_have_value('7')
        if phone:toggle.click()
        stage.locator('[data-cell="1,1"]').click()
        stage.locator('[data-cell="1,3"]').click(modifiers=['Shift'])
        if phone:toggle.click()
        expect(pane.locator('[data-table-selection]')).to_have_text('B2 : D2')
        expect(pane.locator('input[data-table-color-code]')).to_have_attribute('placeholder','Холимог' if lang=='mn' else 'Mixed')
        expect(value).to_have_count(0)
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
        folder=os.getenv('GRAPH_EMBED_SHOTS')
        if folder:page.screenshot(path=Path(folder)/f"tutorial-range-{width}-{lang}.png")
        modal.locator('.gs-lesson-actions button').first.click()
        expect(modal).to_have_count(0)
        expect(continue_edit).to_be_focused()
        library_picker.press('Escape')
        expect(library_picker).to_have_count(0)
        expect(edit).to_be_focused()
        assert not errors,errors
        assert not page.evaluate("calls.some(name=>name.startsWith('admin_save')||name.startsWith('admin_publish'))")
        print(f'PASS real Tutorial Studio › graph edit, {width}×{height} {lang}/{theme}: vertex, cell and mixed range, cancel focus restored',flush=True)
        ctx.close()
    browser.close()
