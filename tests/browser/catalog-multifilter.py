"""Local-only Chromium regression: real catalog UI, fixture rows, no live service."""
import functools, http.server, json, threading
from os import environ
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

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
  # Cover both theme systems and a pre-Popover-API touch client.
  for width,theme,native in [(375,'light',True),(375,'dark',True),(1360,'light',True),(1360,'dark',True),(320,'dark',False)]:
   page=browser.new_page(viewport={'width':width,'height':850},color_scheme=theme,
                         has_touch=width<700,reduced_motion='reduce')
   if not native:page.add_init_script("Object.defineProperty(HTMLElement.prototype,'showPopover',{value:undefined})")
   errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
   catalog={'problems':rows,'knownIds':[p['id'] for p in rows]}
   page.add_init_script('window.catalog='+json.dumps(catalog)+';')
   def route(r):
    if 'cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm' in r.request.url:
     r.fulfill(content_type='text/javascript',body="""export const createClient=()=>({auth:{onAuthStateChange(){},getSession:async()=>({data:{session:null}})},rpc:async n=>({data:n==='get_catalog'?window.catalog:n==='is_admin'?false:[]})});""")
    elif not r.request.url.startswith(base): r.abort()
    else: r.continue_()
   page.add_init_script("localStorage.setItem('erdene:problem-density','comfortable')");page.route('**/*',route);page.goto(base+'/#library')
   page.wait_for_function("document.querySelectorAll('#problems .open:not(:disabled)').length===100")
   if width<700: page.locator('#catalog-filter-panel > summary').click()
   def verify(expected,offset=0):
    assert page.locator('#results-count').inner_text()==f'{len(expected)} / 240 бодлого'
    got=page.locator('#problems .open').evaluate_all('els=>els.map(el=>el.dataset.problemId)')
    columns=page.locator('#problems').evaluate("el=>el.classList.contains('minimalist')?(Number(el.style.getPropertyValue('--problem-columns'))||1):1")
    assert got==expected[offset:offset+100*columns],(got,expected)
   page.select_option('#sort','number-asc')
   source=page.locator('#source');tag=page.locator('#tag-filter')
   def geometry():
    return page.evaluate("""()=>['#library .filters','#library .catalog-controls','#results-count','#problems .problem']
       .map(s=>{let r=document.querySelector(s).getBoundingClientRect();return [r.x+scrollX,r.y+scrollY,r.width,r.height]})""")
   def open_picker(facet,touch=False):
    button=facet.locator('.facet-trigger')
    if touch:button.tap()
    else:button.focus();button.press('Enter')
    expect(button).to_have_attribute('aria-expanded','true');expect(facet.locator('.facet-body')).to_be_visible()
   def check_position(facet,flips=False):
    panel=facet.locator('.facet-body')
    page.evaluate('()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))')
    # The popup must sit on the correct layer with the underlying content still present.
    assert panel.evaluate("""(p,flip)=>{
     const a=p.previousElementSibling.getBoundingClientRect(),r=p.getBoundingClientRect(),v=document.documentElement;
     const below=Math.abs(r.top-a.bottom-5)<2,above=Math.abs(a.top-r.bottom-5)<2;
     const x=r.x+r.width/2,y=r.y+r.height/2,stack=document.elementsFromPoint(x,y);
     return r.left>=0 && r.right<=v.clientWidth+.5 && r.top>=0 && r.bottom<=innerHeight+.5
       && r.height>0 && r.width<=352 && (flip?above:(below||above)) && p.contains(stack[0])
       && stack.some(el=>!p.contains(el)&&el!==document.documentElement&&el!==document.body) && v.scrollWidth<=v.clientWidth;
    }""",flips),panel.evaluate("""p=>{let r=p.getBoundingClientRect(),a=p.previousElementSibling.getBoundingClientRect();return {popup:r.toJSON(),anchor:a.toJSON(),v:[innerWidth,innerHeight,document.documentElement.scrollWidth],stack:document.elementsFromPoint(r.x+r.width/2,r.y+r.height/2).map(e=>e.tagName+"#"+e.id+"."+e.className)}}""")
    assert panel.evaluate("p=>getComputedStyle(p).backgroundColor===getComputedStyle(document.querySelector('#library #catalog-filter-panel')).backgroundColor")
   def dismiss():
    if width<700:page.touchscreen.tap(3,425)
    else:page.mouse.click(3,425)
   assert page.locator('html').get_attribute('data-theme')==theme
   before=geometry();open_picker(source,width<700);assert geometry()==before
   check_position(source);dismiss();expect(source.locator('.facet-body')).to_be_hidden();assert geometry()==before
   before=geometry();open_picker(tag,width<700);check_position(tag);assert geometry()==before
   # Scroll long lists within their popup, without scrolling/resizing the catalog.
   top=page.evaluate('scrollY')
   assert tag.locator('.facet-body').evaluate('p=>{p.scrollTop=75;return p.scrollTop>0}')
   assert page.evaluate('scrollY')==top
   # Switch with keyboard directly to the other control; never leave both open.
   open_picker(source);expect(tag.locator('.facet-body')).to_be_hidden()
   page.keyboard.press('Tab')
   assert source.locator('.facet-options input').first.evaluate('el=>el===document.activeElement')
   source.get_by_role('checkbox',name='Codeforces',exact=True).focus();page.keyboard.press('Space')
   source.get_by_role('checkbox',name='CSES',exact=True).check();verify(matching(sources[:2]))
   page.keyboard.press('Escape');expect(source.locator('.facet-trigger')).to_be_focused()
   open_picker(source);assert source.get_by_role('checkbox',name='Codeforces',exact=True).is_checked()
   # Escape returns focus; tabbing outside dismisses without stealing focus back.
   source.locator('.facet-options input').last.focus();page.keyboard.press('Tab')
   expect(source.locator('.facet-body')).to_be_hidden()
   assert not source.locator('.facet-trigger').evaluate('el=>el===document.activeElement')
   page.locator('#problem-next').click();verify(matching(sources[:2]),100)
   tag.locator('.facet-trigger').click();tag.get_by_role('searchbox').fill('dp')
   tag.get_by_role('checkbox',name='dp',exact=True).check();verify(matching(sources[:2],['dp']))
   tag.get_by_role('searchbox').fill('graphs');tag.get_by_role('checkbox',name='graphs',exact=True).check()
   for mode in ('comfortable','compact','minimalist'):
    page.select_option('#problem-density',mode);verify(matching(sources[:2],['dp','graphs']))
   if tag.locator('.facet-body').is_hidden():tag.locator('.facet-trigger').click()
   tag.get_by_role('checkbox',name='Сонгосон бүх tag-ийг шаардах').check()
   verify(matching(sources[:2],['dp','graphs'],True))
   assert page.evaluate("()=>{const home=document.querySelector('#home-continue-list'),before=home.firstElementChild;document.querySelector('#search').dispatchEvent(new Event('input'));return before===home.firstElementChild}")
   page.locator('#problems .open').first.click();page.wait_for_url('**#problem/*');page.reload()
   page.go_back();page.wait_for_url('**#library')
   verify(matching(sources[:2],['dp','graphs'],True))
   if not page.locator('#catalog-filter-panel').evaluate('e=>e.open'):page.locator('#catalog-filter-panel > summary').click()
   assert len(source.locator('.facet-chip').all())==len(tag.locator('.facet-chip').all())==2
   if width<700 and not page.locator('#site-menu').evaluate('e=>e.open'):page.locator('#site-menu > summary').click()
   page.locator('#site-refresh').click()
   if width<700 and page.locator('#site-menu').evaluate('e=>e.open'):page.locator('#site-menu > summary').click()
   verify(matching(sources[:2],['dp','graphs'],True))
   source.get_by_role('button',name='Эх сурвалж: Codeforces сонголтыг арилгах').click()
   verify(matching(['CSES'],['dp','graphs'],True))
   if tag.locator('.facet-body').is_hidden():tag.locator('.facet-trigger').click()
   tag.get_by_role('searchbox').fill('not-a-tag');assert tag.get_by_text('Тохирох сонголт олдсонгүй.').is_visible()
   tag.get_by_role('searchbox').press('Escape');expect(tag.locator('.facet-body')).to_be_hidden()
   assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
   page.locator('#reset-filters').click();assert page.locator('#results-count').inner_text()=='240 / 240 бодлого'
   assert source.locator('.facet-chip').count()==tag.locator('.facet-chip').count()==0
   assert not tag.locator('.facet-mode input').is_checked()
   # Near a viewport edge flip above, follow page scroll, and close if the anchor leaves.
   page.set_viewport_size({'width':width,'height':300})
   tr=tag.locator('.facet-trigger');tr.evaluate('el=>window.scrollBy(0,el.getBoundingClientRect().bottom-innerHeight+12)')
   before=geometry();open_picker(tag,width<700);check_position(tag,True);assert geometry()==before
   page.evaluate('window.scrollBy(0,24)');page.evaluate('()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))')
   check_position(tag)
   page.evaluate('window.scrollBy(0,innerHeight*2)');expect(tag.locator('.facet-body')).to_be_hidden()
   page.set_viewport_size({'width':width,'height':850})
   # Shared picker keeps selected problems regardless of its filters.
   page.evaluate("""async()=>{const {openProblemSelection}=await import('/problem-selection-dialog.js');
     openProblemSelection({problems:()=>catalog.problems,onSelect:()=>{}})}""")
   dialog=page.locator('.problem-selection-dialog[open]')
   dialog_source=dialog.locator('[data-filter=source]');dialog_tag=dialog.locator('[data-filter=tag]')
   def dialog_geometry():
    return dialog.evaluate("d=>[d.offsetWidth,d.offsetHeight,d.scrollHeight,...Array.from(d.querySelectorAll('.problem-selection-columns'),c=>c.offsetTop)]")
   before=dialog_geometry();open_picker(dialog_source,width<700)
   check_position(dialog_source);assert dialog_geometry()==before
   dialog_source.locator('.facet-options input').first.focus();page.keyboard.press('Escape')
   expect(dialog_source.locator('.facet-trigger')).to_be_focused();assert dialog.is_visible()
   open_picker(dialog_source,width<700)
   for s in sources[:2]: dialog.locator('[data-filter=source]').get_by_role('checkbox',name=s,exact=True).check()
   open_picker(dialog_tag);expect(dialog_source.locator('.facet-body')).to_be_hidden();check_position(dialog_tag)
   for t in ('dp','graphs'):dialog.locator('[data-filter=tag]').get_by_role('checkbox',name=t,exact=True).check()
   dialog.locator('.facet-mode input').check()
   assert dialog.locator('[data-selection-available] input').count()==len(matching(sources[:2],['dp','graphs'],True))
   dialog.locator('[data-select-filtered]').click();dialog.locator('[data-reset-filters]').click()
   assert dialog.locator('[data-selection-chosen] input').count()==len(matching(sources[:2],['dp','graphs'],True))
   assert dialog.evaluate('e=>e.scrollWidth<=e.clientWidth');assert not errors,errors
   print(f'{width}px {theme}, native={native}: no layout shift, popup bounds/stacking, scroll, touch/keyboard, modal, exact rows, pagination, restore/reset: PASS',flush=True)
   page.close()
  browser.close()
finally:server.shutdown()
