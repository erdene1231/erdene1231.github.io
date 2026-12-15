"""Use the contextual tool strip through the public standalone editor.

All authoring happens in fresh local browser contexts. No remote API calls.
"""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import os
from pathlib import Path
from threading import Thread

from playwright.sync_api import expect, sync_playwright

ROOT=Path(__file__).resolve().parents[2]
DRAFT='erdene.graph-studio.v2'


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*_): pass


def run(browser,base,width,language,theme):
    touch=width<700
    page=browser.new_page(viewport={'width':width,'height':890},has_touch=touch)
    page.route('**/*',lambda r:r.continue_() if r.request.url.startswith(base+'/') else r.abort())
    page.add_init_script(f"localStorage.setItem('erdene-club:theme','{theme}');"
                         f"localStorage.setItem('erdene:site-language','{language}');")
    errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    page.goto(base+'/graph-studio.html?studio=graph',wait_until='domcontentloaded')
    work=page.locator('.gs-workspace');stage=work.locator('.gs-canvas')
    strip=work.locator('.gs-contextual-options')
    expect(strip).to_have_accessible_name('Active tool options' if language=='en' else 'Идэвхтэй хэрэгслийн тохиргоо')
    expect(stage.locator('[data-node]')).to_have_count(5)
    expect(strip.locator('[data-context-clear]')).to_be_disabled()
    assert strip.evaluate('e=>e.scrollWidth<=e.clientWidth+1'),'selection strip must fit the phone viewport'

    def activate(mode,shape=None):
        if shape:
            work.locator('.gs-shape-menu summary').click()
            work.locator('.gs-shape-menu button').filter(has_text=shape).click()
        else:work.locator('[data-mode-tool='+mode+']').click()
        expect(strip).to_have_attribute('data-active-tool',mode)

    def opt(name):return strip.locator('[data-tool-option='+name+']')
    def stored():return page.evaluate('key=>JSON.parse(localStorage.getItem(key))',DRAFT)
    def point(x,y):
        b=stage.locator('.gs-coordinate-box').bounding_box()
        return b['x']+b['width']*x/100,b['y']+b['height']*y/100
    def press_at(x,y):
        stage.scroll_into_view_if_needed();a,b=point(x,y)
        if touch:page.touchscreen.tap(a,b)
        else:page.mouse.click(a,b)
    def node(id):return stage.locator('[data-node="'+str(id)+'"]')

    activate('node');stage.focus();stage.press('+');stage.press('h')
    camera=stage.locator('.gs-world').get_attribute('transform')
    height=strip.bounding_box()['height']
    activate('node');opt('node-form').select_option('square')
    assert stored() is None,'changing creation settings must not create a draft'
    assert strip.bounding_box()['height']==height
    assert stage.locator('.gs-world').get_attribute('transform')==camera
    stage.press('0');press_at(36,12)
    expect(node(5)).to_have_attribute('data-node-form','square')
    assert stored()['nodes'][-1]['form']=='square'
    assert all('form' not in item for item in stored()['nodes'][:-1])

    activate('edge');expect(opt('node-form')).not_to_be_visible()
    opt('edge-direction').select_option('both')
    node(0).click();node(5).click()
    expect(stage.locator('[data-edge="4"] [data-arrow-end]')).to_have_count(2)
    assert stored()['edgeStyles'][-1]['direction']=='both'
    assert all('direction' not in s for s in stored()['edgeStyles'][:-1])

    # Text input uses normal browser selection, not canvas Ctrl+A or shortcuts.
    stage.press('t');expect(strip).to_have_attribute('data-active-tool','text')
    content=opt('text-content');content.fill('Replace');content.press('Control+a');content.press('s')
    expect(content).to_have_value('s');expect(strip).to_have_attribute('data-active-tool','text')
    content.fill('New $x^2$');opt('text-size').fill('24');opt('text-size').press('Tab')
    press_at(80,85)
    expect(strip).to_have_attribute('data-active-tool','select')
    assert stored()['shapes'][-1]['text']=='New $x^2$'
    assert stored()['shapes'][-1]['size']==24

    activate('line','Line' if language=='en' else '+ Шугам')
    opt('stroke-width').fill('5');opt('stroke-width').press('Tab')
    opt('line-pattern').select_option('solid');opt('line-arrow').select_option('both')
    stage.scroll_into_view_if_needed();stage.press('Enter')
    assert stored()['shapes'][-1]['type']=='line'
    assert {k:stored()['shapes'][-1][k] for k in ('width','dash','arrow')}=={'width':5,'dash':'solid','arrow':'both'}
    line=stage.locator('[data-shape="1"][data-shape-type=line]')
    expect(line.locator('[data-arrow-end]')).to_have_count(2)

    # Undo/redo are for document changes, never contextual controls.
    authored=stored();stage.press('Control+z')
    assert len(stored()['shapes'])==1
    stage.press('Control+Shift+z');assert stored()==authored
    expect(strip).to_have_attribute('data-active-tool','select')
    clear=strip.locator('[data-context-clear]');expect(clear).to_be_disabled()
    node(0).click();expect(clear).to_be_enabled();clear.click()
    expect(stage.locator('.gs-shape-active,.gs-node.gs-active,.gs-edge.gs-active')).to_have_count(0)
    node(0).click();strip.locator('[data-context-select-all]').click()
    expect(stage.locator('.gs-node.gs-active')).to_have_count(6)
    assert stored()==authored

    activate('connector');opt('connector-direction').select_option('reverse')
    node(0).click();press_at(80,85)
    expect(stage.locator('[data-connector="0"]')).to_have_count(1)
    assert stored()['connectors'][0]['direction']=='reverse'
    with_connector=stored();stage.press('Control+z');assert stored()==authored
    stage.press('Control+Shift+z');assert stored()==with_connector

    stage.press('p');expect(strip.locator('.gs-pen-controls')).to_be_visible()
    expect(opt('line-pattern')).not_to_be_visible()
    stage.press('v');expect(strip.locator('.gs-pen-controls')).not_to_be_visible()
    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
    page.reload(wait_until='domcontentloaded');expect(stage.locator('[data-node="5"]')).to_have_attribute('data-node-form','square')
    assert stored()==with_connector
    # Actual saved layer names are author content, even when they happen to
    # match a translatable UI word. A language switch must not modify them.
    aside=work.locator('.gs-inspector')
    if not aside.is_visible():work.locator('.gs-inspector-toggle').click()
    layers=aside.locator('.gs-layers')
    if not layers.evaluate('e=>e.open'):layers.locator('summary').click()
    layers.locator('[data-layer-action=new]').click()
    name=layers.locator('.gs-layer-name');name.fill('Нуух');name.press('Enter')
    active=layers.locator('[aria-current=true]')
    expect(active).to_have_text('Нуух')
    expect(name).to_have_value('Нуух')
    saved=stored();page.locator('#site-language').select_option('mn' if language=='en' else 'en')
    expect(page.locator('html')).to_have_attribute('lang','mn' if language=='en' else 'en')
    expect(active).to_have_text('Нуух');expect(name).to_have_value('Нуух')
    assert stored()==saved and saved['layers'][-1]['name']=='Нуух'
    assert not errors,errors
    page.close()


if __name__=='__main__':
    server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=ROOT))
    Thread(target=server.serve_forever,daemon=True).start()
    try:
        with sync_playwright() as p:
            browser=p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'),args=['--no-sandbox','--disable-dev-shm-usage'])
            for args in [(1320,'en','light'),(390,'mn','dark')]:run(browser,f'http://127.0.0.1:{server.server_port}',*args)
            browser.close()
        print('PASS: contextual tool controls on desktop & phone, settings-only state, unchanged legacy defaults, canvas keyboard scope, document undo/redo and reload.')
    finally:server.shutdown();server.server_close()
