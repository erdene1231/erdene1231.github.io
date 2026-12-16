#!/usr/bin/env python3
"""Exercise the real #admin route with local-only roles and synthetic course data."""
import argparse
import base64
import gzip
import json
import os
from pathlib import Path
import runpy
from urllib.parse import urljoin

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[2]
routes = runpy.run_path(str(Path(__file__).with_name("design-routes.py")))
SIZES = [(1919, 877), (1440, 900), (768, 1024), (390, 844), (320, 568)]
PROBLEMS = "/?studio=problem#admin-section"
TUTORIALS = "index.html?studio=tutorial#admin-tutorials"
COURSE, ROADMAP = "olympiad-100-v1", "advanced-ioi-v1"
PRIVATE = {COURSE: "#plan", ROADMAP: "#plan/advanced"}
BASIC = {PROBLEMS, TUTORIALS, "#learning-admin"}
CARD_LABELS = {
    PROBLEMS: ("code-2", "Бодлого удирдах", "Manage problems"),
    TUTORIALS: ("book-open-text", "Tutorial Studio", "Tutorial Studio"),
    "#plan": ("calendar-days", "100 хоногийн төлөвлөгөө", "100-day plan"),
    "#plan/advanced": ("route", "Advanced / IOI roadmap", "Advanced / IOI roadmap"),
    "#learning-admin": ("clipboard-check", "Контентын чанар ба импорт", "Content quality and imports"),
    "#admin-users": ("users", "Хэрэглэгчийн мэдээлэл", "User details"),
}
CARDS = "#admin .admin-hub-card:visible"

# Reuse the route suite's SDK. The two Auth checks and the two asset rows are
# independent, just as they are for the app. No role or DOM state is forced.
SDK = routes["SDK"].replace("export const createClient=", "const fixtureClient=") + """
export function createClient(){
 const db=fixtureClient(), {role,assets,reads}=window.hub;
 const baseRpc=db.rpc, baseFrom=db.from;
 db.auth.onAuthStateChange=fn=>{window.hub.notify=fn};
 db.rpc=async (name,args)=>{
   if(name==='is_admin'){window.hub.checked=true;return {data:['admin','owner'].includes(role)};}
   if(name==='is_platform_owner'){window.hub.checkedOwner=true;return {data:role==='owner'};}
   if(name==='owner_list_users')return {data:{offset:0,total:0,users:[]}};
   if(name==='get_admin_catalog')return {data:catalog.problems};
   return baseRpc(name,args);
 };
 db.from=table=>table!=='private_course_assets'?baseFrom(table):{
   select(){return this},eq(column,id){this.id=id;return this},
   async maybeSingle(){reads.push(this.id);return {data:assets[this.id]||null}}
 };
 return db;
}
"""


def packed(data):
    return {"gzip_base64": base64.b64encode(gzip.compress(json.dumps(data).encode())).decode()}


ASSETS = {
    COURSE: packed(dict(id=COURSE, version=2, days=[
        dict(day=i, phase=(i - 1) // 10 + 1, phaseName="Fixture", title=f"Day {i}",
             required=[], challenge=[], tutorials=[], checklist=["Practice"]) for i in range(1, 101)
    ])),
    ROADMAP: packed(dict(id=ROADMAP, version=1, intro=["Эхлэл", "Intro"],
                         instructions=["Дасгал", "Practice"], debrief=["Дүгнэлт", "Review"],
                         tracks=[dict(id="fixture", title=["Сэдэв", "Topic"], goal=["Зорилго", "Goal"],
                                      checkpoint=["Шалгах", "Check"], prerequisites=[], lessons=[], practice=[])]))
}


def open_hub(browser, root, origin, role, assets=(), theme="light", lang="mn"):
    context = browser.new_context(color_scheme=theme, reduced_motion="reduce")
    errors = []
    context.on("page", lambda p: p.on("pageerror", lambda e: errors.append(str(e))))

    def intercept(route):
        url = route.request.url
        if "@supabase/supabase-js" in url:
            route.fulfill(content_type="text/javascript", body=SDK)
        elif url.startswith(origin + "/") and route.request.method == "GET":
            route.continue_()
        else:
            route.abort()

    fixture = dict(role=role, assets={key: ASSETS[key] for key in assets}, reads=[])
    context.route("**/*", intercept)
    context.add_init_script(f"""
      if(location.origin==='{origin}'){{
        window.designFixture={routes['fixture_payload'](root)};
        window.hub={json.dumps(fixture)};
        window.designGuest=hub.role==='guest';
        localStorage.setItem('erdene:site-language','{lang}');
        localStorage.setItem('erdene-club:theme','{theme}');
        window.addEventListener('erdene-admin',e=>hub.admin=e.detail);
      }}
    """)
    page = context.new_page()
    page.goto(origin + "/#admin", wait_until="domcontentloaded")
    page.wait_for_function("typeof hub.notify==='function' && (designGuest || (hub.checked && hub.checkedOwner))")
    admin = role in ("admin", "owner")
    expected = BASIC.copy() if admin else set()
    if admin:
        page.wait_for_function("hub.admin===true && hub.reads.length>=2")
        expected.update(PRIVATE[k] for k in assets)
        if role == "owner":
            expected.add("#admin-users")
        expect(page.locator("#admin")).to_be_visible()
        expect(page.locator("#route-message")).to_be_hidden()
    else:
        expect(page.locator("#admin")).to_be_hidden()
        expect(page.locator("#admin-nav")).to_have_attribute("hidden", "")
        expect(page.locator("#route-message")).to_be_visible()
    expect(page.locator(CARDS)).to_have_count(len(expected))
    links = page.locator(CARDS).evaluate_all("xs=>xs.map(x=>x.getAttribute('href'))")
    assert set(links) == expected, (role, assets, links)
    assert set(page.evaluate("hub.reads")) == (set(PRIVATE) if admin else set())
    assert not errors, errors
    return page, errors


def check_roles(browser, origin):
    for role, assets in (("guest", ()), ("member", ()), ("admin", ()), ("owner", ()),
                         ("admin", (COURSE,)), ("admin", (ROADMAP,)), ("admin", (COURSE, ROADMAP))):
        page, errors = open_hub(browser, ROOT, origin, role, assets)
        if role == "admin":
            page.goto(origin + "/#admin-users")
            expect(page.locator(".owner-directory")).to_be_hidden()
        assert not errors, errors
        page.context.close()
        print(role, assets, "PASS", flush=True)


# Check each rendered box against its own card. A long page may scroll vertically.
LAYOUT = """cards=>{
 const violations=[];
 if(document.documentElement.scrollWidth>innerWidth+1)violations.push('page overflow');
 for(const a of cards){
   const r=a.getBoundingClientRect(), key=a.getAttribute('href');
   if(r.left<0 || r.right>innerWidth+1 || a.scrollWidth>a.clientWidth+1 || a.scrollHeight>a.clientHeight+1)
     violations.push(key+' card overflow');
   const bounds=[];
   for(const selector of ['.public-admin-icon','.admin-hub-chevron','h3','p']){
     const el=a.querySelector(selector);
     if(!el){violations.push(key+' missing '+selector);continue;}
     const b=el.getBoundingClientRect();
     if(!b.width || !b.height || b.left<r.left-1 || b.right>r.right+1 || b.top<r.top-1 || b.bottom>r.bottom+1 ||
        el.scrollHeight>el.clientHeight+1 || el.scrollWidth>el.clientWidth+1 || getComputedStyle(el).visibility!=='visible')
       violations.push(key+' clipped '+selector);
     if(el.matches('svg') ? !el.childElementCount || el.getAttribute('aria-hidden')!=='true' : !el.innerText.trim())
       violations.push(key+' empty or non-decorative '+selector);
     for(const prev of bounds)if(Math.min(prev.right,b.right)-Math.max(prev.left,b.left)>1 &&
        Math.min(prev.bottom,b.bottom)-Math.max(prev.top,b.top)>1)violations.push(key+' overlap '+selector);
     bounds.push(b);
   }
 }
 return violations;
}"""


def exercise(page, origin):
    cards = page.locator(CARDS)
    first = cards.first
    resting = first.evaluate("el=>getComputedStyle(el).borderColor")
    first.hover()
    expect(first).not_to_have_css("border-color", resting)
    page.mouse.move(0, 0)
    first.focus()
    for i in range(1, len(CARD_LABELS)):
        page.keyboard.press("Tab")
        expect(cards.nth(i)).to_be_focused()
        expect(cards.nth(i)).not_to_have_css("outline-style", "none")
    for href in (PROBLEMS, TUTORIALS):
        link = page.locator(f'#admin a[href="{href}"]')
        with page.expect_popup() as opened:
            link.press("Enter")
        popup = opened.value
        expect(popup).to_have_url(urljoin(origin + "/", href))
        assert popup.evaluate("window.opener===null")
        popup.wait_for_load_state("load")
        popup.close()
        expect(page).to_have_url(origin + "/#admin")
    for href, selector in (("#plan", ".plan-day"), ("#plan/advanced", ".advanced-roadmap"),
                           ("#learning-admin", "#learning-admin"), ("#admin-users", ".owner-directory")):
        page.locator(f'#admin a[href="{href}"]').press("Enter")
        expect(page).to_have_url(origin + "/" + href)
        expect(page.locator(selector).first).to_be_visible()
        page.go_back()
        expect(cards).to_have_count(6)
    page.evaluate("hub.notify('SIGNED_OUT',null)")
    expect(page.locator("#admin")).to_be_hidden()
    expect(page.locator("#private-course-nav")).to_have_attribute("hidden", "")
    expect(page.locator("#private-roadmap-nav")).to_have_attribute("hidden", "")
    expect(page.locator("#admin-users-link")).to_have_attribute("hidden", "")


def capture(browser, root, origin, out, baseline=False):
    for theme in ("light", "dark"):
        for lang in ("mn", "en"):
            p, errors = open_hub(browser, root, origin, "owner", PRIVATE, theme, lang)
            expect(p.locator("html")).to_have_attribute("data-theme", theme)
            expect(p.locator("#public-admin-title")).to_have_text("Administration" if lang == "en" else "Админ удирдлага")
            cards = p.locator(CARDS)
            if not baseline:
                intro = "Choose an area to manage." if lang == "en" else "Удирдах хэсгээ сонгоно уу."
                expect(p.locator("#public-admin-intro")).to_have_text(intro)
                expect(cards.locator('p')).to_have_count(6)
                assert cards.locator('p').evaluate_all(
                    "(ps,lang)=>ps.every(p=>p.innerText===p.getAttribute('data-admin-'+lang))", lang)
            for link in cards.all():
                href = link.get_attribute("href")
                studio = href in (PROBLEMS, TUTORIALS)
                assert link.get_attribute("target") == ("_blank" if studio else None)
                if not baseline:
                    symbol, mn, en = CARD_LABELS[href]
                    expect(link.locator("h3")).to_have_text(en if lang == "en" else mn)
                    expect(link.locator(".public-admin-icon")).to_have_attribute("data-icon", symbol)
                    icon = "arrow-up-right" if studio else "chevron-right"
                    expect(link.locator(".admin-hub-chevron")).to_have_attribute("data-icon", icon)
                if studio:
                    assert "noopener" in link.get_attribute("rel").split()
            for width, height in SIZES:
                p.set_viewport_size({"width": width, "height": height})
                p.evaluate("""async()=>{await document.fonts.ready;window.scrollTo(0,0);
                  await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))}""")
                if not baseline:
                    columns = cards.evaluate_all("xs=>new Set(xs.map(el=>el.offsetLeft)).size")
                    assert columns == (1 if width <= 680 else 2 if width <= 1100 else 3), (width, columns)
                    problems = cards.evaluate_all(LAYOUT)
                    assert not problems, (theme, lang, width, problems)
                if out:
                    prefix = "before" if baseline else "after"
                    p.screenshot(path=out / f"{prefix}-{width}x{height}-{theme}-{lang}.png", full_page=True,
                                 animations="disabled", caret="hide")
            if not baseline and theme == "light" and lang == "mn":
                exercise(p, origin)
            assert not errors, errors
            p.context.close()
            print(root.name, theme, lang, "PASS", flush=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--baseline", type=Path, help="Optional separate checkout for before images")
    parser.add_argument("--out", type=Path, help="Optional private screenshot directory")
    args = parser.parse_args()
    if args.out:
        args.out.mkdir(parents=True, exist_ok=True)
    expect.set_options(timeout=15000)
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH", "/usr/bin/chromium"),
                                     args=["--no-sandbox", "--disable-dev-shm-usage"])
        if args.baseline:
            base = args.baseline.resolve()
            with routes["golden"].serve(base) as origin:
                capture(browser, base, origin, args.out, baseline=True)
        with routes["golden"].serve(ROOT) as origin:
            check_roles(browser, origin)
            capture(browser, ROOT, origin, args.out)
        browser.close()
