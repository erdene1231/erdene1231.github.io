"""Edit compound diagram and graph members through Insert and Properties."""
import json
import os
from pathlib import Path
import runpy

from playwright.sync_api import expect, sync_playwright
from graph_workbench_controls import advanced, inspector

fixture = runpy.run_path(str(Path(__file__).with_name('graph-library.py')))
base = fixture['base']


def exercise(browser, width):
    ctx = browser.new_context(viewport={'width': width, 'height': 900},
                              has_touch=width < 600, is_mobile=width < 600)
    def route(r):
        if '@supabase/supabase-js' in r.request.url:
            r.fulfill(body=fixture['sdk'], content_type='text/javascript')
        elif r.request.url.startswith(base + '/'):
            r.continue_()
        else:
            r.abort()
    ctx.route('**/*', route)
    page = ctx.new_page()
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.set_default_timeout(7000)
    page.goto(base + '/graph-studio.html?studio=graph', wait_until='domcontentloaded')
    work = page.locator('.gs-workspace')
    data = lambda: page.evaluate("JSON.parse(localStorage.getItem('erdene.graph-studio.v2'))")
    properties = work.locator('.gs-graph-object-properties')
    def insert(category, item):
        work.locator('.gs-insert-launch').click()
        gallery = page.locator('.gs-insert-dialog')
        gallery.locator(f'[data-insert-category="{category}"]').click()
        gallery.locator(f'[data-insert-item="{item}"]').click()
        gallery.locator('.gs-insert-footer .gs-primary').click()
    def back():
        work.locator('[data-graph-object-back]').click()
        assert properties.locator('[data-graph-member]:focus').count() == 1
    def select_group(index):
        inspector(work)
        work.get_by_label('Засах элемент', exact=True).select_option('g' + str(index))

    insert('diagrams', 'process')
    inspector(work)
    expect(properties.locator('[data-graph-member=shape]')).to_have_count(3)
    expect(properties.get_by_role('button', name='Орой нэмэх')).to_have_count(0)
    parts = data()
    properties.get_by_label('Хувилах хэсэг', exact=True).select_option('1')
    properties.get_by_role('button', name='Сонгосон хэсгийг хувилах').click()
    text = work.get_by_label('Дүрсний текст', exact=True)
    text.fill('Step $x+1$'); text.press('Tab')
    back()
    expect(properties.locator('[data-graph-member=shape]')).to_have_count(4)
    properties.get_by_label('Төгсөх дүрс', exact=True).select_option('3')
    properties.get_by_role('button', name='Холбоос нэмэх', exact=True).click()
    work.get_by_label('Холбоосын текст', exact=True).fill('$e$')
    back()
    diagram = data()
    assert diagram['shapes'][:3] == parts['shapes'] and diagram['shapes'][3]['text'] == 'Step $x+1$'
    assert diagram['connectors'][-1]['to'] == 3 and diagram['connectors'][-1]['label'] == '$e$'
    properties.locator('[data-graph-member=shape]').last.click()
    work.get_by_role('button', name='Дүрс устгах', exact=True).click()
    assert len(data()['connectors']) == 2 and len(data()['shapes']) == 3
    work.get_by_role('button', name='Буцаах', exact=True).click()
    assert data() == diagram
    page.reload(); select_group(0)
    expect(properties.locator('[data-graph-member=shape]').last).to_contain_text('Step $x+1$')

    insert('graph', 'graph-import')
    modal = page.locator('dialog.gs-graph-insert-dialog')
    modal.locator('textarea').fill('2 1\n1 2 8')
    modal.get_by_role('button', name='Самбарт оруулах', exact=True).click()
    inspector(work)
    expect(properties.get_by_label('Хувилах хэсэг', exact=True)).to_have_count(0)
    properties.get_by_role('button', name='Орой нэмэх', exact=True).click()
    work.get_by_label('Оройн текст', exact=True).fill('New vertex')
    back()
    expect(properties.locator('[data-graph-member=node]')).to_have_count(3)
    properties.get_by_label('Төгсөх орой', exact=True).select_option(label='New vertex')
    properties.get_by_role('button', name='Ирмэг нэмэх', exact=True).click()
    work.get_by_label('Жин / ирмэгийн текст', exact=True).fill('17')
    work.get_by_label('Ирмэгийн чиглэл', exact=True).select_option('both')
    back()
    result = data()
    assert result['edgeStyles'][-1] == {'direction': 'both', 'label': '17'}
    members = result['groups'][-1]['members']
    assert ['edge', len(result['edges']) - 1] in members and ['node', result['edges'][-1][1]] in members
    properties.locator('[data-graph-member=edge]').last.click()
    work.get_by_role('button', name='Ирмэг устгах', exact=True).click()
    assert len(data()['edges']) == len(result['edges']) - 1
    work.get_by_role('button', name='Буцаах', exact=True).click()
    page.reload(); select_group(1)
    expect(properties.locator('[data-graph-member=edge]')).to_have_count(2)
    properties.locator('[data-graph-member=node]').last.click()
    expect(work.get_by_label('Оройн текст', exact=True)).to_have_value('New vertex')
    assert data() == result
    topology_tools(page, work, insert, data)
    if width == 1280:
        gallery_parts(page, work, insert, data)
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    assert not errors, errors
    ctx.close()


def topology_tools(page, work, insert, data):
    fixture = {'type':'diagram','kind':'graph','nodes':[{'id':'a','label':'A','x':15,'y':20}],
               'edges':[],'shapes':[{'type':'rect','x':50,'y':50,'w':25,'h':25}]}
    page.locator('#gs-file').set_input_files({'name':'tools.json','mimeType':'application/json',
                                               'buffer':json.dumps(fixture).encode()})
    canvas = work.locator('.gs-canvas')
    expect(canvas.locator('[data-node]')).to_have_count(1)
    insert('graph','vertex')
    canvas.press('Enter')
    work.get_by_label('Оройн текст',exact=True).fill('Second vertex')
    assert data()['nodes'][-1]['label'] == 'Second vertex'
    insert('graph','edge')
    for node_id in ['a','1']:
        canvas.locator(f'[data-node="{node_id}"] rect').click()
    work.get_by_label('Жин / ирмэгийн текст',exact=True).fill('5')
    work.get_by_label('Ирмэгийн чиглэл',exact=True).select_option('forward')
    assert data()['edges'] == [['a','1']] and data()['edgeStyles'] == [{'label':'5','direction':'forward'}]
    insert('shapes','connector')
    picker = work.get_by_label('Засах элемент',exact=True)
    picker.select_option('s0'); picker.select_option('n0')
    work.get_by_label('Холбоосын текст',exact=True).fill('Pointer')
    work.get_by_label('Ирмэгийн чиглэл',exact=True).select_option('both')
    result = data()
    assert result['connectors'] == [{'from':0,'to':'a','direction':'both','label':'Pointer'}]
    work.get_by_role('button',name='Холбоос устгах',exact=True).click()
    assert not data().get('connectors')
    work.get_by_role('button',name='Буцаах',exact=True).click()
    assert data() == result


def gallery_parts(page, work, insert, data):
    # Each generated icon or diagram is editable in its stored native form.
    # Begin each Insert with a fresh document so limits never affect later items.
    groups = {
        'shapes': ['rect', 'ellipse', 'triangle', 'line', 'brace', 'round-rect', 'diamond',
                   'hexagon', 'arrow', 'star', 'callout'],
        'icons': ['check', 'cross', 'play', 'flag', 'clock', 'lock', 'bulb',
                  'database', 'terminal', 'code', 'network', 'link'],
        'diagrams': ['process', 'branch', 'cycle', 'hierarchy', 'array', 'matrix'],
        'text': ['text'],
    }
    key = 'erdene.graph-studio.v2'
    fixture = {'type': 'diagram', 'kind': 'graph', 'nodes': [{'id': '1', 'label': '1'}],
               'edges': [], 'edgeStyles': []}
    for category, items in groups.items():
        for item in items:
            page.locator('#gs-file').set_input_files({'name':'clean.json', 'mimeType':'application/json',
                                                       'buffer':json.dumps(fixture).encode()})
            page.wait_for_function('(k)=>JSON.parse(localStorage[k]).shapes===undefined', arg=key)
            insert(category, item)
            if item in ['rect', 'ellipse', 'triangle', 'line', 'brace', 'text']:
                work.locator('.gs-canvas').press('Enter')
            page.wait_for_function('(k)=>JSON.parse(localStorage[k]).shapes?.length', arg=key)
            group = work.locator('.gs-graph-object-properties')
            if group.is_visible():
                group.locator('[data-graph-member=shape]').first.click()
            shape = data()['shapes'][0]
            kind = shape['type']
            if kind == 'line':
                advanced(work, 'shape')
                work.locator('.gs-inspector').get_by_label('Шугамын сум', exact=True).select_option('both')
                key_to_check, value = 'arrow', 'both'
            else:
                label, key_to_check, value = {
                    'rect': ('Дүрсний текст', 'text', 'Label $x$'),
                    'text': ('Дүрсний текст', 'text', 'Label $x$'),
                    'path': ('Зураасны өнгө HEX', 'stroke', '#994433'),
                    'brace': ('Хаалтын гүн (px)', 'depth', 11),
                    'table': ('Нүдний утга', 'rows', 'Cell $x$'),
                }[kind]
                if kind == 'brace':
                    advanced(work, 'shape')
                control = work.locator('.gs-inspector').get_by_label(label, exact=True)
                control.fill(str(value)); control.press('Tab')
            if kind in ['line', 'brace']:
                before = data()['shapes'][0]
                work.get_by_role('button',name='Эхлэл ба төгсгөлийг солих',exact=True).click()
                swapped = data()['shapes'][0]
                assert swapped == {**before, 'x1':before['x2'], 'x2':before['x1'],
                                   'y1':before['y2'], 'y2':before['y1']}
            edited = data()
            stored = edited['shapes'][0][key_to_check]
            assert (stored[0][0] if kind == 'table' else stored) == value, (category, item, edited)
            work.get_by_role('button', name='Дүрс устгах', exact=True).click()
            assert len(data().get('shapes', [])) == len(edited['shapes']) - 1, item
            work.get_by_role('button', name='Буцаах', exact=True).click()
            assert data() == edited, item
    print('PASS edits, deletion and Undo for all 12 icons, six diagrams, ten shapes and callout, and text')


if __name__ == '__main__':
    try:
        with sync_playwright() as pw:
            browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'), args=['--no-sandbox'])
            for width in (1280, 390):
                exercise(browser, width)
            browser.close()
        print('PASS grouped diagram and graph part editing, deletion, focus, undo and reopening at 1280/390')
    finally:
        fixture['server'].shutdown()
