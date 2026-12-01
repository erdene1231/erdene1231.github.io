"""Reproduce the two reviewed KMP artboard conversions on the actual reader.

Run from the repository with the *public guest* snapshot only:
  TUTORIAL_PUBLIC_SNAPSHOT=/tmp/erdene-roundtrip-reader-public-all.json \
  CHROMIUM_PATH=/tmp/chromium python tests/browser/tutorial-legacy-safe-kmp-parity.py

The snapshot hash must match the frozen public review. Both reader versions'
static assets are fetched from immutable Git objects, not the working tree.
The read-only SDK serves the full public catalog in isolated localhost
Chromium contexts; all non-local traffic and write requests are blocked.
The JSON report contains hashes, paths, and aggregate metrics, never lesson
body content, labels, captions, account information, or draft contents.
"""

import copy
import functools
import gzip
import hashlib
import http.server
import json
import mimetypes
import os
from pathlib import Path, PurePosixPath
import runpy
import subprocess
import threading
from urllib.parse import unquote, urlparse

from playwright.sync_api import expect, sync_playwright


ROOT = Path(__file__).resolve().parents[2]
AUDIT = ROOT / 'audit/tutorial-reader-compatibility/inventory.json'
REVIEW = ROOT / 'audit/tutorial-visual-inventory/artboard-review.json.gz'
LEGACY_REF = 'a91afab06861d21787b32ef66a10dfbb058d50e8'
CURRENT_REF = 'cbe1fafd6320d5079b8870d2350565e9a019e168'
SLUG = 'kmp'
PATHS = [['sections', 2, 'blocks', 1],
         ['translations', 'en', 'sections', 2, 'blocks', 1]]


def sha(data):
    return hashlib.sha256(data).hexdigest()


def prepare(at_path, filename):
    inventory = json.loads(AUDIT.read_text())
    metadata = inventory['snapshot']
    assert metadata['legacyReaderRef'] == LEGACY_REF
    assert metadata['candidateReaderRef'] == CURRENT_REF
    raw = Path(filename).read_bytes()
    assert sha(raw) == metadata['sourceSha256'], 'Use the reviewed public guest snapshot.'
    source = json.loads(raw)
    assert len(source) == metadata['publishedLessons'] == 76
    candidate = copy.deepcopy(source)
    raw_review = REVIEW.read_bytes()
    assert sha(raw_review) == metadata['artboardReviewGzipSha256'], 'Reviewed plan changed.'
    review = json.loads(gzip.decompress(raw_review))
    plan = next(p for p in review['plans'] if p['id'] == SLUG)
    original_row = next(p for p in source if p['body']['id'] == SLUG)
    candidate_row = next(p for p in candidate if p['body']['id'] == SLUG)
    assert plan['revision'] == original_row['revision'] == 14
    assert [pos['path'] for pos in plan['positions']] == PATHS
    safe = [p for p in inventory["positions"] if p["status"] == "legacy-safe-candidate"]
    assert [(p['id'], p['revision'], p['path']) for p in safe] == [
        (SLUG, 14, path) for path in PATHS
    ]
    for pos, checked in zip(plan['positions'], safe):
        path = pos['path']
        assert pos['kind'] == 'exact' and pos['heightUnits'] == 100
        assert pos['before']['artboard']['width'] == pos['before']['artboard']['height'] == 560
        assert 'heightUnits' not in pos['before']['artboard']
        expected = copy.deepcopy(pos['before'])
        expected['artboard']['heightUnits'] = 100
        assert pos['after'] == expected
        assert checked['beforeSha256'] == pos['beforeSha256']
        assert checked['afterSha256'] == pos['afterSha256']
        assert at_path(candidate_row['body'], path) == pos['before']
        at_path(candidate_row['body'], path[:-1])[path[-1]] = copy.deepcopy(pos['after'])
    return source, candidate, original_row, candidate_row, plan, metadata


def main():
    harness = runpy.run_path(str(ROOT / 'tests/browser/tutorial-artboard-parity.py'))
    source, candidate, original_row, candidate_row, plan, metadata = prepare(
        harness['at_path'], os.environ['TUTORIAL_PUBLIC_SNAPSHOT'])
    # Confirm the named commits exist even if the current checkout moves on.
    for ref in (LEGACY_REF, CURRENT_REF):
        actual = subprocess.check_output(['git', 'rev-parse', ref], cwd=ROOT, text=True).strip()
        assert actual == ref

    server = http.server.ThreadingHTTPServer(
        ('127.0.0.1', 0), functools.partial(harness['Quiet'], directory=ROOT))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    base = f'http://127.0.0.1:{server.server_port}'
    assets = {}
    blocked = 0

    def router(ref):
        def route(request_route):
            nonlocal blocked
            request = request_route.request
            url = request.url
            if request.method == 'GET' and url == 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm':
                return request_route.fulfill(content_type='text/javascript', body=harness['SDK'])
            if request.method != 'GET' or not url.startswith(base + '/'):
                blocked += 1
                return request_route.abort()
            file = unquote(urlparse(url).path).lstrip('/') or 'index.html'
            if '..' in PurePosixPath(file).parts or ':' in file or '\\' in file:
                blocked += 1
                return request_route.abort()
            key = (ref, file)
            if key not in assets:
                result = subprocess.run(['git', 'show', f'{ref}:{file}'], cwd=ROOT,
                                        stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, check=False)
                if result.returncode:
                    assets[key] = None
                else:
                    assets[key] = result.stdout
            if assets[key] is None:
                return request_route.fulfill(status=404, body='')
            content_type = {
                '.js': 'text/javascript',
                '.css': 'text/css',
                '.html': 'text/html',
                '.json': 'application/json',
            }.get(Path(file).suffix, mimetypes.guess_type(file)[0] or 'application/octet-stream')
            return request_route.fulfill(content_type=content_type, body=assets[key])
        return route

    cases = []
    try:
        with sync_playwright() as pw:
            browser = pw.chromium.launch(
                executable_path=os.getenv('CHROMIUM_PATH', '/usr/bin/chromium'),
                args=['--no-sandbox', '--disable-dev-shm-usage'])
            for width in (1280, 390):
                for lang in ('mn', 'en'):
                    pages = []
                    versions = [(LEGACY_REF, source), (LEGACY_REF, candidate), (CURRENT_REF, candidate)]
                    for ref, fixture in versions:
                        context = browser.new_context(
                            viewport={'width': width, 'height': 870},
                            has_touch=width < 500, is_mobile=width < 500, service_workers='block')
                        context.route('**/*', router(ref))
                        context.add_init_script(
                            f"localStorage.setItem('erdene:site-language','{lang}');"
                            f"localStorage.setItem('erdene:tutorial-language','{lang}');")
                        context.add_init_script('window.auditRows=' + json.dumps(fixture, ensure_ascii=False))
                        page = context.new_page()
                        page.goto(base + '/#tutorial/' + SLUG, wait_until='domcontentloaded')
                        article = page.locator('#tutorial-content')
                        expect(article).to_have_attribute('lang', lang, timeout=30000)
                        expect(article).to_have_attribute('aria-busy', 'false', timeout=30000)
                        pages.append(page)
                    pos = next(p for p in plan['positions']
                               if (p['path'][0] == 'translations') == (lang == 'en'))
                    figs = [harness['figure'](p, SLUG, pos, row)
                            for p, row in zip(pages, [original_row, candidate_row, candidate_row])]
                    for fig in figs:
                        expect(fig).to_have_attribute('viewBox', '0 0 560 560')
                    for theme in ('light', 'dark'):
                        for page in pages:
                            page.evaluate('(v)=>document.documentElement.dataset.theme=v', theme)
                        measures = [fig.evaluate(harness['MEASURE']) for fig in figs]
                        for target_ref, target in zip((LEGACY_REF, CURRENT_REF), measures[1:]):
                            label = (width, lang, theme, target_ref)
                            count, math, delta = harness['compare'](measures[0], target, pos, label)
                            # KMP is an exact one-field metadata normalization:
                            # require equality, not the generic parity tolerance.
                            assert measures[0]['size'] == target['size'] and delta == 0, label
                            cases.append({
                                'widthPx': width, 'viewportHeightPx': 870,
                                'touchEmulation': width < 500, 'language': lang, 'theme': theme,
                                'targetReaderRef': target_ref, 'path': pos['path'],
                                'observedObjects': count, 'mathLabelChecks': math,
                                'maxGeometryDeltaPx': delta,
                            })
                    for page in pages:
                        page.context.close()
            browser.close()
    finally:
        server.shutdown()
        server.server_close()

    assert len(cases) == 16
    print(json.dumps({
        'status': 'PASS',
        'scope': 'offline public guest reader; no account or private draft data',
        'lessonId': SLUG, 'publishedRevision': plan['revision'],
        'sourceSnapshotSha256': metadata['sourceSha256'],
        'sourceReaderRef': LEGACY_REF, 'currentReaderRef': CURRENT_REF,
        'sourceViewBox': '0 0 560 560', 'candidateHeightUnits': 100,
        'candidatePositions': [
            {key: p[key] for key in ('path', 'beforeSha256', 'afterSha256')}
            for p in plan['positions']
        ],
        'comparisonCount': len(cases),
        'objectObservations': sum(c['observedObjects'] for c in cases),
        'mathLabelChecks': sum(c['mathLabelChecks'] for c in cases),
        'maxGeometryDeltaPx': max(c['maxGeometryDeltaPx'] for c in cases),
        'blockedNonLocalOrNonGetRequests': blocked,
        'cases': cases,
    }, indent=2))


if __name__ == '__main__':
    main()
