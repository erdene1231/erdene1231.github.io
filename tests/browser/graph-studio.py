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
from graph_workbench_controls import layout as open_layout, advanced, inspector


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
        page.locator('#gs-file-menu-toggle').click()
        page.get_by_role('button', name=re.compile('JSON.*татах|татах.*JSON', re.I)).click()
    return json.loads(Path(download.value.path()).read_text())


def upload_json(page, value):
    page.locator('#gs-file').set_input_files({
        'name': 'studio-fixture.json',
        'mimeType': 'application/json',
        'buffer': json.dumps(value).encode(),
    })


def standalone(page, base):
    page.goto(base + '/graph-studio.html?studio=graph')
    work = page.locator('.gs-workspace')
    canvas = work.locator('.gs-canvas')
    expect(canvas.locator('[data-node]')).to_have_count(5)
    expect(canvas.locator('[data-edge]')).to_have_count(4)

    prev = coordinates(canvas, '0')
    zoom=canvas.locator('.gs-world').evaluate('e=>e.transform.baseVal.getItem(1).matrix.a')
    drag(page, canvas.locator('[data-node="0"] > :is(rect,circle)'), 65, 42)
    x, y = coordinates(canvas, '0')
    assert abs(x - prev[0] - 65/zoom) < 2 and abs(y - prev[1] - 42/zoom) < 2
    work.get_by_role('button', name='Буцаах', exact=True).click()
    assert coordinates(canvas, '0') == prev
    work.get_by_role('button', name='Сэргээх', exact=True).click()
    assert coordinates(canvas, '0') == (x, y)

    work.get_by_role('button', name='+ Орой', exact=True).click()
    frame=canvas.locator('.gs-coordinate-box').bounding_box()
    page.mouse.click(frame['x']+frame['width']*.12,frame['y']+frame['height']*.12)
    expect(canvas.locator('[data-node]')).to_have_count(6)
    work.get_by_label('Оройн текст', exact=True).fill(HTML_TEXT)
    advanced(work,'node')
    work.get_by_label('Гаднах тэмдэглэгээ', exact=True).fill('шинэ орой')
    color(work, 'Оройн өнгө', '#367ab5')
    color(work, 'Текстийн өнгө', '#f7e9a2')
    color(work, 'Тэмдэглэгээний өнгө', '#ffce73')
    expect(canvas.locator('[data-node="5"] > :is(rect,circle)')).to_have_attribute('fill', '#367ab5')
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
    expect(work.get_by_label('Чиглэлтэй граф', exact=True)).to_have_count(0)
    work.get_by_label('Ирмэгийн чиглэл', exact=True).select_option('forward')
    expect(canvas.locator('[data-edge="4"] path')).to_have_count(3)
    expect(canvas.locator('[data-edge="4"] .gs-edge-line')).to_have_attribute('stroke', '#ff594f')

    work.get_by_role('button', name='Сонгох', exact=True).click()
    lbl = canvas.locator('[data-edge-label="4"]')
    # Drag rendered glyphs rather than the group's SVG path/label bounding box union.
    before = float(lbl.get_attribute('x'))
    drag(page, lbl, 22, -24)
    zoom=canvas.locator('.gs-world').evaluate('e=>e.transform.baseVal.getItem(1).matrix.a')
    assert abs(float(lbl.get_attribute('x')) - before - 22/zoom) < 3

    open_layout(work)
    work.get_by_role('button', name='Force', exact=True).click()
    expect(work).not_to_have_attribute('data-force-running','true')
    before = coordinates(canvas, '5')
    other = coordinates(canvas, '4')
    drag(page, canvas.locator('[data-node="5"] > :is(rect,circle)'), 34, 22)
    expect(work).not_to_have_attribute('data-force-running','true')
    expect(canvas.locator('[data-node="5"]')).not_to_have_attribute('data-force-fixed','true')
    after = coordinates(canvas, '5')
    assert after != before and coordinates(canvas, '4') != other
    canvas.locator('[data-node="5"] > :is(rect,circle)').dblclick()
    expect(canvas.locator('[data-node="5"]')).to_have_attribute('data-force-fixed','true')
    expect(work).not_to_have_attribute('data-force-running','true',timeout=8000)
    after = coordinates(canvas, '5')
    open_layout(work)
    work.get_by_role('button', name='Force', exact=True).click()

    page.reload()
    expect(canvas.locator('[data-node]')).to_have_count(6)
    expect(canvas.locator('[data-edge]')).to_have_count(5)
    expect(canvas.locator('[data-node="5"] title')).to_have_text(HTML_TEXT)
    assert coordinates(canvas, '5') == after
    exported = save_json(page)
    assert not exported.get('directed')
    assert exported['edges'][-1] == ['5', '2']
    style=exported['edgeStyles'][-1]
    expected_offset=22/(zoom*float(canvas.locator('.gs-coordinate-box').get_attribute('width'))/exported['artboard']['width'])
    assert abs(style['labelDx']-expected_offset)<2
    assert abs(style['labelDy']-(-9-expected_offset*24/22))<2
    assert {k:v for k,v in style.items() if k not in ('labelDx','labelDy')}=={'label':'w = 17','color':'#ff594f','direction':'forward'}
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
            'edge weight drag and direction', 'temporary force drag and explicit lock after neighbour settling',
            'reload persistence and JSON download / invalid import', 'mobile no horizontal overflow']


def mixed_selection(page, base):
    page.goto(base + '/graph-studio.html?studio=graph')
    fixture = {
        'type': 'diagram', 'kind': 'graph', 'directed': True,
        'nodes': [{'id':'a','label':'A','x':20,'y':25}, {'id':'b','label':'B','x':60,'y':25},
                  {'id':'c','label':'C','x':40,'y':72}, {'id':'d','label':'D','x':80,'y':72}],
        'edges': [['a','b'],['b','c'],['c','d'],['d','a']],
        'edgeStyles': [{'direction':'both'},{'direction':'none'},{'direction':'reverse'},{}],
    }
    upload_json(page, fixture)
    work = page.locator('.gs-workspace')
    canvas = work.locator('.gs-canvas')
    edge = lambda i: canvas.locator(f'[data-edge="{i}"]')
    expect(edge(0).locator('[data-arrow-end]')).to_have_count(2)
    expect(edge(1).locator('[data-arrow-end]')).to_have_count(0)
    expect(edge(2).locator('[data-arrow-end="start"]')).to_have_count(1)
    expect(edge(3).locator('[data-arrow-end="end"]')).to_have_count(1)
    canvas.locator('[data-node="a"] > :is(rect,circle)').click()
    x = work.get_by_label('X', exact=True)
    y = work.get_by_label('Y', exact=True)
    expect(x).to_have_value('20')
    expect(y).to_have_value('25')
    box = canvas.locator('[data-node="a"] > :is(rect,circle)').bounding_box()
    start = box['x'] + box['width']/2, box['y'] + box['height']/2
    page.mouse.move(*start)
    page.mouse.down()
    page.mouse.move(start[0]+38, start[1]+20, steps=4)
    expect(x).not_to_have_value('20')
    expect(y).not_to_have_value('25')
    page.mouse.up()
    x.fill('24.79')
    x.press('Tab')
    expect(x).to_have_value('24.79')
    assert save_json(page)['nodes'][0]['x']==24.79
    x.fill('120')
    x.press('Tab')
    expect(x).to_have_value('24.79')
    canvas.locator('[data-node="b"] > :is(rect,circle)').click(modifiers=['Shift'])
    expect(canvas.locator('.gs-node.gs-active')).to_have_count(2)
    before = [coordinates(canvas, n) for n in ('a','b')]
    drag(page, canvas.locator('[data-node="a"] > :is(rect,circle)'), 42, 28)
    after = [coordinates(canvas, n) for n in ('a','b')]
    assert all(abs(old[0]+42-new[0]) < 1 and abs(old[1]+28-new[1]) < 1
               for old,new in zip(before,after))
    expect(work.get_by_label('X хүрээ', exact=True)).to_be_visible()
    color(work, 'Оройн өнгө', '#e34183')
    for n in ('a','b'):
        expect(canvas.locator(f'[data-node="{n}"] > :is(rect,circle)')).to_have_attribute('fill','#e34183')

    page.set_viewport_size({'width':375,'height':830})
    work.get_by_role('button',name='Олон сонгох',exact=True).click()
    # Tab/Space can use native checkboxes; the same controls also work by touch.
    work.get_by_role('checkbox',name='Орой · A',exact=True).press('Space')
    work.get_by_role('checkbox',name='Орой · B',exact=True).uncheck()
    work.get_by_role('checkbox',name=re.compile('Ирмэг 1 ·')).check()
    work.get_by_role('checkbox',name=re.compile('Ирмэг 2 ·')).check()
    expect(canvas.locator('.gs-edge.gs-active')).to_have_count(2)
    expect(work.get_by_label('Ирмэгийн чиглэл',exact=True)).to_have_value('mixed')
    work.get_by_label('Ирмэгийн чиглэл',exact=True).select_option('forward')
    expect(edge(0).locator('[data-arrow-end="end"]')).to_have_count(1)
    expect(edge(1).locator('[data-arrow-end="end"]')).to_have_count(1)
    color(work, 'Ирмэгийн өнгө', '#e34183')
    saved=save_json(page)
    assert saved['edgeStyles'][:2]==[{'direction':'forward','color':'#e34183'}]*2
    expect(work.get_by_role('button',name='Сонгосныг устгах')).to_be_enabled()
    work.get_by_role('button',name='Сонгосныг устгах').click()
    assert save_json(page)['edgeStyles']==saved['edgeStyles'][2:]
    work.get_by_role('button',name='Буцаах',exact=True).click()
    assert save_json(page)==saved
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    page.reload()
    expect(edge(0).locator('[data-arrow-end="end"]')).to_have_count(1)
    return ['live and validated coordinates, group drag and node styling',
            'mixed edge modes, mobile/keyboard multiselect, edge styling and atomic undo']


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
    dialog = page.get_by_role('dialog',name='Graph Visualizer Studio',exact=True)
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
    dialog.get_by_role('button', name='Бүтэн дэлгэц', exact=True).click()
    assert_full_view(page, dialog.locator('.gs-workspace'))
    page.keyboard.press('Escape')
    expect(dialog).to_be_visible()
    expect(dialog.get_by_label('Оройн текст', exact=True)).to_have_value('Applied text')
    canvas = dialog.locator('.gs-canvas')
    canvas.press('Control+z')
    expect(canvas.locator('[data-node="a"] title')).to_have_text('A')
    canvas.press('Control+Shift+z')
    expect(canvas.locator('[data-node="a"] title')).to_have_text('Applied text')
    assert page.evaluate('changes===0')
    dialog.get_by_role('button', name='Бүтэн дэлгэц', exact=True).click()
    dialog.get_by_role('button', name='Хэрэглэх', exact=True).click()
    expect(dialog).to_have_count(0)
    assert page.evaluate("!document.body.querySelector('[inert]') && getComputedStyle(document.documentElement).overflow!=='hidden'")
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
        edgeStyles:[{label:'loop',direction:'both'},{label:'forward',color:'#ff4499',direction:'none'},{label:'back',direction:'reverse'}]},article);
    }""")
    for width in [1000,375]:
        page.set_viewport_size({'width':width,'height':760})
        page.wait_for_function("""() => {
          const canvas=document.querySelector('.diagram-graph'), paths=[...canvas.querySelectorAll('svg path')];
          const labels=[...canvas.querySelectorAll('.graph-edge-label')].map(el=>el.getBoundingClientRect());
          return paths.length===3 && paths.every(p=>p.getTotalLength()>5) &&
            new Set(paths.map(p=>p.getAttribute('d'))).size===3 &&
            canvas.querySelectorAll('.graph-arrow[data-arrow-end="start"]').length===2 &&
            canvas.querySelectorAll('.graph-arrow[data-arrow-end="end"]').length===1 &&
            [...canvas.querySelectorAll('.graph-arrow')].every(p=>p.points.numberOfItems===3) &&
            labels.length===3 && Math.abs(labels[1].top-labels[2].top)>5;
        }""")
    return ['tutorial reader: loops and reverse/parallel paths, arrows and labels at both widths']


def camera_and_layout(page, base):
    page.goto(base + '/graph-studio.html?studio=graph')
    page.evaluate("localStorage.removeItem('erdene.graph-studio.v2')")
    page.reload()
    work = page.locator('.gs-workspace')
    canvas, world = work.locator('.gs-canvas'), work.locator('.gs-world')
    btn = lambda label: work.get_by_role('button', name=label, exact=True)
    at = lambda id_: canvas.locator(f'[data-node="{id_}"] > :is(rect,circle)')
    center = lambda loc: loc.evaluate("""el=>{const b=el.getBoundingClientRect();return [b.x+b.width/2,b.y+b.height/2]}""")
    expect(at('0')).to_be_visible()
    before = save_json(page)
    box = canvas.bounding_box()
    start = center(at('0'))
    assert btn('Буцаах').is_disabled()
    # View commands are not edits, including panning from a node.
    btn('Зөөж харах').click()
    drag(page, at('0'), 40, 25)
    end = center(at('0'))
    assert abs(end[0]-start[0]-40)<1 and abs(end[1]-start[1]-25)<1
    canvas.press('ArrowRight')
    assert abs(center(at('0'))[0] - end[0] + box['width']*.07)<1
    for _ in range(12):
        canvas.press('+')
    expect(btn('Томруулах')).to_be_disabled()
    expect(btn('Харагдацыг 100% болгох')).to_have_text('250%')
    for _ in range(12):
        canvas.press('-')
    expect(btn('Жижигрүүлэх')).to_be_disabled()
    expect(btn('Харагдацыг 100% болгох')).to_have_text('50%')
    canvas.press('0')
    # Bounds from local text and curves must fit on all four sides after fit.
    box,visible = [el.evaluate("e=>e.getBoundingClientRect().toJSON()") for el in (canvas,world.locator('.gs-figure'))]
    assert visible['x'] >= box['x']+18 and visible['y'] >= box['y']+18, (box,visible,world.get_attribute('transform'))
    assert visible['x']+visible['width'] <= box['x']+box['width']-18
    assert visible['y']+visible['height'] <= box['y']+box['height']-18
    canvas.press('1')
    rel=center(at('0'))
    frame=canvas.locator('.gs-coordinate-box').bounding_box()
    assert abs(rel[0]-frame['x']-frame['width']*.25)<1 and abs(rel[1]-frame['y']-frame['height']*.38)<1
    btn('Тор').click()
    expect(work.locator('.gs-drawing')).to_have_attribute('data-grid','false')
    btn('Торонд тааруулах').click()
    expect(btn('Тор')).to_have_attribute('aria-pressed','true')
    expect(btn('Буцаах')).to_be_disabled()
    assert page.evaluate("localStorage.getItem('erdene.graph-studio.v2')") is None
    assert save_json(page)==before
    # World->screen conversion is tested by combining zoom, pan and create.
    btn('Томруулах').click()
    drag(page, at('0'), 20, 12)
    btn('+ Орой').click()
    def world_point(x,y):
        return world.evaluate("""(el,p)=>{const {x,y,width,height}=el.querySelector('.gs-coordinate-box').getBBox();
          const q=new DOMPoint(x+width*p[0]/100,y+height*p[1]/100).matrixTransform(el.getScreenCTM());return [q.x,q.y];}""",[x,y])
    page.mouse.click(*world_point(33.9,16.8))
    added = save_json(page)
    assert (added['nodes'][-1]['x'],added['nodes'][-1]['y'])==(35,15), (added, work.locator('.gs-status').inner_text())
    # Snap group drag by the grabbed anchor alone, keeping relative offsets.
    btn('Сонгох').click()
    at('0').click()
    at('5').click(modifiers=['Shift'])
    a = center(at('0'))
    target = world_point(40.9,56)
    page.mouse.move(*a);page.mouse.down();page.mouse.move(*target,steps=9);page.mouse.up()
    moved=save_json(page)
    assert (moved['nodes'][0]['x'],moved['nodes'][0]['y'])==(40,55)
    assert (moved['nodes'][-1]['x'],moved['nodes'][-1]['y'])==(50,32)
    btn('Буцаах').click()
    assert save_json(page)==added
    btn('Тор').click()
    expect(btn('Торонд тааруулах')).to_have_attribute('aria-pressed','false')
    # Layout is one undoable document change and respects root selection.
    work.get_by_label('Засах элемент').select_option('n3')
    layout=work.get_by_label('Оройн байрлал')
    open_layout(work);layout.select_option('tree')
    tree=save_json(page)
    assert tree['nodes'][3]['y']==12 and tree['nodes'][0]['y']>12
    assert tree['edgeStyles']==added['edgeStyles'] and tree['edges']==added['edges']
    open_layout(work);layout.select_option('circle')
    circle=save_json(page)
    assert circle['nodes']!=tree['nodes'] and [n['id'] for n in circle['nodes']]==[n['id'] for n in tree['nodes']]
    btn('Буцаах').click()
    assert save_json(page)==tree
    btn('Буцаах').click()
    assert save_json(page)==added
    page.set_viewport_size({'width':360,'height':800})
    btn('Графыг бүхэлд нь багтаах').click()
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    btn('Торонд тааруулах').scroll_into_view_if_needed()
    expect(btn('Торонд тааруулах')).to_be_in_viewport()
    assert save_json(page)==added
    return ['camera-only mouse/keyboard navigation and bounded zoom without dirty state',
            'fit includes rendered labels and edges; resize/reset/fit preserve graph JSON',
            'transformed placement, grid toggle, group snap and relative-offset undo',
            'selected-root BFS forest and circle one-step undo/redo; mobile controls fit']


def momentary_hand_and_wheel(page,base):
    page.goto(base+'/graph-studio.html?studio=graph')
    page.evaluate("localStorage.removeItem('erdene.graph-studio.v2')")
    page.reload()
    work=page.locator('.gs-workspace');canvas=work.locator('.gs-canvas')
    btn=lambda label:work.get_by_role('button',name=label,exact=True)
    node=lambda i:canvas.locator(f'[data-node="{i}"] > :is(rect,circle)')
    center=lambda loc:loc.evaluate("e=>{const b=e.getBoundingClientRect();return [b.x+b.width/2,b.y+b.height/2]}")
    expect(node(0)).to_be_visible()
    before=save_json(page)
    # Even when the drawing-mode button still has pointer focus, holding
    # Space over the board must temporarily pan without adding a new vertex.
    mode=btn('+ Орой');mode.click()
    x,y=center(node(0));page.mouse.move(x,y);page.keyboard.down('Space')
    expect(canvas).to_have_attribute('data-space-pan','true')
    page.mouse.down();page.mouse.move(x+32,y+18,steps=4)
    page.keyboard.up('Space');page.mouse.up()
    expect(mode).to_be_focused()
    expect(canvas).to_have_attribute('data-mode','node')
    assert canvas.get_attribute('data-panning') is None
    end=center(node(0));assert abs(end[0]-x-32)<1 and abs(end[1]-y-18)<1
    # Hand mode nested in a two-click edge gesture must retain its first
    # endpoint. A release after mouseup restores the tool as well.
    btn('+ Ирмэг').click();node(0).click()
    x,y=center(node(2));page.mouse.move(x,y);page.keyboard.down('Space')
    page.mouse.down();page.mouse.move(x-15,y-9,steps=3);page.mouse.up();page.keyboard.up('Space')
    expect(btn('Буцаах')).to_be_disabled()
    assert save_json(page)==before
    node(1).click()
    assert save_json(page)['edges']==before['edges']+[['0','1']]
    btn('Буцаах').click()
    # Wheel zoom stays under the pointer and never scrolls the outer page.
    btn('Харагдацыг 100% болгох').click()
    node(2).scroll_into_view_if_needed()
    anchor=center(node(2));page.mouse.move(*anchor);scroll=page.evaluate('scrollY')
    page.mouse.wheel(0,-100)
    expect(btn('Харагдацыг 100% болгох')).to_have_text('125%')
    now=center(node(2));assert max(abs(now[i]-anchor[i]) for i in [0,1])<1
    assert page.evaluate('scrollY')==scroll
    page.mouse.wheel(0,100)
    expect(btn('Харагдацыг 100% болгох')).to_have_text('100%')
    assert save_json(page)==before
    # Keep native typing (even if the cursor is over the board), keyboard
    # activation of focused controls, and wheel scrolling outside the canvas.
    btn('Сонгох').click();node(0).click()
    label=work.get_by_label('Оройн текст',exact=True)
    label.focus();label.press('End');page.mouse.move(*center(node(2)))
    label.press('Space');expect(label).to_have_value('0 ')
    expect(canvas).to_have_attribute('data-space-pan','false')
    page.set_viewport_size({'width':1100,'height':660})
    page.evaluate('window.scrollTo(0,0)');page.mouse.move(2,25);page.mouse.wheel(0,260)
    page.wait_for_function('scrollY>0')
    expect(btn('Харагдацыг 100% болгох')).to_have_text('100%')
    canvas.focus();page.keyboard.down('Space')
    expect(canvas).to_have_attribute('data-space-pan','true')
    page.evaluate("window.dispatchEvent(new Event('blur'))")
    expect(canvas).to_have_attribute('data-space-pan','false')
    page.keyboard.up('Space')
    return ['Space + primary drag from node and pending-edge tools, keyup and blur cleanup, focus intact',
            'bare wheel cursor lock, reversible zoom, no JSON mutation, native form and page input preserved']


def touch_navigation(browser,base):
    # A narrow desktop viewport does not generate touch events; test a real
    # Chromium mobile pointer stream independently of the mouse regressions.
    ctx=browser.new_context(viewport={'width':390,'height':844},has_touch=True,is_mobile=True)
    page=ctx.new_page()
    page.route('**/*',lambda route:route.continue_() if route.request.url.startswith(base) and '/app.js?' not in route.request.url else route.abort())
    try:
        page.goto(base+'/graph-studio.html?studio=graph')
        work=page.locator('.gs-workspace')
        btn=lambda label:work.get_by_role('button',name=label,exact=True)
        btn('Томруулах').tap()
        expect(btn('Харагдацыг 100% болгох')).to_have_text('125%')
        btn('Графыг бүхэлд нь багтаах').tap()
        btn('Зөөж харах').tap()
        canvas=work.locator('.gs-canvas')
        canvas.scroll_into_view_if_needed()
        node=canvas.locator('[data-node="0"]')
        center=lambda:node.evaluate('e=>{const b=e.getBoundingClientRect();return [b.x+b.width/2,b.y+b.height/2]}')
        x,y=center()
        cdp=ctx.new_cdp_session(page)
        for name,points in [('touchStart',[{'x':x,'y':y}]),('touchMove',[{'x':x+24,'y':y+33}]),('touchEnd',[])]:
            cdp.send('Input.dispatchTouchEvent',{'type':name,'touchPoints':points})
        after=center()
        assert abs(after[0]-x-24)<1 and abs(after[1]-y-33)<1
        was=btn('Харагдацыг 100% болгох').text_content()
        btn('Томруулах').tap()
        expect(btn('Харагдацыг 100% болгох')).not_to_have_text(was)
        expect(btn('Буцаах')).to_be_disabled()
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth && localStorage.getItem('erdene.graph-studio.v2')===null")
        return ['390px touch pan from a node, tap zoom/fit without document mutation or overflow']
    finally:
        ctx.close()


def coordinate_domain(page, base):
    page.goto(base+'/graph-studio.html?studio=graph')
    fixture={'type':'diagram','kind':'graph','nodes':[{'id':'a','label':'Corner vertex','x':0,'y':100},
      {'id':'b','label':'B','x':100,'y':0}],'edges':[['a','b']]}
    upload_json(page,fixture)
    work=page.locator('.gs-workspace')
    stage=work.locator('.gs-canvas')
    frame=stage.locator('.gs-coordinate-box')
    labels=stage.locator('.gs-coordinate-bounds text')
    expect(labels).to_have_text(['0, 0','100, 0','0, 100','100, 100'])
    expect(frame).to_be_visible()
    expect(frame).to_have_css('stroke-dasharray','5px, 3px')
    count=work.locator('.gs-count').bounding_box()
    for label in (labels.nth(2),labels.nth(3)):
        marker=label.bounding_box()
        assert marker['x']+marker['width']<=count['x'] or count['x']+count['width']<=marker['x']
    assert save_json(page)==fixture
    screen=stage.bounding_box()
    a=stage.locator('[data-node="a"] > :is(rect,circle)')
    b=stage.locator('[data-node="b"] > :is(rect,circle)')
    for node in (a,b):
        box=node.bounding_box()
        assert box['x']>=screen['x'] and box['y']>=screen['y']
        assert box['x']+box['width']<=screen['x']+screen['width']
        assert box['y']+box['height']<=screen['y']+screen['height']
    work.get_by_role('button',name='Тор',exact=True).click()
    expect(frame).to_be_visible()  # Bounds are independent of optional grid.
    work.get_by_label('Засах элемент',exact=True).select_option('n0')
    x,y=[work.get_by_label(key,exact=True) for key in ['X','Y']]
    expect(x).to_have_value('0')
    expect(y).to_have_value('100')
    x.fill('100')
    x.press('Tab')
    assert save_json(page)['nodes'][0]['x']==100
    x.fill('100.01')
    x.press('Tab')
    expect(x).to_have_value('100')
    y.fill('0')
    y.press('Tab')
    assert save_json(page)['nodes'][0]['y']==0
    work.get_by_role('button',name='Буцаах',exact=True).click()
    work.get_by_role('button',name='Буцаах',exact=True).click()
    assert save_json(page)==fixture
    drag(page,a,-120,-1800)
    moved=save_json(page)
    assert moved['nodes'][0]['x']==0 and moved['nodes'][0]['y']==0
    work.get_by_role('button',name='Буцаах',exact=True).click()
    assert save_json(page)==fixture
    page.reload()
    expect(frame).to_be_visible()
    assert save_json(page)==fixture
    # Reader uses an inset only for diagrams using the newly supported edges.
    page.goto(base+'/index.html')
    page.evaluate("""async graph => {
      const {renderExtendedBlock}=await import('/tutorial-block-renderer.js');
      const article=document.createElement('article');article.id='reader-fixture';article.style.width='85%';
      document.body.replaceChildren(article);renderExtendedBlock(graph,article);
    }""",fixture)
    node=page.locator('#reader-fixture [data-node-id=a]')
    expect(node).to_be_visible()
    assert node.evaluate("""e=>{const r=e.getBoundingClientRect(),c=e.parentElement.getBoundingClientRect();
       return r.left>=c.left && r.bottom<=c.bottom && r.top>=c.top;}""")
    return ['Visible 0–100 corner marks independent of grid; exact limits, clamped dragging, unchanged JSON and safe reader inset']


def keyboard_history(browser, base):
    page = browser.new_page(accept_downloads=True, viewport={'width':1200,'height':860})
    try:
        page.goto(base+'/graph-studio.html?studio=graph')
        work = page.locator('.gs-workspace')
        canvas = work.locator('.gs-canvas')
        undo = work.get_by_role('button', name='Буцаах', exact=True)
        redo = work.get_by_role('button', name='Сэргээх', exact=True)
        expect(undo).to_have_attribute('aria-keyshortcuts','Control+Z Meta+Z')
        expect(redo).to_have_attribute('aria-keyshortcuts','Control+Shift+Z Meta+Shift+Z')
        before = save_json(page)
        drag(page, canvas.locator('[data-node="0"] > :is(rect,circle)'), 34, 28)
        edited = save_json(page)
        assert edited != before
        # Body focus can occur after closing a picker/download or clicking
        # whitespace. History still applies to the standalone graph.
        page.evaluate('document.activeElement.blur()')
        page.keyboard.press('Control+z')
        assert save_json(page)==before
        inspector(work);work.get_by_label('Засах элемент', exact=True).focus()
        page.keyboard.press('Control+Shift+z')
        assert save_json(page)==edited
        # Non-Latin layouts still report the same physical key; Meta is macOS.
        canvas.evaluate("""e=>e.dispatchEvent(new KeyboardEvent('keydown',
           {key:'я',code:'KeyZ',metaKey:true,bubbles:true,cancelable:true}))""")
        assert save_json(page)==before
        canvas.press('Control+Alt+z')
        assert save_json(page)==before
        canvas.press('Control+Shift+z')
        assert save_json(page)==edited
        inspector(work);work.get_by_label('Засах элемент', exact=True).select_option('n0')
        label = work.get_by_label('Оройн текст', exact=True)
        page.evaluate("""() => window.addEventListener('keydown', e => {
          if(e.code==='KeyZ') window.lastUndoPrevented=e.defaultPrevented;
        })""")
        label.press('Control+z')
        assert page.evaluate('window.lastUndoPrevented===false')
        assert save_json(page)==edited
        page.locator('#gs-file-menu-toggle').click()
        page.locator('#gs-edge-list').click()
        page.locator('#gs-edge-list-text').press('Control+z')
        page.keyboard.press('Escape')
        assert save_json(page)==edited
        return ['Ctrl+Z / Ctrl+Shift+Z history on canvas, select and page; non-Latin physical key, Meta and native edits']
    finally:
        page.close()


def assert_full_view(page, work):
    box = work.bounding_box()
    assert box and abs(box['x']) < 1 and abs(box['y']) < 1
    assert abs(box['height'] - page.viewport_size['height']) <= 1, box
    assert abs(box['width'] - page.viewport_size['width']) <= 1, box
    expect(work.locator('.gs-canvas')).to_be_visible()
    expect(work.locator('.gs-inspector')).to_be_visible()
    assert work.evaluate('e=>e.scrollWidth<=e.clientWidth+1'), 'fullscreen workspace must not clip horizontal controls'
    expect(work.get_by_role('button', name='Хэвийн хэмжээ', exact=True)).to_be_focused()


def fullscreen_view(browser, base):
    validated = []
    for width, height in [(1200,860),(390,844),(360,720),(640,360)]:
        mobile = width < 700
        page = browser.new_page(accept_downloads=True, has_touch=mobile, viewport={'width':width,'height':height})
        page.set_default_timeout(6500)
        try:
            page.goto(base+'/graph-studio.html?studio=graph')
            work = page.locator('.gs-workspace')
            canvas = work.locator('.gs-canvas')
            expand=work.get_by_role('button',name='Бүтэн дэлгэц',exact=True)
            shrink=work.get_by_role('button',name='Хэвийн хэмжээ',exact=True)
            picker=work.get_by_label('Засах элемент',exact=True)
            title=lambda:work.get_by_label('Оройн текст',exact=True)
            inspector(work);picker.select_option('n0')
            before=save_json(page)
            zoom=work.get_by_role('button',name='Томруулах',exact=True)
            zoom.click()
            zoom_label=work.get_by_role('button',name='Харагдацыг 100% болгох').inner_text()
            original=canvas.bounding_box()
            expand.tap() if mobile else expand.click()
            assert_full_view(page,work)
            new=canvas.bounding_box()
            assert new['width']>original['width'],(width,original,new)
            if height>500 and new['height']<=original['height']:
                # In a very short phone viewport, the pinned inspector uses
                # some of the available height. Closing the panel must give
                # that space back to the canvas without losing selection.
                assert mobile,(width,original,new)
                toggle=work.locator('.gs-inspector-toggle');toggle.tap()
                assert canvas.bounding_box()['height']>original['height'],(width,original,new)
                toggle.tap();expect(work.locator('.gs-inspector')).to_be_visible()
            assert page.evaluate("document.querySelector('.gs-heading').inert && getComputedStyle(document.documentElement).overflow==='hidden'")
            expect(picker).to_have_value('n0')
            expect(work.get_by_role('button',name='Харагдацыг 100% болгох')).to_have_text(zoom_label)
            expect(work.get_by_role('button',name='Буцаах',exact=True)).to_be_disabled()
            assert page.evaluate("localStorage.getItem('erdene.graph-studio.v2')===null")
            title().fill('Full-screen draft')
            if mobile:shrink.tap()
            else:title().press('Escape')
            expect(expand).to_be_focused()
            expect(title()).to_have_value('Full-screen draft')
            assert page.evaluate("!document.querySelector('.gs-heading').inert && getComputedStyle(document.documentElement).overflow!=='hidden'")
            changed=save_json(page)
            assert changed['nodes'][0]['label']=='Full-screen draft'
            changed['nodes'][0]['label']=before['nodes'][0]['label']
            assert changed==before
            work.get_by_role('button',name='Буцаах',exact=True).click()
            assert save_json(page)==before
            validated.append(f'{width}×{height} full viewport, camera/selection/draft preservation and undo')
        finally:
            page.close()
    return validated


def force_mode(page,base):
    page.goto(base+'/graph-studio.html?studio=graph')
    graph={'type':'diagram','kind':'graph','directed':True,
           'nodes':[{'id':str(i),'label':str(i),'x':x,'y':y}
                    for i,x,y in [(1,34,32),(3,63,33),(17,38,66),(22,67,63)]],
           'edges':[['1','3'],['3','17'],['17','22'],['22','1']],
           'edgeStyles':[{'direction':'both','color':'#d82450','label':'8'}]}
    upload_json(page,graph)
    work=page.locator('.gs-workspace')
    canvas=work.locator('.gs-canvas')
    at=lambda id_:canvas.locator(f'[data-node="{id_}"]')
    btn=lambda name:work.get_by_role('button',name=name,exact=True)
    running=lambda:expect(work).not_to_have_attribute('data-force-running','true',timeout=8000)
    initial=save_json(page)
    assert initial==graph
    page.evaluate("""() => {
      const key='erdene.graph-studio.v2',native=Storage.prototype.setItem;
      window.forceWrites=0;window.forceFrames=new Set();
      Storage.prototype.setItem=function(k,v){
        if(this===localStorage&&k===key)window.forceWrites++;
        return native.call(this,k,v);
      };
      const world=document.querySelector('.gs-world');
      new MutationObserver(()=>{
        if(document.querySelector('[data-force-running="true"]')){
          const node=world.querySelector('[data-node="1"]');
          if(node)forceFrames.add(node.getAttribute('transform'));
        }
      }).observe(world,{subtree:true,childList:true});
    }""")
    open_layout(work);btn('Force').click()
    expect(btn('Force')).to_have_attribute('aria-pressed','true')
    page.wait_for_function('forceFrames.size>=3')
    running()
    assert page.evaluate('forceWrites')==1
    settled=save_json(page)
    assert settled['nodes']!=initial['nodes']
    assert settled['edges']==initial['edges'] and settled['edgeStyles']==initial['edgeStyles']
    canvas.press('Control+z')
    assert save_json(page)==initial
    canvas.press('Control+Shift+z')
    assert save_json(page)==settled

    at('17').locator(':scope > :is(rect,circle)').click()
    expect(at('17')).not_to_have_attribute('data-force-fixed','true')
    page.wait_for_timeout(550)
    at('17').locator(':scope > :is(rect,circle)').dblclick()
    expect(at('17')).to_have_attribute('data-force-fixed','true')
    expect(work.locator('[data-force-pin]')).to_have_attribute('aria-pressed','true')
    running()
    at('1').locator(':scope > :is(rect,circle)').click(modifiers=['Shift'])
    expect(canvas.locator('.gs-node.gs-active')).to_have_count(2)
    expect(at('1')).not_to_have_attribute('data-force-fixed','true')
    start={i:coordinates(canvas,i) for i in ['1','17','3']}
    drag(page,at('17').locator(':scope > :is(rect,circle)'),28,15)
    running()
    x,y=coordinates(canvas,'17')
    assert abs(x-start['17'][0]-28)<2 and abs(y-start['17'][1]-15)<2
    expect(at('17')).to_have_attribute('data-force-fixed','true')
    expect(at('1')).not_to_have_attribute('data-force-fixed','true')
    assert coordinates(canvas,'3')!=start['3']
    after_drag=save_json(page)
    assert after_drag['nodes'][0]['id']=='1'

    # Deleting changes document IDs. Each pin follows the *same vertex*.
    work.get_by_label('Засах элемент',exact=True).select_option('n1')
    btn('Орой устгах').click()
    running()
    expect(at('2')).to_have_attribute('data-force-fixed','true')
    expect(at('1')).not_to_have_attribute('data-force-fixed','true')
    assert save_json(page)['nodes'][1]['x']==after_drag['nodes'][2]['x']
    canvas.press('Control+z')
    expect(at('17')).to_have_attribute('data-force-fixed','true')
    assert save_json(page)==after_drag

    at('17').locator(':scope > :is(rect,circle)').dblclick() # Explicit double-click floats and reheats.
    expect(at('17')).not_to_have_attribute('data-force-fixed','true')
    expect(work).to_have_attribute('data-force-running','true')
    # Export during an animation must freeze the very same snapshot that will
    # survive reload, rather than saving an out-of-date pre-animation position.
    unfixed=save_json(page)
    running()
    assert save_json(page)==unfixed
    open_layout(work);btn('Force').click()
    expect(at('1')).not_to_have_attribute('data-force-fixed','true')
    other=coordinates(canvas,'3')
    drag(page,at('17').locator(':scope > :is(rect,circle)'),20,20)
    assert coordinates(canvas,'3')==other
    assert not page.evaluate("!!document.querySelector('[data-force-running]')")
    return ['Force paints multiple live frames, settles once, and undoes/redoes as one change',
            'Force double-click toggles saved pins, single-click/drag/modifier selection does not pin, drag moves neighbours',
            'Force pins follow renumbering and undo, export flushes the displayed preview, manual mode stays still']


def local_force_tree(page,base):
    # Same branches and root as the user's screenshot, with the displayed
    # vertices approximately reconstructed in the 0–100 coordinate frame.
    page.goto(base+'/graph-studio.html?studio=graph')
    points=[(38,53),(31,16),(17,40),(47,35),(46,66),(24,61),(34,64),
            (62,47),(67,75),(45,80),(32,87),(57,88),(54,73)]
    edges=[(1,2),(1,0),(0,6),(6,5),(1,3),(3,4),(4,9),(9,10),(3,7),(7,8),(8,11),(11,12)]
    graph={'type':'diagram','kind':'tree','nodes':[{'id':str(i),'label':str(i),'x':x,'y':y}
          for i,(x,y) in enumerate(points)],'edges':[[str(a),str(b)] for a,b in edges]}
    graph['nodes'][1]['annotation']='Үндэс'
    upload_json(page,graph)
    work=page.locator('.gs-workspace')
    canvas=work.locator('.gs-canvas')
    btn=lambda name:work.get_by_role('button',name=name,exact=True)
    pins=canvas.locator('[data-force-fixed]')
    released=btn('Бүх оройг суллах')
    expect(released).to_be_hidden()
    open_layout(work);btn('Force').click()
    btn('+ Ирмэг').click()  # Freeze the asymmetrical preview as if drawn manually.
    btn('Сонгох').click()
    btn('Олон сонгох').click()
    for i in range(len(points)):
        work.locator(f'input[data-selection-key="n{i}"]').check()
    work.locator('[data-force-pin]').click()
    expect(pins).to_have_count(len(points))
    open_layout(work);expect(released).to_be_visible()
    before=save_json(page)
    start_center=min(n['x'] for n in before['nodes'])/2+max(n['x'] for n in before['nodes'])/2
    assert abs(start_center-50)>2, start_center
    open_layout(work);released.click()
    expect(work).to_have_attribute('data-force-running','true')
    expect(work).not_to_have_attribute('data-force-running','true',timeout=8000)
    expect(pins).to_have_count(0)
    expect(released).to_be_hidden()
    after=save_json(page)
    for axis in ['x','y']:
        vals=[n[axis] for n in after['nodes']]
        prev=[n[axis] for n in before['nodes']]
        assert abs(sum(vals)/len(vals)-sum(prev)/len(prev))<3, (prev,vals)
    assert after['edges']==graph['edges']
    assert after['nodes'][1]['annotation']=='Үндэс'
    assert after['nodes']!=before['nodes']
    canvas.press('Control+z')
    assert save_json(page)==before
    expect(pins).to_have_count(len(points))
    canvas.press('Control+Shift+z')
    assert save_json(page)==after
    expect(pins).to_have_count(0)
    return ['real screenshot tree preserves local centroid after release all; Undo restores all pins and exact former positions']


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
            cases += mixed_selection(page, base)
            page.set_viewport_size({'width': 1200, 'height': 860})
            cases += tutorial(page, base)
            cases += reader_curves(page)
            page.set_viewport_size({'width':1200,'height':860})
            cases += camera_and_layout(page, base)
            page.set_viewport_size({'width':1200,'height':860})
            cases += momentary_hand_and_wheel(page,base)
            cases += touch_navigation(browser,base)
            cases += fullscreen_view(browser,base)
            cases += keyboard_history(browser,base)
            page.set_viewport_size({'width':1200,'height':860})
            cases += coordinate_domain(page,base)
            cases += force_mode(page,base)
            cases += local_force_tree(page,base)
            assert not errors, errors
            browser.close()
            print(json.dumps(cases, ensure_ascii=False))
    finally:
        server.shutdown()
        server.server_close()


if __name__ == '__main__':
    main()
