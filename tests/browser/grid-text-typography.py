"""Native tutorial editor/reader round-trip with real pinned MathJax, no network or credentials."""
import functools,http.server,json,os,threading
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[2]
class Quiet(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(root)))
threading.Thread(target=server.serve_forever,daemon=True).start()
base=f'http://127.0.0.1:{server.server_port}'
try:
 with sync_playwright() as pw:
  browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/usr/bin/chromium'),args=['--no-sandbox'])
  errors=[]
  for width,renderer in [(1280,'SVG'),(390,'CHTML')]:
   page=browser.new_page(viewport={'width':width,'height':900})
   page.on('pageerror',lambda e:errors.append(str(e)))
   def route(r):
    if not r.request.url.startswith(base):r.abort()
    elif '/app.js?' in r.request.url or '/navigation.js?' in r.request.url:r.fulfill(content_type='text/javascript',body='')
    else:r.continue_()
   page.route('**/*',route);page.goto(base+'/index.html',wait_until='networkidle')
   page.evaluate("""async(renderer)=>{
    localStorage.setItem('MathJax-Menu-Settings',JSON.stringify({renderer}));
    document.body.innerHTML='<main style="min-width:0;padding:8px"><div id="fixture"></div><div class="tutorial-content" id="reader"></div></main>';
    const {mountBlockEditor}=await import('/tutorial-block-editor.js?v=145'),{renderBlock,typeset}=await import('/tutorials.js?v=145');
    window.blocks=[{type:'table',headers:['Vertex $v$','Units'],rows:[['$x$','$x$'],['Keep','z']]},{type:'diagram',kind:'array',rows:[['$a_i$','a']]},{type:'diagram',kind:'dp',rows:[['$d_i$','b']]}];
    window.sections=[{key:'s',title:'Grid',blocks}];window.editor=mountBlockEditor(fixture,sections,{typeset});
    window.read=async()=>{const snapshot=JSON.parse(JSON.stringify(sections[0].blocks));editor.destroy();for(const b of snapshot)renderBlock(b,reader);await typeset([reader]);};
   }""",renderer)
   page.wait_for_function("document.querySelectorAll('#fixture .grid-editor-preview mjx-container:not([display])').length >=5")
   group=page.locator('.grid-controls')
   def btn(g,name):return g.get_by_role('button',name=name,exact=True)
   def cell(g,r,c):return g.locator(f'[data-grid-row="{r}"][data-grid-col="{c}"] button')
   def size(g,n):
    g.get_by_label('Үсгийн хэмжээ (px)',exact=True).fill(str(n));btn(g,'Хэмжээ өгөх').click()
   table=group.nth(0);cell(table,-1,0).click();assert btn(table,'Нүд нэгтгэх').is_disabled()
   cell(table,0,0).click(modifiers=['Control']);size(table,20.5)
   cell(table,0,0).click();cell(table,0,1).click(modifiers=['Shift']);btn(table,'Нүд нэгтгэх').click()
   table.get_by_label('Нэгтгэсэн нүдний текст',exact=True).select_option('0:1');size(table,32)
   assert page.evaluate("blocks[0].gridPresentation.fontSizes.map(x=>x.size)")==[20.5,20.5,32]
   page.wait_for_function("document.querySelectorAll('.grid-controls td[colspan=\"2\"] mjx-container').length===2")
   cell(table,0,0).click();table.get_by_label('Нэгтгэсэн нүдний текст',exact=True).select_option('0:1')
   btn(table,'Үндсэн хэмжээнд буцаах').click();assert page.evaluate('blocks[0].gridPresentation.fontSizes.length')==2
   page.locator('[data-undo]').click();assert page.evaluate("sections[0].blocks[0].gridPresentation.fontSizes.length")==3
   for nr,n in [(1,18.5),(2,28)]:
    g=group.nth(nr);cell(g,0,0).click();size(g,n)
   page.evaluate('read()')
   result=page.evaluate("""()=>{const r=document.querySelector('#reader'),math=[...r.querySelectorAll('mjx-container')];return {
    sizes:math.map(m=>m.parentElement.style.fontSize),renderer:math.map(m=>m.getAttribute('jax')),error:r.querySelectorAll('[data-mml-node="merror"],mjx-merror').length,header:r.querySelector('th').scope,merged:r.querySelector('td').colSpan,
    overflow:document.documentElement.scrollWidth>innerWidth,raw:r.innerText.includes('$')
   }}""")
   assert result['sizes']==['20.5px','20.5px','32px','18.5px','28px'],result
   assert set(result['renderer'])=={renderer},result
   assert not result['error'] and not result['raw'] and not result['overflow'] and result['header']=='col' and result['merged']==2,result
   page.close();print(width,renderer,json.dumps(result))
  assert not errors,errors;browser.close()
finally:server.shutdown()
