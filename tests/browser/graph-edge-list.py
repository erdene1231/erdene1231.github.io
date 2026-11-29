"""Server and Playwright on the real Erdene Club standalone route; only RPC mocked."""
import functools
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import os
from pathlib import Path
import threading
from playwright.sync_api import expect, sync_playwright

root=Path(__file__).resolve().parents[2]
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args): pass
host=ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(root)))
threading.Thread(target=host.serve_forever,daemon=True).start()
base=f'http://127.0.0.1:{host.server_port}'
sdk="""
const library=window.library=[{id:'239ccf1c-21d3-4db7-bd4a-313ed7dfd584',name:'Анхны граф',revision:4,
 document:{type:'diagram',kind:'graph',nodes:[{id:'S',label:'Saved original',x:50,y:45}],edges:[]}}];
window.writes=[];
export function createClient(){return {
 auth:{onAuthStateChange:()=>{},getSession:async()=>({data:{session:{user:{id:'account-A'}}}})},
 async rpc(name,args){
  if(name==='list_my_studio_graphs')return {data:library};
  if(name==='get_my_studio_graph')return {data:library.find(r=>r.id===args.p_id)};
  if(name==='save_my_studio_graph'){
   writes.push(args);
   const row={id:args.p_id||crypto.randomUUID(),name:args.p_name,document:args.p_document,revision:1};
   library.push(row);return {data:row};
  }
  throw Error(name);
 }
};}
"""
def run():
 with sync_playwright() as pw:
  browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'),args=['--no-sandbox','--disable-dev-shm-usage','--disable-gpu','--disable-software-rasterizer','--renderer-process-limit=1','--no-zygote'])
  page=browser.new_page(viewport={'width':375,'height':830})
  page.set_default_timeout(6000); errors=[]
  page.on('pageerror',lambda e:errors.append(str(e)))
  def route(r):
   if '@supabase/supabase-js' in r.request.url:r.fulfill(content_type='text/javascript',body=sdk)
   elif r.request.url.startswith(base):r.continue_()
   else:r.abort()
  page.route('**/*',route)
  page.goto(base+'/graph-studio.html')
  work=page.locator('.gs-workspace')
  board=work.locator('.gs-canvas')
  file_toggle=page.locator('#gs-file-menu-toggle')
  def open_edge_list():
   file_toggle.click()
   page.locator('#gs-edge-list').click()
  dialog=page.locator('#gs-edge-list-dialog')
  field=dialog.get_by_label('Оролт',exact=True)
  submit=dialog.get_by_role('button',name='Граф үүсгэх',exact=True)
  open_edge_list()
  expect(field).to_be_focused()
  layout=dialog.evaluate("""d=>{let b=d.getBoundingClientRect(),c=getComputedStyle(d);
  return {x:b.x,right:b.right,viewport:innerWidth,bg:c.backgroundColor,ink:c.color,border:c.borderColor,box:c.boxSizing};}""")
  print('mobile import dialog:',layout)
  assert layout['x']>=0 and layout['right']<=layout['viewport'] and layout['bg']==page.evaluate("() => {const p=document.createElement('span');p.style.color='var(--gs-panel)';document.body.append(p);const value=getComputedStyle(p).color;p.remove();return value;}") and layout['box']=='border-box'
  orig_local=page.evaluate("localStorage.getItem('erdene.graph-studio.v1')")
  field.fill('7 2\n1 2')
  def unexpected_confirm(d):
   errors.append('Invalid input unexpectedly requested confirmation')
   d.dismiss()
  page.on('dialog',unexpected_confirm)
  submit.click()
  expect(dialog.get_by_role('status')).to_contain_text('мөрийн тоо')
  page.remove_listener('dialog',unexpected_confirm)
  expect(board.locator('[data-node]')).to_have_count(5)
  assert page.evaluate("localStorage.getItem('erdene.graph-studio.v1')")==orig_local
  field.fill('4 2\n0 1 -7\n1 1 trail')
  dialog.locator('#gs-edge-list-base').select_option('0')
  dialog.get_by_label('Чиглэлтэй',exact=True).check()
  page.once('dialog',lambda d:d.dismiss())
  submit.click()
  expect(dialog).to_be_visible()
  expect(board.locator('[data-node]')).to_have_count(5)
  assert page.evaluate("localStorage.getItem('erdene.graph-studio.v1')")==orig_local
  page.once('dialog',lambda d:d.accept())
  submit.click()
  expect(dialog).to_be_hidden()
  expect(board.locator('[data-node]')).to_have_count(4)
  expect(board.locator('[data-node="3"] title')).to_have_text('3')
  expect(board.locator('[data-edge]')).to_have_count(2)
  expect(board.locator('[data-arrow-end="end"]')).to_have_count(2)
  expect(board.locator('[data-edge-label="0"] title')).to_have_text('-7')
  expect(board.locator('[data-edge-label="1"] title')).to_have_text('trail')
  expect(file_toggle).to_be_focused()
  local_after=page.evaluate("localStorage.getItem('erdene.graph-studio.v1')")
  assert local_after!=orig_local
  # Use the existing account graph, dirty it, and refuse to leave it once.
  page.locator('#gs-library-toggle').click()
  page.locator('#gs-open-graph').click()
  expect(board.locator('[data-node="S"] title')).to_have_text('Saved original')
  page.locator('#gs-graph-name').fill('Ignored edit')
  open_edge_list()
  field.fill('2 1\n1 2 13')
  dialog.locator('#gs-edge-list-base').select_option('1')
  page.once('dialog',lambda d:d.dismiss())
  submit.click()
  expect(dialog).to_be_visible()
  expect(board.locator('[data-node="S"] title')).to_have_text('Saved original')
  expect(page.locator('#gs-graph-name')).to_have_value('Ignored edit')
  # Import now opens an unsaved account draft; nothing is overwritten.
  page.once('dialog',lambda d:d.accept())
  submit.click()
  expect(dialog).to_be_hidden()
  expect(board.locator('[data-edge-label="0"] title')).to_have_text('13')
  expect(page.locator('#gs-graph-name')).to_have_value('')
  expect(page.locator('#gs-copy-graph')).to_have_count(0)
  expect(page.locator('#gs-save-graph')).to_be_hidden()
  expect(page.locator('#gs-delete-graph')).to_be_hidden()
  assert page.evaluate('writes.length')==0
  assert page.evaluate("localStorage.getItem('erdene.graph-studio.v1')")==local_after
  page.locator('#gs-graph-name').fill('Imported separately')
  page.locator('#gs-save-new-graph').click()
  expect(page.locator('#gs-account-status')).to_contain_text('Imported separately')
  assert page.evaluate("writes.length===1&&writes[0].p_id===null&&writes[0].p_revision===0&&library[0].name==='Анхны граф'&&library[0].document.nodes[0].id==='S'")
  assert page.evaluate("localStorage.getItem('erdene.graph-studio.v1')")==local_after
  # Three real competition formats, including Clipboard paste and the custom-row controls.
  page.locator('#gs-local-graph').click()
  page.context.grant_permissions(['clipboard-read','clipboard-write'])
  page.set_viewport_size({'width':1280,'height':900})
  for value,count,width in [
   ('5\n1 2\n2 3\n2 4\n1 5',4,1280),
   ('5 3\n1 2\n2 3\n1 3',3,375),
   ('5 3\n5 9 10 //custom утгууд\n1 2\n2 3\n3 5',3,375),
  ]:
   page.set_viewport_size({'width':width,'height':830})
   open_edge_list()
   dialog.get_by_label('Чиглэлтэй',exact=True).uncheck()
   page.evaluate('value=>navigator.clipboard.writeText(value)',value)
   field.press('Control+a')
   field.press('Control+v')
   expect(field).to_have_value(value)
   expect(dialog.get_by_role('status')).to_contain_text(f'5 орой, {count} ирмэг')
   assert dialog.evaluate('d=>d.getBoundingClientRect().right<=innerWidth')
   page.once('dialog',lambda d:d.accept())
   submit.click()
   expect(dialog).to_be_hidden()
   expect(board.locator('[data-edge]')).to_have_count(count)
   expect(board.locator('[data-node="5"] title')).to_have_text('5')
  expect(board.locator('[data-note]')).to_have_count(3)
  for id,value in [('1','5'),('2','9'),('3','10')]:
   expect(board.locator(f'[data-node="{id}"] title')).to_have_text(id)
   expect(board.locator(f'[data-note="{id}"] title')).to_have_text(value)
  open_edge_list()
  dialog.locator('details summary').click()
  expect(dialog.locator('figure')).to_have_count(3)
  expect(dialog.locator('figure').last).to_contain_text('//custom утгууд')
  dialog.locator('details summary').click()
  field.fill('5 3\n5 9 10\n1 2\n2 3\n3 5')
  expect(dialog.get_by_role('status')).to_contain_text('3 оройн утга')
  field.fill('5 3\n1 2 3\n1 2\n2 3\n3 5')
  expect(dialog.get_by_role('status')).to_contain_text('// custom')
  dialog.get_by_label('Утгын мөр',exact=True).select_option('weights')
  expect(dialog.get_by_role('status')).to_contain_text('3 ирмэгийн жин')
  page.once('dialog',lambda d:d.accept())
  submit.click()
  expect(board.locator('[data-note]')).to_have_count(0)
  expect(board.locator('[data-edge-label="2"] title')).to_have_text('3')
  open_edge_list()
  mode=dialog.get_by_label('Утгын мөр',exact=True)
  expect(mode).to_have_value('auto')
  mode.select_option('ignore')
  expect(dialog.get_by_role('status')).to_have_text('5 орой, 3 ирмэг.')
  page.once('dialog',lambda d:d.accept())
  submit.click()
  expect(board.locator('[data-edge-label]')).to_have_count(0)
  assert page.evaluate('writes.length')==1
  assert not errors,errors
  browser.close()
  print('PASS: desktop/mobile clipboard, all three formats, custom/weights/ignore, invalid/refused imports, weighted/isolated/directed, local/account isolation')
try: run()
finally: host.shutdown()
