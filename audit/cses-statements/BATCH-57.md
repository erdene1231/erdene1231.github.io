# Bilingual CSES statement batch 57

The anonymous catalog at 2026-11-29 16:45:57 UTC showed 1064 active
problems and 434 native statement flags. All six scoped rows were
active at revision 1 and lacked both native fields.
[SQL 141](../../supabase/141-cses-bilingual-statements-batch57.sql)
requires exact IDs, CSES metadata, revisions, PostgreSQL body hashes,
and both installed post-091 statement validators plus the 077 graph
validator fingerprint. It adds only statements and provenance plus one
history edit per target. Metadata, visibility, allocation and progress
stay unchanged.

| Catalog | Official CSES task | Verified distinction |
| --- | --- | --- |
| 607 | [Permutation Inversions](https://cses.fi/problemset/task/2229) | Count permutations with exactly k strict inversions, not at most k. Preserve all six permutations in the original demonstration. |
| 608 | [Counting Bishops](https://cses.fi/problemset/task/2176) | A placement is a set of k occupied cells with no shared diagonal in either direction. Keep the official lower bound k ≥ 1 and upper bound n². |
| 609 | [Counting Sequences](https://cses.fi/problemset/task/2228) | Each of 1 through k occurs at least once; positions are ordered. Preserve both original valid sequences. |
| 610 | [Grid Paths II](https://cses.fi/problemset/task/1078) | Exact right/down single-cell moves, traps specified in row-column order, distinct trapped positions, neither endpoint trapped. |
| 611 | [Counting Permutations](https://cses.fi/problemset/task/1075) | Forbidden consecutive values are adjacent in either order. Count arrangements, rather than construct an example. |
| 612 | [Grid Completion](https://cses.fi/problemset/task/2429) | Exactly one A and one B per row and column in the completed grid; the given A/B cells stay fixed and the two letters never occupy the same cell. |

Each output is reduced modulo 10^9+7. No task page in this batch
contains an illustration. Both language versions credit CSES Problem Set,
link the original tasks, state the English rephrasing and Mongolian
translation, and link the
[CC BY-NC-SA 4.0 deed](https://creativecommons.org/licenses/by-nc-sa/4.0/)
and the [official CSES notice](https://cses.fi/problemset/text/2433).
Antti Laaksonen is the project contact listed by the notice, not the
individual task author. The license covers these adaptations and their
unchanged samples, not the surrounding website or code.

Verification:
- All six sample pairs are preserved byte for byte and independently
  computed, including the six inversion witnesses and two onto
  sequences printed in the official problem text. Bounds, source
  fingerprints and time/memory limits matched the primary HTML.
- 900 seeded comparisons passed, using independent enumeration,
  recurrence or dense-grid checks against inversion DP, separate
  chessboard diagonals, onto counting, sparse path subtraction,
  adjacent-value inclusion-exclusion, and two disjoint constrained
  permutations. Maximum-dimension cases cover all 124,751 inversion
  buckets for n=500, both chessboard bounds, one-million-long
  sequences, a million-by-million path grid with 1,000 traps,
  n=1000 beautiful permutations and n=500 grid completion.
- Exact local PostgreSQL/native tests pass 4/4 without skips. Old
  statement and graph validators and a late stale row reject
  atomically. Six statement edits create six history events; unrelated
  state is unchanged and replay is rejected.
- Actual Chromium opens all six existing routes in both languages in
  desktop dark and 375 px mobile light (24 combinations). It verifies
  the exact sample blocks, all formula renderings including the example
  vectors, standard streams, source and license links, and no visible
  overflow or page errors. Only catalog transport is simulated.

Reproduction:

    CSES_BATCH57_SOURCE_DIR=/path/to/source-57 python tests/verify-cses-statement-batch57.py
    CSES_BATCH57_PUBLIC_FIXTURE=/path/to/public-before.json node --test --test-concurrency=1 tests/cses-{statements-batch57,batch57-guarded-sql}.test.mjs
    CHROMIUM_PATH=/path/to/chromium python tests/browser/cses-statements-batch57.py

No production write or push was performed.
