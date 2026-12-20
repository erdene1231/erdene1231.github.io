"""Actual admin editor route with synthetic owner vs ordinary admin."""
import json,os,runpy
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
ROOT=Path(__file__).resolve().parents[2]
base=runpy.run_path(str(Path(__file__).with_name('design-routes.py')))
golden=base['golden']
sdk=base['SDK'].replace("if(name==='is_admin')return {data:true};", """if(name==='is_admin')return {data:true};
 if(name==='is_platform_owner')return {data:window.fixtureOwner};
 if(name==='admin_list')return {data:window.adminRows};
 if(name==='owner_list_users')return {data:{offset:0,total:window.adminRows.length,users:[...window.adminRows].filter(x=>!args.p_query||x.username.includes(args.p_query)).sort((a,b)=>Number(b.is_owner)-Number(a.is_owner)||Number(b.is_admin)-Number(a.is_admin)||a.username.localeCompare(b.username))}};
 if(name==='admin_profile_for_edit'){const row=window.adminRows.find(x=>x.user_id===args.p_target);return {data:{...row,first_name:'Fixture',last_name:'User',snapshot:'00000000000000000000000000000001'}};}
 if(name==='admin_save_profile'){const row=window.adminRows.find(x=>x.user_id===args.p_target);Object.assign(row,args.p_changes);return {data:{...row,snapshot:'00000000000000000000000000000002'}};}
 if(name==='admin_grant'||name==='admin_revoke'){
   window.adminCalls.push([name,args.p_user_id]);
   window.adminRows.find(x=>x.user_id===args.p_user_id).is_admin=name==='admin_grant';
   return {data:null};
 }
 if(name==='get_admin_catalog')return {data:catalog.problems};""")
with sync_playwright() as p,golden.serve(ROOT) as origin:
 b=p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/tmp/gs-chromium'),args=['--no-sandbox'])
 for owner,width,language in [(False,390,'mn'),(True,1200,'en')]:
  page=b.new_page(viewport={'width':width,'height':800});errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
  page.route('**/*',lambda r:r.fulfill(content_type='text/javascript',body=sdk) if '@supabase/supabase-js' in r.request.url else r.continue_() if r.request.url.startswith(origin+'/') else r.abort())
  user={'id':'owner' if owner else 'ordinary','email':'fixture@example.invalid'}
  fixture={'catalog':golden.fixture(ROOT),'user':user,'group':{},'lesson':{},'member':{},'set':{}}
  rows=[{'user_id':'owner','username':'fixtureowner','is_owner':True,'is_admin':True},
        {'user_id':'ordinary','username':'ordinary','is_owner':False,'is_admin':True},
        {'user_id':'00000000-0000-4000-8000-000000000004','username':'aaa_member','is_owner':False,'is_admin':False}]
  page.add_init_script('window.designFixture='+json.dumps(fixture)+';window.fixtureOwner='+json.dumps(owner)+';window.adminRows='+json.dumps(rows)+';window.adminCalls=[];localStorage.setItem("erdene:site-language",'+json.dumps(language)+');')
  page.goto(origin+'/#admin',wait_until='domcontentloaded')
  expect(page.locator('#admin')).to_be_visible()
  link=page.locator('#admin-users-link')
  if owner:
   expect(link).to_be_visible();link.click()
   rows=page.locator('.owner-users-list li')
   expect(rows).to_have_count(3);expect(rows.first).to_contain_text('Owner');expect(rows.nth(1)).to_contain_text('ordinary')
   expect(page.locator('.owner-directory-count')).to_have_text('3 users')
   expect(page.locator('.owner-directory-columns')).to_contain_text('Username')
   member=page.locator('[data-owner-user="aaa_member"]')
   member.press('Enter');expect(page.locator('.owner-user-dialog')).to_be_visible()
   page.keyboard.press('Escape');expect(page.locator('.owner-user-dialog')).to_be_hidden()
   page.locator('[data-owner-user="aaa_member"]').click()
   d=page.locator('.owner-user-dialog')
   expect(d).to_be_visible();expect(d.locator('input[name=username]')).to_have_value('aaa_member')
   d.locator('input[name=first_name]').fill('Updated');d.get_by_role('button',name='Save changes').click()
   expect(d.get_by_role('status')).to_have_text('Saved.')
   page.once('dialog',lambda d:d.dismiss());d.locator('[data-owner-role]').click()
   assert page.evaluate('adminCalls')==[]
   page.once('dialog',lambda d:d.accept());d.locator('[data-owner-role]').click()
   expect(d.locator('[data-owner-role]')).to_have_text('Revoke admin access')
   expect(rows.nth(1)).to_contain_text('aaa_member')
   page.once('dialog',lambda d:d.accept());d.locator('[data-owner-role]').click()
   expect(d.locator('[data-owner-role]')).to_have_text('Grant admin access')
   expect(rows.nth(1)).to_contain_text('ordinary')
   d.locator('[data-owner-close]').click()
   page.locator('[data-owner-user="fixtureowner"]').click()
   expect(d.locator('input[name=username]')).to_have_value('fixtureowner')
   expect(d.locator('[data-owner-role]')).to_be_hidden()
  else:
   expect(link).to_be_hidden()
   page.goto(origin+'/#admin-users')
   expect(page.locator('.owner-directory')).to_be_hidden()
   expect(page.locator('.owner-user-dialog')).to_be_hidden()
   assert page.evaluate('adminCalls.length')==0
   page.goto(origin+'/#admin-section')
   expect(page.locator('#admin-save')).to_be_enabled()
   expect(page.locator('#admin-grant-form')).to_have_count(0)
  assert not errors,errors
  print(f'{width}px: owner={owner} admin role controls passed')
  page.close()
 b.close()
