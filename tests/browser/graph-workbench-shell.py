"""Standalone Graph Studio shell: File menu, account disclosure, and theme."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import os
from pathlib import Path
from threading import Thread

from playwright.sync_api import expect, sync_playwright


ROOT = Path(__file__).resolve().parents[2]
THEME_STORE = 'erdene-club:theme'
DRAFT_STORE = 'erdene.graph-studio.v2'


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def main():
    with ThreadingHTTPServer(('127.0.0.1', 0), partial(QuietHandler, directory=str(ROOT))) as server:
        Thread(target=server.serve_forever, daemon=True).start()
        base = f'http://127.0.0.1:{server.server_port}'
        url = base + '/graph-studio.html'
        with sync_playwright() as pw:
            browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'), args=[
                '--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu',
                '--disable-software-rasterizer', '--renderer-process-limit=1', '--no-zygote',
            ])
            ctx = browser.new_context(viewport={'width': 320, 'height': 790}, color_scheme='light',
                                      accept_downloads=True)
            errors = []
            ctx.route('**/*', lambda r: r.fulfill(content_type='text/javascript',
                      body='window.THINK_CP_CONFIG={};') if r.request.url.startswith(base+'/config.js?')
                      else r.continue_() if r.request.url.startswith(base) else r.abort())

            def make_page():
                p = ctx.new_page()
                p.set_default_timeout(7000)
                p.on('pageerror', lambda e: errors.append(str(e)))
                p.goto(url)
                expect(p.locator('.gs-canvas')).to_be_visible()
                return p

            page = make_page()
            root = page.locator('html')
            dark = page.locator('#theme-toggle')
            lib = page.locator('#gs-library-toggle')
            summary = page.locator('#gs-file-menu-toggle')
            files = page.locator('.gs-file-actions')
            expect(root).to_have_attribute('data-theme', 'dark')
            expect(dark).to_have_attribute('aria-pressed', 'true')
            assert page.evaluate('(key)=>localStorage.getItem(key)', THEME_STORE) is None
            expect(page.locator('#gs-library')).to_be_hidden()
            expect(lib).to_have_attribute('aria-expanded', 'false')
            expect(page.locator('#gs-storage')).to_have_attribute('data-state', 'local')
            expect(page.locator('.gs-product-actions > :last-child select')).to_have_attribute('id', 'site-language')
            assert page.evaluate("""() => {
              const box = document.querySelector('.gs-product-header').getBoundingClientRect();
              return box.left>=0 && box.right<=innerWidth && box.height<=55
                && document.documentElement.scrollWidth<=innerWidth;
            }""")
            summary.focus()
            page.keyboard.press('Enter')
            expect(files).to_be_visible()
            expect(files.locator('button')).to_have_count(4)
            assert files.evaluate('f=>{const r=f.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth;}')
            page.keyboard.press('Tab')
            expect(page.locator('#gs-template')).to_be_focused()
            page.keyboard.press('Escape')
            expect(files).to_be_hidden()
            expect(summary).to_be_focused()
            summary.click()
            lib.click()
            expect(files).to_be_hidden()
            expect(lib).to_have_attribute('aria-expanded', 'true')
            expect(page.locator('#gs-login')).to_be_visible()
            expect(page.locator('#gs-account-controls')).to_be_hidden()
            page.locator('#gs-login').press('Escape')
            expect(lib).to_have_attribute('aria-expanded', 'false')
            expect(lib).to_be_focused()
            before = page.evaluate('(key)=>localStorage.getItem(key)', DRAFT_STORE)
            summary.click()
            with page.expect_file_chooser() as chooser:
                page.locator('#gs-import').click()
            assert chooser.value.element.get_attribute('id')=='gs-file'
            expect(files).to_be_hidden()
            expect(summary).to_be_focused()
            summary.click()
            with page.expect_download() as download:
                page.locator('#gs-export').click()
            assert download.value.suggested_filename == 'graph.json'
            expect(summary).to_be_focused()
            assert page.evaluate('(key)=>localStorage.getItem(key)', DRAFT_STORE)==before

            # A theme change is immediate, persisted, and synchronized with
            # other tabs using the main site's existing preference key.
            alter = make_page()
            dark_color = page.locator('.gs-product-header').evaluate('x=>getComputedStyle(x).backgroundColor')
            dark.click()
            expect(root).to_have_attribute('data-theme', 'light')
            expect(dark).to_have_attribute('aria-pressed', 'false')
            expect(alter.locator('html')).to_have_attribute('data-theme', 'light')
            light_color = page.locator('.gs-product-header').evaluate('x=>getComputedStyle(x).backgroundColor')
            assert dark_color != light_color, (dark_color, light_color)
            assert page.evaluate('(key)=>localStorage.getItem(key)', THEME_STORE)=='light'
            assert page.evaluate('(key)=>localStorage.getItem(key)', DRAFT_STORE)==before
            page.reload()
            expect(root).to_have_attribute('data-theme', 'light')
            page.locator('#site-language').select_option('en')
            expect(summary).to_have_text('File')
            expect(lib).to_have_text('Library')
            expect(dark).to_have_accessible_name('Switch to dark mode')
            summary.click()
            expect(files).to_have_accessible_name('File actions')
            assert files.evaluate('f=>{const r=f.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth;}')
            summary.press('Escape')
            assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
            page.set_viewport_size({'width': 1320, 'height': 860})
            expect(lib).to_have_attribute('aria-expanded', 'false')
            assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
            assert not errors, errors
            browser.close()
    print('PASS: standalone shell is compact at 320px, File actions/dismiss/focus work, guest library is collapsible, theme defaults dark and syncs explicit preference without editing the draft.')


if __name__ == '__main__':
    main()
