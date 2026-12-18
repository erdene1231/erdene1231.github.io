"""Test both actual problem-detail triggers against an isolated public RPC fixture."""
import json
import os
from pathlib import Path
import runpy
from playwright.sync_api import expect, sync_playwright

root=Path(__file__).resolve().parents[2]
fixture=runpy.run_path(str(Path(__file__).with_name('design-routes.py')))
golden=fixture['golden']
payload=json.loads(fixture['fixture_payload'](root))
sdk=fixture['SDK'].replace(
    "if(name==='is_admin')",
    """if(name==='get_problem_solvers'){
      (window.solverCalls??=[]).push({...args});
      const mode=window.solverMode||'one';
      if (mode==='loading'&&args.p_problem_id==='task-1') await new Promise(resolve=>setTimeout(resolve,700));
      if (mode==='denied') return {data:null,error:{message:'permission denied for private fixture email@invalid.test'}};
      if (args.p_problem_id==='task-2'||mode==='empty') return {data:[]};
      const names=mode==='many'?Array.from({length:65},(_,i)=>'user_'+String(i+1).padStart(2,'0')):['fixture_solver'];
      return {data:names.slice(args.p_offset,args.p_offset+args.p_limit).map(username=>({username,total_count:names.length,email:'private@invalid.test',user_id:'private-user-id'}))};
    }
    if(name==='get_profile_id') (window.solverProfiles??=[]).push(args.p_username);
    if(name==='is_admin')"""
)

with sync_playwright() as pw,golden.serve(root) as origin:
    browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/tmp/chromium'),args=['--no-sandbox'])
    for width,height,theme,lang in [(1440,900,'light','en'),(390,844,'dark','mn'),(320,568,'light','en'),(568,320,'dark','en')]:
        page=browser.new_page(viewport={'width':width,'height':height},color_scheme=theme)
        errors=[]
        page.on('pageerror',lambda error:errors.append(str(error)))
        page.route('**/*',lambda r:r.fulfill(content_type='text/javascript',body=sdk) if '@supabase/supabase-js' in r.request.url else r.continue_() if r.request.url.startswith(origin+'/') else r.abort())
        page.add_init_script('window.designFixture='+json.dumps(payload,ensure_ascii=False)+';localStorage.setItem("erdene:site-language",'+json.dumps(lang)+');')
        page.goto(origin+'/#problem/task-1',wait_until='domcontentloaded')
        row=page.locator('#problem-solvers-row')
        popup=page.locator('#problem-solvers-dialog')
        trigger=page.locator('#problem-solvers-button')
        count=row.locator('.problem-solvers-count')
        drawer=page.locator('.mobile-problem-drawer-toggle')
        def open_row():
            if drawer.count() and drawer.is_visible() and drawer.get_attribute('aria-expanded')=='false':
                drawer.click()
            row.click()
        def close_drawer():
            if drawer.count() and drawer.is_visible() and drawer.get_attribute('aria-expanded')=='true':
                page.locator('.mobile-problem-drawer-close').click()
        expect(count).to_have_text('1',timeout=12000)
        expect(page.locator('#detail .problem-page-content .solvers')).to_have_count(0)
        assert row.evaluate('e=>Boolean(e.closest(".problem-page-sidebar"))')
        open_row()
        expect(popup).to_be_visible()
        expect(popup.locator('h2')).to_contain_text('Who solved it?' if lang=='en' else 'Хэн бодсон бэ?')
        expect(popup.locator('.problem-solver-handle')).to_have_text('@fixture_solver')
        expect(popup.locator('.problem-solver-profile')).to_have_attribute('href','#profile/fixture_solver')
        expect(popup).not_to_contain_text('private@invalid.test')
        expect(popup.locator('.problem-solvers-close-icon')).to_be_focused()
        page.keyboard.press('Shift+Tab')
        expect(popup.locator('.problem-solvers-close')).to_be_focused()
        page.keyboard.press('Tab')
        expect(popup.locator('.problem-solvers-close-icon')).to_be_focused()
        assert popup.evaluate("e=>{const r=e.getBoundingClientRect();return r.left>=0&&r.top>=0&&r.right<=innerWidth&&r.bottom<=innerHeight;}")
        assert page.evaluate('getComputedStyle(document.documentElement).overflowY==="hidden"')
        page.keyboard.press('Escape')
        expect(row).to_be_focused()
        expect(popup).not_to_be_visible()
        assert page.evaluate('!document.documentElement.classList.contains("has-problem-solvers-modal")')
        close_drawer()
        page.locator("#detail .problem-more > summary").click()
        trigger.click()
        expect(popup).to_be_visible()
        page.mouse.click(1,1)
        expect(trigger).to_be_focused()
        expect(popup).not_to_be_visible()

        if width in (1440,390):
            page.evaluate("window.solverMode='many'")
            close_drawer()
            page.locator('#site-refresh').click()
            expect(count).to_have_text('65')
            open_row()
            expect(popup.locator('.problem-solver-profile')).to_have_count(50)
            scroll=popup.locator('.problem-solvers-scroll')
            assert scroll.evaluate('e=>e.scrollHeight>e.clientHeight')
            popup.locator('.problem-solvers-more').click()
            expect(popup.locator('.problem-solver-profile')).to_have_count(65)
            assert page.evaluate("solverCalls.at(-1).p_offset===50&&solverCalls.at(-1).p_problem_id==='task-1'")
            expect(popup.locator('.problem-solvers-close-icon')).to_be_in_viewport(ratio=1)
            expect(popup.locator('.problem-solvers-close')).to_be_in_viewport(ratio=1)
            assert scroll.evaluate('e=>e.scrollWidth<=e.clientWidth')
            popup.locator('.problem-solvers-close').click()
            expect(row).to_be_focused()

            page.evaluate("window.solverMode='denied'")
            close_drawer()
            page.locator('#site-refresh').click()
            expect(count).to_have_text('—')
            open_row()
            expect(popup.locator('.problem-solvers-state')).to_have_attribute('data-state','error')
            expect(popup.locator('.problem-solver-profile')).to_have_count(0)
            expect(popup).not_to_contain_text('email@invalid.test')
            page.evaluate("window.solverMode='one'")
            popup.locator('.problem-solvers-retry').click()
            expect(popup.locator('.problem-solver-profile')).to_have_count(1)
            popup.locator('.problem-solver-profile').first.click()
            expect(popup).not_to_be_visible()
            page.wait_for_function("window.solverProfiles?.includes('fixture_solver')&&location.hash.startsWith('#profile/')")

        page.evaluate("window.solverMode='loading';location.hash='#problem/task-1'")
        if width not in (1440,390):
            close_drawer()
            page.locator('#site-refresh').click()
        open_row()
        expect(popup).to_be_visible()
        expect(popup.locator('.problem-solvers-state')).to_have_attribute('data-state','loading')
        page.evaluate("location.hash='#problem/task-2'")
        expect(popup).not_to_be_visible()
        expect(count).to_have_text('0')
        open_row()
        expect(popup.locator('.problem-solvers-state')).to_have_attribute('data-state','ready')
        expect(popup.locator('.problem-solver-profile')).to_have_count(0)
        expect(popup.locator('h2 .problem-solvers-count')).to_have_text('0')
        popup.locator('.problem-solvers-close-icon').click()
        expect(row).to_be_focused()
        assert not errors,errors
        print(f'PASS {width}×{height} {theme} {lang}: shared solver dialog, focus, zero/permission/stale-route behavior',flush=True)
        page.close()
    browser.close()
