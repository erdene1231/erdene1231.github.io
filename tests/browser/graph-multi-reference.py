"""Live Graph Studio selection and SVG-check evidence at matching CSS pixels."""
import json, os, runpy
from pathlib import Path
from PIL import Image, ImageChops
from playwright.sync_api import expect, sync_playwright

fixture = runpy.run_path(str(Path(__file__).with_name("graph-mobile-workspace.py")))
kit_path = os.environ.get("GRAPH_SVG_KIT")
evidence = Path(os.environ["GRAPH_SVG_OUTPUT"]) if "GRAPH_SVG_OUTPUT" in os.environ else None
key = "erdene.graph-studio.v2"
doc = {
    "type":"diagram","kind":"graph","artboard":{"width":800,"height":480,"heightUnits":74},
    "nodes":[
        {"id":"A","label":"A","x":12,"y":29.4,"stroke":"#2563a6","fill":"#dcfce7","labelSize":18},
        {"id":"B","label":"B","x":39,"y":13.8,"stroke":"#2563a6","fill":"#dcfce7","labelSize":18},
        {"id":"C","label":"C","x":39,"y":47},
        {"id":"D","label":"D","x":68,"y":13.8},
        {"id":"E","label":"E","x":68,"y":47},
        {"id":"F","label":"F","x":89,"y":29.4}
    ],
    "edges":[["A","B"],["A","C"],["B","D"],["B","E"],["C","E"],["D","F"],["E","F"]],
    "edgeStyles":[{"label":str(v),"direction":"forward"} for v in [3,7,2,6,1,4,3]],
}

def open_and_select(browser, origin, width=1363, height=936, lang="mn", theme="light"):
    ctx=fixture["new_context"](browser,width,height,lang,theme,width<700)
    ctx.add_init_script("localStorage.setItem("+json.dumps(key)+","+json.dumps(json.dumps(doc))+");")
    page=ctx.new_page();page.set_default_timeout(7000);page.goto(origin+"/graph-studio.html?studio=graph")
    work=page.locator(".gs-document:visible .gs-workspace")
    canvas=work.locator(".gs-canvas")
    expect(canvas.locator('[data-node="A"]')).to_be_visible()
    canvas.locator('[data-node="A"]').click()
    canvas.locator('[data-node="B"]').click(modifiers=["Shift"])
    props=work.locator(".gs-properties-window")
    if width<700 and not props.is_visible(): work.locator(".gs-inspector-toggle").click()
    expect(props.locator(".gs-selection")).to_contain_text("Ижил" if lang=="mn" else "shared")
    return ctx,page,work,props

def anchors(page,props,target):
    selectors={"inspector":".gs-properties-window","selection":".gs-ins-header>select","value":"[data-vertex-field=label] .gs-typography-text", "x":".gs-coordinates output:nth-child(1)", "y":".gs-coordinates label:nth-child(2) output"}
    selectors["x"]=".gs-coordinates label:nth-child(1) output"
    report={}
    for key, want in target["anchors"].items():
        loc=page.locator(".gs-document:visible .gs-workspace "+selectors[key])
        box=loc.first.bounding_box()
        actual=list(box.values()) if box is not None else None
        report[key]={"expected":want,"actual":actual,"delta":[round(a-b,2) for a,b in zip(actual,want)] if actual else None}
    return report

def shot(browser,page,props):
    kit=Path(kit_path);target=json.loads((kit/"targets.json").read_text())["multi"]
    evidence.mkdir(parents=True,exist_ok=True)
    actual=page.screenshot(path=evidence/"actual.png",animations="disabled",full_page=False,scale="css")
    svg=browser.new_page(viewport=dict(zip(("width","height"),target["viewport"])),device_scale_factor=1)
    svg.route("**/*",lambda r:r.continue_() if r.request.url.startswith("file:") else r.abort())
    svg.goto((kit/"multi.svg").as_uri());svg.evaluate("document.fonts.ready")
    svg.screenshot(path=evidence/"svg.png",animations="disabled",full_page=False,scale="css");svg.close()
    x,y,w,h=target["area"];crop=(x,y,x+w,y+h)
    a=Image.open(evidence/"actual.png").convert("RGB").crop(crop);a.save(evidence/"region.png")
    b=Image.open(evidence/"svg.png").convert("RGB").crop(crop);b.save(evidence/"reference.png")
    diff=ImageChops.difference(a,b);diff.save(evidence/"diff.png")
    change=[max(rgb) for rgb in diff.getdata()]
    metrics={"area":target["area"],"anchors":anchors(page,props,target),"pixels":len(change),
             "changed":sum(x>0 for x in change),"strong":sum(x>16 for x in change)}
    (evidence/"report.json").write_text(json.dumps(metrics,indent=2))
    print(json.dumps(metrics),flush=True)

with fixture["serve"]() as origin,sync_playwright() as w:
    browser=w.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"),args=["--no-sandbox"])
    for width,height,locale,theme in [(1363,936,"mn","light"),(390,844,"en","dark")]:
        ctx,page,work,props=open_and_select(browser,origin,width,height,locale,theme)
        expect(props).to_have_attribute("data-multi-vertices","")
        labels=props.locator('[data-vertex-field=label] .gs-typography-text')
        expect(labels).to_have_count(2)
        label=labels.first
        expect(label).to_have_value('A')
        expect(labels.last).to_have_value('B')
        expect(props.locator('[data-vertex-size=label]')).to_have_value('18')
        expect(props.locator('[data-vertex-size=annotation]')).to_be_visible()
        if os.getenv('GRAPH_VERTEX_SHOTS'):
            props.screenshot(path=Path(os.environ['GRAPH_VERTEX_SHOTS'])/f'vertices-{width}.png')
        assert page.evaluate("document.documentElement.scrollWidth===innerWidth")
        if evidence and kit_path and width==1363:
            shot(browser,page,props)
        docNow=lambda:page.evaluate("(key)=>JSON.parse(localStorage.getItem(key))",key)
        assert [n["label"] for n in docNow()["nodes"]][:3]==["A","B","C"]
        label.fill(' B ')
        expect(label).to_have_attribute('aria-invalid','true')
        expect(props.locator('[role=alert]').first).to_be_visible()
        label.press('Tab')
        assert [n['label'] for n in docNow()['nodes']][:3]==['A','B','C']
        label.fill("Edited");label.press("Tab")
        assert [n["label"] for n in docNow()["nodes"]][:3]==["Edited","B","C"]
        if width<700: props.get_by_role("button",name="Close Properties",exact=True).click()
        work.locator(".gs-undo").click() if work.locator(".gs-undo").count() else work.get_by_role("button",name="Буцаах" if locale=="mn" else "Undo",exact=True).first.click()
        assert [n["label"] for n in docNow()["nodes"]][:3]==["A","B","C"]
        work.locator('.gs-canvas [data-node="A"]').click()
        work.locator('.gs-canvas [data-node="B"]').click(modifiers=["Shift"])
        if width<700 and not props.is_visible(): work.locator(".gs-inspector-toggle").click()
        expect(props.locator("[data-vertex-paint=fill]")).to_be_checked()
        props.locator("[data-vertex-paint=fill]").uncheck()
        assert [n.get("fill") for n in docNow()["nodes"]][:3]==["none","none",None]
        props.locator("[data-vertex-paint=fill]").check()
        assert [n.get("fill") for n in docNow()["nodes"]][:3]==["#dcfce7","#dcfce7",None]
        print(f"PASS {width}px {locale}/{theme}: per-vertex label and duplicate prevention, undo, fill, preservation",flush=True)
        ctx.close()
    browser.close()
