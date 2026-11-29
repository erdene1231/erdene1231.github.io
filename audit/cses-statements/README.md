# CSES Problem Set: bilingual statement batch 01

These four records add native statements to existing catalog entries only. No IDs, problem metadata, hints, score data, or solution content are replaced.

| Erdene Club ID | Number | Source |
| --- | ---: | --- |
| `cses-1068` | 298 | [Weird Algorithm](https://cses.fi/problemset/task/1068) |
| `cses-1083` | 299 | [Missing Number](https://cses.fi/problemset/task/1083) |
| `cses-1069` | 300 | [Repetitions](https://cses.fi/problemset/task/1069) |
| `cses-1094` | 301 | [Increasing Array](https://cses.fi/problemset/task/1094) |

The original tasks and samples are credited to the **CSES Problem Set**. The four original item pages do not name individual task authors; the official [CSES introduction](https://cses.fi/problemset/text/2433) names Antti Laaksonen as its project contact and states the collection's license. Erdene Club rephrased the English statements and translated the statements into Mongolian. The sample input/output is unchanged, including whitespace and trailing newlines. Source links and a change notice appear in each language.

The adapted bilingual statements and their retained samples are distributed under [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/), for the owner's confirmed noncommercial use. This content license does not relicense the Erdene Club code, other site content or associated tooling, and does not imply CSES endorses or verifies the adaptations.

[statement-patches-01.json](statement-patches-01.json) contains the SHA-256 of each raw official HTML response retrieved unsigned on 2026-11-29 UTC, and of the official license-notice response. These receipts identify captured bytes; dynamic page markup may vary over time. Production row positions/revisions must be established from current catalog evidence before any guarded content write. Backend 038 was already installed as `20261031095842`; this content batch does not apply or replay a migration.

## Local verification

```sh
python tests/verify-cses-statement-samples.py
node --test tests/cses-statements-batch01.test.mjs
CHROMIUM_PATH=/path/to/chromium python tests/browser/cses-statements-batch01.py
```

Four sample answers and six independent boundary cases passed, including the 64-bit count. Both native schema/SQL tests passed against the exact checked-in 038 SQL in an isolated PGlite fixture: identifiers and references were preserved, CAS rejected stale revisions, the original allocator and fixture progress were unchanged, and the catalog retained the lazy metadata-only contract. Chromium verified all four existing routes in both languages at both desktop and phone sizes, using bundled MathJax and synthetic Supabase responses. No production write, migration replay or publication was performed during preparation.
