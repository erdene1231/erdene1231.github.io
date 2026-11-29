# CSES Problem Set: bilingual statement batch 07

This content-only batch targets six existing live rows. IDs, source links, hints, other catalog metadata and progress are outside its scope.

| Erdene Club ID | Catalog number | Original CSES task |
| --- | ---: | --- |
| `cses-3419` | 307 | [Mex Grid Construction](https://cses.fi/problemset/task/3419) |
| `cses-3217` | 308 | [Knight Moves Grid](https://cses.fi/problemset/task/3217) |
| `cses-3311` | 309 | [Grid Coloring I](https://cses.fi/problemset/task/3311) |
| `cses-1743` | 310 | [String Reorder](https://cses.fi/problemset/task/1743) |
| `cses-1625` | 311 | [Grid Path Description](https://cses.fi/problemset/task/1625) |
| `cses-1621` | 312 | [Distinct Numbers](https://cses.fi/problemset/task/1621) |

The source is the **CSES Problem Set**. The task pages do not name individual authors. The [CSES introduction](https://cses.fi/problemset/text/2433) names Antti Laaksonen as the project contact and states the collection license. Erdene Club independently rephrased the English, translated the statements into Mongolian and retained the exact original examples. The Grid Path Description source illustration is redrawn as a native table with the visit order and original direction sequence. Each language visibly credits the source and links [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/). The owner approved noncommercial reuse. This license does not apply to unrelated site content or code and the adaptation does not imply endorsement.

[statement-patches-07.json](statement-patches-07.json) records the SHA-256 of the exact official HTML/notice responses and the Grid Path Description figure. The official Knight Moves Grid output has a trailing space on every row; the examples preserve those spaces as well as line breaks. An anonymous production read at 13:11:05 UTC on 2026-11-29 confirmed all six missing native content fields at revisions 1, 1, 1, 1, 1 and 2. It recorded 111 native flags among 1064 live rows. The exact [061 candidate](../../supabase/061-cses-bilingual-statements-batch07.sql) uses six checked JSONB hashes, IDs, revisions and validator fingerprints, refuses a replay, and has no schema effects.

## Verification

```sh
python tests/verify-cses-statement-batch07.py
node --test tests/cses-statements-batch07.test.mjs tests/cses-batch07-guarded-sql.test.mjs
CHROMIUM_PATH=/path/to/chromium python tests/browser/cses-statements-batch07.py
```

The six exact official sample pairs are reproduced or independently checked for validity. The Grid Path Description oracle also counts all 88418 unrestricted paths, checks the original illustrated route can be walked exactly once, and tests an impossible direction string. Independent tests verify the least reordered string, table values, board distances, a permissible coloring, and duplicate-count boundaries. The exact transaction fixture uses the six earlier public row JSON bodies via `CSES_BATCH07_PUBLIC_FIXTURE`; with it the test verifies each original fingerprint, final stale-target atomic rollback, a valid six-row statement-only update and replay protection. Chromium checks both languages at desktop/mobile sizes with bundled MathJax, visible source/terms links, and a native 7×7 illustration, using only simulated backend data. No production write, push or replay occurred during preparation.
