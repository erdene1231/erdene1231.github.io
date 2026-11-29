# Bilingual CSES statement batch 61

The anonymous catalog at 16:59:28 UTC on 2026-11-29 showed 1064 active
problems and 454 native statements. All six scoped rows were active at
revision 1 and had neither native statement field. The
[148 candidate](../../supabase/148-cses-bilingual-statements-batch61.sql)
pins exact identifiers, numbers, revisions, PostgreSQL JSONB body hashes,
and the native validator definitions installed by 091. It adds only the
six statements and provenance, with one history edit per row. Existing
metadata, visibility, progress, allocator and access remain unchanged.

| Catalog | Official task | Reviewed statement semantics and sample |
| --- | --- | --- |
| 631 | [Subarray Sum Constraints](https://cses.fi/problemset/task/3294) | Enforce every inclusive interval sum, including negative sums. Output any valid array within the separate absolute bound of 10¹⁵ or NO. The original five-number witness is preserved. |
| 632 | [Water Containers Moves](https://cses.fi/problemset/task/3213) | Starting empty, leave exactly x in A; on a pour, exhaust the sender or fill the receiver. Minimize total fluid volume across fills, empties and transfers, not move count. Preserve the six-command vocabulary, the no-op restriction, and the exact six-move sample costing 19. |
| 633 | [Water Containers Queries](https://cses.fi/problemset/task/3214) | Decide reachability of the same goal in A for each case, without a cost or move witness. All seven source cases are preserved. |
| 634 | [Stack Weights](https://cses.fi/problemset/task/2425) | Weight labels are ordinal; a result must hold for every compatible assignment of weights. Keep the literal `>`, `<`, and `?` symbols and both source examples showing ambiguity. |
| 635 | [Maximum Average Subarrays](https://cses.fi/problemset/task/3301) | For each ending index choose the longest of the maximum-average subarrays, and print lengths. Preserve all five averages and the 4.5/length-4 witness at index 5. |
| 636 | [Subsets with Fixed Average](https://cses.fi/problemset/task/3302) | Count non-empty subsets by position, not distinct values or contiguous intervals. The average must equal the target exactly. Sample: 7. |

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
- Independently verify the official samples and witnesses. 960 seeded
  comparisons check prefix potentials and weighted union, shortest paths
  and finite relaxation, reachability and GCD, order-only weight
  guarantees and concrete compatible weights, exact rational means and
  convex-hull geometry, and signed-sum DP versus direct subsets. Boundary
  cases include 200,000 constraints with a late contradiction, 1,000
  jug queries with coordinates up to 10⁹, a four-move route costing more
  water than the six-move optimum, both longest-average ties and
  near-equal averages, 200,000 elements, and duplicate-heavy 500-element
  subsets.
- Four Node/PGlite tests install 091 before exact 148, check native policy
  and save semantics, reject a stale late row atomically, touch only the
  six statement/history pairs, preserve allocator/progress/sentinel, and
  reject replay.
- Chromium opens all six native routes in both languages, desktop dark
  and 390 px light (24 combinations). Exact samples and inequality
  symbols, the six output commands, MathJax, I/O text and license links
  render without page errors or page-wide horizontal overflow. The
  catalog transport is mocked.

Reproduce from the repository root:

    CSES_BATCH61_SOURCE_DIR=/path/to/captured-source python tests/verify-cses-statement-batch61.py
    CSES_BATCH61_PUBLIC_FIXTURE=/path/to/public-before.json node --test --test-concurrency=1 tests/cses-{statements-batch61,batch61-guarded-sql}.test.mjs
    CHROMIUM_PATH=/path/to/chromium python tests/browser/cses-statements-batch61.py

No production write or push was performed.
