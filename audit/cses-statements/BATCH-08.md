# CSES Problem Set: bilingual statement batch 08

This content-only batch adds native Mongolian/English statements to six existing active catalog entries. IDs, numbers, links, hints, other metadata, and user progress are not changed.

| Erdene Club ID | Catalog number | Original CSES task |
| --- | ---: | --- |
| `cses-1084` | 313 | [Apartments](https://cses.fi/problemset/task/1084) |
| `cses-1090` | 314 | [Ferris Wheel](https://cses.fi/problemset/task/1090) |
| `cses-1091` | 315 | [Concert Tickets](https://cses.fi/problemset/task/1091) |
| `cses-1619` | 316 | [Restaurant Customers](https://cses.fi/problemset/task/1619) |
| `cses-1629` | 317 | [Movie Festival](https://cses.fi/problemset/task/1629) |
| `cses-1640` | 318 | [Sum of Two Values](https://cses.fi/problemset/task/1640) |

The source is the **CSES Problem Set**. The item pages name no individual authors. The [CSES introduction](https://cses.fi/problemset/text/2433) names Antti Laaksonen as its project contact and states the collection license. Erdene Club independently rephrased the English and translated into Mongolian while retaining the exact original example strings. The visible source credit and change notice in each language links [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/), applicable to these bilingual statements and corresponding samples only. The owner approved noncommercial reuse. This does not relicense unrelated site content or app code or imply CSES endorsement.

[statement-patches-08.json](statement-patches-08.json) contains the exact HTML and license-notice SHA-256 references. The 13:18:24 UTC anonymous snapshot on 2026-11-29 found all six missing native statement/provenance fields at revisions 1, 1, 1, 2, 1 and 2, with 117 native flags among 1064 public rows. The exact [063 candidate](../../supabase/063-cses-bilingual-statements-batch08.sql) matches independently confirmed exact original content hashes and current validator fingerprints. It only adds the two content fields, bumps a revision per target and records six edits. It has no schema effects and refuses replay.

## Verification

```sh
python tests/verify-cses-statement-batch08.py
node --test tests/cses-statements-batch08.test.mjs tests/cses-batch08-guarded-sql.test.mjs
CHROMIUM_PATH=/path/to/chromium python tests/browser/cses-statements-batch08.py
```

The exact transaction test also accepts `CSES_BATCH08_PUBLIC_FIXTURE` pointing to the captured JSON with each row's original public body. The six literal sample pairs passed independent matching, enumeration, interval and ticket-stock tests, including equal movie endpoints and a distinct-position two-sum witness. Differential and boundary inputs cover repeats, smallest limits, and large values. Exact 036/038/039 and 063 were exercised in PGlite: accepted the known body fingerprints, rolled back atomically when the last revision was stale, preserved the sentinel, progress and allocator, and rejected replay. The actual statement routes passed 24 Chromium combinations with bundled MathJax, exact line breaks and visible source/license links, using simulated public backend responses. No production write, push or replay occurred during preparation.
