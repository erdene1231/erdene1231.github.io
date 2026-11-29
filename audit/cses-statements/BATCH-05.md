# CSES Problem Set: bilingual statement batch 05

This content-only batch prepares native statements for six existing active rows. It does not change IDs, numbers, source links, hints, other metadata or user progress.

| Erdene Club ID | Catalog number | Original CSES task |
| --- | ---: | --- |
| `task-101` | 101 | [Nearest Smaller Values](https://cses.fi/problemset/task/1645) |
| `task-106` | 106 | [Subarray Divisibility](https://cses.fi/problemset/task/1662) |
| `task-107` | 107 | [Missing Coin Sum](https://cses.fi/problemset/task/2183) |
| `task-109` | 109 | [Increasing Subsequence](https://cses.fi/problemset/task/1145) |
| `task-110` | 110 | [Traffic Lights](https://cses.fi/problemset/task/1163) |
| `task-111` | 111 | [Array Description](https://cses.fi/problemset/task/1746) |

The source is the **CSES Problem Set**. The item pages do not name individual authors. The official [CSES introduction](https://cses.fi/problemset/text/2433) identifies Antti Laaksonen as the project contact and states its license. Erdene Club independently rephrased the English statements, translated them into Mongolian, and preserved the exact examples. The Array Description example explanation is adapted in both languages. The bilingual statements and their examples are separately licensed under [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/); both languages include visible source links and adaptation/license notices. The owner approved noncommercial reuse. This does not relicense unrelated site content or code and does not imply CSES endorsement.

[statement-patches-05.json](statement-patches-05.json) records a hash of each captured official HTML response and of the official license notice. An anonymous production read at 12:55:02 UTC on 2026-11-29 confirmed the six active rows lacked a native statement and provenance, with revisions 2, 2, 1, 1, 1 and 1 in table order. The public catalog had 1064 entries and 99 native flags. Verify guards fresh before any write. The existing migration `038` is installed as `20261031095842`; no schema change is required.

## Verification

```sh
python tests/verify-cses-statement-batch05.py
node --test tests/cses-statements-batch05.test.mjs
CHROMIUM_PATH=/path/to/chromium python tests/browser/cses-statements-batch05.py
```

Six exact sample pairs pass independent search, enumeration and simulation. Differential cases verify strict comparisons, duplicates, negative sums, more than 32-bit counts, maximum street coordinates, and modular answers. Exact checked-in 038 locally validates both native languages, preserves IDs and references, rejects stale revisions, and retains lazy catalog metadata. Chromium verifies six real routes in two languages at desktop and mobile sizes (24 combinations), with the bundled MathJax and simulated public Supabase. No production write, push or historical job replay occurred during preparation.
