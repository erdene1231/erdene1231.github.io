"""The local-only revision menu, with a simulated admin and disposable catalog."""
import json
from pathlib import Path
import sys
from playwright.sync_api import expect,sync_playwright

helper_path=Path(__file__).with_name('problem-library-import.py')
shared={'__file__':str(helper_path)}
exec(helper_path.read_text().split('\n\nwith sync_playwright()',1)[0],shared)
old_file,replacements_file,source_root=map(Path,sys.argv[1:])
old=json.loads(old_file.read_bytes())['problems']
manifest=replacements_file.read_bytes()
data=shared['data']
data['catalog']['problems']=[dict(p,id=f'task-{2242+i}',number=2242+i,revision=1,archived=False,pack='foundation',priorityReason='') for i,p in enumerate(old)]
data['catalog']['knownIds']=[p['id'] for p in data['catalog']['problems']]
sdk=shared['sdk']
sdk=sdk.replace('rows[0]={...rows[0],statement,statementProvenance:provenance,editorial};','')
sdk=sdk.replace('window.saveWrites.push(args);\n     return {error:{code:',"""const found=rows.find(p=>p.number===args.p_number);
     if(found&&found.revision===args.p_revision){
       window.saveWrites.push(args);
       Object.assign(found,args.p_body,{revision:found.revision+1});
       if(window.simulateTimeout===found.ref)throw new Error('Fixture transport timeout');
       return {data:structuredClone(found)};
     }
     return {error:{code:""")
sdk=sdk.replace('map(({statement,statementProvenance, ...p})=>({...p,hasStatement:!!statement}))','map(({statement,statementProvenance,editorial, ...p})=>({...p,hasStatement:!!statement,hasEditorial:!!editorial}))')
sdk=sdk.replace("table==='problem_catalog'?{body:rows[0],revision:rows[0].revision}:null","table==='problem_catalog'?{body:rows.find(p=>p.id===id),revision:rows.find(p=>p.id===id)?.revision}:null")
if 'rows.find(p=>p.id===id)' in sdk:
 sdk=sdk.replace('const q={select()', 'let id;const q={select()').replace('eq(){return q}', 'eq(field,value){if(field==="problem_id")id=value;return q}')
action=shared['action']

with sync_playwright() as pw, shared['golden'].serve(shared['ROOT']) as origin:
 browser=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 context=browser.new_context(viewport={'width':390,'height':844})
 def route(r):
  url=r.request.url
  if '@supabase/supabase-js' in url:return r.fulfill(content_type='text/javascript',body=sdk)
  if '/config.js' in url and 'unsupported=1' in r.request.frame.url:
   config=(shared['ROOT']/'config.js').read_text().replace('catalog-inline-v1','fixture-unsupported')
   return r.fulfill(content_type='text/javascript',body=config)
  if url.startswith(origin+'/original/v3/ec-starter-'):
   path=source_root/url.removeprefix(origin+'/')
   return r.fulfill(content_type='application/json',headers={'access-control-allow-origin':'*'},body=path.read_bytes())
  if url.startswith(origin+'/'):return r.continue_()
  return r.abort()
 context.route('**/*',route)
 context.add_init_script('window.designFixture='+json.dumps(data)+';window.saveWrites=[];window.adminReads=0;window.designDenied=location.search.includes("denied");localStorage.setItem("erdene:site-language","en");')
 page=context.new_page()
 page.goto(origin+'/?studio=problem#admin-section')
 expect(page.locator('#ps-catalog')).to_be_visible()
 action(page,'new')
 page.locator('#admin-title').fill('Existing unsaved draft')
 action(page,'revise-library')
 form=page.locator('#ps-library-import-form')
 confirm=form.locator('button[type=submit]')
 expect(confirm).to_be_disabled()
 catalog_reads=page.evaluate('adminReads')
 def upload(data):form.locator('input[type=file]').set_input_files({'name':'checked.json','mimeType':'application/json','buffer':data})
 upload(b'!' + manifest[1:])
 expect(form.locator('[role=status]')).to_contain_text('approved r4 manifest')
 expect(confirm).to_be_disabled()
 assert page.evaluate('adminReads')==catalog_reads
 upload(manifest)
 expect(form.locator('[role=status]')).to_have_text('Ready to update: 100',timeout=30000)
 assert page.evaluate('saveWrites.length')==0
 expect(confirm).to_have_text('Confirm next 1 revision(s)')
 confirm.click()
 expect(form.locator('[role=status]')).to_contain_text('1 / 100 verified')
 expect(confirm).to_have_text('Confirm next 10 revision(s)')
 assert page.evaluate('saveWrites.length')==1
 page.evaluate('window.simulateTimeout="ec-starter-002"')
 confirm.click()
 expect(form.locator('[role=status]')).to_contain_text('Read-back confirms the update was applied.')
 expect(form.locator('[role=status]')).to_contain_text('No automatic retry')
 expect(confirm).to_be_disabled()
 assert page.evaluate('saveWrites.length')==2
 page.keyboard.press('Escape')
 expect(page.locator('#admin-title')).to_have_value('Existing unsaved draft')
 denied=context.new_page();module_requests=[]
 denied.on('request',lambda r:module_requests.append(r.url) if 'problem-library-revision.js' in r.url else None)
 denied.goto(origin+'/?studio=problem&denied=1#admin-section')
 expect(denied.locator('#route-message')).to_be_visible()
 expect(denied.locator('#ps-revise-library')).to_be_disabled()
 assert denied.evaluate('saveWrites.length')==0 and not module_requests
 unsupported=context.new_page();unsupported.goto(origin+'/?studio=problem&unsupported=1#admin-section')
 expect(unsupported.locator('#ps-catalog')).to_be_visible()
 expect(unsupported.locator('#ps-revise-library')).to_be_hidden()
 expect(unsupported.locator('#ps-revise-library')).to_be_disabled()
 assert unsupported.evaluate('saveWrites.length')==0
 print('PASS existing Problem Studio menu: local auth, zero-write dry run, one canary, ambiguous second write read-back and stop and draft preservation; non-admin denied.')
 browser.close()
