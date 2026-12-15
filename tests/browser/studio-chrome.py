"""Standalone Studio chrome and draft-recovery behavior in Chromium."""
import os
from functools import partial
from pathlib import Path
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
import threading
from playwright.sync_api import sync_playwright,expect
root=Path(__file__).resolve().parents[2]
s=ThreadingHTTPServer(('127.0.0.1',0),partial(SimpleHTTPRequestHandler,directory=str(root)))
threading.Thread(target=s.serve_forever,daemon=True).start()
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/usr/bin/chromium'),args=['--no-sandbox'])
 for width,height in [(1435,704),(390,844)]:
  page=b.new_page(viewport={'width':width,'height':height},has_touch=width<700)
  page.set_default_timeout(4000)
  errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
  page.route('https://**/*',lambda r:r.abort())
  page.add_init_script("""localStorage.setItem('erdene.graph-studio.v1','{"type":"diagram","kind":"graph","nodes":[{"id":"n","label":"1","x":50,"y":50}],"edges":[]}'); localStorage.setItem('erdene.graph-studio.v2','{"type":"diagram","kind":"graph","artboard":{"width":320,"height":320,"heightUnits":100},"nodes":[{"id":"n","label":"A","x":50,"y":50},{"id":"p","label":"B","x":75,"y":75}],"edges":[["n","p"]]}');""")
  page.goto(f'http://127.0.0.1:{s.server_port}/graph-studio.html?studio=graph')
  a=page.locator('.gs-canvas-selection [data-context-select-all]')
  c=page.locator('.gs-canvas-selection [data-context-clear]')
  expect(a).to_be_visible()
  for button in (a,c):
   assert button.evaluate('''e=>{
    const a=e.getBoundingClientRect(), b=e.querySelector('svg').getBoundingClientRect();
    return Math.abs((a.left+a.right-b.left-b.right)/2)<=.5
      && Math.abs((a.top+a.bottom-b.top-b.bottom)/2)<=.5;
   }''')
  assert page.locator('.gs-product-home').evaluate('''e=>{
   const a=e.getBoundingClientRect(), mark=e.querySelector('span'), b=mark.getBoundingClientRect();
   const y=parseFloat(getComputedStyle(mark).fontSize)*.10;
   return Math.abs((a.left+a.right-b.left-b.right)/2)<=.5
     && Math.abs((a.top+a.bottom-b.top-b.bottom)/2-y)<=.5;
  }''')

  expect(c).to_be_disabled()
  if a.is_disabled():
   page.locator(".gs-canvas [data-node]").first.click()
   expect(a).to_be_enabled(timeout=3000)
  a.click()
  expect(c).to_be_enabled()
  c.click()
  expect(c).to_be_disabled()
  expect(page.locator('.gs-panel-links')).to_be_hidden()
  assert page.locator('.gs-product-header').evaluate("(el)=>el.getBoundingClientRect().top===0&&el.getBoundingClientRect().bottom===document.querySelector('.gs-document-bar').getBoundingClientRect().top&&getComputedStyle(el).borderRadius==='0px'")
  assert page.locator('.gs-foot').evaluate("(el)=>el.getBoundingClientRect().height===1&&getComputedStyle(el).clipPath==='inset(50%)'")
  assert page.locator('.gs-drawing').evaluate("(el)=>el.getBoundingClientRect().height")>height*.60
  assert page.evaluate('document.documentElement.scrollWidth===innerWidth')
  page.locator('#gs-file-menu-toggle').click()
  page.locator('#gs-recovery-menu').click()
  expect(page.locator('#gs-recover-legacy')).to_be_visible()
  with page.expect_download() as info: page.locator('#gs-recover-legacy').click()
  assert info.value.suggested_filename.endswith('.json')
  page.locator('#gs-recovery-dismiss').click()
  expect(page.locator('#gs-file-menu-toggle')).to_be_focused()
  assert not errors,errors
 print('Header flush, no footer/shortcuts, selection icons, and safe recovery passed on desktop and mobile')
