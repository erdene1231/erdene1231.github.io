"""Real menu disclosure and navigation at narrow and desktop widths."""
import functools,http.server,os,threading
from pathlib import Path
from playwright.sync_api import expect,sync_playwright
root=Path(__file__).resolve().parents[2]
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*args):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(root)))
threading.Thread(target=server.serve_forever,daemon=True).start()
base=f'http://127.0.0.1:{server.server_port}'
try:
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/usr/bin/chromium'),args=['--no-sandbox'])
        for width in (320,390,900,1200,1500):
            page=browser.new_page(viewport={'width':width,'height':740},has_touch=width<700)
            def route(r):
                url=r.request.url
                if '/app.js?' in url:r.fulfill(content_type='text/javascript',body='')
                elif url.startswith(base):r.continue_()
                else:r.abort()
            page.route('**/*',route)
            page.goto(base+'/#home')
            menu=page.locator('#site-menu');trigger=menu.locator('summary');nav=menu.locator('.site-nav')
            expect(trigger).to_be_visible()
            assert trigger.bounding_box()['x']<35
            def expect_closed():
                if width>=1200:
                    expect(nav).to_be_visible()
                    expect(trigger).to_have_attribute('aria-expanded','false')
                    assert nav.bounding_box()['width']==68
                    expect(nav.get_by_role('link',name='Олимпиадууд').locator('.site-nav-icon')).to_be_visible()
                    expect(nav.locator('.site-nav-chevron').first).to_be_hidden()
                else:
                    expect(nav).to_be_hidden()
            expect_closed()
            trigger.click();expect(nav).to_be_visible()
            expect(nav.locator('[data-route=home]')).to_have_attribute('aria-current','page')
            expect(nav.locator('[data-route=admin]')).to_be_hidden()
            assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
            box=nav.bounding_box()
            assert abs(box['x'])<1 and box['height']>650 and box['width']>=230
            assert nav.locator('a:visible .site-nav-icon').count()==10
            if width>=1200:
                assert page.locator('main').bounding_box()['x']>=box['width']-1
            nav.locator('[data-route=cses]').click()
            if width>=1200:
                expect(nav).to_be_visible()
                trigger.click()
            expect_closed()
            expect(nav.locator('[data-route=cses]')).to_have_attribute('aria-current','page')
            trigger.press('Enter');expect(nav).to_be_visible()
            nav.locator('[data-route=cses]').focus()
            page.keyboard.press('Escape')
            expect_closed()
            expect(trigger).to_be_focused()
            trigger.click();expect(nav).to_be_visible()
            page.locator('.brand').click()
            if width>=1200:
                expect(nav).to_be_visible()
                trigger.click()
            expect_closed()
            if width<700:
                def swipe(x1,x2,y1=280,y2=280,target='main'):
                    page.evaluate('''args=>{
                      const el=document.querySelector(args.target);
                      const make=(x,y)=>new Touch({identifier:1,target:el,clientX:x,clientY:y});
                      el.dispatchEvent(new TouchEvent('touchstart',{touches:[make(args.x1,args.y1)],bubbles:true}));
                      el.dispatchEvent(new TouchEvent('touchmove',{touches:[make(args.x2,args.y2)],bubbles:true}));
                      el.dispatchEvent(new TouchEvent('touchend',{changedTouches:[make(args.x2,args.y2)],bubbles:true}));
                    }''',dict(x1=x1,x2=x2,y1=y1,y2=y2,target=target))
                swipe(14,110)
                expect(nav).to_be_visible()
                swipe(width-14,width-120)
                expect(nav).to_be_hidden()
                swipe(14,35,120,340)
                expect(nav).to_be_hidden()
                page.evaluate('location.hash="#problem/cache-demo"')
                expect(page.locator('#detail')).to_be_visible()
                page.evaluate("document.querySelector('#problem-detail-body').hidden=false")
                sidebar=page.locator('#detail .problem-page-sidebar')
                tools=page.get_by_role('button',name='Бодлогын хэрэгслүүд',exact=True)
                expect(tools).to_be_visible()
                expect(sidebar).to_be_hidden()
                swipe(width-12,width-110,target='#notes')
                expect(sidebar).to_be_hidden()
                swipe(width-12,width-110)
                expect(sidebar).to_be_visible()
                expect(tools).to_have_attribute('aria-expanded','true')
                assert (sidebar.bounding_box()['x']+sidebar.bounding_box()['width'])<=width+1
                page.keyboard.press('Escape')
                expect(sidebar).to_be_hidden()
                expect(tools).to_be_focused()
                tools.click();expect(sidebar).to_be_visible()
                swipe(12,110)
                expect(sidebar).to_be_hidden()
                page.evaluate("""()=>{
                  const spacer=document.createElement('div');spacer.style.height='2200px';
                  document.querySelector('#detail').append(spacer);
                  window.scrollTo({top:1100,behavior:'instant'});
                }""")
                page.wait_for_function('scrollY>1000')
                swipe(14,110)
                box=nav.bounding_box()
                assert nav.is_visible() and box and 0<=box['y']<160
                page.keyboard.press('Escape')
            else:
                page.evaluate('location.hash="#problem/cache-demo"')
                expect(page.locator('#detail')).to_be_visible()
                page.evaluate("document.querySelector('#problem-detail-body').hidden=false")
                expect(page.locator('#detail .problem-page-sidebar')).to_be_visible()
            page.close()
        no_js=browser.new_page(java_script_enabled=False)
        no_js.goto(base)
        no_js.locator('#site-menu summary').click()
        expect(no_js.locator('#site-menu .site-nav')).to_be_visible()
        browser.close()
finally:
    server.shutdown()
print('Menu: 320px, 390px, desktop; route highlighting, keyboard, no-JS, mobile swipe opening and closing, input/vertical exclusions, and desktop sidebar passed.')
