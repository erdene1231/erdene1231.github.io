"""Check the real code component's border without modifying tutorial content."""
import functools,http.server,os,threading
from pathlib import Path
from playwright.sync_api import sync_playwright,expect

ROOT=Path(__file__).resolve().parents[2]
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*args):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(ROOT)))
threading.Thread(target=server.serve_forever,daemon=True).start()
base=f'http://127.0.0.1:{server.server_port}'
try:
 with sync_playwright() as pw:
  browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/usr/bin/chromium'),args=['--no-sandbox'])
  for width in (320,1200):
   page=browser.new_page(viewport={'width':width,'height':840},color_scheme='dark',reduced_motion='reduce')
   page.route('**/*',lambda r:r.continue_() if r.request.url.startswith(base) and '/app.js?' not in r.request.url else r.abort())
   page.goto(base+'/index.html')
   page.evaluate("""async()=> {
     const {renderBlock}=await import('/tutorials.js');
     const article=document.createElement('article');article.className='tutorial-content';article.id='code-border-fixture';
     document.body.replaceChildren(article);article.style.margin='20px';article.style.maxWidth='960px';
     renderBlock({type:'code',language:'C++17',text:
       'struct Sparse {\\n    int query(int l, int r) { return l + r; }\\n};\\n'+'// '+'.'.repeat(280)},article,'en');
     renderBlock({type:'code',language:'Input',text:'5\\n1 2 3 4 5\\n'},article,'en');
   }""")
   code=page.locator('#code-border-fixture .tutorial-code')
   expect(code).to_be_visible()
   expect(code.get_by_role('button',name='Copy code')).to_be_visible()
   for side in ('top','right','bottom','left'):
    expect(code).to_have_css(f'border-{side}-width','1px')
    expect(code).to_have_css(f'border-{side}-color','rgba(255, 255, 255, 0.62)')
   assert code.locator('pre').evaluate('e=>e.scrollWidth>e.clientWidth')
   assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
   sample=page.locator('#code-border-fixture .tutorial-sample-panel')
   expect(sample).to_be_visible()
   assert sample.evaluate("e=>getComputedStyle(e).borderTopColor")!='rgba(255, 255, 255, 0.62)'
   page.evaluate("document.documentElement.dataset.theme='light'")
   expect(code).to_have_css('border-top-width','0px')
   print(f'{width}px: visible 1px dark code frame, no horizontal page overflow, light and samples unchanged: PASS')
   page.close()
  browser.close()
finally:
 server.shutdown();server.server_close()
