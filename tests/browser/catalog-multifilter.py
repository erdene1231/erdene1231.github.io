"""Local-only Chromium regression: real catalog UI, fixture rows, no live service."""
import functools, http.server, json, threading
from os import environ
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT=Path(__file__).resolve().parents[2]
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*args): pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(ROOT)))
threading.Thread(target=server.serve_forever,daemon=True).start()
base=f'http://127.0.0.1:{server.server_port}'
seed=json.loads((ROOT/'problems.json').read_text())['problems'][0]
sources=['Codeforces','CSES','AtCoder']
tag_sets=[['dp','graphs'],['dp'],['graphs'],['trees']]
rows=[{**seed,'id':f'task-{i}','number':i+1,'title':f'Task {i}','source':sources[i%3],
       'tags':tag_sets[i%4]+[f'unit-{i%8}'],'ref':str(i+1),'url':f'https://example.org/{i}',
       'ratingKind':'estimated','rating':1200} for i in range(240)]
def matching(selected_sources=(),tags=(),require_all=False):
    return [p['id'] for p in rows if (not selected_sources or p['source'] in selected_sources)
        and (not tags or (all if require_all else any)(tag in p['tags'] for tag in tags))]
try:
 with sync_playwright() as pw:
  browser=pw.chromium.launch(executable_path=environ.get('CHROMIUM_PATH','/usr/bin/chromium'),args=['--no-sandbox'])
  for width in (375,1360):
   page=browser.new_page(viewport={'width':width,'height':850},reduced_motion='reduce')
   errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
   catalog={'problems':rows,'knownIds':[p['id'] for p in rows]}
   page.add_init_script('window.catalog='+json.dumps(catalog)+';')
   def route(r):
    if 'cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm' in r.request.url:
     r.fulfill(content_type='text/javascript',body="""export const createClient=()=>({auth:{onAuthStateChange(){},getSession:async()=>({data:{session:null}})},rpc:async n=>({data:n==='get_catalog'?window.catalog:n==='is_admin'?false:[]})});""")
    elif not r.request.url.startswith(base): r.abort()
    else: r.continue_()
   page.route('**/*',route);page.goto(base+'/#library')
   page.wait_for_function("document.querySelectorAll('#problems .open:not(:disabled)').length===100")
   if width==375: page.locator('#catalog-filter-panel > summary').click()
   def verify(expected,offset=0):
    assert page.locator('#results-count').inner_text()==f'{len(expected)} / 240 бодлого'
    got=page.locator('#problems .open').evaluate_all('els=>els.map(el=>el.dataset.problemId)')
    assert got==expected[offset:offset+100],(got,expected)
   page.select_option('#sort','number-asc')
   source=page.locator('#source');tag=page.locator('#tag-filter')
   source.locator('summary').focus();page.keyboard.press('Enter')
   source.get_by_role('checkbox',name='Codeforces',exact=True).focus();page.keyboard.press('Space')
   source.get_by_role('checkbox',name='CSES',exact=True).check();verify(matching(sources[:2]))
   page.locator('#problem-next').click();verify(matching(sources[:2]),100)
   tag.locator('summary').click();tag.get_by_role('searchbox').fill('dp')
   tag.get_by_role('checkbox',name='dp',exact=True).check();verify(matching(sources[:2],['dp']))
   tag.get_by_role('searchbox').fill('graphs');tag.get_by_role('checkbox',name='graphs',exact=True).check()
   for mode in ('comfortable','compact','minimalist'):
    page.select_option('#problem-density',mode);verify(matching(sources[:2],['dp','graphs']))
   tag.get_by_role('checkbox',name='Сонгосон бүх tag-ийг шаардах').check()
   verify(matching(sources[:2],['dp','graphs'],True))
   assert page.evaluate("()=>{const home=document.querySelector('#home-continue-list'),before=home.firstElementChild;document.querySelector('#search').dispatchEvent(new Event('input'));return before===home.firstElementChild}")
   page.locator('#problems .open').first.click();page.wait_for_url('**#problem/*');page.reload()
   page.locator('#problem-back').click();page.wait_for_url('**#library')
   verify(matching(sources[:2],['dp','graphs'],True))
   if not page.locator('#catalog-filter-panel').evaluate('e=>e.open'):page.locator('#catalog-filter-panel > summary').click()
   assert len(source.locator('.facet-chip').all())==len(tag.locator('.facet-chip').all())==2
   page.locator('#refresh-catalog').click()
   verify(matching(sources[:2],['dp','graphs'],True))
   source.get_by_role('button',name='Эх сурвалж: Codeforces сонголтыг арилгах').click()
   verify(matching(['CSES'],['dp','graphs'],True))
   if not tag.locator('details').evaluate('e=>e.open'):tag.locator('summary').click()
   tag.get_by_role('searchbox').fill('not-a-tag');assert tag.get_by_text('Тохирох сонголт олдсонгүй.').is_visible()
   tag.get_by_role('searchbox').press('Escape');assert not tag.locator('details').evaluate('e=>e.open')
   assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
   page.locator('#reset-filters').click();assert page.locator('#results-count').inner_text()=='240 / 240 бодлого'
   assert source.locator('.facet-chip').count()==tag.locator('.facet-chip').count()==0
   assert not tag.locator('.facet-mode input').is_checked()
   # Shared picker keeps selected problems regardless of its filters.
   page.evaluate("""async()=>{const {openProblemSelection}=await import('/problem-selection-dialog.js');
     openProblemSelection({problems:()=>catalog.problems,onSelect:()=>{}})}""")
   dialog=page.locator('.problem-selection-dialog[open]')
   dialog.locator('[data-filter=source] summary').click()
   for s in sources[:2]: dialog.locator('[data-filter=source]').get_by_role('checkbox',name=s,exact=True).check()
   dialog.locator('[data-filter=tag] summary').click()
   for t in ('dp','graphs'):dialog.locator('[data-filter=tag]').get_by_role('checkbox',name=t,exact=True).check()
   dialog.locator('.facet-mode input').check()
   assert dialog.locator('[data-selection-available] input').count()==len(matching(sources[:2],['dp','graphs'],True))
   dialog.locator('[data-select-filtered]').click();dialog.locator('[data-reset-filters]').click()
   assert dialog.locator('[data-selection-chosen] input').count()==len(matching(sources[:2],['dp','graphs'],True))
   assert dialog.evaluate('e=>e.scrollWidth<=e.clientWidth');assert not errors,errors
   print(f'{width}px PASS: exact rows, keyboard, facets, density, pagination, detail + reload + back, refresh, chips, reset, picker')
   page.close()
  browser.close()
finally:server.shutdown()
