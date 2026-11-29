# Bilingual CSES statement batch 64

The anonymous public catalog at 2026-11-29 17:07:55 UTC showed 1064
active problems and 473 native statement flags. All six scoped rows
were already active at revision 1, with both native fields absent.
[SQL 151](../../supabase/151-cses-bilingual-statements-batch64.sql)
requires exact identities, revisions, canonical PostgreSQL body
fingerprints, and the installed post-091 statement and 077 graph
validators. It only adds statements and provenance plus one history edit
per target. Metadata, visibility, allocation, unrelated rows and
progress remain unchanged.

| Catalog | Official CSES task | Verified distinction |
| --- | --- | --- |
| 649 | [Knight Moves Queries](https://cses.fi/problemset/task/3218) | The unbounded board starts at row and column 1. Count ordinary chess knight moves from each query point to (1,1), independently. |
| 650 | [K Subset Sums I](https://cses.fi/problemset/task/3108) | Use all subsets of positions, including the empty subset with sum 0. Signed and repeated sums remain separate entries. |
| 651 | [K Subset Sums II](https://cses.fi/problemset/task/3109) | Only subsets of exactly m positions count. Preserve signed values, duplicate sums and the exact binomial bound on k. |
| 652 | [Increasing Array II](https://cses.fi/problemset/task/2132) | The target is nondecreasing, not strictly increasing. Each operation can increase or decrease one value by one. |
| 653 | [Food Division](https://cses.fi/problemset/task/1189) | Totals match and food moves by one unit between neighbors in either direction on a circle, including across the last-to-first link. Preserve the sample transfers. |
| 654 | [Swap Round Sorting](https://cses.fi/problemset/task/1698) | Each round contains disjoint pairs, so an index participates at most once. Minimize rounds rather than swaps and retain both official intermediate states. |

The six primary task pages include no illustrations. Both language
views credit CSES Problem Set, link each exact original, identify the
English restatement and Mongolian translation, and link the
[CC BY-NC-SA 4.0 deed](https://creativecommons.org/licenses/by-nc-sa/4.0/)
and the [official CSES notice](https://cses.fi/problemset/text/2433).
Antti Laaksonen is listed as project contact, not as individual
author. The license applies to the bilingual adaptations and retained
examples, not the surrounding code or website.

Verification:
- Six official samples and all source constraints, time/memory, and
  example trace values matched exactly. The official swap-round
  witness was checked for disjointness, every intermediate state,
  sorted result and minimum round count.
- 900 seeded independent comparisons use bounded positive-board
  BFS, exhaustive subset enumeration, a direct nondecreasing DP,
  physical unit-transfer BFS, and matching enumeration. Maximum
  tests cover 100,000 knight queries with 10^9 coordinates, positions
  near the board corner, 200,000 entries and returned sums of signed
  64-bit magnitude with duplicates, exact circular transfer costs,
  and sorting a single 200,000-position cycle.
- Four zero-skip local native/PostgreSQL checks pass. Old statement
  or graph policy and a stale final target roll back atomically.
  Six changes produce exactly six audit edits, preserve other state,
  and reject replay.
- Actual Chromium opens all six routes in both languages at desktop
  dark and 375 px mobile light widths (24 combinations). It checks
  exact sample strings, typeset formulas, source and rights links,
  standard streams, and no page errors or horizontal overflow. Only
  catalog transport is simulated.

Reproduction:

    CSES_BATCH64_SOURCE_DIR=/path/to/source-64 python tests/verify-cses-statement-batch64.py
    CSES_BATCH64_PUBLIC_FIXTURE=/path/to/public-before.json node --test --test-concurrency=1 tests/cses-{statements-batch64,batch64-guarded-sql}.test.mjs
    CHROMIUM_PATH=/path/to/chromium python tests/browser/cses-statements-batch64.py

No production write or push was performed.
