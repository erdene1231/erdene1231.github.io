"""Account dialog and Codeforces UI on the actual application, with local-only Auth fixtures."""
import os, threading, http.server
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
 auth:{onAuthStateChange:cb=>{window.authCallback=cb;return {data:{subscription:{unsubscribe(){}}}}},getSession:()=>reply({session:window.ownerFixture?fixtureSession:null}),signUp:x=>{calls.push(['signup',x.email]);return reply({user:{id:'registered'},session:null});},signInWithPassword:x=>{calls.push(['login',x.email]);return reply({user:fixtureSession.user,session:fixtureSession});},resetPasswordForEmail:x=>{calls.push(['recovery',x]);return reply(null);}},
 functions:{invoke:(name,{body})=>{if(name!=='verify-judge-account')return reply(null);calls.push(['judge',body.action,body.handle]);return reply({status:body.action==='unlink'?'unlinked':'none'});}},
 from:name=>{let verb='select',value=null;const query={select(){return this},eq(){return this},order(){return this},limit(){return this},range(){return this},update(x){verb='update';value=x;return this},upsert(x){verb='upsert';value=x;return this},delete(){verb='delete';return this},maybeSingle(){return reply(name==='profiles'?fixtureProfile:null)},then(ok,bad){if(verb==='delete')calls.push(['delete',name]);if((verb==='update'||verb==='upsert')&&name==='profiles'){fixtureProfile={...fixtureProfile,...value};calls.push([verb,value]);}return reply(name==='external_judge_progress'&&verb==='select'?[{provider:'codeforces',handle:'sample_cf',solves:{}}]:[]).then(ok,bad)}};return query;},
 rpc:(name)=>reply(name==='get_catalog'?{problems:[],knownIds:[],sources:[]}:name==='get_learning_profile'?{profile:fixtureProfile,progress:[]}:name==='is_admin'?false:[])
};"""

def route(r):
 url=r.request.url
 if 'cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm' in url:r.fulfill(content_type='application/javascript',body='export function createClient(){ return window.testClient; }')
 elif not url.startswith(base):r.abort()
 elif '/config.js' in url:r.fulfill(content_type='application/javascript',body='window.THINK_CP_CONFIG={supabaseUrl:"https://fixture.invalid",supabaseKey:"public-test"};')
 else:r.continue_()

def page_for(browser,width,height,theme,lang,owner):
 p=browser.new_page(viewport={'width':width,'height':height});p.route('**/*',route)
 p.add_init_script(init+f"\nwindow.ownerFixture={str(owner).lower()};localStorage.setItem('erdene:site-language','{lang}');")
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
   p.locator('#auth .account-password-toggle').first.click();expect(p.locator('#password')).to_have_attribute('type','text')
   p.locator('#signup').click()
   p.locator('#email').fill('fixture@example.invalid');p.locator('#password').fill('fixture-password');p.locator('#account-confirm-password').fill('different-password')
   p.locator('#auth-form [type=submit]').click()
   assert not p.evaluate("calls.some(x=>x[0]==='signup')")
   expect(p.locator('#account-confirm-error')).to_be_visible()
   p.locator('#account-confirm-password').fill('fixture-password');p.locator('#auth-form [type=submit]').click()
   p.wait_for_function("calls.some(x=>x[0]==='signup')")
   p.keyboard.press('Escape')
   expect(p.locator('#auth')).to_be_hidden();expect(p.locator('#account')).to_be_focused()
   p.locator('#account').click();p.locator('#forgot-password').click()
   expect(p.locator('#recovery')).to_be_visible()
   p.locator('#recovery-email').fill('fixture@example.invalid');p.locator('#send-recovery-link').click()
   expect(p.locator('#recovery-link-panel')).to_be_visible()
   assert p.evaluate("calls.filter(x=>x[0]==='recovery').length===1")
   p.locator('#recovery .account-link').click();expect(p.locator('#auth')).to_be_visible()
   assert not errors,errors
   print(f'Guest {w}x{h} {theme}/{lang}: focus, overflow, reveal, register validation, recovery, return')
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
  p.locator('#account-bio').fill('discard this')
  p.keyboard.press('Escape');p.locator('.profile-head-actions button').first.click()
  expect(p.locator('#account-bio')).to_have_value('Saved bio')
  p.locator('#account-bio').fill('Updated bio');p.locator('#save-username').click()
  p.wait_for_function("calls.some(x=>x[0]==='update'&&x[1].bio==='Updated bio')")
  p.keyboard.press('Escape')
  p.locator('.profile-head-actions button').last.click()
  expect(p.locator('#account-tab-settings')).to_have_attribute('aria-selected','true')
  expect(p.locator('.external-judge-handle')).to_have_attribute('href','https://codeforces.com/profile/sample_cf')
  p.locator('.external-judge-form button').nth(1).click()
  expect(p.locator('.account-unlink')).to_be_visible()
  assert '@sample_cf' in p.locator('.account-unlink').inner_text()
  p.locator('.account-unlink button').first.click()
  expect(p.locator('.external-judge-handle')).to_be_visible()
  assert p.evaluate("!calls.some(x=>x[0]==='judge'&&x[1]==='unlink')")
  p.locator('.external-judge-form button').nth(1).click()
  p.locator('.account-unlink button').last.click()
  p.wait_for_function("calls.some(x=>x[0]==='judge'&&x[1]==='unlink')")
  expect(p.locator('.external-judge-handle')).to_be_hidden()
  expect(p.locator('.external-judge-form button').first).to_be_disabled()
  assert not errors,errors
  print('Owner 390x700 dark/en: settings/profile tabs, Bio saved and cancelled, Codeforces link and unlink cancelled')
  browser.close()
finally:server.shutdown()
