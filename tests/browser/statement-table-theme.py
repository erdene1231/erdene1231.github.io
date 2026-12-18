"""Problem statement and editorial HTML and native Graph Studio tables share automatic theme paint."""
import json
import os
from pathlib import Path
from playwright.sync_api import expect, sync_playwright
from design_golden import fixture, serve

ROOT=Path(__file__).resolve().parents[2]
catalog=fixture(ROOT)
problem=dict(catalog['problems'][0],hasStatement=True,hasEditorial=True,revision=1)
trace={'type':'table','headers':['Actor','Event','Call or value'],'rows':[
 ['grader','call','Alice()'],['program','call','setN(4)'],['program','return','<void>'],['grader','return','<void>']]}
native={'type':'diagram','kind':'graph','artboard':{'width':380,'height':280,'font':'serif'},'shapesOnly':True,
 'nodes':[{'id':'dummy','label':'1','x':50,'y':50}],'edges':[],
 'shapes':[{'type':'table','x':5,'y':5,'w':85,'h':80,'rows':[['Alpha','Beta'],['One','Two']],'merges':[],'cellColors':{'1,1':'#ef7a3c'}}]}
sections=[{'title':title,'blocks':[{'type':'p','text':'Fixture.'}]} for title in ('Task','Input','Output','Constraints','Examples')]
sections[0]['blocks'].append(native)
sections[4]['blocks'].append(trace)
doc={'id':'fixture-statement','title':'Fixture Statement','levelKey':'intermediate','order':1,'category':'Fixture',
 'exampleMode':'grader-api-v1','sections':sections,'translations':{'en':{'title':'Fixture English','sections':sections}}}
provenance={'sourceUrl':problem['url'],'sourceSha256':'a'*64,'rightsBasis':'original-functional-restatement',
 'reviewedAt':'2026-12-15','checks':dict.fromkeys(['task','input','output','constraints','samples','translation','rights'],True)}
SDK="""export const createClient=()=>({
 auth:{getSession:async()=>({data:{session:null}}),onAuthStateChange(){}},
 from:()=>({select:()=>({eq:()=>({maybeSingle:async()=>({data:window.testRow})})})}),
 rpc:async name=>({data:name==='get_catalog'?window.testCatalog:[]})
});"""

with sync_playwright() as p,serve(ROOT) as origin:
 browser=p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/tmp/gs-chromium'),args=['--no-sandbox'])
 for width,theme in [(1440,'light'),(390,'dark'),(320,'light')]:
  page=browser.new_page(viewport={'width':width,'height':850},color_scheme=theme)
  errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
  page.route('**/*',lambda r:r.fulfill(content_type='text/javascript',body=SDK) if '@supabase/supabase-js' in r.request.url else r.continue_() if r.request.url.startswith(origin+'/') else r.abort())
  params=[dict(problems=[problem],knownIds=[problem['id']]),dict(body=dict(statement=doc,statementProvenance=provenance,editorial=doc),revision=1)]
  page.add_init_script('(([catalog,row]='+json.dumps(params)+')=>{window.testCatalog=catalog;window.testRow=row;})()')
  page.goto(origin+'/#problem/'+problem['id'],wait_until='domcontentloaded')
  root=page.locator('#problem-statement')
  editorial=page.locator('#problem-editorial')
  editorial.locator("summary").click()
  tab=root.locator('table')
  for article in (root,editorial):
   expect(article.locator('table')).to_have_attribute('data-lesson-table-design','information-slate')
   expect(article.locator('table th').first).to_have_css('background-color','rgb(241, 244, 247)' if theme=='light' else 'rgb(32, 44, 58)')
   expect(article.locator('table th').first).to_have_css('border-left-width','0px')
   expect(article.locator('table th').first).to_have_css('border-bottom-width','1px')
   body_row=article.locator('table tbody tr:first-child td').first
   expect(body_row).to_have_css('background-color','rgb(255, 255, 255)' if theme=='light' else 'rgb(17, 25, 35)')
   expect(article.locator('table tbody tr:nth-child(2) td').first).to_have_css('background-color',body_row.evaluate('e=>getComputedStyle(e).backgroundColor'))
   expect(article.locator('.tutorial-graph-play').first).to_have_css('border-top-color','rgba(0, 0, 0, 0)')
   expect(article.locator('[data-cell="0,0"] rect').first).to_have_css('fill','rgb(252, 253, 255)' if theme=='light' else 'rgb(19, 30, 43)')
   assert article.locator('.tutorial-graph-play').count()==2
   assert article.locator('table tbody tr').all_text_contents()==[''.join(row) for row in trace['rows']]

  expect(tab.locator('tbody td')).to_have_count(12)
  assert tab.locator('tbody tr').all_text_contents()==[''.join(row) for row in trace['rows']]
  header=tab.locator('th').first
  vector=root.locator('[data-cell="0,0"] rect').first
  original=[header.evaluate('e=>getComputedStyle(e).backgroundColor'),vector.evaluate('e=>getComputedStyle(e).fill')]
  page.locator('#theme-toggle').click()
  expect(page.locator('html')).to_have_attribute('data-theme','dark' if theme=='light' else 'light')
  assert header.evaluate('e=>getComputedStyle(e).backgroundColor')!=original[0]
  expect(editorial.locator('table th').first).not_to_have_css('background-color',original[0])
  assert vector.evaluate('e=>getComputedStyle(e).fill')!=original[1]
  expect(root.locator('[data-cell="1,1"] rect').first).to_have_css('fill','rgb(239, 122, 60)')
  assert tab.locator('tbody tr').all_text_contents()==[''.join(row) for row in trace['rows']]
  assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
  if os.getenv('TABLE_OUTPUT'):
   out=Path(os.environ['TABLE_OUTPUT']);out.mkdir(parents=True,exist_ok=True)
   tab.screenshot(path=str(out/f'information-{width}-switched.png'))
  assert not errors,errors
  page.close();print(f'PASS {width}px {theme}: problem statement SVG + 3-column grader trace switches, literal trace preserved')
 browser.close()
