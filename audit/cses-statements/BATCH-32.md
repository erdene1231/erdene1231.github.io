# Bilingual CSES statement batch 32

At the anonymous snapshot of 2026-11-29 15:27:02 UTC, the catalog had 1064
active problems and 272 native statements. These six existing targets
were all revision 1 and lacked both native fields. The content-only
[SQL 104 candidate](../../supabase/104-cses-bilingual-statements-batch32.sql)
guards the exact identities, numbers, revisions, CSES metadata and canonical
PostgreSQL body hashes, plus installed post-091 validator fingerprints.
It adds only statement and provenance with one audit edit per target.
No other attributes, counts, visibility, allocator or progress are changed.

| Catalog | Official CSES task | Reviewed meaning and source witness |
| --- | --- | --- |
| 457 | [Throwing Dice](https://cses.fi/problemset/task/1096) | Ordered dice-outcome sequences have faces 1–6; the target reaches 10¹⁸. Sample 8 gives 125, and the three sum-10 explanations are preserved. |
| 458 | [Graph Paths I](https://cses.fi/problemset/task/1723) | Count directed walks of exactly k edges, allowing vertex and edge revisits. Both eight-edge official routes are kept as formulas and independently checked edge by edge. |
| 459 | [Graph Paths II](https://cses.fi/problemset/task/1724) | Minimize total traversal weight subject to exactly k directed edges; a repeated edge contributes its weight again. The official minimum is 27; no such walk yields −1. |
| 460 | [System of Linear Equations](https://cses.fi/problemset/task/3154) | Solve all congruences modulo 10⁹+7 with canonical nonnegative residues. Any solution is allowed; print only −1 if inconsistent. The exact official vector satisfies every row. |
| 461 | [Sum of Four Squares](https://cses.fi/problemset/task/3355) | Four nonnegative integers, zero and repeated values allowed. The aggregate input sum is at most 10⁷, in addition to the individual bounds. All three constructive examples pass. |
| 462 | [Triangle Number Sums](https://cses.fi/problemset/task/3406) | Minimize number of positive triangular summands, with repetitions allowed. Official decomposition examples and the five outputs are retained. |

Both language views credit CSES Problem Set and link the original, identify
the rephrased English and Mongolian translation, and link the
[CC BY-NC-SA 4.0 deed](https://creativecommons.org/licenses/by-nc-sa/4.0/)
and [official CSES notice](https://cses.fi/problemset/text/2433). Antti
Laaksonen is the listed project contact, not an individually credited
task author. The license applies to this adaptation and unchanged examples,
not the surrounding site or code. Official source/notice fingerprints,
standard streams and exact sample characters/final newlines are preserved.

Verification:
- Exact literal official input/output pairs and all supplementary examples
  independently validated. Ordered dice direct DP and polynomial recurrence,
  step-wise graph DP and explicit route witnesses, modular equation substitution
  and small exhaustive field assignments, direct four-square arithmetic and
  exhaustive witnesses, and independent triangular DP cover 900 deterministic
  differential checks. Boundary checks include 10¹⁸ dice, k=10⁹ and 10¹⁸ total
  graph weight, a 500-variable system, zero squares, and triangular input up
  to the vicinity of 10¹².
- JS native policy/prose lint and exact post-091 validator/CAS. Local 104
  refuses the old fingerprints, rejects a late stale row atomically, updates
  and logs exactly six valid edits, preserves an unrelated sentinel, progress
  and allocator, and rejects replay.
- Real Chromium opens the existing routes in both languages at both desktop
  dark and mobile light widths (24 combinations). Checks include MathJax
  for both route witnesses, modulo equations, literal blocks and sample
  explanations, standard streams, license links and no page errors or
  horizontal overflow. Only catalog transport is simulated.

Reproduction:

    CSES_BATCH32_SOURCE_DIR=/path/to/source-32 python tests/verify-cses-statement-batch32.py
    CSES_BATCH32_PUBLIC_FIXTURE=/path/to/public-before.json node --test --test-concurrency=1 tests/cses-{statements-batch32,batch32-guarded-sql}.test.mjs
    CHROMIUM_PATH=/path/to/chromium python tests/browser/cses-statements-batch32.py

No production write or push was performed.
