# Independent historical public fixture parity

This evidence uses the already-recorded, anonymous published tutorial
snapshot (76 lessons; SHA-256 recorded in `public-overlay-sql.json` and the
review artifact). It does not include or require a live server connection,
production writes, user accounts, private drafts, or current draft status.
The complete source bodies and temporary reader response fixture are not
included in this report. The old reader is pinned to the immutable v150
Git ref `a91afab06861d21787b32ef66a10dfbb058d50e8`.

Reproduce from the repository root with that recorded public snapshot:

```sh
TUTORIAL_PUBLIC_SNAPSHOT=/tmp/recorded-public.json \
PUBLIC_DUAL_READER_BROWSER_FIXTURE=/tmp/local-reader-fixture.json \
node tests/tutorial-dual-reader-public-audit.mjs

PUBLIC_DUAL_READER_BROWSER_FIXTURE=/tmp/local-reader-fixture.json \
CHROMIUM_PATH=/path/to/local/chromium \
python tests/browser/tutorial-dual-reader-public-parity.py
```

The first script independently reconstructs the 404 deferred localized
changes from the two historical review artifacts and checks exact paths,
revisions, whole-body and position digests against the combined artifact.
It checks both the actual archived v150 and the current JavaScript model
validators. Direct canonical bodies are unsuitable for the v150 reader:
six lessons fail its whole-body validator, and the old semantic table
projection returns null for all 376 changed native diagrams. The new
semantic table projection recovers the exact original table block. The
derived reading estimates also match for all 132 converted lesson/locales.

The same script allocates an in-process, isolated PGlite instance, applies
the proposed atomic reader contract and seeds only the historical published
fixture using synthetic task-reference placeholders (63). For this reader
test, exact mapping rows are inserted into the local owner-controlled
fixture; the recorded owner migration emitter is not executed. Each local
publication passes the real catalog trigger. Four aggregate reads and 264
individual reads use the actual SQL public RPCs as an anonymous caller,
before and after an unrelated local summary edit to every converted lesson.
Legacy returns the exact original visual blocks and current metadata;
canonical returns the exact target blocks; revisions advance equally.

The browser test takes those actual isolated SQL responses. It uses the
archived v150 and current real reader routes at desktop (1280px) and mobile
(390px), Mongolian and English, and both light and dark themes. Artboard
comparisons measure screen-visible geometry, paths, styles and labels in
real lesson routes; padding is allowed only where the existing review
explicitly specifies a taller blank frame. All semantic tables separately
exercise the real renderer and MathJax, checking raw semantic table markup,
cell geometry, computed style, and formula counts. Its SDK transport is
read-only and localhost-only, with header-specific responses from the SQL
fixture. This test does not establish hosted gateway CORS or live cache
behavior; the synthetic gateway integration test and the deployment gate
in `README.md` cover that separately.

Full metadata-only result summaries: `public-overlay-sql.json` and
`public-overlay-browser.json`.
