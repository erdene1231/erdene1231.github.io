"""Guest walkthrough regressions against the real Graph Studio controls."""

import functools
import http.server
import json
import os
from pathlib import Path
import threading

from playwright.sync_api import expect, sync_playwright


ROOT = Path(__file__).resolve().parents[2]
DOC = {
    'type': 'diagram', 'kind': 'graph',
    'artboard': {'width': 320, 'height': 320, 'heightUnits': 140},
    'nodes': [{'id': 'a', 'label': '1', 'x': 24, 'y': 29}], 'edges': [],
    'shapes': [{'type': 'rect', 'x': 50, 'y': 25, 'w': 25, 'h': 25}],
    'layers': [{'name': 'Graph', 'members': [['node', 'a']]},
               {'name': 'Box', 'members': [['shape', 0]]}],
}


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


def screenshot(page, name):
    folder = os.getenv('GRAPH_WALKTHROUGH_SHOTS')
    if folder:
        page.screenshot(path=Path(folder) / (name + '.png'))


def assert_fitted(page, selector):
    page.wait_for_function('''selector => {
        const stage = document.querySelector(selector);
        const box = stage.querySelector('.gs-coordinate-box').getBoundingClientRect();
        const viewport = stage.getBoundingClientRect();
        return box.width > 0 && box.height > 0 &&
            box.left >= viewport.left && box.right <= viewport.right &&
            box.top >= viewport.top && box.bottom <= viewport.bottom &&
            Math.abs(box.left + box.right - viewport.left - viewport.right) < 2;
    }''', arg=selector)


def run(browser, base):
    with browser.new_context(viewport={'width': 1380, 'height': 840}) as context:
        context.route('**/*', lambda route: route.continue_() if route.request.url.startswith(base + '/') else route.abort())
        context.add_init_script("localStorage.setItem('erdene:site-language','en')")
        page = context.new_page()
        page.set_default_timeout(5000)
        page.goto(base + '/graph-studio.html', wait_until='domcontentloaded')
        file = page.locator('#gs-file')

        def upload(buffer):
            file.set_input_files({'name': 'walkthrough.json', 'mimeType': 'application/json', 'buffer': buffer})

        upload(b'{')
        expect(page.locator('#gs-json-error')).to_contain_text('Invalid JSON syntax')
        upload(json.dumps(DOC).encode())
        workspace = page.locator('.gs-document:visible .gs-workspace')
        canvas = workspace.locator('.gs-canvas')
        expect(canvas.locator('[data-node-value="a"]')).to_have_text('1')
        workspace.get_by_role('button', name='Fit the entire canvas').click()
        workspace.locator('[data-mode-tool=node]').click()
        canvas.click(position={'x': 330, 'y': 255})
        expect(canvas.locator('[data-node-value="1"]')).to_have_text('2')
        expect(workspace.locator('button[data-layer-id="0"]')).to_contain_text('Graph')
        screenshot(page, '1-json-vertex-numbering')
        print('PASS: JSON import preserves the graph numbering and rejects malformed JSON')

        workspace.locator('[data-mode-tool=select]').click()
        picker = workspace.locator('.gs-ins-header select')
        picker.select_option('s0')
        typography = workspace.locator('.gs-typography')
        field = typography.get_by_role('textbox', name='Shape text', exact=True)
        expect(field).to_have_value('')
        expect(typography.get_by_role('checkbox', name='Shape text', exact=True)).to_be_visible()
        text = 'Walkthrough label'
        field.fill(text)
        field.press('Enter')
        label = canvas.locator('.graph-shape-label')
        expect(label).to_have_text(text)
        expect(field).to_have_value(text)
        picker.select_option('n0')
        picker.select_option('s0')
        expect(field).to_have_value(text)
        field.fill('x' * 101)
        field.press('Tab')
        expect(field).to_have_value(text)
        expect(label).to_have_text(text)
        screenshot(page, '2-rectangle-shape-text')
        print('PASS: rectangle Properties keeps the edited label across selection changes and rejected edits')

        language = page.locator('#site-language-toggle')
        expect(typography.get_by_role('checkbox', name='Shape text · ' + text, exact=True)).to_be_visible()
        language.click()
        expect(typography.get_by_role('checkbox', name='Дүрсний текст · ' + text, exact=True)).to_be_visible()
        field = typography.get_by_role('textbox', name='Дүрсний текст', exact=True)
        field.fill('Дүрсний текст')
        field.press('Enter')
        language.click()
        checkbox = typography.get_by_role('checkbox', name='Shape text · Дүрсний текст', exact=True)
        expect(checkbox).to_be_visible()
        checkbox.focus()
        screenshot(page, '3-english-checkbox')
        print('PASS: checkbox accessible names update for both languages and preserve authored text')
        print(checkbox.aria_snapshot())

        workspace.get_by_role('button', name='Fit the entire canvas').click()
        inspector = workspace.locator('.gs-inspector-toggle')
        inspector.click()
        expect(workspace.locator('.gs-inspector')).to_be_hidden()
        assert_fitted(page, '.gs-document:not([hidden]) .gs-canvas')

        # Standalone already fills the viewport; the lesson editor exposes
        # the workspace's Full screen control and uses the same Fit and panes.
        page.evaluate('''async doc => {
            const {openTutorialGraph} = await import('/graph-studio.js?v=221');
            openTutorialGraph(doc, () => true, document.querySelector('#gs-file-menu-toggle'));
        }''', DOC)
        modal = page.locator('.gs-lesson-dialog')
        modal.locator('.gs-fullscreen').click()
        expect(modal.locator('.gs-workspace')).to_have_attribute('data-fullscreen', '')
        modal.get_by_role('button', name='Fit the entire canvas').click()
        outline = modal.locator('.gs-coordinate-box')
        toggle = modal.locator('.gs-inspector-toggle')

        modal_canvas = '.gs-lesson-dialog .gs-canvas'
        assert_fitted(page, modal_canvas)
        before = outline.bounding_box()
        toggle.click()
        expect(modal.locator('.gs-inspector')).to_be_hidden()
        assert_fitted(page, modal_canvas)
        screenshot(page, '4-fullscreen-panes-collapsed')
        toggle.click()
        expect(modal.locator('.gs-inspector')).to_be_visible()
        assert_fitted(page, modal_canvas)
        after = outline.bounding_box()
        assert all(abs(after[key] - before[key]) <= 1 for key in before), (before, after)

        canvas = page.locator(modal_canvas)
        canvas.press('h')
        expect(canvas).to_have_attribute('data-mode', 'pan')
        canvas.press('ArrowRight')
        panned = outline.bounding_box()
        assert panned['x'] < after['x'] - 1, (after, panned)
        toggle.click()
        expect(modal.locator('.gs-inspector')).to_be_hidden()
        canvas.evaluate('canvas => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))')
        toggle.click()
        expect(modal.locator('.gs-inspector')).to_be_visible()
        canvas.evaluate('canvas => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))')
        reopened = outline.bounding_box()
        assert all(abs(reopened[key] - panned[key]) <= 1 for key in panned), (panned, reopened)

        modal.get_by_role('button', name='Fit the entire canvas').click()
        zoom = modal.locator('.gs-viewbar').get_by_role('button', name='Zoom in', exact=True)
        zoom.click()
        scale = modal.locator('.gs-viewbar').get_by_role('button', name='Reset zoom to 100%', exact=True)
        manually_zoomed = scale.inner_text()
        toggle.click()
        expect(scale).to_have_text(manually_zoomed)
        print('PASS: fullscreen pane resizing preserves Fit, keyboard pan and manual zoom')


if __name__ == '__main__':
    server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=ROOT))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'), args=['--no-sandbox'])
            run(browser, 'http://127.0.0.1:' + str(server.server_port))
            browser.close()
    finally:
        server.shutdown()
        server.server_close()
