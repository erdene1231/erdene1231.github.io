"""Real Chromium regression for standalone and tutorial-popup Graph Studio.

Run from any directory: CHROMIUM_PATH=/path/to/chromium python3 tests/browser/graph-mobile-workspace.py
The saved-graph RPC fixture stays in the browser; no live auth or data is used.
"""
from contextlib import contextmanager
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import os
from threading import Thread

from playwright.sync_api import sync_playwright, expect


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


@contextmanager
def serve():
    root = Path(__file__).resolve().parents[2]
    with ThreadingHTTPServer(("127.0.0.1", 0), partial(QuietHandler, directory=str(root))) as server:
        thread = Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            yield f"http://127.0.0.1:{server.server_port}"
        finally:
            server.shutdown()


def new_context(browser, width, height, language="en", theme="dark", touch=True):
    context = browser.new_context(viewport={"width": width, "height": height}, has_touch=touch, is_mobile=touch)
    context.add_init_script(f"""Object.assign(localStorage, {{
        'erdene-club:theme': '{theme}', 'erdene:site-language': '{language}'
    }});""")
    context.route("https://**/*", lambda route: route.abort())
    return context


def inside(locator, width, height):
    box = locator.bounding_box()
    assert box and box["x"] >= -1 and box["y"] >= -1, box
    assert box["x"] + box["width"] <= width + 1 and box["y"] + box["height"] <= height + 1, box
    return box


def exercise_workspace(page, width, height, popup=False):
    studio = page.locator(".gs-lesson-dialog .gs-workspace" if popup else ".gs-document:visible .gs-workspace")
    menu = studio.locator(".gs-view-menu > summary")
    stage = studio.locator(".gs-canvas")
    inside(stage, width, height)
    assert inside(stage, width, height)["height"] >= (85 if height < 400 else 170)
    inside(menu, width, height)
    inspector = studio.locator(".gs-inspector-toggle")
    props = studio.locator(".gs-inspector")
    expect(props).to_be_hidden()
    menu.tap()
    inside(studio.locator(".gs-view-menu-controls"), width, height)
    grid = studio.locator("[data-view-icon=grid]")
    old_grid = grid.get_attribute("aria-pressed")
    grid.tap()
    expect(grid).to_have_attribute("aria-pressed", "false" if old_grid == "true" else "true")
    zoom = studio.locator(".gs-view-menu-controls > button").nth(2)
    before = studio.locator(".gs-world").get_attribute("transform")
    zoom.tap()
    assert studio.locator(".gs-world").get_attribute("transform") != before
    inspector.tap()
    expect(props).to_be_visible()
    inside(props, width, height)
    layers = props.locator(".gs-mobile-layers")
    layers.tap()
    expect(props.locator(".gs-layers")).to_have_attribute("open", "")
    inspector.tap()
    expect(props).to_be_hidden()
    before_nodes = studio.locator(".gs-node").count()
    studio.locator("[data-mode-tool=node]").tap()
    point = stage.evaluate("""canvas => {
      const view=canvas.getBoundingClientRect(), board=canvas.querySelector('.gs-coordinate-box').getBoundingClientRect();
      const box={left:Math.max(view.left,board.left),right:Math.min(view.right,board.right),
        top:Math.max(view.top,board.top),bottom:Math.min(view.bottom,board.bottom)};
      for(const ty of [.60,.76,.38,.23])for(const tx of [.77,.23,.4,.60]){
        const x=box.left+(box.right-box.left)*tx,y=box.top+(box.bottom-box.top)*ty;
        const hit=document.elementFromPoint(x,y);
        if(hit&&canvas.contains(hit)&&!hit.closest('.gs-figure,.gs-canvas-height-grip,[data-node],[data-edge],[data-edge-label]'))return {x,y};
      }
      return {view:view.toJSON(),board:board.toJSON()};
    }""")
    assert "x" in point, point
    page.touchscreen.tap(point["x"],point["y"])
    expect(studio.locator(".gs-node")).to_have_count(before_nodes + 1)
    if height >= 400:
        pinch(page, stage)
    assert page.evaluate("document.documentElement.scrollWidth") <= width


def pinch(page, stage):
    box = stage.bounding_box()
    session = page.context.new_cdp_session(page)
    x, y = box["x"] + box["width"] * .5, box["y"] + box["height"] * .52
    world = stage.locator(".gs-world")
    before = world.get_attribute("transform")
    try:
        for event, distance in [("touchStart", 31), ("touchMove", 58), ("touchEnd", 0)]:
            points = [] if not distance else [
                {"x": x - distance, "y": y, "id": 1}, {"x": x + distance, "y": y, "id": 2},
            ]
            session.send("Input.dispatchTouchEvent", {"type": event, "touchPoints": points})
        assert world.get_attribute("transform") != before
    finally:
        session.detach()


def standalone(page, base, width, height):
    page.goto(base + "/graph-studio.html?studio=graph")
    expect(page.locator(".gs-document:visible .gs-canvas")).to_be_visible(timeout=12000)
    page.locator("#gs-file-menu summary").tap()
    inside(page.locator(".gs-file-actions"), width, height)
    page.locator("#gs-file-menu summary").tap()
    exercise_workspace(page, width, height)
    page.locator("#gs-tab-new").tap()
    dialog = page.locator("#gs-template-dialog")
    expect(dialog).to_be_visible()
    inside(dialog, width, height)
    expect(dialog.locator('#gs-template-grid > button')).to_have_count(7)
    page.locator(".gs-new-document-name > summary").tap()
    page.locator("#gs-new-name").fill("Canceled drawing")
    page.locator("#gs-template-close").tap()
    expect(page.locator("#gs-tabs [role=tab]")).to_have_count(1)
    page.locator("#gs-tab-new").tap()
    page.locator(".gs-new-document-name > summary").tap()
    expect(page.locator("#gs-new-name")).to_have_value("")
    page.locator("#gs-new-name").fill("Named drawing")
    page.locator("#gs-new-height").fill("30")
    page.locator("#gs-template-apply").tap()
    expect(dialog).to_be_hidden()
    expect(page.locator("#gs-tabs [role=tab]")).to_have_count(2)
    expect(page.locator("#gs-tabs [aria-selected=true]")).to_contain_text("Named drawing")


def tutorial_popup(page, base, width, height):
    page.goto(base + "/graph-studio.html")
    expect(page.locator("#gs-library")).to_be_visible()
    # Exercise the same exported entry point called by the Tutorial Studio.
    page.evaluate("""async () => {
      const {openTutorialGraph,sampleGraph}=await import('/graph-studio.js?v=194');
      openTutorialGraph(sampleGraph(), result => {
        window.savedGraph=result;return true;
      }, document.querySelector('#gs-new-graph'));
    }""")
    exercise_workspace(page, width, height, popup=True)
    page.locator(".gs-lesson-dialog .gs-lesson-actions button.gs-primary").tap()
    expect(page.locator(".gs-lesson-dialog")).to_have_count(0)
    assert page.evaluate("window.savedGraph.nodes.length") == 6


FIXTURE = """
const ids=['082e8b71-7769-4097-97f0-2d46f418b6f9','320e0d91-dbaf-446c-9cd8-27e3dcde89f6'];
export function createClient() {
  const records=ids.map((id,i)=>({id,name:i?'Alpha graph':'Zeta graph',revision:1,updated_at:i?'2026-01-01T00:00:00Z':'2026-02-01T00:00:00Z'}));
  const auth={onAuthStateChange(callback){window.fixtureSignOut=()=>callback('SIGNED_OUT',null);},
    async getSession(){return {data:{session:{user:{id:ids[0]}}}}}};
  const doc={type:'diagram',kind:'graph',nodes:[{id:'0',label:'0',x:40,y:50}],edges:[]};
  return {auth, async rpc(key,p) {
    if(key==='list_my_studio_graphs')return {data:records};
    if(key==='get_my_studio_graph'){const row=records.find(row=>row.id===p.p_id);return {data:{...row,document:doc}};}
    return {error:{message:'Fixture must never receive a write: '+key}};
  }};
}
"""


def library(context, base, width, height):
    context.route("**/config.js?*", lambda r: r.fulfill(
        content_type="application/javascript", body="window.THINK_CP_CONFIG={supabaseUrl:'https://test.invalid',supabaseKey:'fixture'}"))
    context.route("https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm", lambda r: r.fulfill(
        content_type="application/javascript", body=FIXTURE))
    page = context.new_page()
    page.goto(base + "/graph-studio.html")
    cards = page.locator(".gs-library-entry")
    expect(cards).to_have_count(2)
    expect(cards.first.locator('#gs-library-selection')).to_be_visible()
    expect(page.locator('#gs-library-count')).to_have_text("2 graphs")
    assert cards.first.locator("strong").inner_text() == "Zeta graph"
    search=page.locator("#gs-library-search")
    expect(search).to_be_hidden()
    page.locator("#gs-library-filter > summary").tap()
    inside(search,width,height)
    search.fill("ALPHA")
    expect(cards).to_have_count(1)
    expect(cards.first.locator("strong")).to_have_text("Alpha graph")
    search.fill("no results")
    expect(cards).to_have_count(0)
    expect(page.locator("#gs-library-results")).not_to_be_empty()
    search.fill("")
    page.locator("#gs-library-order").select_option("name")
    assert cards.first.locator("strong").inner_text() == "Alpha graph"
    card_menu=cards.first.locator("summary")
    card_menu.tap()
    expect(cards.first.locator(".gs-library-card-actions button")).to_have_count(4)
    cards.first.locator(".gs-library-card-actions button").nth(1).tap()
    expect(page.locator("#gs-rename-dialog")).to_be_visible()
    expect(page.locator("#gs-rename-name")).to_have_value("Alpha graph")
    page.locator("#gs-rename-cancel").tap()
    expect(card_menu).to_be_focused()
    card_menu.tap()
    with page.expect_download() as event:
        cards.first.locator(".gs-library-card-actions button").last.tap()
    assert event.value.suggested_filename == "Alpha graph.json"
    card_menu.tap()
    cards.first.locator(".gs-library-card-actions button").nth(2).tap()
    expect(page.locator(".gs-document:visible .gs-canvas")).to_be_visible()
    expect(page.locator("#gs-tabs [aria-selected=true]")).to_contain_text("Alpha graph")
    page.locator("#gs-library-toggle").tap()
    cards.first.locator(".gs-library-card").tap()
    expect(cards.first.locator(".gs-library-card")).to_have_attribute("aria-pressed", "true")
    expect(cards.first.locator("time")).to_have_attribute("datetime", "2026-01-01T00:00:00Z")
    page.locator("#gs-open-graph").tap()
    expect(page.locator("#gs-tabs [aria-selected=true]")).to_contain_text("Online")
    assert page.evaluate("document.documentElement.scrollWidth") <= width
    page.evaluate("window.fixtureSignOut()")
    expect(page.locator("#gs-account-controls")).to_be_hidden()
    expect(page.locator("#gs-tabs [role=tab]").filter(has_text="Alpha graph")).to_have_count(0)
    expect(cards).to_have_count(0)


def main():
    with serve() as base, sync_playwright() as p:
        browser = p.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"), args=["--no-sandbox", "--disable-dev-shm-usage", "--disable-gpu", "--disable-software-rasterizer", "--renderer-process-limit=1", "--no-zygote"])
        for (width,height), (lang,theme) in [((320,568),("mn","dark")),((390,640),("en","light")),
            ((430,820),("en","dark")),((568,320),("en","dark")),((768,430),("mn","light"))]:
            context = new_context(browser, width, height, lang, theme)
            standalone(context.new_page(), base, width, height)
            tutorial_popup(context.new_page(), base, width, height)
            context.close()
            print(f"Standalone + popup pass ({width}x{height} {lang} {theme})", flush=True)
        with new_context(browser, 320, 568) as context:
            library(context, base, 320, 568)
            print("Saved library fixture actions pass (320x568)", flush=True)
        with new_context(browser, 1440, 900, touch=False) as context:
            page = context.new_page()
            page.goto(base+"/graph-studio.html?studio=graph")
            expect(page.locator(".gs-document:visible [data-view-icon=grid]")).to_be_visible()
            expect(page.locator(".gs-document:visible .gs-view-menu")).to_be_hidden()
            print("Desktop retains existing canvas controls", flush=True)
        browser.close()


if __name__ == "__main__":
    main()
