# CSES Problem Set: bilingual statement batch 11

This content-only batch prepares native Mongolian/English statements for six existing active rows. IDs, numbers, links, hints, other metadata, and progress are unchanged.

| Erdene Club ID | Catalog number | Original CSES task |
| --- | ---: | --- |
| `cses-1631` | 331 | [Reading Books](https://cses.fi/problemset/task/1631) |
| `cses-1641` | 332 | [Sum of Three Values](https://cses.fi/problemset/task/1641) |
| `cses-1642` | 333 | [Sum of Four Values](https://cses.fi/problemset/task/1642) |
| `cses-1660` | 334 | [Subarray Sums I](https://cses.fi/problemset/task/1660) |
| `cses-1661` | 335 | [Subarray Sums II](https://cses.fi/problemset/task/1661) |
| `cses-2428` | 336 | [Distinct Values Subarrays II](https://cses.fi/problemset/task/2428) |

The source is the **CSES Problem Set**. The task pages do not name individual authors. The [CSES introduction](https://cses.fi/problemset/text/2433) lists Antti Laaksonen as the project contact and states the collection license. Erdene Club independently rephrased the English text and translated it into Mongolian, retaining exact original examples. Both languages visibly credit the source and link [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/) for the bilingual statements and corresponding examples. The owner approved noncommercial reuse. The license does not apply to unrelated content or code, and no CSES endorsement is implied.

[statement-patches-11.json](statement-patches-11.json) contains the complete source and rights SHA-256 references. An anonymous public snapshot at 13:37:03 UTC on 2026-11-29 showed 135 native flags among 1064 live rows and verified the six active targets lacked statement or provenance at revisions 1, 1, 1, 2, 1 and 1. The exact [068 content-only candidate](../../supabase/068-cses-bilingual-statements-batch11.sql) guards those six independently confirmed body hashes, row identities, exact revisions and validator fingerprints. It modifies no schema or unrelated data and refuses replay.

## Verification

```sh
python tests/verify-cses-statement-batch11.py
node --test tests/cses-statements-batch11.test.mjs tests/cses-batch11-guarded-sql.test.mjs
CHROMIUM_PATH=/path/to/chromium python tests/browser/cses-statements-batch11.py
```

The exact transaction test also accepts `CSES_BATCH11_PUBLIC_FIXTURE` pointing to the captured public originals. The six official sample pairs and all permitted witnesses were independently checked, including an exhaustive two-reader schedule, three/four distinct index sums, signed and positive array ranges, repeated occurrences and a greater-than-32-bit subarray count. Tests exercise valid/invalid boundary cases and compare against alternate algorithms. The exact local transaction checks original hashes and late-final-target rollback, six accepted edits, changed-field/history scope, and replay rejection. Chromium verifies two languages and two viewport sizes with bundled MathJax and a simulated Supabase backend. No production write, push or replay occurred during preparation.
