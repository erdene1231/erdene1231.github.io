"""Real Insert graph flow: CP + personal library, native member properties and save/reopen."""
import importlib.util
import json
import os
from pathlib import Path
from graph_workbench_controls import expand
from playwright.sync_api import expect, sync_playwright

root=Path(__file__).resolve().parents[2]
spec=importlib.util.spec_from_file_location('graph_library_fixture',Path(__file__).with_name('graph-library.py'))
fixture=importlib.util.module_from_spec(spec)
spec.loader.exec_module(fixture)
SOURCE={'type':'diagram','kind':'graph','nodes':[{'id':'0','label':'Saved A','x':15,'y':22},{'id':'1','label':'Saved B','x':82,'y':68}],
        'edges':[['0','1']],'edgeStyles':[{'label':'12','direction':'forward'}],
        'shapes':[{'type':'text','x':75,'y':69,'text':'$a^2$'},
                  {'type':'table','x':49,'y':55,'w':14,'h':14,'rows':[['First','Second'],['Third','Fourth']],'merges':[]}],
        'connectors':[{'from':'0','to':0,'direction':'both'}]}

def main():
    try:
        with sync_playwright() as pw:
            browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'),args=['--no-sandbox','--disable-gpu','--disable-dev-shm-usage'])
            page=browser.new_page(viewport={'width':1320,'height':940},accept_downloads=True)
            base=fixture.base
            page.add_init_script("if(!localStorage.getItem('fixture-cloud-user-A'))localStorage.setItem('fixture-cloud-user-A',JSON.stringify([{id:'8e2ddc19-cf08-4de2-a8ea-dde665fa0027',name:'Stored graph',revision:1,document:"+json.dumps(SOURCE)+"}]));")
            def route(r):
                url=r.request.url
                if 'cdn.jsdelivr.net/npm/@supabase/supabase-js@2' in url:
                    return r.fulfill(body=fixture.sdk,content_type='text/javascript',headers={'Access-Control-Allow-Origin':'*'})
                if url.startswith(base):
                    # Isolated graph-object changes can be tested without the independently
                    # developed gallery. The combined release exercises the actual gallery.
                    if os.getenv('GRAPH_INSERT_TEST_FALLBACK') and '/graph-studio.js?' in url:
                        s=(root/'graph-studio.js').read_text().replace("  drawTools.append(shapeMenu);","  drawTools.append(shapeMenu);\n  const launch=button('Граф оруулах',()=>openGraphInsert(launch));launch.classList.add('gs-test-insert');drawTools.append(launch);")
                        return r.fulfill(body=s,content_type='text/javascript')
                    return r.continue_()
                return r.abort()
            page.route('**/*',route)
            failures=[];page.on('pageerror',lambda e:failures.append(str(e)))
            page.goto(base+'/graph-studio.html?studio=graph')
            stage=page.locator('.gs-canvas')
            expect(stage.locator('[data-node]')).to_have_count(5)
            def dialog():
                if os.getenv('GRAPH_INSERT_TEST_FALLBACK'):
                    page.locator('.gs-test-insert').click()
                else:
                    page.locator('.gs-insert-launch').click()
                    gallery=page.locator('dialog.gs-insert-dialog')
                    gallery.locator('[data-insert-category=graph]').click()
                    gallery.locator('[data-insert-item=graph-import]').click()
                    gallery.locator('.gs-insert-footer .gs-primary').click()
                modal=page.locator('dialog.gs-graph-insert-dialog')
                expect(modal).to_be_visible()
                return modal
            def local():return page.evaluate("JSON.parse(localStorage.getItem('erdene.graph-studio.v2'))")
            def upload(doc):
                page.locator('#gs-file').set_input_files({'name':'fixture.json','mimeType':'application/json','buffer':json.dumps(doc).encode()})
            def button(name):return page.get_by_role('button',name=name,exact=True)
            def read_json():
                page.locator('#gs-file-menu-toggle').click()
                with page.expect_download() as event:page.locator('#gs-export').click()
                return json.loads(Path(event.value.path()).read_text())
            original=read_json()
            # CP graph is visibly previewed, then appended as one native graph object.
            modal=dialog()
            modal.locator('textarea').fill('4 3\n1 2 8\n2 4 6\n3 4 7')
            expect(modal.locator('.gs-graph-insert-preview svg')).to_be_visible()
            modal.get_by_role('button',name='Самбарт оруулах').click()
            expect(modal).to_have_count(0)
            expect(stage.locator('[data-node]')).to_have_count(9)
            doc=local()
            assert doc['nodes'][:len(original['nodes'])]==original['nodes']
            assert doc['edges'][:len(original['edges'])]==original['edges']
            assert doc['groups'][-1]['kind']=='graph'
            prop=page.locator('.gs-graph-object-properties')
            expect(prop.locator('[data-graph-member=node]')).to_have_count(4)
            expect(prop.locator('[data-graph-member=edge]')).to_have_count(3)
            assert not prop.locator('[data-table-cell]').count()
            prop.locator('[data-graph-member=node]').first.click()
            vertex=page.get_by_label('Оройн текст',exact=True)
            expect(vertex).to_be_visible()
            vertex.fill('Native vertex')
            button('Графын тохиргоо руу буцах').click()
            expect(prop.locator('[data-graph-member=node]').first).to_have_text('Native vertex')
            prop.locator('[data-graph-member=edge]').first.click()
            expect(page.get_by_label('Жин / ирмэгийн текст',exact=True)).to_have_value('8')
            button('Графын тохиргоо руу буцах').click()
            # Second source from authenticated library keeps both local canvas and original library row.
            modal=dialog()
            expect(modal.locator('select').first.locator('option[value=library]')).to_have_count(1)
            modal.locator('select').first.select_option('library')
            expect(modal.get_by_role('option',name='Stored graph')).to_have_count(1)
            expect(modal.locator('.gs-graph-insert-preview svg')).to_be_visible()
            modal.get_by_role('button',name='Самбарт оруулах').click()
            assert local()['groups'][-1]['name']=='Stored graph'
            expect(stage.locator('[data-node]')).to_have_count(11)
            expect(prop.locator('[data-graph-member=connector]')).to_have_count(1)
            assert page.evaluate("JSON.parse(localStorage.getItem('fixture-cloud-user-A'))[0].revision")==1
            before=read_json()
            assert before['groups'][-1]['name']=='Stored graph'
            button('Буцаах').click()
            assert len(local()['nodes'])==9
            button('Сэргээх').click()
            assert local()==before
            page.reload()
            expect(stage.locator('[data-node]')).to_have_count(11)
            layers=page.locator('.gs-layers');expand(page,'.gs-layers')
            layers.get_by_role('button',name='Граф · Stored graph').click()
            expect(prop.locator('[data-graph-member=node]').first).to_have_text('Saved A')
            prop.get_by_text('Графын дүрсүүд · 2',exact=True).click()
            prop.locator('[data-graph-member=shape]').last.click()
            expect(page.get_by_label('Нүдний утга',exact=True)).to_be_visible()
            button('Графын тохиргоо руу буцах').click()
            # Save the combined canvas into the real library route and verify
            # the result can be opened again, without overwriting the source.
            page.locator('#gs-library-toggle').click()
            page.locator('#gs-graph-name').fill('Combined canvas')
            page.locator('#gs-save-new-graph').click()
            expect(page.locator('#gs-saved-graphs option:checked')).to_have_text('Combined canvas')
            combined=page.locator('#gs-saved-graphs').input_value()
            assert page.evaluate("""id=>JSON.parse(localStorage.getItem('fixture-cloud-user-A')).find(r=>r.id===id).document.groups.at(-1).name""",combined)=='Stored graph'
            page.locator('#gs-local-graph').click()
            page.locator('#gs-saved-graphs').select_option(combined)
            page.locator('#gs-open-graph').click()
            expect(stage.locator('[data-node]')).to_have_count(11)
            expect(page.locator('#gs-graph-name')).to_have_value('Combined canvas')
            page.locator('#gs-local-graph').click()
            # Shapes-only destination keeps all visible objects, no ghost placeholder.
            neutral={'type':'diagram','kind':'graph','shapesOnly':True,'nodes':[{'id':'canvas','label':'·','x':50,'y':50}],
                     'edges':[],'shapes':[{'type':'text','x':25,'y':25,'text':'Keep this'}]}
            upload(neutral);expect(stage.locator('[data-node]')).to_have_count(0)
            modal=dialog();modal.locator('textarea').fill('1')
            modal.get_by_role('button',name='Самбарт оруулах').click();expect(stage.locator('[data-node]')).to_have_count(1)
            assert 'shapesOnly' not in local() and local()['shapes']==neutral['shapes']
            # A genuinely authored hidden vertex is never revealed silently.
            hidden={**neutral,'nodes':[{'id':'real','label':'Authored','x':12,'y':25}]}
            upload(hidden);expect(stage.locator('[data-node]')).to_have_count(0)
            modal=dialog();modal.locator('textarea').fill('1')
            modal.get_by_role('button',name='Самбарт оруулах').click()
            expect(modal.get_by_role('status')).to_contain_text('зөвшөөрнө')
            assert local()==hidden
            modal.get_by_role('checkbox',name='Одоогийн далд орой, ирмэгийг мөн харуулах').check()
            modal.get_by_role('button',name='Самбарт оруулах').click()
            expect(stage.locator('[data-node]')).to_have_count(2)
            assert local()['nodes'][0]==hidden['nodes'][0]
            assert not failures,failures
            browser.close()
            print('PASS: real workspace CP/Library graph insertion, native vertex and edge Properties, Undo/Redo, save/reload, blank and hidden topology')
    finally:
        fixture.server.shutdown();fixture.server.server_close()
if __name__=='__main__':main()
