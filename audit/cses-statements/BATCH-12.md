# CSES Problem Set: bilingual statement batch 12

This content-only change prepares native Mongolian/English statements for six existing active rows. IDs, numbers, links, hints, other metadata and progress are unchanged.

| Erdene Club ID | Catalog number | Original CSES task |
| --- | ---: | --- |
| `cses-1085` | 337 | [Array Division](https://cses.fi/problemset/task/1085) |
| `cses-1632` | 338 | [Movie Festival II](https://cses.fi/problemset/task/1632) |
| `cses-1644` | 339 | [Maximum Subarray Sum II](https://cses.fi/problemset/task/1644) |
| `cses-1633` | 340 | [Dice Combinations](https://cses.fi/problemset/task/1633) |
| `cses-1634` | 341 | [Minimizing Coins](https://cses.fi/problemset/task/1634) |
| `cses-1635` | 342 | [Coin Combinations I](https://cses.fi/problemset/task/1635) |

The source is the **CSES Problem Set**. The item pages do not name individual authors. The [CSES introduction](https://cses.fi/problemset/text/2433) identifies Antti Laaksonen as the project contact and states the collection license. Erdene Club independently rephrased the English and translated it into Mongolian, preserving exact original sample strings and adapting the applicable sample explanations. Both languages visibly credit the original and link [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/), which applies to these bilingual statements and related examples. The owner approved noncommercial reuse. The license does not apply to unrelated site material or code, and no CSES endorsement is implied.

[statement-patches-12.json](statement-patches-12.json) contains hashes for the exact official HTML and license-notice responses. The anonymous public snapshot at 13:41:49 UTC on 2026-11-29 showed 141 native flags among 1064 public entries and confirmed these six active targets lacked both native fields, all at revision 1. The [exact 071 candidate](../../supabase/071-cses-bilingual-statements-batch12.sql) guards those six original body hashes, row identities, revisions and validator fingerprints. It only writes native content and provenance, one revision and history row for each of the six. It changes no schema and fails closed on stale data or replay.

## Verification

```sh
python tests/verify-cses-statement-batch12.py
node --test tests/cses-statements-batch12.test.mjs tests/cses-batch12-guarded-sql.test.mjs
CHROMIUM_PATH=/path/to/chromium python tests/browser/cses-statements-batch12.py
```

The exact transaction check takes `CSES_BATCH12_PUBLIC_FIXTURE` with the original public rows. Independent tests confirm all six official examples, including exact parts versus a cap on parts, nonoverlapping movie schedules with touching endpoints, inclusive bounded sums with negative values, ordered die/coin sequences, unrestricted denomination reuse, unattainable targets, large arithmetic and the modulo at maximum input scale. Exact PGlite checks verify all guard hashes, atomic final-target rollback, successful limited edits/history and replay denial. Chromium checks real bilingual problem routes with actual MathJax, literal samples and visible attribution using simulated Supabase at desktop and phone sizes. No production write, push or replay occurred during preparation.
