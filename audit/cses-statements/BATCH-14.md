# CSES Problem Set: bilingual statement batch 14

This content-only batch prepares native Mongolian/English statements for six existing active rows. It does not change IDs, numbers, external links, hints, other metadata or user progress.

| Erdene Club ID | Catalog number | Original CSES task |
| --- | ---: | --- |
| `cses-3403` | 349 | [Longest Common Subsequence](https://cses.fi/problemset/task/3403) |
| `cses-1744` | 350 | [Rectangle Cutting](https://cses.fi/problemset/task/1744) |
| `cses-3359` | 351 | [Minimal Grid Path](https://cses.fi/problemset/task/3359) |
| `cses-1745` | 352 | [Money Sums](https://cses.fi/problemset/task/1745) |
| `cses-1093` | 353 | [Two Sets II](https://cses.fi/problemset/task/1093) |
| `cses-3314` | 354 | [Mountain Range](https://cses.fi/problemset/task/3314) |

The source is the **CSES Problem Set**. The item pages name no individual authors. The [CSES introduction](https://cses.fi/problemset/text/2433) records the collection license and its contact, Antti Laaksonen. Erdene Club independently rephrased the English statements, translated into Mongolian, retained the exact original samples, and presented the original four equal-set examples as a native table. Each language credits the original and links [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/), which applies to these bilingual statements and their corresponding examples. The owner approved noncommercial reuse. This license does not apply to unrelated site content or code, and no endorsement is implied.

[statement-patches-14.json](statement-patches-14.json) records the exact original HTML response and license-notice hashes. A read-only public snapshot at 13:59:15 UTC on 2026-11-29 showed 153 native flags among 1064 entries; the six active targets lacked both native fields and were all at revision 1. The exact [076 candidate](../../supabase/076-cses-bilingual-statements-batch14.sql) guards row identities, original body hashes, revisions and validator fingerprints. It adds only the two native fields, increments each target revision and appends six audit entries. It has no schema effects and refuses replay.

## Verification

```sh
python tests/verify-cses-statement-batch14.py
node --test tests/cses-statements-batch14.test.mjs tests/cses-batch14-guarded-sql.test.mjs
CHROMIUM_PATH=/path/to/chromium python tests/browser/cses-statements-batch14.py
```

The exact guarded transaction test also accepts `CSES_BATCH14_PUBLIC_FIXTURE` with the original public row bodies. Independent checks verify six exact official samples, a longest common subsequence witness in both original arrays, single-rectangle guillotine cutting, lexicographic path order, positive unique coin sums, every original unordered equal-set partition, strict mountain visibility and equality barriers. Differential and boundary cases exercise these rules at larger sizes and the modulo. PGlite tests prove all canonical guards, late-target atomic rollback, exactly six changed rows/history and refused replay. Chromium exercises both languages/viewport widths, including the actual native equal-set table and bundled MathJax with a simulated backend. No production write, push or replay occurred during preparation.
