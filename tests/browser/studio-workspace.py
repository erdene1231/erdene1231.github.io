import os
from pathlib import Path
from functools import partial
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
import threading
root=Path(__file__).resolve().parents[2]
server=ThreadingHTTPServer(("127.0.0.1",0),partial(SimpleHTTPRequestHandler,directory=str(root)))
threading.Thread(target=server.serve_forever,daemon=True).start()
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH"),args=['--no-sandbox'])
 for vp in [{'width':1440,'height':900},{'width':390,'height':844}]:
  page=b.new_page(viewport=vp)
  errors=[]
  page.route("https://cdn.jsdelivr.net/**",lambda route:route.abort())
  page.on('pageerror',lambda error:errors.append(str(error)))
  page.goto(f'http://127.0.0.1:{server.server_port}/graph-studio.html?studio=graph',wait_until='domcontentloaded')
  page.locator('.gs-document:not([hidden]) svg.gs-canvas').wait_for(timeout=5000)
  page.locator('#gs-tab-new').click()
  page.locator('#gs-new-height').fill('35')
  page.locator('#gs-template-apply').click()
  assert page.locator('#gs-tabs [role=tab]').count()==2
  page.locator('#gs-tab-new').click()
  page.locator('#gs-template-grid button').nth(1).click()
  page.locator('#gs-new-height').fill('300')
  page.locator('#gs-template-apply').click()
  assert page.locator('#gs-tabs [role=tab]').count()==3
  assert page.locator(".gs-document:not([hidden]) .gs-canvas").evaluate("(e)=>e.getBoundingClientRect().height") > 250
  page.locator('#gs-tab-2').click()
  assert page.locator('#gs-document-2').is_visible() and not page.locator('#gs-document-3').is_visible()
  page.locator('#gs-tab-x-2').click()
  assert page.locator('#gs-tab-close-dialog').is_visible()
  page.locator('#gs-tab-close-cancel').click()
  page.on("dialog",lambda d:d.accept())
  page.reload(wait_until='domcontentloaded')
  page.locator('#gs-tab-3').wait_for(timeout=5000)
  assert page.locator('#gs-document-2').is_visible()
  page.locator('#gs-tab-x-3').click()
  page.locator('#gs-tab-close-discard').click()
  assert page.locator('#gs-tabs [role=tab]').count()==2
  assert page.evaluate('document.documentElement.scrollWidth')==vp['width']
  print(vp,errors)
  assert not errors
  page.close()
 page=b.new_page(viewport={'width':1200,'height':850})
 sdk=(root/'tests/browser/graph-library.py').read_text().split('sdk = """',1)[1].split('"""',1)[0]
 page.route("**/config.js?*",lambda r:r.fulfill(body="window.THINK_CP_CONFIG={supabaseUrl:'https://mock.invalid',supabaseKey:'fixture'};",content_type='text/javascript'))
 page.route("https://cdn.jsdelivr.net/npm/@supabase/**",lambda r:r.fulfill(body=sdk,content_type='text/javascript'))
 page.goto(f'http://127.0.0.1:{server.server_port}/graph-studio.html?studio=graph')
 page.locator('#gs-tab-new').click()
 page.locator('#gs-template-apply').click()
 def file_action(id):
  page.locator('#gs-file-menu-toggle').click()
  page.locator(id).click()
 def save_as(title, action='#gs-file-save-as'):
  file_action(action)
  page.locator('#gs-save-as-name').fill(title)
  page.locator('#gs-save-as-submit').click()
  page.locator('#gs-save-as-dialog').wait_for(state='hidden')
 save_as('First', '#gs-file-save')
 file_action('#gs-file-save')
 page.wait_for_function('window.graphWrites.length===2')
 save_as('Copy')
 writes=page.evaluate('window.graphWrites')
 assert [w['args']['p_name'] for w in writes]==['First','First','Copy']
 assert writes[0]['args']['p_id'] is None and writes[1]['args']['p_id'] and writes[2]['args']['p_id'] is None
 page.locator('#gs-library-toggle').click()
 first=page.locator('.gs-library-card').filter(has_text='First')
 first.locator('svg').wait_for()
 first.click()
 page.locator('#gs-tab-3').wait_for()
 page.locator('#gs-library-toggle').click()
 first.click()
 assert page.locator('#gs-tabs [role=tab]').count()==3
 page.evaluate("fixtureAuth('user-B')")
 page.wait_for_function("document.querySelectorAll('#gs-tabs [role=tab]').length===1")
 print('Account file save, Save As, thumbnail, no duplicate tab, and account switch passed')
 page.close()
