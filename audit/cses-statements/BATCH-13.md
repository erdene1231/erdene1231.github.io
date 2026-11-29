# CSES Problem Set: bilingual statement batch 13

This content-only change prepares native Mongolian/English statements for six existing active rows. It does not change IDs, numbers, source links, hints, other metadata, or progress.

| Erdene Club ID | Catalog number | Original CSES task |
| --- | ---: | --- |
| `cses-1636` | 343 | [Coin Combinations II](https://cses.fi/problemset/task/1636) |
| `cses-1637` | 344 | [Removing Digits](https://cses.fi/problemset/task/1637) |
| `cses-1638` | 345 | [Grid Paths I](https://cses.fi/problemset/task/1638) |
| `cses-1158` | 346 | [Book Shop](https://cses.fi/problemset/task/1158) |
| `cses-2413` | 347 | [Counting Towers](https://cses.fi/problemset/task/2413) |
| `cses-1639` | 348 | [Edit Distance](https://cses.fi/problemset/task/1639) |

The source is the **CSES Problem Set**. The task pages do not list individual authors. The [CSES introduction](https://cses.fi/problemset/text/2433) identifies Antti Laaksonen as project contact and records the license. Erdene Club independently rephrased the English and translated into Mongolian while preserving exact original example strings. Coin Combinations II's official description says “ordered,” but its authoritative list and sample distinguish three combinations only up to order (the companion Coin Combinations I counts eight). The adaptation clarifies that meaning. Counting Towers' example figure is redrawn as two native tables covering all four block layouts; all 64 interior boundary segments were independently checked against the exact source figure. Both languages visibly credit CSES and link [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/), applying to these bilingual statements and associated samples/figure only. The owner approved noncommercial reuse. No endorsement is implied, and unrelated site content or code is not relicensed.

[statement-patches-13.json](statement-patches-13.json) records the exact captured source HTML, license notice and tower figure hashes. The anonymous public snapshot at 13:47:13 UTC on 2026-11-29 showed 147 native flags among 1064 entries, and all six active targets lacked both native fields at revisions 1, 1, 2, 1, 1 and 1. The [exact 072 candidate](../../supabase/072-cses-bilingual-statements-batch13.sql) pins row IDs, original hashes, exact revisions and validator fingerprints. It only adds native statement/provenance, increments each target revision and appends six audit entries; it performs no schema change and refuses replay.

## Verification

```sh
python tests/verify-cses-statement-batch13.py
node --test tests/cses-statements-batch13.test.mjs tests/cses-batch13-guarded-sql.test.mjs
CHROMIUM_PATH=/path/to/chromium python tests/browser/cses-statements-batch13.py
```

The exact transaction check also accepts `CSES_BATCH13_PUBLIC_FIXTURE` containing the original public bodies. Independent sample checks cover unordered coin multiplicities, optimal digit removal, trap-grid paths, at-most-once book selection, exhaustive rectangle layouts versus two independent recurrences, and a shortest valid edit witness. Exact PGlite checks verify canonical original body hashes, late-target atomic rollback, successful limited changes and replay denial. Chromium checks all six problem routes in both languages and viewport widths, rendering the exact merged-cell layout, bundled MathJax and visible scoped attribution using simulated Supabase. No production write, push or replay occurred during preparation.
