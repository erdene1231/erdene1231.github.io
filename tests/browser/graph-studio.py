"""Chromium regression for Graph Visualizer Studio and native tutorial integration.

Run from the repository with python3 tests/browser/graph-studio.py.
Use CHROMIUM_PATH for a custom executable, or Playwright's installed Chromium.
"""
import functools
import http.server
import json
import os
from pathlib import Path
import re
import threading

from playwright.sync_api import expect, sync_playwright


REPO = Path(__file__).resolve().parents[2]
HTML_TEXT = "<img src=x onerror=alert(1)>"


class QuietServer(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def drag(page, locator, dx, dy):
    box = locator.bounding_box()
    assert box, f'draggable item is not visible: {locator}'
    x, y = box['x'] + box['width'] / 2, box['y'] + box['height'] / 2
    page.mouse.move(x, y)
    page.mouse.down()
    page.mouse.move(x + dx, y + dy, steps=8)
    page.mouse.up()


def coordinates(canvas, id_):
    transform = canvas.locator(f'[data-node="{id_}"]').get_attribute('transform')
    x, y = re.fullmatch(r'translate\(([^ ]+) ([^ ]+)\)', transform).groups()
    return float(x), float(y)


def color(scope, name, value):
    target = scope.get_by_label(name + ' HEX', exact=True)
    target.fill(value)
    target.press('Tab')


def save_json(page):
    with page.expect_download() as download:
        page.get_by_role('button', name=re.compile('JSON.*татах|татах.*JSON', re.I)).click()
    return json.loads(Path(download.value.path()).read_text())


def upload_json(page, value):
    page.locator('input[type=file]').set_input_files({
        'name': 'studio-fixture.json',
        'mimeType': 'application/json',
        'buffer': json.dumps(value).encode(),
    })


def standalone(page, base):
    page.goto(base + '/graph-studio.html')
    work = page.locator('.gs-workspace')
    canvas = work.locator('.gs-canvas')
    expect(canvas.locator('[data-node]')).to_have_count(5)
    expect(canvas.locator('[data-edge]')).to_have_count(4)

    prev = coordinates(canvas, '0')
    drag(page, canvas.locator('[data-node="0"] rect'), 65, 42)
    x, y = coordinates(canvas, '0')
    assert abs(x - prev[0] - 65) < 2 and abs(y - prev[1] - 42) < 2
    work.get_by_role('button', name='Буцаах', exact=True).click()
    assert coordinates(canvas, '0') == prev
    work.get_by_role('button', name='Сэргээх', exact=True).click()
    assert coordinates(canvas, '0') == (x, y)

    work.get_by_role('button', name='+ Орой', exact=True).click()
    canvas.click(position={'x': 85, 'y': 64})
    expect(canvas.locator('[data-node]')).to_have_count(6)
    work.get_by_label('Оройн текст', exact=True).fill(HTML_TEXT)
    work.get_by_label('Гаднах тэмдэглэгээ', exact=True).fill('шинэ орой')
    color(work, 'Оройн өнгө', '#367ab5')
    color(work, 'Текстийн өнгө', '#f7e9a2')
    color(work, 'Тэмдэглэгээний өнгө', '#ffce73')
    expect(canvas.locator('[data-node="5"] rect')).to_have_attribute('fill', '#367ab5')
    expect(canvas.locator('[data-node="5"] text')).to_have_attribute('fill', '#f7e9a2')
    expect(canvas.locator('[data-node="5"] title')).to_have_text(HTML_TEXT)
    expect(canvas.locator('[data-note="5"]')).to_have_attribute('fill', '#ffce73')
    assert canvas.locator('img,script').count() == 0

    work.get_by_role('button', name='+ Ирмэг', exact=True).click()
    canvas.locator('[data-node="5"]').click()
    canvas.locator('[data-node="2"]').click()
    expect(canvas.locator('[data-edge]')).to_have_count(5)
    work.get_by_label('Жин / ирмэгийн текст', exact=True).fill('w = 17')
    color(work, 'Ирмэгийн өнгө', '#ff594f')
    work.get_by_label('Чиглэлтэй граф', exact=True).check()
    expect(canvas.locator('[data-edge="4"] path')).to_have_count(3)
    expect(canvas.locator('[data-edge="4"] .gs-edge-line')).to_have_attribute('stroke', '#ff594f')

    work.get_by_role('button', name='Сонгох', exact=True).click()
    lbl = canvas.locator('[data-edge-label="4"]')
    # Drag rendered glyphs rather than the group's SVG path/label bounding box union.
    before = float(lbl.get_attribute('x'))
    drag(page, lbl, 22, -24)
    assert abs(float(lbl.get_attribute('x')) - before - 22) < 2

    work.get_by_role('button', name='Gravity', exact=True).click()
    before = coordinates(canvas, '5')
    other = coordinates(canvas, '4')
    drag(page, canvas.locator('[data-node="5"] rect'), 34, 22)
    after = coordinates(canvas, '5')
    assert abs(after[0] - before[0] - 34) < 2 and abs(after[1] - before[1] - 22) < 2
    assert coordinates(canvas, '4') != other
    work.get_by_role('button', name='Gravity', exact=True).click()

    page.reload()
    expect(canvas.locator('[data-node]')).to_have_count(6)
    expect(canvas.locator('[data-edge]')).to_have_count(5)
    expect(canvas.locator('[data-node="5"] title')).to_have_text(HTML_TEXT)
    assert coordinates(canvas, '5') == after
    exported = save_json(page)
    assert exported['directed'] is True
    assert exported['edges'][-1] == ['5', '2']
    assert exported['edgeStyles'][-1] == {'label': 'w = 17', 'color': '#ff594f', 'labelDx': 22, 'labelDy': -33}
    assert exported['nodes'][-1]['annotationColor'] == '#ffce73'
    assert exported['nodes'][-1]['label'] == HTML_TEXT

    replacement = {'type': 'diagram', 'kind': 'tree',
                   'nodes': [{'id': 'import', 'label': 'JSON graph', 'x': 50, 'y': 50}], 'edges': []}
    upload_json(page, replacement)
    expect(canvas.locator('[data-node="import"] title')).to_have_text('JSON graph')
    unsafe = {**replacement, 'nodes': [{'id': 'unsafe', 'label': 'Unsafe',
                                        'color': 'url(javascript:alert(1))'}]}
    upload_json(page, unsafe)
    expect(work.locator('[role=status]')).to_contain_text('өнгө')
    expect(canvas.locator('[data-node="import"]')).to_have_count(1)
    work.get_by_role('button', name='Буцаах', exact=True).click()
    expect(canvas.locator('[data-node]')).to_have_count(6)

    page.set_viewport_size({'width': 375, 'height': 820})
    expect(canvas).to_be_visible()
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    return ['desktop drag + undo/redo', 'graph construction and styled literal text',
            'edge weight drag and direction', 'gravity pin from pointer drag',
            'reload persistence and JSON download / invalid import', 'mobile no horizontal overflow']


def tutorial(page, base):
    page.goto(base + '/index.html')
    page.evaluate('''async () => {
       const {mountBlockEditor} = await import('/tutorial-block-editor.js');
       window.lockGraphEditor = false;
       window.changes = 0;
       window.graphSections = [{key:'graph-section',title:'Graph',blocks:[{
          key:'original-graph-key',type:'diagram',kind:'graph',caption:'Native graph',
          nodes:[{id:'a',label:'A',x:25,y:38, legacy:42},{id:'b',label:'B',x:75,y:65}],
          edges:[['a','b']],edgeStyles:[{label:'old'}],highlights:['a'],metadata:{keep:true}
       }]}];
       const root=document.createElement('div');
       document.body.replaceChildren(root);
       window.graphEditor = mountBlockEditor(root, graphSections, {
           locked:()=>window.lockGraphEditor, changed:()=>window.changes++
       });
    }''')
    trigger = page.get_by_role('button', name='Graph Visualizer Studio', exact=True)
    dialog = page.locator('.gs-dialog')
    trigger.click()
    expect(dialog).to_be_visible()
    dialog.get_by_label('Засах элемент', exact=True).select_option('n0')
    dialog.get_by_label('Оройн текст', exact=True).fill('Cancelled')
    dialog.get_by_role('button', name='Болих', exact=True).click()
    expect(dialog).to_have_count(0)
    assert page.evaluate("graphSections[0].blocks[0].nodes[0].label==='A' && changes===0")

    trigger.click()
    dialog.get_by_label('Засах элемент', exact=True).select_option('n0')
    dialog.get_by_label('Оройн текст', exact=True).fill('Applied text')
    dialog.get_by_role('button', name='Хэрэглэх', exact=True).click()
    expect(dialog).to_have_count(0)
    assert page.evaluate('''() => {
      const b=graphSections[0].blocks[0];
      return b.key==='original-graph-key' && b.caption==='Native graph' &&
        b.highlights[0]==='a' && b.nodes[0].legacy===42 && b.nodes[0].label==='Applied text' &&
        b.edgeStyles[0].label==='old' && b.metadata.keep && changes===1;
    }''')
    page.get_by_role('button', name='↶ Undo', exact=True).click()
    assert page.evaluate("graphSections[0].blocks[0].nodes[0].label==='A' && changes===2")

    page.evaluate('window.lockGraphEditor=true; graphEditor.refreshControls()')
    expect(trigger).to_be_disabled()
    page.evaluate('window.lockGraphEditor=false; graphEditor.refreshControls()')
    trigger.click()
    dialog.get_by_label('Засах элемент', exact=True).select_option('n0')
    dialog.get_by_label('Оройн текст', exact=True).fill('Locked change')
    page.evaluate('window.lockGraphEditor=true; graphEditor.refreshControls()')
    apply = dialog.get_by_role('button', name='Хэрэглэх', exact=True)
    # Some implementations disable Apply immediately; others verify lock on submit.
    if apply.is_enabled():
        apply.click()
    assert page.evaluate("graphSections[0].blocks[0].nodes[0].label==='A' && changes===2")
    return ['tutorial cancel, apply, metadata and single native undo', 'locked tutorial refuses graph edits']


def reader_curves(page):
    # The tutorial reader uses the same route geometry as Studio for loops and
    # parallel edges, without changing the original endpoint pairs or styles.
    page.evaluate("""async () => {
      const {renderExtendedBlock}=await import('/tutorial-block-renderer.js');
      const article=document.createElement('article'); article.style.width='90%';
      document.body.replaceChildren(article);
      renderExtendedBlock({type:'diagram',kind:'graph',directed:true,
        nodes:[{id:'a',label:'A',x:25,y:60},{id:'b',label:'B',x:75,y:60}],
        edges:[['a','a'],['a','b'],['b','a']],
        edgeStyles:[{label:'loop'},{label:'forward',color:'#ff4499'},{label:'back'}]},article);
    }""")
    for width in [1000,375]:
        page.set_viewport_size({'width':width,'height':760})
        page.wait_for_function("""() => {
          const canvas=document.querySelector('.diagram-graph'), paths=[...canvas.querySelectorAll('svg path')];
          const labels=[...canvas.querySelectorAll('.graph-edge-label')].map(el=>el.getBoundingClientRect());
          return paths.length===3 && paths.every(p=>p.getTotalLength()>5) &&
            new Set(paths.map(p=>p.getAttribute('d'))).size===3 &&
            [...canvas.querySelectorAll('.graph-arrow')].every(p=>p.points.numberOfItems===3) &&
            labels.length===3 && Math.abs(labels[1].top-labels[2].top)>5;
        }""")
    return ['tutorial reader: loops and reverse/parallel paths, arrows and labels at both widths']


def main():
    server = http.server.ThreadingHTTPServer(
        ('127.0.0.1', 0), functools.partial(QuietServer, directory=str(REPO)))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    try:
        base = f'http://127.0.0.1:{server.server_port}'
        with sync_playwright() as playwright:
            path = os.getenv('CHROMIUM_PATH')
            if not path and Path('/usr/lib/chromium/chromium').is_file():
                path = '/usr/bin/chromium'
            browser = playwright.chromium.launch(executable_path=path, args=['--no-sandbox'])
            page = browser.new_page(accept_downloads=True, viewport={'width': 1200, 'height': 860})
            page.set_default_timeout(6000)
            errors = []
            page.on('pageerror', lambda error: errors.append(str(error)))
            page.route('**/*', lambda route: route.continue_() if
                       route.request.url.startswith(base) and '/app.js?' not in route.request.url
                       else route.abort())
            cases = standalone(page, base)
            page.set_viewport_size({'width': 1200, 'height': 860})
            cases += tutorial(page, base)
            cases += reader_curves(page)
            assert not errors, errors
            browser.close()
            print(json.dumps(cases, ensure_ascii=False))
    finally:
        server.shutdown()
        server.server_close()


if __name__ == '__main__':
    main()
