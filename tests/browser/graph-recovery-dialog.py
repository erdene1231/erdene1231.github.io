"""Graph recovery preserves both raw drafts and scrolls inside the modal."""
import json
import os
from pathlib import Path

from playwright.sync_api import expect, sync_playwright
from design_golden import serve


ROOT = Path(__file__).resolve().parents[2]
KEYS = ['erdene.graph-studio.v1', 'erdene.graph-studio.v2']


def draft(label):
    return json.dumps({'type': 'diagram', 'kind': 'graph',
                       'nodes': [{'id': 'a', 'label': label, 'x': 50, 'y': 50}],
                       'edges': []})


def run(browser, base, width, height, theme):
    page = browser.new_page(viewport={'width': width, 'height': height}, color_scheme=theme,
                            accept_downloads=True, has_touch=width <= 390)
    page.route('**/*', lambda route: route.continue_() if route.request.url.startswith(base) else route.abort())
    page.add_init_script(f"localStorage.setItem('erdene-club:theme',{json.dumps(theme)});")
    page.add_init_script(f"localStorage.setItem({json.dumps(KEYS[0])},{json.dumps(draft('Older drawing'))});")
    page.add_init_script(f"localStorage.setItem({json.dumps(KEYS[1])},{json.dumps(draft('Current drawing'))});")
    page.goto(base + '/graph-studio.html?studio=graph')
    expect(page.locator('.gs-canvas')).to_be_visible()
    current = draft('Saved in another tab')
    page.evaluate('([key, value]) => {localStorage.setItem(key, value);window.dispatchEvent(new StorageEvent("storage",{key}));}',
                  [KEYS[1], current])
    menu = page.locator('#gs-file-menu-toggle')
    menu.click()
    page.locator('#gs-recovery-menu').click()
    dialog = page.locator('#gs-recovery-dialog')
    expect(dialog).to_be_visible()
    if directory := os.getenv('SHOT_DIR'):
        page.screenshot(path=Path(directory) / f'05-recovery-{width}-{theme}.png')
    if not os.getenv('V4_BASELINE'):
        expect(page.locator('#gs-recovery-copy')).to_have_css(
            'background-color', 'rgb(171, 241, 200)' if theme == 'dark' else 'rgb(36, 87, 144)')
        page.set_viewport_size({'width': width, 'height': 290})
        assert dialog.evaluate('(el) => el.scrollHeight > el.clientHeight')
        page.locator('#gs-recovery-reload').scroll_into_view_if_needed()
        expect(page.locator('#gs-recovery-reload')).to_be_in_viewport()
        for button, raw in [('gs-recover-legacy', draft('Older drawing')), ('gs-recover-current', current)]:
            with page.expect_download() as download:
                page.locator('#' + button).click()
            assert Path(download.value.path()).read_text() == raw
        page.locator('#gs-recovery-dismiss').click()
        expect(dialog).to_be_hidden()
        expect(menu).to_be_focused()
        assert page.evaluate('keys => keys.map(key => localStorage.getItem(key))', KEYS) == [draft('Older drawing'), current]
    page.close()
    print(f'Graph recovery: {width}px {theme}')


if __name__ == '__main__':
    with sync_playwright() as playwright, serve(Path(os.getenv('V4_BASELINE', ROOT))) as base:
        browser = playwright.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'), args=['--no-sandbox'])
        for width, height in [(1440, 900), (390, 844)]:
            for theme in ['light', 'dark']:
                run(browser, base, width, height, theme)
        browser.close()
