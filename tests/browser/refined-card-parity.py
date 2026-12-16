"""The approved public mobile problem cards, separate from the changed site header."""
import io
import json
import os
import sys
from pathlib import Path
from PIL import Image, ImageChops
from playwright.sync_api import expect, sync_playwright
from design_golden import serve, fixture, FIXTURE_SDK

root=Path(__file__).resolve().parents[2]
baseline=Path(sys.argv[1])
catalog=fixture(root)

def captures(browser,origin,size,color,lang):
 page=browser.new_page(viewport={'width':size[0],'height':size[1]},color_scheme=color,reduced_motion='reduce')
 page.route('**/*',lambda r:r.fulfill(content_type='text/javascript',body=FIXTURE_SDK) if '@supabase/supabase-js' in r.request.url else r.continue_() if r.request.url.startswith(origin+'/') else r.abort())
 page.add_init_script('window.fixtureCatalog='+json.dumps(catalog)+';localStorage.setItem("erdene:site-language",'+json.dumps(lang)+');')
 page.goto(origin+'/#library',wait_until='domcontentloaded')
 cards=page.locator('#problems .problem')
 expect(cards).to_have_count(len(catalog['problems']))
 snapshots=[]
 for mode in ('comfortable','compact','minimalist'):
  page.locator('#problem-density').select_option(mode)
  page.evaluate('()=>document.fonts.ready')
  snapshots.append(Image.open(io.BytesIO(cards.first.screenshot(animations='disabled'))).convert('RGB'))
 page.close()
 return snapshots

with sync_playwright() as p,serve(root) as live,serve(baseline) as before:
 browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/tmp/graph-chrome'),args=['--no-sandbox','--disable-gpu'])
 for size in [(320,568),(390,844)]:
  for color in ('light','dark'):
   for lang in ('mn','en'):
    a,b=captures(browser,before,size,color,lang),captures(browser,live,size,color,lang)
    for mode,x,y in zip(('comfortable','compact','minimalist'),a,b):
     assert x.size==y.size,(size,color,lang,mode,x.size,y.size)
     # The 2px crop edge can be rasterized differently when a sticky header changes
     # the scroll offset by a subpixel; compare the complete card interior.
     bounds=(2,2,x.width-2,x.height-2)
     assert ImageChops.difference(x.crop(bounds),y.crop(bounds)).getbbox() is None,(size,color,lang,mode)
    print(f'PASS {size[0]} {color}/{lang}: 3 identical mobile card interiors',flush=True)
 browser.close()
