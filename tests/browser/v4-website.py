"""Exercise V4 account, community, and home on the actual site with local fixtures."""
import json
import os
from pathlib import Path
import runpy

from playwright.sync_api import expect, sync_playwright
from design_golden import serve


ROOT = Path(__file__).resolve().parents[2]
BASELINE = os.getenv('V4_BASELINE')
FIXTURE = runpy.run_path(str(Path(__file__).with_name('design-routes.py')))
SDK = FIXTURE['SDK'].replace('if(name===\'is_admin\')return {data:true};', """
   if(name==='is_admin'||name==='is_platform_owner')return {data:true};
   if(name==='owner_list_users'){
     const {p_query,p_offset}=args, users=window.ownerRows.filter(p=>p.username.includes(p_query));
     return {data:{users:users.slice(p_offset,p_offset+50),offset:p_offset,total:users.length}};
   }
   if(name==='get_leaderboard'){
     const q=args.p_search.toLowerCase(), rows=window.socialRows.filter(p =>
       [p.username,p.full_name,p.school].some(value=>value.toLowerCase().includes(q)));
     return {data:rows.slice(args.p_offset,args.p_offset+50).map(p=>({...p,total_count:rows.length}))};
   }
   if(name==='get_friends')return {data:window.friendRows.filter(p=>p.relationship===args.p_kind)};
   if(name==='get_following')return {data:window.followRows.map(p=>({...p,total_count:window.followRows.length}))};
   if(name==='follow_action'){window.followRows=window.followRows.filter(p=>p.user_id!==args.p_user_id);return {data:null};}
   if(name==='friend_action'){window.friendRows=window.friendRows.filter(p=>p.user_id!==args.p_user_id);return {data:null};}
   if(name==='get_friend_status')return {data:'outgoing'};
   if(name==='get_public_progress'&&window.publicProgress)return {data:window.publicProgress};
   if(name==='is_following')return {data:false};
 """).replace('onAuthStateChange(){}', 'onAuthStateChange(){},resetPasswordForEmail:async()=>({data:null})')


def run(browser, origin, checkout, width, height, theme):
    page = browser.new_page(viewport={'width': width, 'height': height}, color_scheme=theme)
    def route(request):
        url = request.request.url
        if '@supabase/supabase-js' in url:
            request.fulfill(content_type='text/javascript', body=SDK)
        elif url.startswith(origin):
            request.continue_()
        else:
            request.abort()
    page.route('**/*', route)
    data = json.loads(FIXTURE['fixture_payload'](checkout))
    data['member'].update(full_name='An international contestant with a considerably long display name',
                          school='International Programming Academy')
    peers = [
        {**data['member'], 'user_id': f'00000000-0000-4000-8000-{i+20:012d}',
         'username': f'contestant_{i}', 'rank': 1 if i < 2 else 3,
         'solved_count': 23 if i < 2 else 7}
        for i in range(3)
    ]
    owners = [
        {**data['member'], 'is_owner': True, 'is_admin': True},
        {**peers[0], 'is_owner': False, 'is_admin': True},
        {**peers[1], 'is_owner': False, 'is_admin': False}
    ]
    friends = [{**peers[0], 'relationship': 'incoming', 'total_count': 1},
               {**peers[1], 'relationship': 'outgoing', 'total_count': 1},
               {**peers[2], 'relationship': 'friend', 'total_count': 1}]
    seed = dict(designFixture=data, socialRows=peers, ownerRows=owners, friendRows=friends, followRows=peers)
    page.add_init_script('Object.assign(window,' + json.dumps(seed) + ');' +
                         f"localStorage.setItem('erdene-club:theme','{theme}');")

    def shot(name, selector):
        surface = page.locator(selector)
        expect(surface).to_be_visible()
        if not BASELINE:
            assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
            assert surface.evaluate('el => el.scrollWidth <= el.clientWidth + 1')
        if out := os.getenv('SHOT_DIR'):
            page.screenshot(path=Path(out) / f'{name}-{width}-{theme}.png',
                            full_page=not selector.startswith(('#public-profile', '#recovery')))

    page.goto(origin + '/#home')
    expect(page.locator('#home-continue-list .home-empty')).to_be_visible()
    shot('11-home', '.home-intro')
    if not BASELINE:
        expect(page.locator('.home-actions .primary')).to_have_css(
            'background-color', 'rgb(171, 241, 200)' if theme == 'dark' else 'rgb(36, 87, 144)')
        expect(page.locator('.home-cms-actions a')).to_have_attribute('href', 'https://judge.erdeneclub.com/')
        if width > 850:
            assert page.locator('.home-lead').bounding_box()['height'] == page.locator('.home-continue').bounding_box()['height']
    page.evaluate("location.hash='#admin-users'")
    expect(page.locator('.owner-user-row')).to_have_count(3)
    shot('06-directory', '.owner-directory')
    page.evaluate("location.hash='#following'")
    expect(page.locator('#following-list .person')).to_have_count(3)
    shot('07-following', '#following-panel')
    if not BASELINE:
        unfollow = page.locator('#following-list .friend-actions button').first
        if width <= 760:
            person = page.locator('#following-list .person').first.bounding_box()
            action = unfollow.bounding_box()
            assert action['y'] >= person['y'] + person['height']
            assert abs(action['x'] - person['x']) <= 1
            assert abs(action['width'] - person['width']) <= 1
        unfollow.click()
        expect(page.locator('#following-list .person')).to_have_count(2)
        expect(page.locator('#following-count')).to_contain_text('2')
    page.evaluate("location.hash='#friends'")
    page.locator('#friend-kind').select_option('incoming')
    expect(page.locator('#friends-list .friend-actions button')).to_have_count(2)
    shot('08-incoming', '#friends-panel')
    if not BASELINE:
        page.locator('#friends-list .friend-actions .primary').click()
        expect(page.locator('#friends-list .person')).to_have_count(0)
        expect(page.locator('#friends-count')).to_contain_text('0')
        for option in ('outgoing', 'friend'):
            page.locator('#friend-kind').select_option(option)
            expect(page.locator('#friends-list .friend-actions button')).to_have_count(1)
    page.evaluate("location.hash='#community'")
    expect(page.locator('#leaderboard-list .person')).to_have_count(3)
    shot('10-rank', '#leaderboard-panel')
    if not BASELINE:
        expect(page.locator('#leaderboard-tab')).to_have_css('background-color', 'rgba(0, 0, 0, 0)')
        expect(page.locator('#leaderboard-tab')).to_have_css(
            'border-bottom-color', 'rgb(171, 241, 200)' if theme == 'dark' else 'rgb(36, 87, 144)')
        expect(page.locator('.community-rank')).to_have_text(['#1', '#1', '#3'])
        page.locator('#people-search').fill('contestant_1')
        expect(page.locator('#leaderboard-list .person')).to_have_count(1)
        page.locator('#people-clear').click()
        expect(page.locator('#leaderboard-list .person')).to_have_count(3)
    page.locator('#leaderboard-list .person').first.click()
    profile_action = page.locator('#profile .profile-page-head button').last
    profile_action.click()
    expect(page.locator('#public-profile-name')).to_have_text(data['member']['full_name'])
    shot('09-profile', '#public-profile')
    if not BASELINE:
        expect(page.locator('#public-profile .profile-stats dd')).to_have_count(4)
        page.evaluate('window.publicProgress=designFixture.catalog.problems.map(p=>({problem_id:p.id,status:"solved"}))')
        page.locator('#refresh-public-profile').click()
        expect(page.locator('#public-profile-name')).to_have_text(data['member']['full_name'])
        expect(page.locator('#public-profile .profile-stats dd').nth(2)).to_have_text('100%')
        page.evaluate('window.publicProgress=[]')
        page.locator('#refresh-public-profile').click()
        expect(page.locator('#public-profile .profile-stats dd').nth(2)).to_have_text('0%')
    page.keyboard.press('Escape')
    if not BASELINE:
        expect(profile_action).to_be_focused()
    page.evaluate("document.querySelector('#forgot-password').click()")
    page.locator('#recovery-email').fill('a.long.recovery.address.for.a.synthetic.account@example.invalid')
    page.locator('#send-recovery-link').click()
    expect(page.locator('#recovery-link-panel')).to_be_visible()
    shot('12-reset', '#recovery')
    if not BASELINE:
        dialog = page.locator('#recovery')
        assert dialog.bounding_box()['height'] < height - 12
        assert dialog.evaluate("""el => {
            const message = el.querySelector('#recovery-message');
            const before = el.offsetHeight;
            const text = message.textContent;
            message.textContent = '';
            const after = el.offsetHeight;
            message.textContent = text;
            return after < before;
        }""")
        expect(page.locator('#resend-recovery-link')).to_be_disabled()
        expect(page.locator('#recovery-cooldown')).to_be_visible()
        page.add_init_script("""window.designGuest=true;localStorage.setItem('think-cp:v2:guest',
            JSON.stringify({progress:{'task-1':{status:'trying',notes:''}}}));""")
        page.goto(origin + '/?fixture=continuing#home')
        expect(page.locator('#home-continue-list .home-recent')).to_contain_text('Breadth First Search')
    page.close()
    print(f'V4 website: {width}px {theme}', flush=True)


if __name__ == '__main__':
    checkout = Path(BASELINE or ROOT)
    with sync_playwright() as playwright, serve(checkout) as origin:
        browser = playwright.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'), args=['--no-sandbox'])
        for width, height in [(1440, 900), (390, 844)]:
            for theme in ['light', 'dark']:
                run(browser, origin, checkout, width, height, theme)
        if not BASELINE:
            for theme in ['light', 'dark']:
                run(browser, origin, checkout, 320, 568, theme)
        browser.close()
