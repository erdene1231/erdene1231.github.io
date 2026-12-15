"""Long tags wrap in the real minimalist problem list on phone and desktop."""
import os
import threading
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

root=Path(__file__).resolve().parents[2]
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_): pass
s=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(root)))
threading.Thread(target=s.serve_forever,daemon=True).start()
with sync_playwright() as p:
    b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/usr/bin/chromium'),args=['--no-sandbox'])
    for width in [390,1440]:
        page=b.new_page(viewport={'width':width,'height':850})
        page.route('**/config.js?*',lambda r:r.fulfill(body='window.THINK_CP_CONFIG={};',content_type='text/javascript'))
        page.route('https://**/*',lambda r:r.abort())
        page.goto(f'http://127.0.0.1:{s.server_port}/#library')
        page.select_option('#problem-density','minimalist')
        page.locator('#show-tags').check()
        expect(page.locator('#problems.minimalist .catalog-tag-strip').first).to_be_visible()
        strip=page.locator('#problems.minimalist .catalog-tag-strip').first
        strip.scroll_into_view_if_needed()
        page.evaluate("() => new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))")
        result=strip.evaluate('''el=>{
            const oldHeight=el.closest('.problem').getBoundingClientRect().height;
            for (const str of Array.from({length:20},(_,j)=>'topic number '+j).concat('A'.repeat(300))) {
                const tag=document.createElement('span');
                tag.className='tag-chip';tag.textContent=str;el.append(tag);
            }
            const card=el.closest('.problem');
            const bounds=el.getBoundingClientRect();
            return {height:card.getBoundingClientRect().height,oldHeight, tagBottom:bounds.bottom, cardBottom:card.getBoundingClientRect().bottom, style:getComputedStyle(card).gridTemplateRows, tagHeight:bounds.height, grew:card.getBoundingClientRect().height>oldHeight,rows:new Set(Array.from(el.children,t=>Math.round(t.getBoundingClientRect().top))).size,
                fits:el.scrollWidth<=el.clientWidth&&[...el.children].every(t=>t.getBoundingClientRect().right<=bounds.right+.5)};
        }''')
        assert result['grew'] and result['rows']>1 and result['fits'],result
        expect(strip).to_have_css('overflow-x','visible')
        page.close()
    print('Tag wrapping and card expansion passed at mobile and desktop widths')
