"""Account dialog and Codeforces UI on the actual application, with local-only Auth fixtures."""
import os, threading, http.server, json, xml.etree.ElementTree as ET
from functools import partial
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[2]
class Quiet(http.server.SimpleHTTPRequestHandler):
 def log_message(self, *args): pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(ROOT)))
threading.Thread(target=server.serve_forever,daemon=True).start()
base=f'http://127.0.0.1:{server.server_port}'
init="""window.calls=[];window.fixtureProfile={user_id:'fd2cef7a-b882-4580-9dbb-dd56679f5f12',username:'sample_user',first_name:'First',last_name:'Last',full_name:'Last First',school:'Fixture School',bio:'Saved bio'};
window.fixtureSession={user:{id:'fd2cef7a-b882-4580-9dbb-dd56679f5f12',email:'owner@example.invalid'}};
const reply=(data)=>Promise.resolve({data,error:null});
window.testClient={
 auth:{onAuthStateChange:cb=>{window.authCallback=cb;return {data:{subscription:{unsubscribe(){}}}}},getSession:()=>reply({session:window.ownerFixture?fixtureSession:null}),signUp:x=>{calls.push(['signup',x.email]);return reply({user:{id:'fd2cef7a-b882-4580-9dbb-dd56679f5f12'},session:null});},signInWithPassword:x=>{calls.push(['login',x.email]);return reply({user:fixtureSession.user,session:fixtureSession});},resetPasswordForEmail:x=>{calls.push(['recovery',x]);return reply(null);}},
 functions:{invoke:(name,{body})=>{if(name!=='verify-judge-account')return reply(null);calls.push(['judge',body.action,body.handle]);return reply({status:body.action==='unlink'?'unlinked':'none'});}},
 from:name=>{let verb='select',value=null;const query={select(){return this},eq(){return this},order(){return this},limit(){return this},range(){return this},update(x){verb='update';value=x;return this},upsert(x){verb='upsert';value=x;return this},delete(){verb='delete';return this},maybeSingle(){return reply(name==='profiles'?fixtureProfile:null)},then(ok,bad){if(verb==='delete')calls.push(['delete',name]);if((verb==='update'||verb==='upsert')&&name==='profiles'){fixtureProfile={...fixtureProfile,...value};calls.push([verb,value]);}return reply(name==='external_judge_progress'&&verb==='select'&&window.fixtureLinked!==false?[{provider:'codeforces',handle:'sample_cf',solves:{}}]:[]).then(ok,bad)}};return query;},
 rpc:(name)=>reply(name==='get_catalog'?{problems:[],knownIds:[],sources:[]}:name==='get_learning_profile'?{profile:fixtureProfile,progress:[]}:name==='is_admin'?false:[])
};"""

def route(r):
 url=r.request.url
 if 'cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm' in url:r.fulfill(content_type='application/javascript',body='export function createClient(){ return window.testClient; }')
 elif not url.startswith(base):r.abort()
 elif '/config.js' in url:r.fulfill(content_type='application/javascript',body='window.THINK_CP_CONFIG={supabaseUrl:"https://fixture.invalid",supabaseKey:"public-test"};')
 else:r.continue_()

def page_for(browser,width,height,theme,lang,owner,linked=True):
 p=browser.new_page(viewport={'width':width,'height':height});p.route('**/*',route)
 p.add_init_script(init+f"\nwindow.ownerFixture={str(owner).lower()};window.fixtureLinked={str(linked).lower()};localStorage.setItem('erdene:site-language','{lang}');")
 errors=[];p.on('pageerror',lambda e:(errors.append(str(e)),print("PAGE:",e,flush=True)))
 p.goto(base+'/index.html#'+('profile' if owner else 'home'),wait_until='domcontentloaded')
 p.wait_for_function('typeof authCallback==="function"',timeout=5000)
 p.evaluate("(theme)=>document.documentElement.dataset.theme=theme",theme)
 return p,errors

try:
 with sync_playwright() as pw:
  browser=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox'])
  for (w,h,theme,lang) in [(320,568,'light','mn'),(568,320,'dark','en'),(768,900,'dark','mn'),(1440,940,'light','en')]:
   p,errors=page_for(browser,w,h,theme,lang,False)
   p.locator('#account').click()
   expect(p.locator('#email')).to_be_focused()
   assert p.locator('#auth').evaluate('(e)=>e.getBoundingClientRect().right<=innerWidth&&e.getBoundingClientRect().left>=0')
   eye=p.locator('#auth .account-password-toggle').first
   expect(eye.locator('svg[data-icon=eye]')).to_have_attribute('aria-hidden','true')
   eye.hover();eye.click()
   expect(p.locator('#password')).to_have_attribute('type','text')
   expect(eye.locator('svg[data-icon=eye-off]')).to_be_visible()
   name=p.locator('#account-register-username')
   expect(name).to_be_disabled()
   p.locator('#signup').click()
   expect(name).to_have_attribute('required','')
   for field,icon in [('#email','mail'),('#account-register-username','at-sign')]:
    box=p.locator(field).bounding_box()
    mark=p.locator(f'{field} + svg[data-icon="{icon}"]').bounding_box()
    assert abs(box['x']+box['width']-mark['x']-mark['width']-12)<=1
    assert abs(box['y']+box['height']/2-mark['y']-mark['height']/2)<=1
   p.locator('#email').fill('fixture@example.invalid');p.locator('#password').fill('fixture-password');p.locator('#account-confirm-password').fill('fixture-password')
   for invalid in ('','ab','space name','invalid-hyphen','кирилл','Kelvin','x'*25):
    name.evaluate('(input,value)=>{input.value=value; input.dispatchEvent(new Event("input",{bubbles:true}));}',invalid)
    p.locator('#auth-form [type=submit]').click()
    expect(p.locator('#account-register-username-error')).to_be_visible()
    assert not p.evaluate("calls.some(x=>x[0]==='signup')")
   # Dispatch a submit without native constraint validation: application guard still blocks Auth.
   p.locator('#auth-form').evaluate('e=>e.dispatchEvent(new SubmitEvent("submit",{cancelable:true,bubbles:true}))')
   assert not p.evaluate("calls.some(x=>x[0]==='signup')")
   name.fill('Desired_Name')
   p.locator('#account-confirm-password').fill('different-password')
   p.locator('#auth-form [type=submit]').click()
   assert not p.evaluate("calls.some(x=>x[0]==='signup')")
   expect(p.locator('#account-confirm-error')).to_be_visible()
   p.locator('#account-confirm-password').fill('fixture-password');p.locator('#auth-form [type=submit]').click()
   p.wait_for_function("calls.some(x=>x[0]==='signup')")
   draft=p.evaluate("JSON.parse(localStorage.getItem('erdene:signup-username-draft'))")
   assert draft['name']=='desired_name' and set(draft)=={'id','name','expires'}
   p.keyboard.press('Escape')
   expect(p.locator('#auth')).to_be_hidden();expect(p.locator('#account')).to_be_focused()
   p.locator('#account').click();p.locator('#forgot-password').click()
   expect(p.locator('#recovery')).to_be_visible()
   expect(p.locator('#recovery-email')).to_have_accessible_name('Имэйл' if lang=='mn' else 'Email')
   p.locator('#recovery-email').fill('fixture@example.invalid');p.locator('#send-recovery-link').click()
   expect(p.locator('#recovery-link-panel')).to_be_visible()
   assert p.evaluate("calls.filter(x=>x[0]==='recovery').length===1")
   p.locator('#recovery .account-link').click();expect(p.locator('#auth')).to_be_visible()
   p.keyboard.press('Escape')
   p.evaluate("fixtureProfile.username=null;authCallback('SIGNED_IN',fixtureSession);location.hash='#profile'")
   expect(p.locator('.profile-head-actions')).to_be_visible(timeout=15000)
   p.locator('.profile-head-actions button').first.click()
   expect(p.locator('#username')).to_have_value('desired_name')
   assert not p.evaluate("calls.some(x=>x[0]==='upsert')")
   p.locator('#save-username').click();p.wait_for_function("calls.some(x=>x[0]==='upsert'&&x[1].username==='desired_name')")
   p.wait_for_function("localStorage.getItem('erdene:signup-username-draft')===null")
   assert not errors,errors
   print(f'Guest {w}x{h} {theme}/{lang}: focus, overflow, reveal, register validation, recovery, return, confirmed profile-draft save')
   p.close()
  p,errors=page_for(browser,390,700,'dark','en',True)
  expect(p.locator('.profile-head-actions')).to_be_visible(timeout=15000)
  grid=p.locator('.activity-grid')
  assert grid.evaluate('''e=>{const r=e.getBoundingClientRect(),today=e.querySelector('[data-today]').getBoundingClientRect();return today.left>=r.left&&today.right<=r.right}''')
  grid.evaluate("e=>{e.scrollLeft=40;e.dispatchEvent(new Event('scroll'));}")
  p.locator('.weekly-progress .profile-icon-button').first.click()
  p.wait_for_function("document.querySelector('.activity-grid').scrollLeft===40")
  assert p.evaluate("document.documentElement.scrollWidth===document.documentElement.clientWidth")
  p.locator('.profile-head-actions button').first.click()
  expect(p.locator('#account-bio')).to_have_value('Saved bio')
  saved=p.locator('#username + svg[data-icon=check]')
  expect(saved).to_be_visible()
  p.locator('#username').fill('another_name')
  expect(saved).to_be_hidden()
  p.locator('#username').fill('sample_user')
  expect(saved).to_be_visible()
  p.locator('#account-bio').fill('discard this')
  p.keyboard.press('Escape');p.locator('.profile-head-actions button').first.click()
  expect(p.locator('#account-bio')).to_have_value('Saved bio')
  p.locator('#account-bio').fill('Updated bio');p.locator('#save-username').click()
  p.wait_for_function("calls.some(x=>x[0]==='update'&&x[1].bio==='Updated bio')")
  p.keyboard.press('Escape')
  p.locator('.profile-head-actions button').last.click()
  expect(p.locator('#account-tab-settings')).to_have_attribute('aria-selected','true')
  expect(p.locator('.external-judge-handle')).to_have_attribute('href','https://codeforces.com/profile/sample_cf')
  pair=p.locator('.external-judge-actions button').evaluate_all('els=>els.map(e=>e.getBoundingClientRect())')
  assert len(pair)==2 and all(abs(pair[0][key]-pair[1][key])<=1 for key in ('top','bottom')),pair
  p.locator('.external-judge-form button').nth(1).click()
  expect(p.locator('.account-unlink')).to_be_visible()
  assert '@sample_cf' in p.locator('.account-unlink').inner_text()
  unlink=p.locator('.account-unlink')
  opener=p.locator('.external-judge-form button').nth(1)
  close=unlink.get_by_role('button',name='Close',exact=True)
  expect(close).to_be_visible()
  close.focus();p.keyboard.press('Enter')
  expect(unlink).to_be_hidden();expect(opener).to_be_focused()
  expect(p.locator('.external-judge-handle')).to_be_visible()
  assert p.evaluate("!calls.some(x=>x[0]==='judge'&&x[1]==='unlink')")
  opener.click();unlink.get_by_role('button',name='Cancel',exact=True).click()
  expect(unlink).to_be_hidden();expect(opener).to_be_focused()
  assert p.evaluate("!calls.some(x=>x[0]==='judge'&&x[1]==='unlink')")
  opener.click();unlink.get_by_role('button',name='Disconnect',exact=True).click()
  p.wait_for_function("calls.some(x=>x[0]==='judge'&&x[1]==='unlink')")
  expect(p.locator('.external-judge-handle')).to_be_hidden()
  expect(p.locator('.external-judge-form button').first).to_be_disabled()
  assert not errors,errors
  print('Owner 390x700 dark/en: settings/profile tabs, Bio saved and cancelled, Codeforces link, close/cancel preserve state, confirmed unlink')
  reference_root=os.environ.get('ACCOUNT_REFERENCE')
  if reference_root:
   dest=Path(os.environ.get('SCREENSHOT_DIR','/tmp/account-approved-screens'));dest.mkdir(parents=True,exist_ok=True)
   measurements=[]
   for device,w,h in [('mobile',390,844),('desktop',1240,850)]:
    for theme in ('light','dark'):
     directory=Path(reference_root)/'Approved'/f'{device}-{theme}'
     guest,_=page_for(browser,w,h,theme,'mn',False)
     owner,_=page_for(browser,w,h,theme,'mn',True)
     unlinked,_=page_for(browser,w,h,theme,'mn',True,False)
     def capture(num,p,selector):
      svg=next(directory.glob(f'{num:02d}-*.svg'))
      root=ET.parse(svg).getroot()
      rectangles=[e.attrib for e in root.iter('{http://www.w3.org/2000/svg}rect')]
      start=next(i for i,e in enumerate(rectangles) if e.get('fill')=='#08182c' and 'opacity' in e)
      modal=rectangles[start+1]
      if num==77:
       modal=next(e for e in rectangles[start+2:] if e.get('rx')=='14' and e.get('stroke')==rectangles[start+1].get('stroke'))
      p.set_viewport_size({'width':int(root.attrib['width']),'height':int(root.attrib['height'])})
      expect(p.locator(selector)).to_be_visible()
      p.evaluate('document.activeElement?.blur()')
      g=p.locator(selector).evaluate('''e=>{const r=e.getBoundingClientRect(),s=getComputedStyle(e);return{width:r.width,height:r.height,x:r.x,y:r.y,surface:s.backgroundColor,line:s.borderTopColor,radius:s.borderRadius}}''')
      p.screenshot(path=dest/f'{device}-{theme}-{num:02d}-actual.png')
      original=browser.new_page(viewport={'width':int(root.attrib['width']),'height':int(root.attrib['height'])})
      original.set_content('<style>body{margin:0}</style>'+svg.read_text())
      original.screenshot(path=dest/f'{device}-{theme}-{num:02d}-reference.png')
      original.close()
      row={'screen':f'{device}-{theme}-{num:02d}','reference':modal,'actual':g}
      measurements.append(row)
      def rgb(hexcolor):
       return 'rgb('+', '.join(str(int(hexcolor[i:i+2],16)) for i in (1,3,5))+')'
      assert g['surface']==rgb(modal['fill']) and g['line']==rgb(modal['stroke']),row
      assert all(abs(g[k]-float(modal[k]))<=1 for k in ('width','height','x','y')),row
      # Check form controls as well as the outer shell, excluding decorative SVG rects.
      controls={
       1:['#email','#password','#auth-form [type=submit]'],
       2:['#email','#account-register-username','#password','#account-confirm-password','#auth-form [type=submit]'],
       3:['#recovery-email','#send-recovery-link'],
       4:['.account-tabs','#account-tab-profile','#own-avatar-fallback','#last-name','#first-name','#school','#username','#account-bio','.account-profile-footer button:first-child','#save-username'],
       5:['.account-tabs','#account-tab-settings','.external-judge-form','.external-judge-form input[type=text]','.external-judge-actions .primary'],
       6:['.account-tabs','#account-tab-settings',None,'.external-judge-actions button:last-child'],
       77:['.account-unlink-actions button:first-child','.account-unlink-actions .primary'],
      }[num]
      targets=[e for e in rectangles[rectangles.index(modal)+1:] if float(e['height'])>=36]
      assert len(targets)>=len(controls),row['screen']
      for css,target in zip(controls,targets):
       if css is None:continue  # Linked card grows for the synced count and leaderboard preference.
       bounds=p.locator(css).bounding_box()
       assert all(abs(bounds[k]-float(target[k]))<=2 for k in bounds),(row['screen'],css,bounds,target)
     guest.locator('#account').click();capture(1,guest,'#auth')
     guest.locator('#signup').click();capture(2,guest,'#auth')
     guest.locator('#signup').click();guest.locator('#forgot-password').click();capture(3,guest,'#recovery')
     owner.locator('.profile-head-actions button').first.click();capture(4,owner,'#auth')
     unlinked.locator('.profile-head-actions button').last.click();expect(unlinked.locator('[data-judge-state=unlinked]')).to_be_visible();capture(5,unlinked,'#auth')
     owner.locator('#account-tab-settings').click();expect(owner.locator('[data-judge-state=linked]')).to_be_visible();capture(6,owner,'#auth')
     owner.locator('.external-judge-form button').nth(1).click()
     expect(owner.locator('.account-unlink').get_by_role('button',name='Хаах',exact=True)).to_be_visible()
     capture(77,owner,'.account-unlink')
     guest.close();owner.close();unlinked.close()
     print(f'{device}-{theme}: seven reference states rendered and measured')
   (dest/'account-geometry.json').write_text(json.dumps(measurements,ensure_ascii=False,indent=2)+'\n')
  browser.close()
finally:server.shutdown()
