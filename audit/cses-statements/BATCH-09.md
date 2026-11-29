# CSES Problem Set: bilingual statement batch 09

This content-only batch adds Mongolian/English native statements to six existing active catalog entries. IDs, numbers, links, hints, other metadata, and progress are outside its scope.

| Erdene Club ID | Catalog number | Original CSES task |
| --- | ---: | --- |
| `cses-1643` | 319 | [Maximum Subarray Sum](https://cses.fi/problemset/task/1643) |
| `cses-1074` | 320 | [Stick Lengths](https://cses.fi/problemset/task/1074) |
| `cses-2216` | 321 | [Collecting Numbers](https://cses.fi/problemset/task/2216) |
| `cses-1073` | 322 | [Towers](https://cses.fi/problemset/task/1073) |
| `cses-3420` | 323 | [Distinct Values Subarrays](https://cses.fi/problemset/task/3420) |
| `cses-3421` | 324 | [Distinct Values Subsequences](https://cses.fi/problemset/task/3421) |

The source is the **CSES Problem Set**. The task pages do not name individual authors. The official [CSES introduction](https://cses.fi/problemset/text/2433) names Antti Laaksonen as the project contact and states the collection license. Erdene Club independently rephrased the English and translated into Mongolian, preserving the exact official examples and adapting the two distinct-values sample explanations. Each language visibly credits the source and links the [CC BY-NC-SA 4.0 license](https://creativecommons.org/licenses/by-nc-sa/4.0/). The owner approved noncommercial reuse. This license applies to the bilingual statements and associated samples, not to unrelated site content or code, and does not imply endorsement.

[statement-patches-09.json](statement-patches-09.json) records the raw official HTML and license notice SHA-256. The anonymous public baseline at 13:23:26 UTC on 2026-11-29 showed that all six rows had no native statement or provenance at revisions 1, 1, 1, 2, 1 and 1, with 123 native flags among 1064 public rows. The exact [065 candidate](../../supabase/065-cses-bilingual-statements-batch09.sql) matches original JSONB fingerprints, exact row identity/revision and unchanged validator functions. It only adds the two native fields, bumps a revision per row and adds six audit entries. No migration replay or schema change is needed.

## Verification

```sh
python tests/verify-cses-statement-batch09.py
node --test tests/cses-statements-batch09.test.mjs tests/cses-batch09-guarded-sql.test.mjs
CHROMIUM_PATH=/path/to/chromium python tests/browser/cses-statements-batch09.py
```

The six official outputs were independently reproduced. Edge and differential cases cover all-negative arrays, strictly decreasing tower rules, repeated values, nonempty contiguity versus index combinations, limits above 32-bit counts, and modulo at maximum input size. The exact candidate can be tested with `CSES_BATCH09_PUBLIC_FIXTURE` pointing to captured original public rows. With that fixture, exact PGlite and pinned schema checks verify atomic rollback when the final revision is stale, and compare the six accepted updates and audit entries while preserving a sentinel, progress and sequence. Chromium exercises both languages at desktop and phone sizes with actual MathJax and a simulated backend. This preparation does not write to production, push or replay previous content jobs.
