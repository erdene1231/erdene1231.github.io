"""Native Graph Studio paint stack and reader, with synthetic diagrams only."""
import functools,http.server,json,os,threading
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
from graph_workbench_controls import expand,inspector
ROOT=Path(__file__).resolve().parents[2]
KEY='erdene.graph-studio.v2'
DOC={'type':'diagram','kind':'graph','nodes':[{'id':'main','label':'Base','x':25,'y':27},
 {'id':'a','label':'A','x':48,'y':50,'size':38},{'id':'b','label':'B','x':64,'y':50}],
 'edges':[['a','b']], 'edgeStyles':[{'label':'10'}],'artboard':{'width':800,'height':480},
 'shapes':[{'type':'rect','x':35,'y':35,'w':50,'h':35,'fill':'#fedcba'},
 {'type':'text','x':48,'y':22,'text':'Labelled graph'}],
 'groups':[{'kind':'graph','name':'Weighted','members':[['node','a'],['node','b'],['edge',0],['shape',1]]}]}
class Quiet(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*_): pass
def tutorial_layers(page):
 page.evaluate('''async doc=>{
  const {mountBlockEditor}=await import('./tutorial-block-editor.js');
  const host=document.createElement('section');host.id='layer-editor-fixture';document.body.append(host);
  window.layerFixture=[{title:'Layers',blocks:[doc]}];
  mountBlockEditor(host,layerFixture);
 }''',{**DOC,'layerOrder':[['shape',0]]})
 editor=page.locator('#layer-editor-fixture')
 trigger=editor.locator('[data-open-graph-studio]')
 dialog=page.locator('.gs-dialog')
 work=dialog.locator('.gs-workspace')
 shape=work.locator('.gs-layers [data-layer-type=shape][data-layer-id="0"]')
 def open_layers():
  trigger.click()
  expect(work.locator('.gs-canvas')).to_be_visible()
  inspector(work)
  expand(work,'.gs-layers')
 open_layers()
 shape.locator('..').locator('[data-layer-shift="1"]').click()
 dialog.get_by_role('button',name='Хэрэглэх',exact=True).click()
 open_layers()
 stack=work.locator('[data-scene-layer]').evaluate_all('els=>els.map(el=>el.dataset.sceneLayer)')
 assert stack==['graph:0','shape:0','group:0'],stack
 # Creating a named layer replaces the legacy order in the tutorial atomically.
 original=page.evaluate('layerFixture[0].blocks[0]')
 work.locator('[data-layer-action=new]').click()
 name=work.locator('.gs-layer-name')
 name.fill('Notes');name.press('Enter')
 dialog.get_by_role('button',name='Хэрэглэх',exact=True).click()
 updated=page.evaluate('layerFixture[0].blocks[0]')
 assert updated['layers'][-1]=={'name':'Notes','members':[]} and 'layerOrder' not in updated
 assert {k:v for k,v in updated.items() if k!='layers'}=={k:v for k,v in original.items() if k!='layerOrder'}
 open_layers()
 expect(work.locator('.gs-layer-list')).to_contain_text('Notes')
 dialog.get_by_role('button',name='Болих',exact=True).click()
 editor.get_by_role('button',name='↶ Undo',exact=True).click()
 assert page.evaluate('layerFixture[0].blocks[0]')==original
 # Undo restores the single explicitly ordered shape. Deleting that shape
 # should remove the empty order from the tutorial as well as from Studio.
 editor.get_by_role('button',name='↶ Undo',exact=True).click()
 open_layers()
 shape.click()
 dialog.get_by_role('button',name='Дүрс устгах',exact=True).click()
 dialog.get_by_role('button',name='Хэрэглэх',exact=True).click()
 block=page.evaluate('layerFixture[0].blocks[0]')
 assert 'layerOrder' not in block and block['shapes']==DOC['shapes'][1:],block
 open_layers()
 expect(work.locator('.gs-canvas [data-shape-type=rect]')).to_have_count(0)
 dialog.get_by_role('button',name='Болих',exact=True).click()

def run(b,base,width):
 p=b.new_page(viewport={'width':width,'height':840})
 p.context.route('**/*',lambda route:route.continue_() if route.request.url.startswith(base) else route.abort())
 p.add_init_script(f"localStorage.setItem({json.dumps(KEY)},{json.dumps(json.dumps(DOC))});")
 errors=[];p.on('pageerror',lambda exc:errors.append(str(exc)))
 p.goto(base+'/graph-studio.html?studio=graph',wait_until='domcontentloaded')
 inspector(p.locator('.gs-workspace'))
 canvas=p.locator('.gs-canvas');layers=p.locator('.gs-layers')
 if not layers.evaluate('e=>e.open'):layers.locator('summary').click()
 rows=lambda:layers.locator('.gs-layer-select').evaluate_all("els=>els.map(x=>x.dataset.layerType+':'+x.dataset.layerId)")
 draw=lambda:canvas.locator('[data-scene-layer]').evaluate_all('els=>els.map(e=>e.dataset.sceneLayer)')
 draft=lambda:p.evaluate('(key)=>JSON.parse(localStorage.getItem(key))',KEY)
 typed=p.locator('[data-layer-type=group][data-layer-id="0"]')
 down=lambda a:a.locator('..').locator('[data-layer-shift="-1"]').click()
 up=lambda a:a.locator('..').locator('[data-layer-shift="1"]').click()
 expect(typed).to_contain_text('Weighted')
 assert rows()==['group:0','graph:0','shape:0']
 assert draw()==['shape:0','graph:0','group:0']
 if width>600:
  for selector in ['[data-node=a] circle','[data-edge-label="0"]','[data-shape="1"] text']:
   p.locator('[data-layer-type=graph]').click()
   canvas.locator(selector).click(modifiers=['Control','Shift'])
   expect(typed).to_have_attribute('aria-pressed','true')
   expect(p.locator('.gs-graph-object-properties')).to_be_visible()
 else:typed.click()
 expect(p.locator('.gs-ins-header [data-graph-layer-key="group:0"] [data-layer-shift="-1"]')).to_be_enabled()
 down(typed);down(typed)
 assert rows()==['graph:0','shape:0','group:0'] and draw()==['group:0','shape:0','graph:0']
 assert draft()['layerOrder']==[['group',0],['shape',0],['graph',0]]
 expect(canvas.locator('[data-scene-layer="group:0"] [data-edge-label] title')).to_have_text('10')
 expect(canvas.locator('[data-scene-layer="group:0"] [data-node]')).to_have_count(2)
 p.locator('.gs-workspace').get_by_role('button',name='Буцаах',exact=True).click()
 assert draw()==['shape:0','group:0','graph:0']
 p.locator('.gs-workspace').get_by_role('button',name='Сэргээх',exact=True).click()
 assert draw()==['group:0','shape:0','graph:0']
 live=draft()
 p.evaluate("""async doc=>{
  const {renderExtendedBlock}=await import('/tutorial-block-renderer.js?v=140');
  const host=document.createElement('div');host.id='reader-test';document.body.append(host);
  for(const key of ['artboard','fluid']){
   const section=document.createElement('section');section.id=key;host.append(section);
   const b=structuredClone(doc);if(key==='fluid')delete b.artboard;renderExtendedBlock(b,section);
  }
 }""",live)
 for k in ['artboard','fluid']:
  rendered=p.locator('#reader-test #'+k+' [data-scene-layer]').evaluate_all('els=>els.map(e=>e.dataset.sceneLayer)')
  assert rendered==['group:0','shape:0','graph:0'],rendered
 tutorial_layers(p)
 assert not errors,errors
 p.context.close()
if __name__=='__main__':
 server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=ROOT))
 threading.Thread(target=server.serve_forever,daemon=True).start()
 try:
  with sync_playwright() as pw:
   b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'),args=['--no-sandbox'])
   for w in [1350,390]:run(b,'http://127.0.0.1:'+str(server.server_port),w)
  print('PASS native main/imported graph and shape layer paint, Undo/Redo, reader order, desktop and phone')
 finally:server.shutdown();server.server_close()
