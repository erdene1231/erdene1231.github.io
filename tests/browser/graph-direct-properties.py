"""Graph Studio direct editing and batch Properties using a saved native drawing."""
import functools, http.server, json, os, threading
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
from graph_workbench_controls import inspector

ROOT=Path(__file__).resolve().parents[2]
KEY='erdene.graph-studio.v2'
DOC={'type':'diagram','kind':'graph',
     'nodes':[{'id':'a','label':'Alpha','x':22,'y':20,'size':55},
              {'id':'b','label':'Beta','x':60,'y':20,'size':65},
              {'id':'c','label':'Gamma','x':82,'y':40,'size':72}],
     'edges':[['a','b'],['b','c']], 'edgeStyles':[{'label':'AB'},{'label':'BC'}],
     'shapes':[{'type':'table','x':9,'y':47,'w':30,'h':26,'rows':[['Apple','Pear'],['Cherry','']], 'merges':[]},
               {'type':'bar','x':52,'y':55,'w':37,'h':35,'series':[{'label':'Target','value':50,'color':'#4d81c0'},{'label':'Result','value':30,'color':'#258f82'}]}]}
class Quiet(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*_):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=ROOT))
threading.Thread(target=server.serve_forever,daemon=True).start()
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'),args=['--no-sandbox'])
  p=b.new_page(viewport={'width':1480,'height':930})
  base='http://127.0.0.1:'+str(server.server_port)
  p.route('**/*',lambda r:r.continue_() if r.request.url.startswith(base) else r.abort())
  p.add_init_script(f"localStorage.setItem({json.dumps(KEY)},{json.dumps(json.dumps(DOC))});")
  p.goto(base+'/graph-studio.html?studio=graph',wait_until='domcontentloaded')
  w=p.locator('.gs-workspace');inspector(w)
  typ=w.locator('.gs-typography')
  saved=lambda:p.evaluate('(key)=>JSON.parse(localStorage.getItem(key))',KEY)
  stage=w.locator('.gs-canvas')
  def double(selector):
   hit=stage.locator(selector).first
   hit.scroll_into_view_if_needed();pos=hit.bounding_box()
   p.mouse.dblclick(pos['x']+pos['width']/2,pos['y']+pos['height']/2,delay=65)
   box=w.locator('.gs-inline-text');expect(box).to_be_visible(timeout=3000);return box
  box=double('[data-node-value="a"]');box.fill('Beta');box.press('Enter')
  assert saved()['nodes'][0]['label']=='Alpha' and box.evaluate('el=>el.validity.customError')
  box.fill('Node value');box.press('Enter')
  expect(typ.get_by_label('Оройн нэр',exact=True)).to_have_value('Node value')
  assert saved()['nodes'][0]['label']=='Node value'
  box=double('[data-edge-label="0"]');box.fill('37');box.press('Enter')
  assert saved()['edgeStyles'][0]['label']=='37'
  box=double('[data-shape="0"] [data-cell-text="0,0"]');box.fill('Edited cell');box.press('Enter')
  assert saved()['shapes'][0]['rows'][0][0]=='Edited cell'
  box=double('[data-shape="1"] [data-series-label="0"]');box.fill('Edited category');box.press('Enter')
  assert saved()['shapes'][1]['series'][0]['label']=='Edited category'
  box=double('[data-shape="1"] [data-series-value="0"]');box.fill('50 points');box.press('Enter')
  assert saved()['shapes'][1]['series'][0]['valueText']=='50 points' and saved()['shapes'][1]['series'][0]['value']==50
  box=double('[data-shape="0"] [data-cell-text="0,0"]');box.fill('Canceled');box.press('Escape')
  assert saved()['shapes'][0]['rows'][0][0]=='Edited cell'
  stage.locator('[data-node-value="a"]').click()
  stage.locator('[data-edge-label="0"]').click(modifiers=['Shift'])
  size=typ.get_by_label('Сонгосон бичвэрийн хэмжээ (px)',exact=True)
  size.fill('26');size.press('Tab')
  doc=saved();assert doc['nodes'][0]['labelSize']==26 and doc['edgeStyles'][0]['labelSize']==26
  assert 'labelSize' not in doc['nodes'][1] and 'labelSize' not in doc['edgeStyles'][1]
  # Batch by selection list regardless of artwork position or hit overlap.
  w.get_by_role('button',name='Олон сонгох',exact=True).click()
  for k in ('n0','e0','e1'):
   check=w.locator('[data-selection-key="'+k+'"]')
   if check.is_checked()!=(k!='n0'):check.click()
  properties=w.locator('.gs-properties-window')
  w.locator('details[data-properties=edge]>summary').click()
  width=w.get_by_label('Ирмэгийн зузаан (px)',exact=True);width.fill('5');width.press('Tab')
  w.get_by_label('Ирмэгийн өнгө HEX',exact=True).fill('#335577');w.get_by_label('Ирмэгийн өнгө HEX',exact=True).press('Tab')
  w.locator('[data-edge-dir]').select_option('both')
  doc=saved();assert all(x['width']==5 and x['color']=='#335577' and x['direction']=='both' for x in doc['edgeStyles'])
  for k in ('e0','e1','n0','n1'):
   check=w.locator('[data-selection-key="'+k+'"]')
   if check.is_checked()!=(k.startswith('n')):check.click()
  w.locator('details[data-properties=node]>summary').click()
  w.get_by_label('Оройн хүрээний зузаан (px)',exact=True).fill('3')
  w.get_by_label('Оройн хүрээний зузаан (px)',exact=True).press('Tab')
  doc=saved();assert all(x['strokeWidth']==3 for x in doc['nodes'][:2]) and 'strokeWidth' not in doc['nodes'][2]
  expect(w.locator('.gs-property-icon[title]').first).to_be_visible()
  print('PASS: vertex, edge, table, chart inline edits and Escape; Shift text batch and node/edge styles.')
finally:server.shutdown();server.server_close()
