"""Publish a synthetic bilingual lesson, then reopen its exact graph as a guest.

Run from the repository with CHROMIUM_PATH pointing to a Chromium executable.
Only localhost assets and the in-memory test SDK are available to either browser.
"""
import json
import os
from copy import deepcopy
from pathlib import Path
import runpy
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright
from tutorial_file_menu import click_tutorial_file_action

from graph_workbench_controls import expand, inspector, workspace_popup


LIBRARY = runpy.run_path(str(Path(__file__).with_name('graph-library.py')))
BASE = LIBRARY['base']
SLUG = 'mixed-figure-roundtrip'
LESSON = {
    'id': SLUG, 'title': 'Холимог зураг', 'summary': 'Зургийн жишээ',
    'order': 1, 'category': 'Граф', 'levelKey': 'beginner',
    'sections': [{'title': 'Зураг', 'blocks': []}],
    'translations': {'en': {'title': 'Mixed figure', 'summary': 'An editable scene',
                            'sections': [{'title': 'Figure', 'blocks': []}]}},
}
NODE = '$v_1$'
CELL = '$a_{ij}$'
LABEL = r'Төлөв $\frac{p}{q}$'
GRAPH = {
    'type': 'diagram', 'kind': 'graph', 'artboard': {'width': 840, 'height': 460},
    'nodes': [{'id': 'a', 'label': NODE, 'x': 20, 'y': 30, 'size': 54, 'labelSize': 22},
              {'id': 'b', 'label': 'B', 'x': 71, 'y': 26}],
    'edges': [['a', 'b']], 'edgeStyles': [{'direction': 'forward', 'label': '7'}],
    'shapes': [{'type': 'table', 'x': 12, 'y': 55, 'w': 42, 'h': 32,
                'rows': [['Хадгалах', CELL], ['2', '3']], 'merges': [],
                'cellFontSizes': {'0,1': 19}},
               {'type': 'text', 'text': LABEL, 'x': 72, 'y': 66, 'size': 23}],
}
# Move the top graph layer behind the text through the layer inspector.
LAYERS = [['shape', 0], ['graph', 0], ['shape', 1]]
DOCUMENT = {**GRAPH, 'layerOrder': LAYERS}
GUEST_SDK = """
export function createClient(){return {
  auth: {getSession: async()=>({data:{session:null}}), onAuthStateChange(){}},
  rpc: async name=>({data:name==='get_tutorials'?[window.publication]:
      name==='get_catalog'?{problems:[],knownIds:[]}:name==='is_admin'?false:[]})
};}
"""
PUBLISH_SDK = """
import {createClient as library} from '__LIBRARY__';
export function createClient(){
  const client=library(), rpc=client.rpc.bind(client);
  client.rpc=async (name,args={})=>{
    if(['admin_save_tutorial_draft','admin_publish_tutorial_draft'].includes(name)){
      if(args.p_body?.__erdeneGraphWriter!==152)throw Error('Fixture received unmarked tutorial write: '+name);
      args={...args,p_body:{...args.p_body}};delete args.p_body.__erdeneGraphWriter;
    }
    if(name==='admin_save_tutorial_draft'){
      const draft={body:args.p_body, base_revision:args.p_base_revision,
        revision:args.p_draft_revision+1};
      window.savedDraft=draft;
      return {data:draft};
    }
    if(name==='admin_publish_tutorial_draft'){
      if(args.p_id!==window.lesson.id || window.savedDraft?.revision!==args.p_draft_revision)
        throw Error('Unexpected publication target or draft revision');
      window.publication={body:args.p_body,revision:args.p_base_revision+1,published:true};
      return {data:{...window.publication,draft:null}};
    }
    if(name==='get_tutorials' && window.publication)return {data:[window.publication]};
    return rpc(name,args);
  };
  return client;
}
""".replace('__LIBRARY__', BASE+'/fixture-library.js')


def install_routes(context, sdk):
    def handle(route):
        url = route.request.url
        if url == 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm':
            route.fulfill(content_type='text/javascript', body=sdk)
        elif url == BASE+'/fixture-library.js':
            route.fulfill(content_type='text/javascript', body=LIBRARY['sdk'])
        elif urlsplit(url).netloc == urlsplit(BASE).netloc:
            route.continue_()
        else:
            route.abort()
    context.route('**/*', handle)


def export_document(page):
    with page.expect_download() as download:
        page.locator('#gs-file-menu-toggle').click()
        page.locator('#gs-export').click()
    return json.loads(Path(download.value.path()).read_text())


def check_scene(scene, managed=False):
    layers = scene.locator('[data-scene-layer]').evaluate_all(
        'rows => rows.map(row => row.dataset.sceneLayer)')
    order = ['layer:0','layer:1','layer:2'] if managed else [f'{kind}:{index}' for kind,index in LAYERS]
    assert layers == order, layers
    if managed:
        expect(scene.locator('[data-scene-layer="layer:0"][data-layer-locked] [data-shape-type=table]')).to_have_count(1)
        expect(scene.locator('[data-scene-layer="layer:3"]')).to_have_count(0)
        assert HIDDEN_LABEL not in scene.text_content()
    expect(scene.locator('[data-cell-text="0,0"]')).to_have_text('Хадгалах')
    for source in (NODE, CELL, LABEL):
        label = scene.get_by_role('img', name=source, exact=True)
        expect(label).to_have_attribute('data-math-ready', 'true', timeout=20000)
        assert label.locator('path').count() > 0, source


def check_width(page):
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'), page.url


HIDDEN_LABEL = 'Hidden annotations'
MANAGED_INITIAL = deepcopy(GRAPH)
MANAGED_INITIAL['shapes'].append({'type':'text','x':47,'y':92,'size':17,'text':HIDDEN_LABEL})
MANAGED_INITIAL['layers'] = [
    {'name':'Data','locked':True,'members':[['shape',0]]},
    {'name':'Label','members':[['shape',1]]},
    {'name':'Topology','members':[['node','a'],['node','b'],['edge',0]]},
    {'name':'Annotations','hidden':True,'members':[['shape',2]]},
]


def run(browser, width, managed=False):
    initial = MANAGED_INITIAL if managed else GRAPH
    expected = deepcopy(initial) if managed else DOCUMENT
    if managed:
        expected['layers'][1],expected['layers'][2] = expected['layers'][2],expected['layers'][1]
    mobile = width < 600
    options = dict(viewport={'width': width, 'height': 860}, accept_downloads=True,
                   has_touch=mobile, is_mobile=mobile)
    with browser.new_context(**options) as author, browser.new_context(**options) as guest:
        errors = []
        def watch(page):
            page.on('pageerror', lambda error: errors.append(str(error)))
        for context in (author, guest):
            context.set_default_timeout(15000)
            context.on('page', watch)
        install_routes(author, PUBLISH_SDK)
        install_routes(guest, GUEST_SDK)
        author.add_init_script('window.lesson='+json.dumps(LESSON))
        studio = author.new_page()
        studio.goto(BASE+'/graph-studio.html?studio=graph', wait_until='domcontentloaded')
        studio.locator('#gs-file').set_input_files({
            'name': 'mixed.json', 'mimeType': 'application/json',
            'buffer': json.dumps(initial).encode(),
        })
        active = studio.locator('.gs-document:visible')
        canvas = active.locator('.gs-canvas')
        expect(canvas.locator('[data-shape-type=table]')).to_have_count(1)
        inspector(active)
        if mobile:active.locator('.gs-mobile-layers').click()
        else:expand(active, '.gs-layers')
        row = (studio.get_by_role('button',name='Topology',exact=True) if managed else
               active.locator('.gs-layer-select[data-layer-type=graph]')).locator('..')
        row.locator('.gs-layer-select').press('Alt+ArrowDown')
        for lang in ('en', 'mn'):
            studio.locator('#site-language').evaluate("(e,v)=>{e.value=v;e.dispatchEvent(new Event('change',{bubbles:true}))}",lang)
            expect(studio.locator('html')).to_have_attribute('lang', lang)
            check_scene(canvas, managed)
        assert export_document(studio) == expected
        check_width(studio)

        if not studio.locator('#gs-library').is_visible():
            studio.locator('#gs-library-toggle').click()
        studio.locator('#gs-graph-name').fill('Mixed scene')
        studio.locator('#gs-save-new-graph').click()
        studio.locator('#gs-save-as-name').fill('Mixed scene')
        studio.locator('#gs-save-as-name').press('Enter')
        expect(studio.locator('#gs-saved-graphs option:checked')).to_have_text('Mixed scene')
        editor = author.new_page()
        editor.goto(BASE+'/index.html?studio=tutorial&tutorial-editor='+LESSON['id']+'#admin-tutorials', wait_until='domcontentloaded')
        expect(editor.locator('#tutorial-admin-title')).to_have_value(LESSON['title'])
        for lang in ('mn', 'en'):
            editor.locator('#tutorial-admin-language').evaluate("(e,v)=>{e.value=v;e.dispatchEvent(new Event('change',{bubbles:true}))}",lang)
            editor.locator('[data-open-block-picker]').first.click()
            editor.locator('dialog[open] [data-block-option=graph-studio]').click()
            editor.locator('[data-insert-graph]').click()
            picker = editor.locator('dialog.graph-library-picker')
            expect(picker.locator('[data-saved-graph-name]:checked')).to_have_text('Mixed scene')
            picker.get_by_role('button', name='Хичээлд хуулж оруулах').click()
            expect(picker).to_have_count(0)
            expect(editor.locator('.editor-section .editor-block')).to_have_count(1)
        click_tutorial_file_action(editor, '#tutorial-admin-preview')
        preview = editor.locator('#tutorial-preview-content svg.graph-artboard-view')
        expect(preview).to_have_attribute('viewBox', '0 0 840 460')
        check_scene(preview, managed)
        editor.keyboard.press('Escape')
        click_tutorial_file_action(editor, '#tutorial-admin-save')
        editor.wait_for_function('window.savedDraft?.body?.translations?.en?.sections[0]?.blocks.length===1')
        click_tutorial_file_action(editor, '#tutorial-publish-review')
        editor.wait_for_function('window.publication?.published===true')
        published = editor.evaluate('publication')
        for version in (published['body'], published['body']['translations']['en']):
            assert version.get('prerequisites', '') == ''
            block, = version['sections'][0]['blocks']
            assert block['key'] and block['studioVisual'] and {k:v for k,v in block.items() if k not in ('key','studioVisual')} == expected,block
        check_width(editor)

        guest.add_init_script('window.publication='+json.dumps(published))
        reader = guest.new_page()
        reader.goto(BASE+'/#tutorial/'+SLUG, wait_until='domcontentloaded')
        article = reader.locator('#tutorial-content')
        for lang in ('mn', 'en'):
            reader.locator('#site-language').evaluate("(e,v)=>{e.value=v;e.dispatchEvent(new Event('change',{bubbles:true}))}",lang)
            expect(article).to_have_attribute('lang', lang)
            expect(reader.locator('#tutorial-title')).to_have_text(
                LESSON['title'] if lang == 'mn' else LESSON['translations']['en']['title'])
            svg = article.locator('svg.graph-artboard-view')
            expect(svg).to_have_attribute('viewBox', '0 0 840 460')
            check_scene(svg, managed)
            check_width(reader)
        reopened = workspace_popup(reader, article.get_by_role('button', name='View in Graph Studio'))
        check_scene(reopened.locator('.gs-canvas'), managed)
        # The reader copies the rendered table palette to its detached workspace.
        copy=reader.evaluate("async g=>(await import('./graph-table-presets.js')).lessonTableArtboard(g)",expected)
        actual=export_document(reopened)
        assert actual==copy,(actual,copy)
        reopened.locator('#site-language').evaluate("(e,v)=>{e.value=v;e.dispatchEvent(new Event('change',{bubbles:true}))}",'mn')
        node = reopened.locator('.gs-canvas [data-node="b"]')
        if mobile:
            node.tap()
        else:
            node.click()
        inspector(reopened)
        reopened.get_by_role('textbox',name='Оройн текст', exact=True).fill('Copy only')
        edited = deepcopy(copy)
        edited['nodes'][1]['label'] = 'Copy only'
        assert export_document(reopened) == edited
        assert editor.evaluate('publication') == published
        assert studio.evaluate('graphWrites.length') == 1
        assert studio.evaluate('graphWrites[0].args.p_document') == expected
        check_width(reopened)
        assert not errors, errors
        print(f'PASS {width}px (managed layers={managed}): library, bilingual publication, guest reader and editable copy')


def check_grouped_reader(browser, width):
    # An imported graph object can contain a table covering an unrelated node.
    # Without an explicit artboard or layerOrder, Studio still paints that object last.
    graph = deepcopy(GRAPH)
    del graph['artboard']
    graph['nodes'].append({'id': 'behind', 'label': 'Base', 'x': 30, 'y': 70})
    graph['groups'] = [{'kind': 'graph', 'name': 'Grouped drawing',
                        'members': [['node', 'a'], ['node', 'b'], ['edge', 0], ['shape', 0]]}]
    lesson = deepcopy(LESSON)
    lesson['sections'][0]['blocks'] = [graph]
    with browser.new_context(viewport={'width': width, 'height': 860},
                             is_mobile=width < 600, has_touch=width < 600) as guest:
        install_routes(guest, GUEST_SDK)
        guest.add_init_script('window.publication='+json.dumps({'body': lesson, 'revision': 1, 'published': True}))
        reader = guest.new_page()
        reader.goto(BASE+'/#tutorial/'+SLUG, wait_until='domcontentloaded')
        article = reader.locator('#tutorial-content')
        studio = workspace_popup(reader, article.get_by_role('button', name='Graph Studio-д харах'))
        for scene in (article, studio.locator('.gs-document:visible .gs-canvas')):
            expect(scene.locator('[data-scene-layer]')).to_have_count(3)
            order = scene.locator('[data-scene-layer]').evaluate_all('nodes=>nodes.map(n=>n.dataset.sceneLayer)')
            assert order == ['shape:1', 'graph:0', 'group:0'], order
            expect(scene.locator('[data-scene-layer="group:0"] [data-shape-type=table]')).to_have_count(1)
            expect(scene.locator('[data-scene-layer="graph:0"] :is([data-node-id=behind],[data-node=behind])')).to_have_count(1)


if __name__ == '__main__':
    try:
        with sync_playwright() as pw:
            browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'),
                                         args=['--no-sandbox', '--disable-dev-shm-usage'])
            for width in (1280, 390):
                run(browser, width)
                run(browser, width, managed=True)
                check_grouped_reader(browser, width)
            browser.close()
    finally:
        LIBRARY['server'].shutdown()
        LIBRARY['server'].server_close()
