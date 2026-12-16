"""Real typography controls: independent and batched, one atomic history step."""
import functools,http.server,json,os,threading
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
from graph_workbench_controls import inspector
ROOT=Path(__file__).resolve().parents[2]
KEY='erdene.graph-studio.v2'
class Quiet(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*_): pass
DOC={'type':'diagram','kind':'graph',
 'nodes':[{'id':'a','label':'Value A','x':20,'y':20,'size':60,'annotation':'Note A'},
          {'id':'b','label':'B','x':70,'y':25,'size':72}],
 'edges':[['a','b']], 'edgeStyles':[{'label':'Weight AB'}],
 'shapes':[{'type':'text','x':25,'y':63,'text':'Free text'},
           {'type':'rect','x':55,'y':55,'w':30,'h':30,'text':'Box text'}],
 'connectors':[{'from':'a','to':1,'label':'Link A'}]}
def run(browser,base,width):
 p=browser.new_page(viewport={'width':width,'height':880})
 p.context.route('**/*',lambda r:r.continue_() if r.request.url.startswith(base) else r.abort())
 p.add_init_script(f"localStorage.setItem({json.dumps(KEY)},{json.dumps(json.dumps(DOC))});")
 p.goto(base+'/graph-studio.html?studio=graph',wait_until='domcontentloaded')
 w=p.locator('.gs-workspace');inspector(w)
 typ=w.locator('.gs-typography')
 draft=lambda:p.evaluate('(key)=>JSON.parse(localStorage.getItem(key))',KEY)
 expect(typ).to_be_hidden()
 w.get_by_role('button',name='Олон сонгох',exact=True).click()
 for k in ('n0','e0','s0','s1','c0'):
  w.locator('[data-selection-key="'+k+'"]').check()
 font=typ.get_by_label('Сонгосон бичвэрийн хэмжээ (px)',exact=True)
 check=lambda text:typ.get_by_role('checkbox',name=text,exact=False)
 expect(typ.get_by_role('checkbox')).to_have_count(6)
 check('Note A').uncheck()
 font.fill('42');font.press('Tab')
 g=draft()
 assert g['nodes'][0]['labelSize']==42 and 'annotationSize' not in g['nodes'][0]
 assert g['edgeStyles'][0]['labelSize']==42 and g['connectors'][0]['labelSize']==42
 assert g['shapes'][0]['size']==42 and g['shapes'][1]['labelSize']==42
 assert g['nodes'][1]==DOC['nodes'][1]
 for a,b in zip(g['nodes'],DOC['nodes']):
  assert {k:v for k,v in a.items() if k not in ('labelSize','annotationSize')}==b
 if width<700:w.locator('.gs-mobile-close-properties').click()
 w.get_by_role('button',name='Буцаах',exact=True).click()
 assert draft()==DOC
 w.get_by_role('button',name='Сэргээх',exact=True).click()
 assert draft()==g
 # Undo/redo clears object selection; reselect a standalone vertex and target
 # only its note, leaving the value's fixed size intact.
 inspector(w)
 if w.get_by_role('button',name='Олон сонгох',exact=True).get_attribute('aria-pressed')!='true':
  w.get_by_role('button',name='Олон сонгох',exact=True).click()
 w.locator('[data-selection-key="n0"]').check()
 expect(check('Value A')).to_be_checked()
 expect(check('Note A')).not_to_be_checked()
 check('Note A').check()
 check('Value A').uncheck()
 font.fill('18');font.press('Tab')
 assert draft()['nodes'][0]['labelSize']==42 and draft()['nodes'][0]['annotationSize']==18
 typ.get_by_role('button',name='Автомат хэмжээнд буцаах',exact=True).click()
 assert 'annotationSize' not in draft()['nodes'][0] and draft()['nodes'][0]['labelSize']==42
 p.context.close()
if __name__=='__main__':
 server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=ROOT))
 threading.Thread(target=server.serve_forever,daemon=True).start()
 try:
  with sync_playwright() as pw:
   b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'),args=['--no-sandbox'])
   for width in (1320,390):run(b,'http://127.0.0.1:'+str(server.server_port),width)
  print('PASS: text selection, individual/batch sizes across label types, atomic Undo/Redo and automatic reset')
 finally:server.shutdown();server.server_close()
