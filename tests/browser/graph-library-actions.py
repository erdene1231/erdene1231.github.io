"""Graph library keyboard, confirmation and saved-copy regression. No external API access."""
import os
from pathlib import Path
import runpy

from playwright.sync_api import expect, sync_playwright


workspace = runpy.run_path(str(Path(__file__).with_name("graph-mobile-workspace.py")))
inside = workspace["inside"]

OWNER = """
const docs=Array.from({length:10},(_,i)=>({
 id:crypto.randomUUID(), name:['Alpha','Beta','Alpha · Copy','Alpha · Хуулбар'][i]||'Graph '+i,
 revision:1,document:{type:'diagram',kind:'graph',nodes:[{id:'0',label:String(i),x:40,y:50}],edges:[],edgeStyles:[]}
}));
const test=window.fixture={docs,writes:[],refresh:0,session:{user:{id:'fixture'}}};
export function createClient(){
 return {auth:{getSession:async()=>({data:{session:test.session}}),
  onAuthStateChange:cb=>{test.signOut=()=>{test.session=null;cb('SIGNED_OUT',null);};}},
  async rpc(key,p){
   if(key==='list_my_studio_graphs'){test.refresh++;return {data:structuredClone(docs)};}
   if(key==='get_my_studio_graph'){
    if(p.p_id===null){
     if(test.blockProbe)await new Promise(resolve=>test.release=resolve);
     return {data:{graphWriterProtocol:152}};
    }
    return {data:structuredClone(docs.find(d=>d.id===p.p_id))};
   }
   test.writes.push(p);
   if(key==='rename_my_studio_graph'){
    const row=docs.find(d=>d.id===p.p_id);
    if(row.revision!==p.p_revision)return {error:{code:'40001'}};
    row.revision++;row.name=p.p_name;return {data:structuredClone(row)};
   }
   if(key==='save_my_studio_graph'&&p.p_id===null&&p.p_revision===0&&p.p_document.__erdeneGraphWriter===152){
    if(test.collision)return {error:{code:'23505',message:'GRAPH_NAME_TAKEN'}};
    if(test.wrongId)return {data:{...docs[0],name:p.p_name}};
    const document=structuredClone(p.p_document);delete document.__erdeneGraphWriter;
    const copy={id:crypto.randomUUID(),name:p.p_name,revision:1,document};
    docs.unshift(copy);return {data:structuredClone(copy)};
   }
   throw Error('Unexpected fixture operation '+key);
  }
 };
}
"""


def check(context, base, width, height, lang):
    context.route("**/config.js?*", lambda r: r.fulfill(content_type="application/javascript",
        body="window.THINK_CP_CONFIG={supabaseUrl:'https://test.invalid',supabaseKey:'fixture'}"))
    context.route("https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm",
                  lambda r: r.fulfill(content_type="application/javascript", body=OWNER))
    page = context.new_page()
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.set_default_timeout(6000)
    page.goto(base + "/graph-studio.html")
    rows = page.locator(".gs-library-entry")
    expect(rows).to_have_count(10)
    search = page.locator("#gs-library-search")
    if not search.is_visible():
        page.locator("#gs-library-filter summary").click()
    refresh = page.locator("#gs-library-refresh")
    expect(refresh).to_have_accessible_name("Refresh graphs" if lang == "en" else "Графын жагсаалт шинэчлэх")
    for control in (refresh, page.locator("#gs-open-graph"), page.locator("#gs-rename-graph"), page.locator("#gs-save-new-graph")):
        expect(control.locator("svg")).to_have_count(1)
    expect(page.locator("#gs-save-new-graph")).to_be_disabled()
    before = page.evaluate("fixture.refresh")
    refresh.click()
    page.wait_for_function("n=>fixture.refresh>n", arg=before)

    # Open near the bottom of the scrollport. A menu click never opens the canvas.
    trigger = rows.last.locator("summary")
    trigger.evaluate("el=>el.scrollIntoView({block:'end'})")
    trigger.press("ArrowUp")
    menu = rows.last.locator(".gs-library-card-actions")
    buttons = menu.locator("button")
    expect(buttons.last).to_be_focused()
    inside(menu, width, height)
    assert menu.bounding_box()["y"] < trigger.bounding_box()["y"]
    page.keyboard.press("ArrowDown")
    expect(buttons.first).to_be_focused()
    page.keyboard.press("End")
    expect(buttons.last).to_be_focused()
    page.keyboard.press("Home")
    page.keyboard.press("Tab")
    expect(buttons.nth(1)).to_be_focused()
    page.keyboard.press("Escape")
    expect(trigger).to_be_focused()
    trigger.click()
    expect(menu).to_be_visible()
    page.locator("#gs-library-title").click()
    expect(menu).to_be_hidden()
    expect(page.locator("#gs-library")).to_be_visible()

    # Dirty editor state must survive both operations.
    rows.first.locator("summary").click()
    rows.first.locator('[data-library-action="copy"]').click()
    expected_copy = "Alpha · Copy 2" if lang == "en" else "Alpha · Хуулбар 2"
    expect(page.locator("#gs-rename-name")).to_have_value(expected_copy)
    page.locator("#gs-rename-cancel").click()
    page.locator("#gs-library-selected-title button").click()
    expect(page.locator(".gs-document:visible .gs-canvas")).to_be_visible()
    page.locator("#gs-library-toggle").click()
    title = page.locator("#gs-graph-name")
    title.fill("Unsaved title")
    tabs = page.locator("#gs-tabs [role=tab]").count()
    expect(page.locator("#gs-save-new-graph")).to_be_enabled()
    dialog = page.locator("#gs-rename-dialog")
    field = page.locator("#gs-rename-name")
    submit = page.locator("#gs-rename-submit")
    cancel = page.locator("#gs-rename-cancel")
    trigger = rows.first.locator("summary")
    trigger.press("Enter")
    rows.first.locator('[data-library-action="pencil"]').click()
    expect(field).to_be_focused()
    expect(field).to_have_value("Alpha")
    assert field.evaluate("el=>el.selectionStart===0&&el.selectionEnd===el.value.length")
    expect(page.locator("#gs-rename-target")).to_contain_text(page.evaluate("fixture.docs[0].id"))
    for value in (" Alpha ", "  ", " bETA "):
        field.fill(value)
        expect(submit).to_be_disabled()
        field.press("Enter")
    expect(field).to_have_attribute("aria-invalid", "true")
    assert page.evaluate("fixture.writes.length") == 0
    field.fill(" Alpha saved ")
    field.press("Enter")
    expect(dialog).to_be_hidden()
    expect(trigger).to_be_focused()
    expect(title).to_have_value("Unsaved title")
    assert page.evaluate("fixture.docs[0].name==='Alpha saved' && !('p_document' in fixture.writes[0])")
    search.fill("saved")
    expect(rows).to_have_count(1)

    def duplicate():
        trigger.click()
        rows.first.locator('[data-library-action="copy"]').click()
        expect(page.locator(".gs-library-copy-preview")).to_be_visible()
        expect(field).to_be_focused()
        inside(dialog, width, height)
        assert inside(cancel, width, height)["height"] == inside(submit, width, height)["height"]
        assert dialog.evaluate("el=>el.scrollWidth<=el.clientWidth+1")
    duplicate()
    page.keyboard.press("Escape")
    expect(trigger).to_be_focused()
    duplicate()
    field.fill("alpha saved")
    expect(submit).to_be_disabled()
    field.fill("Cloned")
    page.evaluate("fixture.docs[0].revision++")
    submit.click()
    expect(submit).to_be_enabled()
    expect(field).to_have_value("Cloned")
    assert page.evaluate("fixture.writes.length") == 1
    page.locator("#gs-rename-close").click()
    duplicate()
    field.fill("Cloned")
    page.evaluate("fixture.collision=true")
    submit.click()
    expect(field).to_have_attribute("aria-invalid", "true")
    expect(field).to_have_value("Cloned")
    expect(submit).to_be_disabled()
    page.evaluate("fixture.collision=false; fixture.wrongId=true")
    field.fill("Another")
    submit.click()
    expect(submit).to_be_enabled()
    expect(field).to_have_value("Another")
    expect(page.locator("#gs-rename-feedback")).not_to_be_empty()
    assert page.evaluate("fixture.docs.length") == 10
    page.evaluate("fixture.wrongId=false")
    field.fill(" Independent ")
    submit.evaluate("el=>{el.click();el.form.requestSubmit()}")
    expect(dialog).to_be_hidden()
    link = page.locator('[data-library-action="open-copy"]')
    expect(link).to_be_focused()
    expect(rows).to_have_count(1)
    expect(search).to_have_value("saved")
    expect(title).to_have_value("Unsaved title")
    assert page.locator("#gs-tabs [role=tab]").count() == tabs
    assert page.evaluate("""fixture.writes.length===4 && fixture.docs.length===11 &&
        fixture.docs[0].id!==fixture.docs[1].id && fixture.docs[0].name==='Independent' &&
        fixture.docs[1].name==='Alpha saved' &&
        JSON.stringify(fixture.docs[0].document)===JSON.stringify(fixture.docs[1].document)""")
    link.click()
    expect(page.locator("#gs-tabs [aria-selected=true]")).to_contain_text("Independent")
    page.locator("#gs-library-toggle").click()
    duplicate()
    page.evaluate("fixture.blockProbe=true")
    submit.click()
    page.wait_for_function("typeof fixture.release==='function'")
    expect(submit).to_be_disabled()
    expect(cancel).to_be_disabled()
    page.evaluate("fixture.signOut();fixture.release()")
    expect(dialog).to_be_hidden()
    expect(rows).to_have_count(0)
    assert page.evaluate("fixture.writes.length") == 4
    assert not errors, errors


if __name__ == "__main__":
    with workspace["serve"]() as base, sync_playwright() as p:
        browser = p.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"),
                                    args=["--disable-dev-shm-usage", "--disable-gpu"])
        for width, height, lang, theme in [(1363, 936, "mn", "light"), (390, 844, "en", "dark"),
                                            (320, 568, "mn", "dark"), (768, 1024, "en", "light")]:
            with workspace["new_context"](browser, width, height, lang, theme, width < 800) as context:
                check(context, base, width, height, lang)
                print("Graph library actions passed", width, height, lang, theme, flush=True)
        browser.close()
