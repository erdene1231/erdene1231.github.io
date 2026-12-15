"""Real version-isolation test: v150 and v151 source, current v152 working tree.

All versions are served on one localhost origin from tracked files / the local
checkout, not deployed infrastructure. Tabs use a new synthetic Chromium
context. The older real editor writes to v1 while the current editor uses v2.
"""
import functools
import http.server
import json
import mimetypes
import os
from pathlib import Path
import subprocess
import threading
from urllib.parse import unquote, urlsplit

from playwright.sync_api import expect, sync_playwright
from graph_workbench_controls import inspector, workspace_popup

ROOT = Path(__file__).resolve().parents[2]
REVS = {'v150': 'a91afab', 'v151': '0ef1fcd'}
CURRENT_REF = os.getenv('GRAPH_DRAFT_CURRENT_REF')
if CURRENT_REF:
    REVS['v152'] = CURRENT_REF
OLD = 'erdene.graph-studio.v1'
NEW = 'erdene.graph-studio.v2'
CHILD_ID = '08d0f058-ace8-44ad-bad5-d51e98cb3f4d'
FIXTURE = {'type': 'diagram', 'kind': 'graph',
           'nodes': [{'id': 'a', 'label': 'Recovered label', 'x': 50, 'y': 50}],
           'edges': []}


@functools.lru_cache(maxsize=None)
def old_asset(version, path):
    return subprocess.check_output(['git', 'show', REVS[version]+':'+path], cwd=ROOT,
                                   stderr=subprocess.DEVNULL)


class LocalVersions(http.server.BaseHTTPRequestHandler):
    def log_message(self, *_):
        pass

    def do_GET(self):
        try:
            version, path = unquote(urlsplit(self.path).path).lstrip('/').split('/', 1)
            if not path or path.startswith('/') or '..' in Path(path).parts:
                raise FileNotFoundError(path)
            if version == 'mixed' and path == 'graph-studio.html':
                # Old HTML points at old query-string URLs; static hosting
                # may nevertheless answer those uncached requests with the
                # current source files, as it does for every other mixed path.
                value = old_asset('v151', path)
            elif version in ('v152', 'mixed'):
                file = (ROOT/path).resolve()
                if ROOT not in file.parents:
                    raise FileNotFoundError(path)
                value = file.read_bytes()
            else:
                value = old_asset(version, path)
        except (KeyError, ValueError, OSError, subprocess.CalledProcessError):
            self.send_error(404)
            return
        content_type = mimetypes.guess_type(path)[0] or 'application/octet-stream'
        if path.endswith('.js'):
            content_type = 'text/javascript'
        self.send_response(200)
        self.send_header('Content-Type', content_type)
        self.send_header('Content-Length', str(len(value)))
        self.end_headers()
        self.wfile.write(value)


def context_for(browser, base, width, lang):
    ctx = browser.new_context(viewport={'width': width, 'height': 920},
                              has_touch=width < 600, is_mobile=width < 600,
                              accept_downloads=True)
    ctx.route('**/*', lambda r: r.continue_() if r.request.url.startswith(base+'/') else r.abort())
    ctx.add_init_script(f"try{{localStorage.setItem('erdene:site-language','{lang}');}}catch{{}}")
    return ctx


def open_version(ctx, base, version, workspace=None):
    page = ctx.new_page()
    page.goto(f'{base}/{version}/graph-studio.html'+(f'?workspace={workspace}' if workspace else '?studio=graph'),
              wait_until='domcontentloaded')
    page.locator('.gs-canvas').wait_for(state='visible')
    return page


def raw(page, key):
    return page.evaluate('key=>localStorage.getItem(key)', key)


def write_label(page, lang, value):
    work = page.locator('.gs-workspace')
    inspector(work)
    work.get_by_label('Item to edit' if lang == 'en' else 'Засах элемент',
                      exact=True).select_option('n0')
    label = work.get_by_label('Vertex label' if lang == 'en' else 'Оройн текст', exact=True)
    label.fill(value)
    label.press('Tab')


def assert_label(page, value):
    # Older responsive pills abbreviate display text; the full authored
    # label stays in the vertex tooltip and editor.
    expect(page.locator('.gs-canvas .gs-node title').first).to_have_text(value)


def raw_download(page, button):
    with page.expect_download() as event:
        button.click()
    return Path(event.value.path()).read_text()


def ordinary(browser, base, width, lang):
    ctx = context_for(browser, base, width, lang)
    errors = []
    ctx.on('page', lambda page: page.on('pageerror', lambda err: errors.append(str(err))))
    v150 = open_version(ctx, base, 'v150')
    write_label(v150, lang, 'Original from v150')
    assert json.loads(raw(v150, OLD))['nodes'][0]['label'] == 'Original from v150'
    assert raw(v150, NEW) is None
    v151 = open_version(ctx, base, 'v151')
    assert_label(v151, 'Original from v150')
    write_label(v151, lang, 'Original from v151')
    source = raw(v151, OLD)
    assert raw(v151, NEW) is None

    newest = open_version(ctx, base, 'v152')
    assert raw(newest, NEW) == source and raw(newest, OLD) == source
    assert_label(newest, 'Original from v151')
    expect(newest.locator('#gs-storage')).to_have_attribute('data-state', 'local')
    expect(newest.locator('#gs-draft-recovery')).to_be_hidden()
    write_label(newest, lang, 'v152 working diagram')
    # New authored fields that the older version was not designed to edit.
    newest.locator('[data-force-pin]').click()
    layers = newest.locator('.gs-layers')
    if layers.get_attribute('open') is None:
        layers.locator('summary').click()
    layers.locator('[data-layer-action=new]').click()
    current = raw(newest, NEW)
    assert json.loads(current)['nodes'][0]['label'] == 'v152 working diagram'
    assert json.loads(current)['nodes'][0]['fixed'] is True
    assert len(json.loads(current)['layers']) >= 2

    # Both already-open older editors actually autosave after v152 edits.
    write_label(v150, lang, 'Later v150 save')
    assert json.loads(raw(v150, OLD))['nodes'][0]['label'] == 'Later v150 save'
    assert raw(v150, NEW) == current
    write_label(v151, lang, 'Later v151 save')
    older_now = raw(v151, OLD)
    assert json.loads(older_now)['nodes'][0]['label'] == 'Later v151 save'
    assert raw(v151, NEW) == current
    assert_label(newest, 'v152 working diagram')

    newest.reload(wait_until='domcontentloaded')
    assert_label(newest, 'v152 working diagram')
    assert raw(newest, NEW) == current and raw(newest, OLD) == older_now
    legacy = newest.locator('#gs-recover-legacy')
    expect(legacy).to_be_visible()
    expect(legacy).to_have_text('Download older draft (JSON)' if lang=='en' else 'Хуучин ноорог (JSON) татах')
    assert newest.evaluate('document.documentElement.scrollWidth<=innerWidth')
    assert raw_download(newest, legacy) == older_now
    if dest:=os.getenv('DRAFT_ISOLATION_SCREENSHOTS'):
        path=Path(dest);path.mkdir(parents=True,exist_ok=True)
        newest.locator('#gs-draft-recovery').screenshot(path=path/f'v2-recovery-{width}-{lang}.png')
    v150.close()
    v151.close()

    # Same-version stale tabs warn instead of replacing another tab's newer
    # draft in the ordinary sequential edit case (no cross-process CAS claim).
    stale = open_version(ctx, base, 'v152')
    write_label(newest, lang, 'Latest v152 save')
    latest = raw(newest, NEW)
    expect(stale.locator('#gs-storage')).to_have_attribute('data-state', 'pending')
    write_label(stale, lang, 'Unsaved stale-tab edit')
    assert_label(stale, 'Unsaved stale-tab edit')
    assert raw(stale, NEW) == latest and raw(stale, OLD) == older_now
    expect(stale.locator('#gs-recover-current')).to_be_visible()
    assert raw_download(stale, stale.locator('#gs-recover-current')) == latest
    child = workspace_popup(stale, stale.locator('#gs-recovery-copy'))
    id_ = urlsplit(child.url).query.split('=', 1)[1]
    assert '/v152/' in child.url
    assert_label(child, 'Unsaved stale-tab edit')
    assert raw(child, OLD+'.workspace.'+id_) is None
    assert json.loads(raw(child, NEW+'.workspace.'+id_))['nodes'][0]['label'] == 'Unsaved stale-tab edit'
    assert raw(child, OLD) == older_now and raw(child, NEW) == latest
    child.close()
    stale.close()

    # The same UUID in an old workspace has independent v1/v2 keys. Old
    # checkout's UI creates and edits its real v1 workspace first.
    old_child = open_version(ctx, base, 'v151', CHILD_ID)
    write_label(old_child, lang, 'Original older workspace')
    old_key, new_key = OLD+'.workspace.'+CHILD_ID, NEW+'.workspace.'+CHILD_ID
    child_source = raw(old_child, old_key)
    assert child_source is not None and raw(old_child, new_key) is None
    mixed = open_version(ctx, base, 'mixed', CHILD_ID)
    assert raw(mixed, new_key) == child_source
    assert_label(mixed, 'Original older workspace')
    expect(mixed.locator('#gs-draft-recovery')).to_be_hidden()
    mixed.close()
    new_child = open_version(ctx, base, 'v152', CHILD_ID)
    assert raw(new_child, new_key) == child_source
    assert_label(new_child, 'Original older workspace')
    write_label(new_child, lang, 'Isolated v152 workspace')
    child_current = raw(new_child, new_key)
    write_label(old_child, lang, 'Later old workspace save')
    assert raw(new_child, new_key) == child_current
    assert json.loads(raw(new_child, old_key))['nodes'][0]['label'] == 'Later old workspace save'
    new_child.reload(wait_until='domcontentloaded')
    assert_label(new_child, 'Isolated v152 workspace')
    assert raw(new_child, NEW) == latest and raw(new_child, OLD) == older_now
    assert not errors, errors
    ctx.close()
    print(f'PASS shared-origin old/new autosave isolation and recovery: {width}px {lang}',flush=True)


def recovery(browser, base, width, lang):
    valid = json.dumps(FIXTURE, ensure_ascii=False, indent=2)+'\n'
    malformed = '{ invalid original bytes'
    for existing in ({OLD: malformed}, {OLD: valid, NEW: malformed}):
        ctx = context_for(browser, base, width, lang)
        for key, value in existing.items():
            ctx.add_init_script(f'localStorage.setItem({json.dumps(key)},{json.dumps(value)});')
        page = open_version(ctx, base, 'v152')
        expect(page.locator('#gs-storage')).to_have_attribute('data-state', 'pending')
        write_label(page, lang, 'Editable recovery copy')
        # Invalid older or current raw cannot be overwritten by a fallback.
        assert raw(page, OLD) == existing[OLD] and raw(page, NEW) == existing.get(NEW)
        recovery_id = '#gs-recover-current' if NEW in existing else '#gs-recover-legacy'
        assert raw_download(page, page.locator(recovery_id)) == malformed
        expect(page.locator('#gs-recovery-copy')).to_be_visible()
        ctx.close()

    # Quota failure opening a valid legacy draft keeps the actual old drawing
    # visible in memory, not a sample, and never pretends migration succeeded.
    ctx = context_for(browser, base, width, lang)
    ctx.add_init_script(f'''localStorage.setItem({json.dumps(OLD)},{json.dumps(valid)});
      const native=Storage.prototype.setItem;
      Storage.prototype.setItem=function(key,value){{
        if(key==={json.dumps(NEW)})throw new DOMException('fixture quota failure','QuotaExceededError');
        return native.call(this,key,value);
      }};
    ''')
    page = open_version(ctx, base, 'v152')
    assert_label(page, 'Recovered label')
    expect(page.locator('#gs-storage')).to_have_attribute('data-state', 'pending')
    write_label(page, lang, 'Not yet persisted')
    assert_label(page, 'Not yet persisted')
    assert raw(page, OLD) == valid and raw(page, NEW) is None
    assert raw_download(page, page.locator('#gs-recover-legacy')) == valid
    expect(page.locator('#gs-recovery-copy')).to_be_visible()
    ctx.close()
    print(f'PASS corrupt and quota failures preserve both drafts: {width}px {lang}',flush=True)


def run():
    server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), LocalVersions)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    base = f'http://127.0.0.1:{server.server_port}'
    try:
        with sync_playwright() as pw:
            browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'),
                                          args=['--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu', '--renderer-process-limit=2'])
            for width, lang in [(1320, 'mn'), (390, 'en')]:
                ordinary(browser, base, width, lang)
                recovery(browser, base, width, lang)
            browser.close()
    finally:
        server.shutdown()
        server.server_close()
    print('PASS v150/v151 actual old autosaves versus v152 isolated default/workspaces; stale-tab recovery, corrupt/quota fallbacks, exact old JSON preservation at 1320/390px.')


if __name__ == '__main__':
    run()
