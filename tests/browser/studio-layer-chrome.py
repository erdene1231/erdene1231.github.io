"""Check reference layout and that layer shortcuts don't replace existing controls."""
import os
import threading
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from playwright.sync_api import expect, sync_playwright

root = Path(__file__).resolve().parents[2]
server = ThreadingHTTPServer(('127.0.0.1', 0), partial(SimpleHTTPRequestHandler, directory=str(root)))
threading.Thread(target=server.serve_forever, daemon=True).start()
base = f'http://127.0.0.1:{server.server_port}/graph-studio.html'
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH', '/usr/bin/chromium'), args=['--no-sandbox'])
    page = b.new_page(viewport={'width': 1435, 'height': 704})
    page.route('https://**/*', lambda r: r.abort())
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(base)
    expect(page.locator('.gs-inspector')).to_have_attribute('data-layer-dock', 'right')
    assert page.locator('.gs-properties-window').bounding_box()['x'] < page.locator('.gs-layers-window').bounding_box()['x']
    assert page.locator('.gs-drawing').bounding_box()['width'] >= 0.63 * 1435
    layers = page.locator('.gs-layers-window')
    properties = page.locator('.gs-properties-window')
    inner = layers.locator(':scope > .gs-layers')
    def flat_pane():
        theme_color = properties.evaluate("e=>getComputedStyle(e).backgroundColor")
        expect(layers).to_have_css('background-color',theme_color)
        expect(layers).to_have_css('padding-inline-start','0px')
        expect(inner).to_have_css('background-color','rgba(0, 0, 0, 0)')
        expect(inner).to_have_css('border-top-width','0px')
        expect(inner).to_have_css('border-radius','0px')
        a, b = layers.bounding_box(), inner.bounding_box()
        assert abs(a['x'] - b['x']) < 1 and abs(a['width'] - b['width']) <= 16,(a,b)
    for mode in ['light','dark']:
        page.evaluate('(mode)=>document.documentElement.dataset.theme=mode',mode)
        flat_pane()
    tools = page.locator('.gs-layer-tools')
    for action in ['new','all','group','clear']:
        expect(tools.locator(f'[data-layer-action="{action}"]')).to_be_visible()
    row = page.locator('.gs-layer-row').first
    row.locator('.gs-layer-select').click()
    def selected_style(selected):
        return selected.evaluate("""e=>{
            const style=getComputedStyle(e),title=getComputedStyle(e.querySelector('.gs-layer-select')),
                  icon=getComputedStyle(e.querySelector('[data-row-action]'));
            return style.boxShadow.includes('inset') && style.backgroundColor!=='rgba(0, 0, 0, 0)' &&
                   Number(title.fontWeight)>=700 && title.color!==icon.color;
        }""")
    for mode in ['light','dark']:
        page.evaluate('(mode)=>document.documentElement.dataset.theme=mode',mode)
        assert selected_style(row)

    for action in ['hide','lock','delete']:
        expect(page.locator(f'.gs-layer-settings [data-layer-action="{action}"]')).to_be_visible()
    row.locator('[data-row-action="lock"]').click()
    expect(row.locator('[data-row-action="lock"]')).to_have_attribute('aria-pressed','true')
    expect(row.locator('[data-row-action="delete"]')).to_be_disabled()
    row.locator('[data-row-action="lock"]').click()
    row.locator('[data-row-action="visibility"]').click()
    expect(row.locator('[data-row-action="visibility"]')).to_have_attribute('aria-pressed','true')
    expect(page.locator('.gs-canvas [data-node]')).to_have_count(0)
    row.locator('[data-row-action="visibility"]').click()
    expect(page.locator('.gs-canvas [data-node]').first).to_be_visible()
    tools.locator('[data-layer-action="new"]').click()
    active=layers.locator('.gs-layer-row:has(.gs-layer-select:is([aria-current=true],[aria-pressed=true]))')
    inactive=layers.locator('.gs-layer-row:not(:has(.gs-layer-select:is([aria-current=true],[aria-pressed=true])))')
    expect(active).to_have_count(1)
    expect(inactive.first).to_have_css('box-shadow','none')
    assert selected_style(active)
    assert not errors, errors
    if os.environ.get('SCREENSHOT_PATH'):
        page.mouse.click(360, 23)
        page.screenshot(path=os.environ['SCREENSHOT_PATH'])
    page.evaluate("localStorage.setItem('erdene.graph-studio.layer-dock','left')")
    page.reload()
    expect(page.locator('.gs-inspector')).to_have_attribute('data-layer-dock', 'left')
    page.set_viewport_size({'width': 390, 'height': 844})
    expect(page.locator('.gs-inspector')).to_have_attribute('data-layer-dock', 'top')
    if not layers.is_visible():
        page.locator('.gs-inspector-toggle').click()
    expect(layers).to_be_visible()
    flat_pane()
    assert page.evaluate('document.documentElement.scrollWidth===innerWidth')
    print('Right-hand default, existing tools, inline visibility/lock, saved dock, and mobile layout passed')
