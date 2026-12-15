"""Preserve the first visible problem when page sizes change with density."""
import json,os
from pathlib import Path
from playwright.sync_api import expect,sync_playwright
from design_golden import FIXTURE_SDK,fixture,serve
root=Path(__file__).resolve().parents[2]
seed=fixture(root)['problems'][0]
data={'problems':[{**seed,'number':i,'id':f'task-{i}','title':f'Problem {i}'} for i in range(1,306)],'knownIds':[f'task-{i}' for i in range(1,306)]}
with sync_playwright() as p,serve(root) as origin:
 b=p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/tmp/gs-chromium'),args=['--no-sandbox'])
 page=b.new_page(viewport={'width':1440,'height':900})
 page.route('**/*',lambda r:r.fulfill(content_type='text/javascript',body=FIXTURE_SDK) if '@supabase/supabase-js' in r.request.url else r.continue_() if r.request.url.startswith(origin+'/') else r.abort())
 page.add_init_script(f"window.fixtureCatalog={json.dumps(data)};")
 page.goto(origin+'/#library',wait_until='domcontentloaded')
 expect(page.locator('a.open[data-problem-id="task-180"]')).to_have_count(1)
 density=page.locator('#problem-density')
 for mode in ('comfortable','compact','minimalist'):
  target=page.locator('a.open[data-problem-id="task-180"]')
  target.evaluate("e=>{window.scrollBy({top:e.getBoundingClientRect().top-92,behavior:'instant'})}")
  before=page.evaluate("""()=>[...document.querySelectorAll('#problems a.open')].find(a=>{const r=a.getBoundingClientRect(); return r.bottom>60 && r.top<innerHeight;}).dataset.problemId""")
  anchor=page.locator(f'a.open[data-problem-id="{before}"]')
  top=anchor.bounding_box()['y']
  density.evaluate("(el,m)=>{el.value=m;el.dispatchEvent(new Event('change',{bubbles:true}));}",mode)
  expect(anchor).to_have_count(1)
  assert abs(anchor.bounding_box()['y']-top)<3,(mode,before,top,anchor.bounding_box())
  expect(target).to_have_count(1)
 b.close()
print('Catalog density: current problem preserved across 300- and 100-entry pages')
