# CSES Problem Set: bilingual statement batch 06

This content-only batch prepares native statements for six existing active rows. IDs, numbers, links, hints, other metadata, and user progress are unchanged.

| Erdene Club ID | Catalog number | Original CSES task |
| --- | ---: | --- |
| `task-122` | 122 | [Cycle Finding](https://cses.fi/problemset/task/1197) |
| `cses-1617` | 302 | [Bit Strings](https://cses.fi/problemset/task/1617) |
| `cses-1618` | 303 | [Trailing Zeros](https://cses.fi/problemset/task/1618) |
| `cses-2205` | 304 | [Gray Code](https://cses.fi/problemset/task/2205) |
| `cses-1622` | 305 | [Creating Strings](https://cses.fi/problemset/task/1622) |
| `cses-3399` | 306 | [Raab Game I](https://cses.fi/problemset/task/3399) |

The source is the **CSES Problem Set**. The task pages do not indicate an individual author. The [CSES introduction](https://cses.fi/problemset/text/2433) names Antti Laaksonen as the project contact and states the collection license. Erdene Club independently rephrased the English statements and translated them into Mongolian, retaining the exact examples. Each language visibly credits the original and links the adaptation's [CC BY-NC-SA 4.0 license](https://creativecommons.org/licenses/by-nc-sa/4.0/). The owner approved noncommercial reuse. The license does not apply to unrelated content or site code; no CSES endorsement is implied.

[statement-patches-06.json](statement-patches-06.json) records the hashes of exact captured official source and license responses. An anonymous production read at 13:03:52 UTC on 2026-11-29 verified all targets lacked a statement/provenance at revisions 1, 1, 1, 2, 1, 1. The starting catalog had 1064 public rows and 105 native flags. The exact candidate [059](../../supabase/059-cses-bilingual-statements-batch06.sql) fails closed unless the owner is unimpersonated and all six baseline bodies, empty fields and function fingerprints match. It only writes statement/provenance, bumps one revision per target and appends one history row per edit. No historical migrations are required or replayed.

## Verification

```sh
python tests/verify-cses-statement-batch06.py
node --test tests/cses-statements-batch06.test.mjs tests/cses-batch06-guarded-sql.test.mjs
CHROMIUM_PATH=/path/to/chromium python tests/browser/cses-statements-batch06.py
```

The exact guarded transaction test can additionally use `CSES_BATCH06_PUBLIC_FIXTURE` with a captured JSON object whose `rows` contain each original `id` and public `body`. With that fixture, all six body hashes matched production in PGlite and the exact candidate passed: a stale revision in the last row rolled the operation back, a valid run changed only the six statements and their provenance/revisions/history, and a replay failed without mutation. This exercised exact 036/038/039 schema locally. All six samples passed independent oracle checks, including the official negative cycle, Gray strings, distinct alphabetical strings and both possible and impossible Raab outcomes. Actual Chromium passed both languages at desktop and phone sizes (24 combinations), using bundled MathJax, literal samples and visible license/source links with a simulated backend. No production write, push or previous job replay occurred during preparation.
