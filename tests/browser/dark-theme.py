"""Check the real routes against Graph Studio's palette, offline under both themes.

Run with CHROMIUM_PATH=/path/to/chromium python tests/browser/dark-theme.py.
Set THEME_SCREENSHOTS to an output directory to capture the verified views.
"""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
import os
from pathlib import Path
import threading

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[2]
CAPTURE = os.environ.get('THEME_SCREENSHOTS')
PROBLEMS = json.loads((ROOT / 'problems.json').read_text())['problems'][:10]
TUTORIAL = json.loads((ROOT / 'tutorials.json').read_text())['tutorials'][0]
# All account/server data is local to this browser fixture.
SDK = """
export function createClient() {
  const { catalog, tutorial } = window.fixture;
  const user = {id:'00000000-0000-0000-0000-000000000001',email:'test@example.invalid'};
  const profile={user_id:user.id,username:'fixture',full_name:'Fixture',avatar_path:user.id+'/avatar.png'};
  return {
    auth:{getSession:async()=>({data:{session:{user}}}),onAuthStateChange:()=>{}},
    storage:{from:()=>({getPublicUrl:()=>({data:{publicUrl:'/favicon.svg'}})})},
    from(table){const empty={data:[]};return {select:()=>({eq:()=>Object.assign(Promise.resolve(empty),{order(){return this;},range:async()=>empty,maybeSingle:async()=>({data:table==='profiles'?profile:null})})})}},
    async rpc(name){
      const current={body:tutorial,revision:1,published:true};
      if(name==='get_catalog')return {data:{problems:catalog,knownIds:catalog.map(p=>p.id)}};
      if(name==='get_tutorials')return {data:[current]};
      if(name==='get_leaderboard'){window.fixture.ranks=(window.fixture.ranks||0)+1;return {data:[{...profile,solved_count:8,trying_count:0,rank:1,total_count:1}]};}
      if(name==='is_admin')return {data:true};
      if(name==='admin_tutorial_workspace')return {data:{catalog:[{id:tutorial.id,title:tutorial.title,published:true}],drafts:[]}};
      if(name==='admin_tutorial_document')return {data:{current,draft:null}};
      return {data:[]};
    }
  };
}"""

class Server(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

def rgb(hex_string):
    return 'rgb(%s)' % ', '.join(str(int(hex_string[i:i+2], 16)) for i in (1, 3, 5))

def expect_colors(page, selector, background=None, foreground=None):
    el = page.locator(selector).first
    expect(el).to_be_visible()
    if background:
        expect(el).to_have_css('background-color', rgb(background))
    if foreground:
        expect(el).to_have_css('color', rgb(foreground))

def capture(page, name):
    if CAPTURE:
        target = Path(CAPTURE)
        target.mkdir(exist_ok=True, parents=True)
        page.screenshot(path=target / (name + '.png'), animations='disabled')

server = ThreadingHTTPServer(('127.0.0.1', 0), partial(Server, directory=str(ROOT)))
threading.Thread(target=server.serve_forever, daemon=True).start()
base = f'http://127.0.0.1:{server.server_port}'
try:
    with sync_playwright() as pw:
        browser = pw.chromium.launch(
            executable_path=os.environ.get('CHROMIUM_PATH', '/usr/bin/chromium'),
            args=['--no-sandbox','--disable-dev-shm-usage','--disable-gpu','--renderer-process-limit=1'])
        for width in [1440, 390]:
            page = browser.new_page(viewport={'width':width, 'height':900}, color_scheme='dark')
            page.set_default_timeout(8000)
            errors = []
            page.on('pageerror', lambda e: errors.append(str(e)))
            page.add_init_script('window.fixture='+json.dumps({'catalog':PROBLEMS,'tutorial':TUTORIAL}))
            def route(r):
                if '@supabase/supabase-js' in r.request.url:
                    r.fulfill(content_type='text/javascript', body=SDK)
                elif not r.request.url.startswith(base):
                    r.abort()
                else:
                    r.continue_()
            page.route('**/*', route)
            page.goto(base+'/graph-studio.html',wait_until='domcontentloaded')
            # Canonical palette: the user's reference image shows this public board.
            tokens = page.locator('.gs-page').evaluate("""e=>Object.fromEntries(
              ['bg','panel','ink','dim','accent'].map(k=>[k,getComputedStyle(e).getPropertyValue('--gs-'+k).trim()]))""")
            assert list(tokens.values())==['#111725','#171f2d','#edf3fc','#a1afc2','#67dfb8'],tokens
            ink,muted,accent='#f0f5f8','#b3c3cf','#abf1c8'
            bg,surface,control,on_accent='#15222e','#15222e','#1e2e40','#10281d'
            page.goto(base+'/#home',wait_until='domcontentloaded')
            expect(page.locator('html')).to_have_attribute('data-theme','dark')
            expect_colors(page,'body',bg,ink)
            expect_colors(page,'.home-continue',surface)
            expect_colors(page,'header.top',surface)
            assert page.locator('body').evaluate("e=>getComputedStyle(e).getPropertyValue('--site-nav-bg-start').trim()")==surface
            expect_colors(page,'.home-actions .primary',accent,on_accent)
            expect_colors(page,'.home-intro .intro',foreground=muted)
            expect_colors(page,'#account',control,ink)
            capture(page,f'home-dark-{width}')
            page.locator('#theme-toggle').click()
            expect_colors(page,'body','#ffffff','#172234')
            expect_colors(page,'.home-continue','#ffffff')
            expect_colors(page,'.home-actions .primary','#245790','#ffffff')
            expect(page.locator('#account-avatar')).to_be_visible()
            expect(page.locator('#account-label')).to_be_hidden()
            page.locator('#account').click()
            expect(page.locator('#profile')).to_be_visible()
            expect(page.locator('#auth')).not_to_be_visible()
            page.evaluate("location.hash='#home'")
            expect(page.locator('#account')).to_have_attribute('aria-label', 'Миний профайл (@fixture)')
            page.locator('#account-avatar').dispatch_event('error')
            expect(page.locator('#account-avatar-fallback')).to_have_text('F')
            capture(page,f'home-light-{width}')
            page.reload(wait_until='domcontentloaded')
            expect(page.locator('html')).to_have_attribute('data-theme','light')
            page.locator('#theme-toggle').click()
            page.locator('#site-menu summary').click()
            page.locator('.site-nav a[data-route=library]').click()
            if not page.locator('#catalog-filter-panel').evaluate('e=>e.open'):
                page.locator('#catalog-filter-panel > summary').click()
            expect_colors(page,'#library .filters',surface)
            page.locator('#theme-toggle').click()
            expect_colors(page,'#library .filters','#ffffff')
            expect_colors(page,'#search','#e6e8eb','#172234')
            capture(page,f'catalog-light-{width}')
            page.locator('#theme-toggle').click()
            expect_colors(page,'#search',control,ink)
            expect(page.locator('#search')).to_have_css('color',rgb(ink))
            assert page.locator('#search').evaluate("e=>getComputedStyle(e,'::placeholder').color")==rgb('#91a8be')
            capture(page,f'catalog-dark-{width}')
            page.locator('#problems .open').first.click()
            if width<=760:
                page.locator('.mobile-problem-drawer-toggle').click()
            expect_colors(page,'.problem-progress-card',surface)
            expect_colors(page,'#problem-link',accent,on_accent)
            if width<=760:
                page.locator('.mobile-problem-drawer-close').click()
            page.locator('#site-menu summary').click()
            page.locator('.site-nav a[data-route=tutorials]').click()
            expect_colors(page,'.tutorial-card',surface)
            expect(page.locator('#olympiads-nav svg.site-nav-icon')).to_have_count(1)
            page.locator('#theme-toggle').click()
            expect_colors(page,'.tutorial-card','#ffffff')
            capture(page,f'tutorial-light-{width}')
            page.locator('#theme-toggle').click()
            page.locator('#site-menu summary').click()
            page.locator('.site-nav a[data-route=community]').click()
            expect_colors(page,'#community',surface)
            expect(page.locator('#refresh-community')).to_be_hidden()
            expect(page.locator('.top-actions > :first-child #site-language')).to_be_visible()
            expect(page.locator('.top-actions > :nth-child(2)')).to_have_attribute('id','site-refresh')
            expect(page.locator('#leaderboard-list .person')).to_be_visible()
            before=page.evaluate('window.fixture.ranks')
            page.locator('#site-refresh').click()
            page.wait_for_function('before=>window.fixture.ranks>before',arg=before)
            expect_colors(page,'.community-tabs [aria-selected=true]',accent,on_accent)
            page.locator('#theme-toggle').click()
            expect_colors(page,'#community','#ffffff')
            expect_colors(page,'#people-search','#e6e8eb')
            expect_colors(page,'header.top','#ffffff')
            expect_colors(page,'#leaderboard-list .person','#ffffff')
            expect_colors(page,'.community-tabs [aria-selected=true]','#245790','#ffffff')
            capture(page,f'community-light-{width}')
            page.locator('#theme-toggle').click()
            page.locator('#site-menu summary').click()
            page.locator('.site-nav a[data-route=admin]').click()
            expect_colors(page,'.admin-hub-card',surface)
            page.goto(base+'/index.html?studio=tutorial#admin-tutorials')
            expect(page.locator('#tutorial-admin-title')).to_have_value(TUTORIAL['title'])
            expect_colors(page,'.ts-workspace-header','#131927','#edf3fc')
            expect_colors(page,'.ts-canvas','#171f2d')
            capture(page,f'studio-dark-{width}')
            page.locator('#theme-toggle').click()
            expect_colors(page,'.ts-workspace-header','#ffffff','#172236')
            assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'),width
            assert not errors,errors
            print(f'PASS {width}: system preference; home light/dark; persistent toggle; catalog, problem, tutorials, community, admin and Studio.')
            page.close()
        browser.close()
finally:
    server.shutdown()
