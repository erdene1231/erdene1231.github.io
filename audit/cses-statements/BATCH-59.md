# Bilingual CSES statement batch 59

The anonymous catalog at 2026-11-29 16:53:37 UTC showed 1064 active
problems and 452 native statement flags. All six scoped rows were
active at revision 1 and lacked both native fields.
[SQL 145](../../supabase/145-cses-bilingual-statements-batch59.sql)
pins the exact IDs, numbers, revisions, canonical body fingerprints,
and post-091 statement and 077 graph validators. It adds only new
statement/provenance values and one history edit per target.
Other metadata, visibility, allocation and progress remain unchanged.

| Catalog | Official CSES task | Reviewed distinction |
| --- | --- | --- |
| 619 | [Distinct Values Splits](https://cses.fi/problemset/task/3190) | Contiguous, nonempty segments; prohibit repetition within a segment, not across segments. Preserve all six official example splits. |
| 620 | [Swap Game](https://cses.fi/problemset/task/1670) | Minimize side-adjacent swaps on a 3 × 3 board, not arbitrary swaps. Preserve the publisher’s row-major target as a native editable array. The primary page has no separate constraints heading. |
| 621 | [Beautiful Permutation II](https://cses.fi/problemset/task/3175) | Require the lexicographically least valid permutation. Consecutive values cannot be adjacent in either order. Preserve both the constructive sample and NO SOLUTION pair. |
| 622 | [Multiplication Table](https://cses.fi/problemset/task/2422) | The size is odd and strictly below one million. Keep repeated values when taking the median; transcribe the original 3 × 3 example and its sorted multiset. |
| 623 | [Bubble Sort Rounds I](https://cses.fi/problemset/task/3151) | Count left-to-right passes until first sorted, not pair swaps or an additional no-change check. Preserve all three official intermediate arrays. |
| 624 | [Bubble Sort Rounds II](https://cses.fi/problemset/task/3152) | Print the resulting array after exactly k left-to-right passes, including k=0. Equal elements are not out of order. |

Both versions credit CSES Problem Set, link each original, identify the
English rephrasing and Mongolian translation, and link the
[CC BY-NC-SA 4.0 deed](https://creativecommons.org/licenses/by-nc-sa/4.0/)
and [official CSES notice](https://cses.fi/problemset/text/2433).
Antti Laaksonen is named as the project contact, not as individual
task author. The license applies to the adaptations and retained
examples, not to the surrounding site or code.

The only primary figures are the inline mathematical matrices on 1670
and 2422. Their exact rows and columns are presented as editable native
array diagrams with localized captions and readable table cells.
No external illustration, raster asset, or reader control is added.
The original matrix markup is covered by the source HTML fingerprint.

Verification:
- Seven original input/output pairs matched bytes including final
  newlines. Exact constraints and time/memory matched, and every cell
  of the two primary matrices matched its native array. The six split
  explanations, sorted multiplication values, and three bubble-sort
  snapshots were independently recomputed.
- 900 seeded comparisons passed using exhaustive cuts, independent
  single- and bidirectional searches, lexicographic enumeration, brute
  median sorting and literal bubble passes. Upper bounds cover
  200,000 entries, one billion passes, a million-element permutation,
  the exact 999,999-sized multiplication-table median by rank and all
  362,880 swap-game configurations reachable via side-adjacent moves.
- Four zero-skip local PostgreSQL/native tests passed. Old validators
  and a stale last target roll back atomically. The exact six updates
  and six history edits preserve other state, with replay rejected.
- Actual Chromium (24 language/viewport combinations) confirms both
  native arrays fit at 375 px with all cells intact and readable,
  exact samples, MathJax, attribution and standard streams, and no
  page errors or horizontal overflow. Only catalog transport is mocked.

Reproduction:

    CSES_BATCH59_SOURCE_DIR=/path/to/source-59 python tests/verify-cses-statement-batch59.py
    CSES_BATCH59_PUBLIC_FIXTURE=/path/to/public-before.json node --test --test-concurrency=1 tests/cses-{statements-batch59,batch59-guarded-sql}.test.mjs
    CHROMIUM_PATH=/path/to/chromium python tests/browser/cses-statements-batch59.py

No production write or push was performed.
