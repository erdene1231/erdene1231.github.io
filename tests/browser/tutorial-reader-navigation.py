"""Exercise the reader workspace without a backend or writes."""
import functools
import http.server
import os
from pathlib import Path
import threading
from playwright.sync_api import sync_playwright, expect

root = Path(__file__).resolve().parents[2]
fixture = r'''<!doctype html><html><meta charset="utf-8">
<link rel="stylesheet" href="/styles.css"><link rel="stylesheet" href="/tutorial-reader-navigation.css">
<style>body{margin:0;padding-bottom:600px}.top{position:sticky;top:0;background:white;height:64px;z-index:2}main{width:min(100%,1150px);margin:auto}#tutorial-content section p{margin:1em 0}</style>
<body><header class="top"><details id="site-menu"><summary>Site menu</summary></details></header>
<main><div id="tutorial-reader"><div class="tutorial-reader-actions"></div><h2 id="tutorial-title">Reader</h2>
<div class="tutorial-reading-layout"><nav id="tutorial-toc" class="tutorial-toc"></nav><div class="tutorial-reading-main"><article id="tutorial-content"></article></div></div>
<input aria-label="Reader field"><dialog aria-label="Example dialog"><button>Close</button></dialog></div></main>
<script type="module">
import {mountTutorialReader} from '/tutorial-reader.js';
const reader=document.querySelector('#tutorial-reader'),content=document.querySelector('#tutorial-content'),toc=document.querySelector('#tutorial-toc');
for(let i=0;i<6;i++){
 const s=document.createElement('section');s.id='chapter-'+i;
 s.innerHTML='<h3>Chapter '+i+'</h3>'+Array.from({length:12},(_,j)=>'<p>Line '+i+'.'+j+' contains a distinctive anchor to compare before and after changing layout.</p>').join('');
 content.append(s);const a=document.createElement('a');a.href='#part/'+i;a.textContent='Chapter '+i;toc.append(a);
}
function select(i){for(const [j,a] of Array.from(toc.children).entries())if(i===j)a.setAttribute('aria-current','step');else a.removeAttribute('aria-current');}
const nav=mountTutorialReader({reader,content,toc,tr:(_,en)=>en,onSection:select,onAnchor:jump});
function jump(i){select(i);nav.refresh({section:i,sectionBySection:false});nav.jump(content.children[i]);}
window.onhashchange=()=>{const i=location.hash.match(/^#part\/(\d+)$/)?.[1];if(i==null){nav.route(false);scrollTo(0,0);}else{nav.route(true);jump(Number(i));}};
nav.route(!location.hash||location.hash.startsWith('#part/'));select(0);window.readerNav=nav;
</script></body></html>'''

class Handler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def do_GET(self):
        if self.path == '/fixture':
            self.send_response(200)
            self.send_header("Content-Type", "text/html; charset=utf-8")
            self.end_headers()
            self.wfile.write(fixture.encode())
        else:
            super().do_GET()

server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Handler, directory=str(root)))
threading.Thread(target=server.serve_forever, daemon=True).start()
url = f'http://127.0.0.1:{server.server_port}/fixture'
try:
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH', '/usr/bin/chromium'), args=['--no-sandbox'])
        for width in (1200, 375):
            page = browser.new_page(viewport={'width':width,'height':700}, has_touch=width<900)
            page.set_default_timeout(4000)
            page.goto(url)
            contents = page.locator('#tutorial-contents-panel')
            focus = page.get_by_role('button', name='Focus reading')
            focus.wait_for()
            toc = page.locator('#tutorial-toc')
            assert (contents.get_attribute('open') is not None) == (width > 900)
            if width < 900:
                contents.locator('summary').click()
            toc.get_by_role('link', name='Chapter 2').click()
            expect(toc.get_by_role('link', name='Chapter 2', include_hidden=True)).to_have_attribute('aria-current','step')
            expect(page.get_by_role('heading',name='Chapter 2')).to_be_focused()
            if width < 900:
                assert contents.get_attribute('open') is None
            page.locator('#chapter-3').evaluate("(el)=>el.scrollIntoView({block:'start'})")
            expect(toc.get_by_role('link', name='Chapter 3', include_hidden=True)).to_have_attribute('aria-current','step')
            page.locator('#chapter-2').evaluate("(el)=>el.scrollIntoView({block:'start'})")
            page.evaluate("scrollBy(0,210)")

            # Invoke through DOM so the action itself doesn't scroll the page to the toolbar.
            anchor="#tutorial-content section:nth-child(3) p:nth-of-type(5)"
            before=page.locator(anchor).evaluate("(el)=>el.getBoundingClientRect().top")
            focus.evaluate("(el)=>el.click()")
            assert abs(page.locator(anchor).evaluate("(el)=>el.getBoundingClientRect().top")-before)<40
            expect(focus).to_have_attribute('aria-pressed','true')
            expect(contents).to_be_hidden()
            expect(page.locator('#site-menu')).to_be_hidden()
            page.evaluate("document.querySelector('dialog').showModal()")
            page.keyboard.press('Escape')
            expect(focus).to_have_attribute('aria-pressed','true')
            page.get_by_role('textbox',name='Reader field').focus()
            page.keyboard.press('Escape')
            expect(focus).to_have_attribute('aria-pressed','true')
            page.evaluate('document.activeElement.blur()')
            page.keyboard.press('Escape')
            expect(focus).to_have_attribute('aria-pressed','false')
            focus.click()
            page.reload()
            expect(focus).to_have_attribute('aria-pressed','true')
            page.evaluate("location.hash='#tutorials'")
            expect(page.locator('#site-menu')).to_be_visible()
            page.close()
        print('Tutorial reader navigation: desktop and mobile passed')
finally:
    server.shutdown()
