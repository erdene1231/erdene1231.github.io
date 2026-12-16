"""Flow selections keep their text heading and real grouping action."""
import json
import os
from pathlib import Path
import runpy

from playwright.sync_api import expect, sync_playwright

fixture = runpy.run_path(str(Path(__file__).with_name("graph-mobile-workspace.py")))
doc = {
    "type": "diagram", "kind": "graph", "nodes": [], "edges": [], "shapesOnly": True,
    "artboard": {"width": 800, "height": 480, "heightUnits": 60},
    "shapes": [
        {"type": "rect", "x": 8+21*i, "y": 22, "w": 14, "h": 12, "text": f"Step {i+1}"}
        for i in range(4)
    ],
}

with fixture["serve"]() as base, sync_playwright() as w:
    browser = w.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH"), args=["--no-sandbox"])
    ctx = fixture["new_context"](browser, 1363, 936, "en", "light", False)
    ctx.add_init_script("localStorage.setItem('erdene.graph-studio.v2',"+json.dumps(json.dumps(doc))+");")
    page = ctx.new_page()
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.goto(base+"/graph-studio.html?studio=graph")
    work = page.locator(".gs-document:visible .gs-workspace")
    work.get_by_role("button", name="Multi-select", exact=True).click()
    for i in range(4):
        work.locator(f'input[data-selection-key="s{i}"]').check()
    props = work.locator(".gs-properties-window")
    expect(props.locator(".gs-typography > summary")).to_have_text("Shape texts")
    expect(props.locator(".gs-typography-row:visible")).to_have_count(3)
    props.get_by_role("button", name="Show remaining texts").click()
    expect(props.locator(".gs-typography-row:visible")).to_have_count(4)
    action = props.locator(".gs-flow-group-button")
    expect(action).to_have_text("Group")
    action.click()
    saved = page.evaluate("JSON.parse(localStorage.getItem('erdene.graph-studio.v2'))")
    group = saved["groups"][0]
    assert len(group if isinstance(group, list) else group["members"]) == 4, saved
    assert not errors, errors
    print("PASS live Graph Studio flow selection: heading, remaining text fields and grouping")
    ctx.close()
    browser.close()
