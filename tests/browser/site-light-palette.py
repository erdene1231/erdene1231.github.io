"""Reference light theme across main pages and the standalone editor."""
import os
from functools import partial
from pathlib import Path
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import threading
from playwright.sync_api import sync_playwright, expect

root = Path(__file__).resolve().parents[2]
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_): pass
server = ThreadingHTTPServer(('127.0.0.1', 0), partial(Quiet, directory=str(root)))
threading.Thread(target=server.serve_forever, daemon=True).start()
base = f'http://127.0.0.1:{server.server_port}'
surface='rgb(255, 255, 255)'
paper=surface
blue='rgb(36, 87, 144)'

def equals(page, selector, color, prop='background-color'):
    expect(page.locator(selector).first).to_have_css(prop, color)

def screenshot(page, name, width):
    if os.environ.get('SHOT_DIR'):
        page.screenshot(path=str(Path(os.environ['SHOT_DIR']) / f'{name}-{width}.png'))

with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/usr/bin/chromium'), args=['--no-sandbox'])
    for width,height in [(1440,900),(390,844)]:
        page=b.new_page(viewport={'width':width,'height':height})
        page.route('https://**/*',lambda r:r.abort())
        page.route('**/config.js?*',lambda r:r.fulfill(body='window.THINK_CP_CONFIG={};',content_type='text/javascript'))
        page.add_init_script("if (!localStorage.getItem('erdene-club:theme')) localStorage.setItem('erdene-club:theme','light')")
        page.goto(base+'/#home')
        equals(page,'body',paper)
        equals(page,'.top',surface)
        equals(page,'.stats',surface)
        equals(page,'.home-intro .primary',blue)
        equals(page,'.top .brand .logo',blue)
        was_open=page.locator('.site-menu').evaluate('(e)=>e.open')
        if not was_open: page.locator('.site-menu > summary').click()
        equals(page,'.site-nav',surface)
        equals(page,'.site-nav','none','background-image')
        if not was_open: page.locator('.site-menu > summary').click()
        screenshot(page,'home',width)
        page.goto(base+'/#library')
        expect(page.locator('#problems .problem').first).to_be_visible()
        equals(page,'#catalog-filter-panel',surface)
        equals(page,'#catalog-filter-panel','rgb(184, 191, 199)','border-top-color')
        equals(page,'#search','rgb(174, 183, 194)','border-top-color')
        equals(page,'#library .catalog-controls','rgba(0, 0, 0, 0)')
        assert page.evaluate('document.documentElement.scrollWidth===innerWidth')
        if not page.locator('#catalog-filter-panel').evaluate('el=>el.open'):page.locator('#catalog-filter-panel > summary').click()
        expect(page.locator('#library .catalog-facet .facet-trigger').first).to_have_css('background-color','rgb(230, 232, 235)')
        page.evaluate('''() => { const el=document.createElement('div');el.className='tutorial-content';el.innerHTML='<div class="tutorial-code"><pre><code><span class="hljs-keyword">int</span> n;</code></pre></div>';document.body.append(el); }''')
        equals(page,'.tutorial-code code','rgba(0, 0, 0, 0)')
        equals(page,'.tutorial-code .hljs-keyword','rgb(105, 54, 149)','color')
        page.locator('body > .tutorial-content').evaluate('(el)=>el.remove()')
        screenshot(page,'library',width)
        page.goto(base+'/graph-studio.html?studio=graph')
        expect(page.locator('.gs-document:not([hidden]) .gs-canvas')).to_be_visible()
        equals(page,'.gs-product-header',surface)
        equals(page,'.gs-product-home',blue)
        equals(page,'.gs-tool-action[aria-pressed=true]',blue)
        equals(page,'.gs-drawing',surface)
        equals(page,'.gs-artboard-paper','rgb(255, 255, 255)','fill')
        equals(page,'.gs-board-grid-major','rgba(86, 112, 150, 0.32)','stroke')
        page.locator('#gs-tab-new').click()
        equals(page,'#gs-template-dialog',surface)
        page.locator('#gs-template-close').click()
        assert page.evaluate('document.documentElement.scrollWidth===innerWidth')
        screenshot(page,'studio',width)
        page.click('#theme-toggle')
        equals(page,'.gs-product-header','rgb(16, 25, 35)')
        page.goto(base+'/#home')
        equals(page,'body','rgb(16, 25, 35)')
        page.close()
    print('Light palette, mode preservation, and layout passed on desktop and mobile')
