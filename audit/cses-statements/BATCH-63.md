# Bilingual CSES statement batch 63

The anonymous catalog at 17:07:03 UTC on 2026-11-29 showed 1064 active
problems and 467 native statements. All six scoped rows were active at
revision 1 and had neither native statement field. The
[150 candidate](../../supabase/150-cses-bilingual-statements-batch63.sql)
pins exact identifiers, numbers, revisions, PostgreSQL JSONB body hashes,
and the native validator definitions installed by 091. It adds only the
six statements and provenance, with one history edit per row. Existing
metadata, visibility, progress, allocator and access remain unchanged.

| Catalog | Official task | Reviewed statement semantics and sample |
| --- | --- | --- |
| 643 | [Maximum Building I](https://cses.fi/problemset/task/1147) | Find the largest axis-aligned rectangle of empty cells. A dot marks an empty cell and an asterisk marks a tree. Preserve the literal forest layout and area 12. |
| 644 | [Sorting Methods](https://cses.fi/problemset/task/1162) | Solve four independent variants: adjacent swap, any swap, move to any position, and move to front. Keep the original order and sample counts 20, 6, 5, 6. |
| 645 | [Cyclic Array](https://cses.fi/problemset/task/1191) | Partition the positive array into minimum contiguous cyclic parts of sum at most k; each position belongs to one part. Preserve the sample's wraparound and its three consecutive groups. |
| 646 | [List of Sums](https://cses.fi/problemset/task/2414) | Reconstruct positive integers from the multiset of unordered indexed pair sums; repeated sums stay repeated. The guaranteed value bound k is not a separate input. Preserve both valid sample lists and the two introductory examples. |
| 647 | [Bouncing Ball Steps](https://cses.fi/problemset/task/3215) | Output 1-based row, column, and number of border-hit events after k steps. A corner reverses both directions but counts once; step zero has no hits. All six source cases are literal. |
| 648 | [Bouncing Ball Cycle](https://cses.fi/problemset/task/3216) | Output steps until the first return to the starting cell and the number of distinct cells visited, counting the start once. All four source cases are literal. |

Both language views credit CSES Problem Set and identify Antti Laaksonen as
listed project contact. They identify the English rephrasing and Mongolian
translation and link the official task, the
[CC BY-NC-SA 4.0 deed](https://creativecommons.org/licenses/by-nc-sa/4.0/),
and the [official notice](https://cses.fi/problemset/text/2433). This
license covers the adaptations and their unchanged samples, not the
surrounding site code. Both views state the official standard I/O
convention. Provenance pins task and license hashes. All six official
input/output pairs are unchanged. No source task-body figures were present.

Verification:
- Compute all official outputs independently and verify both valid
  pair-sum witnesses and the cyclic partition. 27,238 differential
  checks cover explicit rectangle scans versus histogram stacks, reverse
  sorting search versus the four combinatorial counts, rotation DP
  versus jump tables, pair-sum multiset reconstruction, and literal
  border motion versus folded coordinates and first-return arithmetic.
  Boundary checks include a 1,000-by-1,000 forest, 200,000 entries and
  inversion counts above 32 bits, 4,950 pair sums with entries near
  10⁹, exact corner and zero-step behavior, 1,000 test cases and cycle
  lengths near 2×10¹⁸.
- Four Node/PGlite tests install 091 before exact 150, check native policy
  and save semantics, reject a stale late row atomically, touch only the
  six statement/history pairs, preserve allocator/progress/sentinel, and
  reject replay.
- Chromium opens all six existing routes in both languages at desktop
  dark and 390 px light (24 combinations); exact samples, ordered
  methods, MathJax, I/O text and license links render without page errors
  or page-wide horizontal overflow. The catalog transport is mocked.

Reproduce from the repository root:

    CSES_BATCH63_SOURCE_DIR=/path/to/captured-source python tests/verify-cses-statement-batch63.py
    CSES_BATCH63_PUBLIC_FIXTURE=/path/to/public-before.json node --test --test-concurrency=1 tests/cses-{statements-batch63,batch63-guarded-sql}.test.mjs
    CHROMIUM_PATH=/path/to/chromium python tests/browser/cses-statements-batch63.py

No production write or push was performed.
