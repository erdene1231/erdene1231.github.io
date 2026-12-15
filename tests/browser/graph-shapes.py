"""Chromium regression for shape tools on the public and tutorial workspaces.

Run with python3 tests/browser/graph-shapes.py. CHROMIUM_PATH can override
Playwright's browser binary.
"""
import functools
import http.server
import json
import os
from pathlib import Path
import threading

from playwright.sync_api import expect, sync_playwright
from graph_workbench_controls import layout as open_layout, advanced, board

REPO = Path(__file__).resolve().parents[2]
HTML_LABEL = '<img src=x onerror=alert(1)>'
TUTORIAL_LABEL = 'Range [l, r]'


class QuietServer(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def button(scope, name):
    return scope.get_by_role('button', name=name, exact=True)


def field(scope, name, value):
    control = scope.get_by_label(name, exact=True)
    control.fill(str(value))
    control.press('Tab')
    return control


def on_board(canvas, x, y):
    # Read the same frame the user sees instead of duplicating Studio's current
    # padding or zoom constants in the test.
    frame = canvas.locator('.gs-coordinate-box').bounding_box()
    assert frame and frame['width'] > 0 and frame['height'] > 0
    return frame['x'] + frame['width'] * x / 100, frame['y'] + frame['height'] * y / 100


def drag(page, start, end):
    page.mouse.move(*start)
    page.mouse.down()
    page.mouse.move(*end, steps=7)
    page.mouse.up()


def add_drag(page, work, canvas, tool, start, end):
    work.locator('.gs-shape-menu summary').click()
    button(work, tool).click()
    drag(page, on_board(canvas, *start), on_board(canvas, *end))


def save_json(page):
    with page.expect_download() as event:
        page.locator('#gs-file-menu-toggle').click()
        button(page, 'JSON татах').click()
    return json.loads(Path(event.value.path()).read_text())


def upload_json(page, graph):
    page.locator('#gs-file').set_input_files({
        'name': 'diagram.json',
        'mimeType': 'application/json',
        'buffer': json.dumps(graph).encode(),
    })


def studio(page, base):
    page.goto(base + '/graph-studio.html?studio=graph')
    work = page.locator('.gs-workspace')
    canvas = work.locator('.gs-canvas')
    shapes = canvas.locator('g.graph-shape[data-shape]')
    line = shapes.locator('line.graph-shape-body')
    rect = shapes.locator('rect.graph-shape-body')
    force = button(work, 'Force')
    shape_only = work.get_by_label('Зөвхөн дүрс харуулах', exact=True)
    picker = work.get_by_label('Засах элемент', exact=True)
    source = save_json(page)
    assert len(source['nodes']) == 5 and 'shapes' not in source

    add_drag(page, work, canvas, '+ Шугам', (12, 15), (80, 30))
    expect(shapes).to_have_count(1)
    expect(line).to_have_attribute('stroke-dasharray', '8 5')
    assert float(line.get_attribute('x2')) > float(line.get_attribute('x1'))
    advanced(work,'shape')
    work.get_by_label('Зураасны хэлбэр', exact=True).select_option('dot')
    expect(line).to_have_attribute('stroke-dasharray', '0 5')
    expect(line).to_have_attribute('stroke-linecap', 'round')
    work.get_by_label('Шугамын сум', exact=True).select_option('both')
    expect(shapes.locator('[data-arrow-end="start"]')).to_have_count(1)
    expect(shapes.locator('[data-arrow-end="end"]')).to_have_count(1)
    color_line = '#c3a21b'
    field(work, 'Зураасны өнгө HEX', color_line)
    expect(line).to_have_attribute('stroke', color_line)
    field(work, 'Төгсгөл Y', 25)
    assert abs(float(work.get_by_label('Төгсгөл Y', exact=True).input_value()) - 25) < .01

    # Draw backwards; resize the bottom-right handle; then drag the rectangle
    # itself. Assert that translation does not silently change width or radius.
    add_drag(page, work, canvas, '+ Тэгш өнцөгт', (58, 61), (19, 37))
    expect(shapes).to_have_count(2)
    expect(rect).to_have_attribute('rx', '0')
    state_before_resize = save_json(page)['shapes'][1]
    handle = canvas.locator('.gs-shape-handle[data-shape-handle="se"]')
    expect(handle).to_be_visible()
    start = handle.bounding_box()
    drag(page, (start['x'] + start['width']/2, start['y'] + start['height']/2), on_board(canvas, 70, 71))
    after_resize = save_json(page)['shapes'][1]
    assert after_resize['w'] > state_before_resize['w'] + 8
    assert after_resize['h'] > state_before_resize['h'] + 7
    assert abs(after_resize['x'] - state_before_resize['x']) < .05
    assert abs(after_resize['y'] - state_before_resize['y']) < .05
    advanced(work,'shape')
    field(work, 'Булангийн радиус (%)', 20)
    assert float(rect.get_attribute('rx')) > 1
    advanced(work,'shape')
    field(work, 'Булангийн радиус (%)', 51)
    expect(work.get_by_label('Булангийн радиус (%)', exact=True)).to_have_value('20')
    field(work, 'Дүүргэлтийн өнгө HEX', '#315889')
    expect(rect).to_have_attribute('fill', '#315889')
    field(work, 'Дүрсний текст', HTML_LABEL)
    expect(shapes.locator('.graph-shape-label')).to_have_text(HTML_LABEL)
    expect(canvas.locator('img')).to_have_count(0)

    board(work);shape_only.check()
    open_layout(work);expect(force).to_be_disabled()
    expect(canvas.locator('[data-node], [data-edge]')).to_have_count(0)
    drag(page, on_board(canvas, 32, 56), on_board(canvas, 38, 62))
    moved = save_json(page)['shapes'][1]
    assert moved['x'] > after_resize['x'] + 4 and moved['y'] > after_resize['y'] + 4
    assert moved['w'] == after_resize['w'] and moved['h'] == after_resize['h'] and moved['radius'] == 20

    # Shapes are an independent ordered layer. Undo/redo must restore
    # the route/geometry as well as the order, not just the current display.
    button(work, 'Дүрсийг ард шилжүүлэх').click()
    expect(shapes.first).to_have_attribute('data-shape-type', 'rect')
    button(work, 'Буцаах').click()
    expect(shapes.first).to_have_attribute('data-shape-type', 'line')
    button(work, 'Сэргээх').click()
    expect(shapes.first).to_have_attribute('data-shape-type', 'rect')
    assert save_json(page)['shapes'][0] == moved

    work.locator('.gs-shape-menu summary').click()
    button(work, '+ Текст').click()
    canvas.press('Enter')
    standalone = shapes.locator('text.graph-shape-body')
    expect(standalone).to_have_text('Текст')
    field(work, 'Дүрсний текст', 'Segment tree')
    field(work, 'Бичгийн хэмжээ (px)', 24)
    expect(standalone).to_have_text('Segment tree')
    expect(standalone).to_have_attribute('font-size', '24')
    shape_state = save_json(page)
    assert shape_state['shapesOnly'] is True
    assert shape_state['nodes'] == source['nodes'] and shape_state['edges'] == source['edges']
    canvas.press('Shift+ArrowRight')
    assert save_json(page)['shapes'][2]['x'] == shape_state['shapes'][2]['x'] + 5
    canvas.press('Delete')
    expect(shapes).to_have_count(2)
    button(work, 'Буцаах').click()
    expect(shapes).to_have_count(3)

    board(work);shape_only.uncheck()
    expect(canvas.locator('[data-node]')).to_have_count(5)
    decorations = save_json(page)['shapes']
    open_layout(work);force.click()
    expect(work).not_to_have_attribute('data-force-running', 'true', timeout=10000)
    open_layout(work);force.click()
    assert save_json(page)['shapes'] == decorations

    # The JSON import path must exercise the same validation and replace/undo
    # semantics as the public UI. A malformed style must not touch the draft.
    upload_json(page, shape_state)
    expect(shape_only).to_be_checked()
    assert save_json(page) == shape_state
    bad = json.loads(json.dumps(shape_state))
    bad['shapes'][0]['fill'] = 'url(https://example.invalid/not-a-color)'
    upload_json(page, bad)
    expect(work.locator('.gs-status')).to_contain_text('буруу')
    assert save_json(page) == shape_state
    page.reload()
    expect(shape_only).to_be_checked()
    expect(shapes).to_have_count(3)
    picker.select_option('s0')
    expect(work.get_by_label('Дүрсний текст', exact=True)).to_have_value(HTML_LABEL)
    assert save_json(page) == shape_state
    for width in (375, 800):
        page.set_viewport_size({'width': width, 'height': 820})
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
        expect(shapes.first).to_be_visible()
    return ['public: drag, dash/dot, arrow endpoints and literal labels', 'public: rectangle resize, move, radius, fill and stacking',
            'public: keyboard insert, move, delete, undo and redo', 'public: shape-only, Force independence, JSON reload and rejection']


def tutorial(page, base):
    page.set_viewport_size({'width': 1250, 'height': 900})
    page.goto(base + '/index.html')
    page.evaluate("""async () => {
      const {mountBlockEditor}=await import('/tutorial-block-editor.js');
      const root=document.createElement('main');
      document.body.replaceChildren(root);
      window.shapeSections = [{key:'shapes',title:'Geometry',blocks:[{
        key:'keep-shape-id',type:'diagram',kind:'graph',caption:'Native figure',
        nodes:[{id:'1',label:'A',x:25,y:25},{id:'2',label:'B',x:75,y:75}],
        edges:[['1','2'],['2','1']],edgeStyles:[{direction:'both'},{direction:'reverse'}],
        metadata:{kept:true}
      }]}];
      window.shapeChanges=0;
      window.shapeEditor=mountBlockEditor(root,shapeSections,{changed:()=>shapeChanges++});
    }""")
    trigger = button(page, 'Graph Visualizer Studio')
    trigger.click()
    dialog = page.get_by_role('dialog',name='Graph Visualizer Studio',exact=True)
    work = dialog.locator('.gs-workspace')
    canvas = work.locator('.gs-canvas')
    expect(dialog).to_be_visible()
    add_drag(page, work, canvas, '+ Тэгш өнцөгт', (11, 15), (45, 53))
    button(dialog, 'Болих').click()
    expect(dialog).to_have_count(0)
    assert page.evaluate("!shapeSections[0].blocks[0].shapes && shapeChanges===0")

    trigger.click()
    add_drag(page, work, canvas, '+ Тэгш өнцөгт', (11, 15), (45, 53))
    advanced(work,'shape')
    field(work, 'Булангийн радиус (%)', 25)
    field(work, 'Дүрсний текст', TUTORIAL_LABEL)
    field(work, 'Дүүргэлтийн өнгө HEX', '#ddecff')
    add_drag(page, work, canvas, '+ Шугам', (12, 70), (60, 70))
    advanced(work,'shape')
    work.get_by_label('Шугамын сум', exact=True).select_option('end')
    board(work);work.get_by_label('Зөвхөн дүрс харуулах', exact=True).check()
    button(dialog, 'Хэрэглэх').click()
    expect(dialog).to_have_count(0)
    block = page.evaluate('shapeSections[0].blocks[0]')
    assert block['shapesOnly'] is True and block['metadata'] == {'kept': True}
    assert block['key'] == 'keep-shape-id' and len(block['shapes']) == 2
    assert page.evaluate('shapeChanges') == 1
    button(page, '↶ Undo').click()
    assert page.evaluate("!shapeSections[0].blocks[0].shapes && !shapeSections[0].blocks[0].shapesOnly")
    assert page.evaluate('shapeChanges') == 2

    page.evaluate("""async block => {
      const {renderExtendedBlock}=await import('/tutorial-block-renderer.js');
      const main=document.createElement('main');document.body.replaceChildren(main);
      const overlay=document.createElement('article'), mixed=document.createElement('article');
      overlay.id='overlay';mixed.id='mixed';
      main.append(overlay,mixed);
      // Exercise the responsive renderer for existing drawings without a saved paint stack.
      const legacy={...block};delete legacy.layers;delete legacy.layerOrder;
      renderExtendedBlock(legacy,overlay);
      const visible={...legacy};delete visible.shapesOnly;
      visible.shapes=[...visible.shapes,{type:'text',x:85,y:50,text:'<strong>standalone</strong>'}];
      renderExtendedBlock(visible,mixed);
    }""", block)
    for width in (1100,375):
        page.set_viewport_size({'width': width,'height': 900})
        overlay = page.locator('#overlay')
        mixed = page.locator('#mixed')
        expect(overlay.locator('.diagram-node,svg [data-graph-edge]')).to_have_count(0)
        shape_overlay = overlay.locator('.graph-shape-overlay')
        expect(shape_overlay.locator('.graph-shape')).to_have_count(2)
        expect(shape_overlay.locator('rect')).to_have_attribute('fill', '#ddecff')
        assert float(shape_overlay.locator('rect').get_attribute('rx')) > 0
        expect(shape_overlay.locator('.graph-shape-label')).to_have_text(TUTORIAL_LABEL)
        expect(shape_overlay.locator('line')).to_have_attribute('stroke-dasharray', '8 5')
        expect(shape_overlay.locator('.graph-shape-arrow[data-arrow-end="end"]')).to_have_count(1)
        expect(mixed.locator('.diagram-node')).to_have_count(2)
        expect(mixed.locator('.graph-arrow')).to_have_count(3)
        # Additive shape paths must not steal indexes from old routed edges.
        expect(mixed.locator('svg > path')).to_have_count(2)
        expect(mixed.locator('text.graph-shape-body')).to_have_text('<strong>standalone</strong>')
        expect(mixed.locator('.graph-shape-overlay strong')).to_have_count(0)
        expect(mixed.locator('.graph-accessible-summary')).to_contain_text('<strong>standalone</strong>')
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    return ['tutorial: real modal cancel, apply and one-step native undo',
            'reader: responsive shape-only and combined graph, arrows/colors/labels, accessibility and old curved edges']


def main():
    server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(QuietServer, directory=REPO))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as pw:
            browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'),
                args=['--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu'])
            page = browser.new_page(accept_downloads=True, viewport={'width': 1280,'height': 875})
            base = f'http://127.0.0.1:{server.server_port}'
            page.route('**/*', lambda r: r.abort() if not r.request.url.startswith(base)
                       else r.fulfill(body='', content_type='text/javascript') if '/app.js?' in r.request.url
                       else r.continue_())
            errors = []
            page.on('pageerror', lambda e: errors.append(str(e)))
            report = studio(page,base) + tutorial(page,base)
            assert not errors, errors
            print(json.dumps(report, ensure_ascii=False))
            browser.close()
    finally:
        server.shutdown()
        server.server_close()


if __name__ == '__main__':
    main()
