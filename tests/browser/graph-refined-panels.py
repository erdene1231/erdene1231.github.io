"""Smoke the refined Graph Studio panels with isolated local drawing data."""
import json
import os
import runpy
from pathlib import Path
from playwright.sync_api import expect, sync_playwright

fixture=runpy.run_path(str(Path(__file__).with_name("graph-mobile-workspace.py")))
doc={"type":"diagram","kind":"graph","nodes":[{"id":"a","label":"A","x":10,"y":10},{"id":"b","label":"B","x":46,"y":14}],
     "edges":[["a","b"]],"edgeStyles":[{"label":"3"}],"artboard":{"width":400,"height":400,"heightUnits":100},
     "shapes":[{"type":"table","x":13,"y":20,"w":71,"h":43,"rows":[list("01234567"),list("62517483")],"merges":[],
                "cellColors":{"1,3":"#b8e7de"}},
               {"type":"text","x":15,"y":72,"text":"Unique text"},
               {"type":"rect","x":22,"y":76,"w":18,"h":12,"text":"Unique rectangle"},
               {"type":"bar","x":48,"y":71,"w":43,"h":26,"series":[{"color":"#2563a6","label":"A","value":4},{"color":"#77bb88","label":"B","value":7}]}]}
def inside_scroll(el,pane):
    e,p=el.bounding_box(),pane.bounding_box()
    return e and p and e['y']+e['height']<=p['y']+p['height']+1 and e['y']>=p['y']

with fixture['serve']() as base,sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"),args=["--no-sandbox","--disable-dev-shm-usage"])
    for width,height,language,theme in [(390,844,"mn","light"),(390,844,"en","dark"),(1363,936,"mn","light"),(1363,936,"en","dark")]:
        phone=width<700
        context=fixture['new_context'](browser,width,height,language,theme,phone)
        context.add_init_script("localStorage.setItem('erdene.graph-studio.v2',"+json.dumps(json.dumps(doc))+");")
        page=context.new_page();page.set_default_timeout(5500);errors=[]
        page.on("pageerror",lambda e:errors.append(str(e)))
        page.goto(base+"/graph-studio.html?studio=graph")
        workspace=page.locator(".gs-document:visible .gs-workspace")
        pane=workspace.locator(".gs-properties-window")
        picker=pane.locator(".gs-ins-header select").first
        toggle=workspace.locator(".gs-inspector-toggle")
        if phone:
            expect(pane).to_be_hidden()
            toggle.click()
            expect(workspace.locator(".gs-layers-window")).to_be_hidden()
            workspace.locator(".gs-mobile-layers").click()
            expect(workspace.locator(".gs-layers-window")).to_be_visible()
            workspace.locator(".gs-mobile-layers").click()
            expect(workspace.locator(".gs-layers-window")).to_be_hidden()
            toggle.click()
        canvas=workspace.locator(".gs-canvas")
        cell=lambda selector:canvas.locator(f'[data-cell="{selector}"]')
        cell("1,3").click()
        if phone and not pane.is_visible():toggle.click()
        field=pane.locator("input[data-field=value]")
        expect(field).to_have_value("1")
        assert inside_scroll(field,pane),"D2 value should be visible without scrolling"
        saved=lambda:page.evaluate("JSON.parse(localStorage.getItem('erdene.graph-studio.v2'))")
        if phone:pane.locator(".gs-mobile-close-properties").click()
        cell("1,1").click()
        cell("1,3").click(modifiers=["Shift"])
        if phone and not pane.is_visible():toggle.click()
        expect(pane.locator("[data-table-selection]")).to_have_text("B2 : D2")
        expect(field).to_have_count(0)
        code=pane.locator("[data-table-color-code]")
        expect(code).to_have_attribute("placeholder","Холимог" if language=="mn" else "Mixed")
        assert saved()["shapes"][0]["cellColors"]=={"1,3":"#b8e7de"}
        code.fill("#255fa6");code.press("Enter")
        assert saved()["shapes"][0]["cellColors"]=={f"1,{i}":"#255fa6" for i in range(1,4)}
        expect(pane.locator("[data-table-color-code]")).to_have_value("#255fa6")
        def select_object(key):
            if phone:
                expect(picker).to_be_hidden()
                pane.locator(".gs-mobile-picker").click()
                expect(picker).to_be_visible()
            picker.select_option(key)
            if phone:expect(picker).to_be_hidden()
        for pick,expected in [("s1","Unique text"),("s2","Unique rectangle")]:
            select_object(pick)
            edits=pane.locator("input[data-typography-text]")
            expect(edits).to_have_count(1)
            expect(edits).to_have_value(expected)
            edits.fill(expected+" edited");edits.press('Tab')
            assert saved()["shapes"][int(pick[1])]["text"]==expected+" edited"
        select_object("s3")
        data=pane.locator(".gs-data-editor")
        expect(data.locator(".gs-series-row")).to_have_count(2)
        assert data.bounding_box()["y"]<pane.locator(".gs-typography").bounding_box()["y"]
        menu=data.locator(".gs-series-more").first
        menu.locator("summary").click()
        expect(menu.locator(".gs-series-display input")).to_be_visible()
        menu.locator(".gs-series-display input").fill("4 points");menu.locator(".gs-series-display input").press("Tab")
        assert saved()["shapes"][3]["series"][0]["valueText"]=="4 points"
        assert saved()["shapes"][3]["series"][0]["value"]==4
        select_object("n0")
        topology=pane.locator("[data-graph-topology]")
        expect(topology.locator("summary .gs-property-count")).to_have_text("2 · 1")
        expect(topology.locator("textarea").first).to_be_hidden()
        topology.locator("summary").click()
        expect(topology.locator("[data-topology-list=edges]")).to_have_value("1 2 3")
        if phone and pane.is_visible():pane.locator(".gs-mobile-close-properties").click()
        workspace.locator(".gs-insert-launch").click()
        gallery=workspace.locator(".gs-insert-dialog")
        expect(gallery.locator("[data-insert-category]")).to_have_count(8)
        gallery.locator("[data-insert-category=charts]").click()
        charts=gallery.locator(".gs-insert-card svg")
        expect(charts).to_have_count(2)
        assert min(chart.bounding_box()["height"] for chart in charts.all())>=60
        assert abs(gallery.locator(".gs-insert-footer > button").first.bounding_box()["height"]-gallery.locator(".gs-insert-footer > button").last.bounding_box()["height"])<=1
        gallery.press("Escape")
        expect(gallery).to_be_hidden()
        assert not errors,errors
        print(f"PASS {width}×{height} {language}/{theme}: table/range edits, layers, text, charts and gallery",flush=True)
        context.close()
    browser.close()
