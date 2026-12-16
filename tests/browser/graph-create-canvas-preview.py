"""Graph Studio's create dialog matches its actual canvas across screen sizes."""
import math
import os
import runpy
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

fixture = runpy.run_path(str(Path(__file__).with_name("graph-mobile-workspace.py")))
scenarios = [
    (320,568,"mn","dark",True),
    (390,844,"en","light",True),
    (425,915,"mn","dark",True),   # Android-size portrait (expanded optional name)
    (568,320,"en","dark",True),
    (955,2048,"mn","light",True), # portrait viewport as wide as the user screenshot
    (1363,936,"mn","light",False),
    (1440,900,"en","dark",False),
]
heights = (10,30,100,500,1000)
screens = os.getenv("GRAPH_SCREENSHOTS")


with fixture["serve"]() as base, sync_playwright() as p:
    chromium = p.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"),args=["--no-sandbox","--disable-dev-shm-usage"])
    for width,height,language,theme,touch in scenarios:
        context=fixture["new_context"](chromium,width,height,language,theme,touch)
        page=context.new_page()
        page.set_default_timeout(5000)
        errors=[]
        page.on("pageerror",lambda error: errors.append(str(error)))
        page.goto(base+"/graph-studio.html")
        page.locator("#gs-new-graph").click()
        dlg=page.locator("#gs-template-dialog")
        expect(dlg).to_be_visible()
        fixture["inside"](dlg,width,height)
        expect(dlg.locator("#gs-template-grid button")).to_have_count(7)
        dlg.locator(".gs-new-document-name summary").click()
        dlg.locator("#gs-new-name").fill("UI preview fixture")
        fixture["inside"](dlg.locator("#gs-template-apply"),width,height)
        fixture["inside"](dlg.locator("#gs-template-close"),width,height)
        assert dlg.locator(".gs-template-body").evaluate("el => el.scrollWidth <= el.clientWidth")
        field=dlg.locator("#gs-new-height")
        stage=dlg.locator("#gs-template-preview")
        canvas=stage.locator("svg")
        labels=[None,
                "Жинтэй чиглэлтэй граф" if language=="mn" else "Directed weighted graph",
                "Үйлдлийн бүдүүвч" if language=="mn" else "Flowchart"]
        for label in labels:
            if label:
                dlg.locator("#gs-template-grid button").filter(has_text=label).click()
            for units in heights:
                field.fill(str(units))
                expect(canvas).to_have_attribute("data-canvas-height",str(units))
                dimensions=canvas.get_attribute("viewBox").split()
                assert math.isclose(float(dimensions[2])/float(dimensions[3]),100/units,rel_tol=1e-5)
                b=canvas.bounding_box()
                assert b and b["width"]>0 and b["height"]>0, b
                assert math.isclose(b["width"]/b["height"],100/units,rel_tol=.012), (width,label,units,b)
                stagebox=stage.bounding_box()
                assert stagebox["width"]>=b["width"] and stagebox["height"]>=b["height"]
                if screens and ((width in (390,1363) and units in (30,100,500)) or (width in (568,955) and label == labels[-1] and units==30)):
                    stage.scroll_into_view_if_needed()
                    page.screenshot(path=f"{screens}/{width}x{height}-{language}-{theme}-{labels.index(label)}-{units}.png")
        field.fill("9")
        expect(canvas).to_have_count(0)
        dlg.locator("#gs-template-apply").click()
        expect(dlg).to_be_visible()
        field.fill("30")
        dlg.locator("#gs-template-apply").click()
        expect(dlg).to_be_hidden()
        expect(page.locator("#gs-tabs [aria-selected=true]")).to_contain_text("UI preview fixture")
        page.locator("#gs-tab-new").click()
        dlg.locator("#gs-template-close").click()
        expect(dlg).to_be_hidden()
        expect(page.locator("#gs-tabs [aria-selected=true]")).to_contain_text("UI preview fixture")
        assert not errors, errors
        print(f"PASS {width}×{height} {language}/{theme}: 3 templates × 5 actual ratios, input and actions",flush=True)
        context.close()
    chromium.close()
