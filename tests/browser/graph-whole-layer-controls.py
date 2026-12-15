"""Whole graph actions stay in the Properties header across selection paths."""
import functools,http.server,json,os,threading
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
from graph_workbench_controls import inspector
ROOT=Path(__file__).resolve().parents[2]
KEY='erdene.graph-studio.v2'
class Quiet(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*_): pass
DOC={'type':'diagram','kind':'graph','nodes':[{'id':'a','label':'A','x':15,'y':20},
 {'id':'b','label':'B','x':32,'y':34}],'edges':[['a','b']],
 'artboard':{'width':800,'height':480},
 'shapes':[{'type':'rect','x':60,'y':60,'w':20,'h':15,'fill':'#fedcba'}],
 'groups':[[['node','a'],['node','b'],['edge',0]]]}
def run(browser,base,width):
 p=browser.new_page(viewport={'width':width,'height':820})
 p.context.route('**/*',lambda r:r.continue_() if r.request.url.startswith(base) else r.abort())
 p.add_init_script(f"localStorage.setItem({json.dumps(KEY)},{json.dumps(json.dumps(DOC))});")
 p.goto(base+'/graph-studio.html?studio=graph',wait_until='domcontentloaded')
 w=p.locator('.gs-workspace');board=w.locator('.gs-canvas');inspector(w)
 board.locator('[data-node=a] circle').click(modifiers=['Control','Shift'])
 # The entire topology also happens to match an ordinary legacy group.
 # Its layer still belongs to Main graph and must be movable.
 head=w.locator('.gs-ins-header')
 actions=head.locator('[data-graph-layer-key="graph:0"]')
 down=actions.locator('[data-layer-shift="-1"]');up=actions.locator('[data-layer-shift="1"]')
 expect(down).to_be_enabled()
 expect(up).to_be_disabled()
 down.click()
 expect(up).to_be_enabled()
 order=lambda:p.evaluate('(key)=>JSON.parse(localStorage.getItem(key)).layerOrder',KEY)
 assert order()==[['graph',0],['shape',0]]
 up.click()
 assert order()==[['shape',0],['graph',0]]
 # A marquee / multi-selection may include unrelated drawing objects.
 # The fully selected graph keeps its own named layer actions.
 w.get_by_role('button',name='Олон сонгох',exact=True).click()
 board.locator('[data-shape="0"] rect.graph-shape-body').click(modifiers=['Shift'])
 expect(w.locator('[data-selection-key="s0"]')).to_be_checked()
 expect(down).to_be_enabled()
 down.click()
 assert order()==[['graph',0],['shape',0]]
 expect(w.locator('[data-selection-key="s0"]')).to_be_checked()
 # Select every vertex via the real multi-select, without selecting the edge.
 # That still denotes a whole graph; one vertex alone does not.
 plain={k:v for k,v in DOC.items() if k!='groups'}
 p.locator('#gs-file').set_input_files({'name':'plain.json','mimeType':'application/json','buffer':json.dumps(plain).encode()})
 expect(actions).to_have_count(0)
 multi=w.get_by_role('button',name='Олон сонгох',exact=True)
 if multi.get_attribute('aria-pressed')!='true':multi.click()
 n0=w.locator('[data-selection-key="n0"]');n1=w.locator('[data-selection-key="n1"]')
 n0.check();expect(actions).to_have_count(0)
 n1.check();expect(w.locator('[data-selection-key="e0"]')).not_to_be_checked()
 expect(down).to_be_enabled()
 p.context.close()
if __name__=='__main__':
 server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=ROOT))
 threading.Thread(target=server.serve_forever,daemon=True).start()
 try:
  with sync_playwright() as pw:
   b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'),args=['--no-sandbox'])
   for width in (1320,390):run(b,'http://127.0.0.1:'+str(server.server_port),width)
  print('PASS: whole-graph layer actions in Properties, legacy groups and mixed selections at desktop and phone widths')
 finally:server.shutdown();server.server_close()
