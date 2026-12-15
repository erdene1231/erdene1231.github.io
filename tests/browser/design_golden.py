#!/usr/bin/env python3
"""Compare actual Problems UI pixels for two local Erdene Club checkouts.

Usage: CHROMIUM_PATH=/tmp/gs-chromium python3 tests/browser/design_golden.py BASE CANDIDATE
Optional: --out /tmp/compare-output. Uses only browser-local fixture data.
"""
import argparse
import functools
import http.server
import json
import os
import threading
from contextlib import contextmanager
from pathlib import Path

from PIL import Image, ImageChops
from playwright.sync_api import sync_playwright, expect

SOURCES = ["Codeforces", "CSES", "AtCoder"]
TAGS = [["graphs", "bfs"], ["binary search"], ["implementation", "simulation"]]
VIEWS = [(1440, 960), (834, 1000), (390, 844)]
FIXTURE_SDK = """export const createClient=()=>({
 auth:{getSession:async()=>({data:{session:null}}),onAuthStateChange(){}},
 rpc:async name=>({data:name==='get_catalog'?window.fixtureCatalog:name==='is_admin'?false:[]})
});"""

class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass

@contextmanager
def serve(root):
    server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet,directory=str(root)))
    thread = threading.Thread(target=server.serve_forever,daemon=True)
    thread.start()
    try:
        yield f"http://127.0.0.1:{server.server_port}"
    finally:
        server.shutdown()
        server.server_close()
        thread.join()

def fixture(root):
    seed = json.loads((root/"problems.json").read_text())["problems"][0]
    titles = ["Breadth First Search", "Apartments", "Candies and Boxes", "Sparse Network",
              "Interval Queries", "Colorful Grid", "A Longer Problem Title To Test Wrapping",
              "Tree Paths", "Bridge Inspection"]
    rows = [{**seed, "id": f"task-{i+1}", "number": i+1, "title": title,
             "source": SOURCES[i%3], "tags": TAGS[i%3], "rating": 800+i*100,
             "ratingKind":"estimated", "ref": f"Ref {i+1}",
             "url": f"https://example.org/{i+1}"}
            for i,title in enumerate(titles)]
    return {"problems":rows, "knownIds":[p["id"] for p in rows]}

def render(browser, origin, data, theme, size, output, lang, all_views=False):
    width,height=size
    ctx = browser.new_context(viewport={"width":width,"height":height},
        device_scale_factor=1, color_scheme=theme, reduced_motion="reduce", locale="en-US")
    page=ctx.new_page()
    errors=[]
    page.on("pageerror",lambda e: errors.append(str(e)))
    def route(r):
        url=r.request.url
        if "@supabase/supabase-js" in url:
            r.fulfill(content_type="text/javascript",body=FIXTURE_SDK)
        elif url.startswith(origin+"/"):
            r.continue_()
        else:
            r.abort()
    page.route("**/*", route)
    page.add_init_script("window.fixtureCatalog = "+json.dumps(data,ensure_ascii=False)+";")
    try:
        page.goto(origin+"/#library",wait_until="domcontentloaded",timeout=12000)
        expect(page.locator("body")).to_have_attribute("data-site-page","library")
        expect(page.locator("#problems .problem")).to_have_count(len(data["problems"]))
        expect(page.locator("html")).to_have_attribute("data-theme",theme)
        expect(page.locator("#catalog-sync-status")).to_be_hidden()
        if lang != "mn":
            mobile_menu = page.locator("#site-navigation #site-language").count() > 0
            if mobile_menu:
                page.locator("#site-menu > summary").click()
            page.locator("#site-language").select_option(lang)
            if mobile_menu:
                page.locator("#site-menu > summary").click()
            expect(page.locator("html")).to_have_attribute("lang",lang)
        page.mouse.move(1,1)
        def capture(state):
            page.evaluate("""async()=>{
                document.activeElement?.blur();
                window.scrollTo({top:0,behavior:'instant'});
                await document.fonts.ready;
                await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
            }""")
            page.screenshot(path=str(output/f"{width}-{theme}-{lang}-{state}.png"),
                            animations="disabled",caret="hide",full_page=state!="popover")
        capture("default")
        page.locator("#catalog-filter-panel").evaluate("el=>el.open=true")
        capture("expanded")
        page.locator("#source .facet-trigger").evaluate("el=>el.click()")
        expect(page.locator("#source .facet-body")).to_be_visible()
        # Don't blur the open trigger: changing focus can dismiss this native popup.
        page.mouse.move(1,1)
        page.evaluate("()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))")
        page.screenshot(path=str(output/f"{width}-{theme}-{lang}-popover.png"),
                        animations="disabled",caret="hide")
        if all_views:
            page.keyboard.press("Escape")
            page.locator("#catalog-filter-panel").evaluate("el=>el.open=false")
            for density in ("comfortable","compact","minimalist"):
                page.locator("#problem-density").select_option(density)
                capture(density)
        assert not errors, errors
    finally:
        ctx.close()

def run():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("baseline",type=Path)
    parser.add_argument("candidate",type=Path)
    parser.add_argument("--out",type=Path,default=Path("/tmp/design-golden-output"))
    parser.add_argument("--lang",choices=("mn","en","both"),default="mn")
    parser.add_argument("--all-views", action="store_true", help="Also compare all three Problems density modes")
    args=parser.parse_args()
    langs=["mn","en"] if args.lang=="both" else [args.lang]
    aout=args.out/"baseline"; bout=args.out/"candidate"; dout=args.out/"diff"
    for folder in (aout,bout,dout):folder.mkdir(parents=True,exist_ok=True)
    a=args.baseline.resolve();b=args.candidate.resolve();data=fixture(a)
    with sync_playwright() as playwright, serve(a) as ua, serve(b) as ub:
        executable=os.environ.get("CHROMIUM_PATH","/tmp/gs-chromium")
        browser=playwright.chromium.launch(executable_path=executable,args=["--no-sandbox"])
        for size in VIEWS:
            for theme in ["light","dark"]:
                for lang in langs:
                    render(browser,ua,data,theme,size,aout,lang,args.all_views)
                    render(browser,ub,data,theme,size,bout,lang,args.all_views)
        browser.close()
    mismatches=[];total=0
    for size in VIEWS:
        for theme in ["light","dark"]:
            for lang in langs:
                for state in (("default","expanded","popover","comfortable","compact","minimalist") if args.all_views else ("default","expanded","popover")):
                    total+=1;name=f"{size[0]}-{theme}-{lang}-{state}.png"
                    with Image.open(aout/name) as apng, Image.open(bout/name) as bpng:
                        i,j=apng.convert("RGB"),bpng.convert("RGB")
                        if i.size!=j.size:
                            mismatches.append((name,f"size {i.size} vs {j.size}"))
                            continue
                        diff=ImageChops.difference(i,j)
                        bounds=diff.getbbox()
                        if bounds:
                            count=sum(pix != (0,0,0) for pix in diff.getdata())
                            mismatches.append((name,f"{count} changed pixels in {bounds}"))
                            diff.save(dout/name)
    for filename,why in mismatches:print("DIFF",filename,why)
    print(f"{total-len(mismatches)}/{total} exact pixel matches. Output: {args.out}")
    return 1 if mismatches else 0

if __name__=="__main__":
    raise SystemExit(run())
