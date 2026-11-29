# Bilingual CSES statement batch 46

The anonymous catalog at 16:07:57 UTC on 2026-11-29 showed 1064 active
problems and 356 native statements. All six scoped rows were active at
revision 1 without a native statement or provenance. The
[124 candidate](../../supabase/124-cses-bilingual-statements-batch46.sql)
pins their exact identifiers, numbers, revisions, PostgreSQL body hashes
and the validator definitions installed by 091. It adds only the statement
and provenance to each row and records one corresponding history edit.
Existing metadata, tags, visibility, access, progress and allocator stay unchanged.

| Catalog | Official task | Reviewed statement semantics and sample |
| --- | --- | --- |
| 541 | [Sliding Window Mex](https://cses.fi/problemset/task/3219) | Use the smallest missing **nonnegative** integer, so the result can be zero and input may contain zero. Repeated copies do not change whether a value is present. Sample: 0, 3, 2, 2, 0, 2. |
| 542 | [Sliding Window Median](https://cses.fi/problemset/task/1076) | For even k choose the smaller of the middle two values, not their mean. Sort conceptually per window, preserving multiplicities. Sample: 3, 4, 5, 5, 2, 1. |
| 543 | [Sliding Window Cost](https://cses.fi/problemset/task/1077) | Add absolute changes needed to equalize the entries and minimize independently per window. Output costs, not the common value. Sample: 2, 2, 5, 7, 7, 1. |
| 544 | [Sliding Window Inversions](https://cses.fi/problemset/task/3223) | Count pairs whose left value is strictly greater than their right value. Equal values and pairs outside the window do not count. Sample: 0, 1, 1, 1, 2, 0. |
| 545 | [Sliding Window Advertisement](https://cses.fi/problemset/task/3227) | The largest rectangle lies entirely within the current window and fence. It may span a strict subset of the boards, and its height is bounded by the shortest board it overlaps. Sample: 5, 6, 9, 6, 6, 4. |
| 546 | [Hidden Integer](https://cses.fi/problemset/task/3112) | This is the official interactive protocol, not a stdin/stdout sample pair. There is no initial input. Ask at most 30 strict comparison questions, obey the inclusive range, print a newline and flush after every line, then report the answer and terminate. Both languages retain the full seven-line official dialogue. |

The five window statements retain ordinary native sequential examples.
Hidden Integer is eligible for the installed native read-only protocol-v1
viewer through its existing interactive tag. Its original level (Practice),
tags and metadata are not overwritten to make it eligible. Identical
transcripts in Mongolian and English add [program]/[grader] labels only
for display; removing these labels gives the source text byte for byte.
The labels are explicitly not printable protocol text. The Erdene Club
reader does not run submissions; use the linked official CSES judge.

Both language views credit CSES Problem Set, identify Antti Laaksonen
as the listed contact and link the original task, the
[CC BY-NC-SA 4.0 deed](https://creativecommons.org/licenses/by-nc-sa/4.0/),
and the [official notice](https://cses.fi/problemset/text/2433). The license
covers these English rephrasings and Mongolian translations and their
official examples, not the surrounding site code. Provenance pins task-page
and notice hashes. The ordinary sample bytes and dialogue payloads keep
original whitespace and ending newlines.

Verification:
- Five source sample pairs checked independently, with 750 seeded
  comparisons covering missing values, lower medians, absolute adjustment
  costs, strict inversions and subwindow rectangles. Boundary fixtures reach
  200,000 entries, mex equal to window length, duplicate medians, costs
  approaching 10¹⁴, 19,999,900,000 inversions, and area 2×10¹⁴. The
  recorded judge dialogue was independently replayed, including equality
  producing NO and no reply after the answer. A further 1,174 judge
  simulations plus full-range endpoints verify the 30-question boundary.
- Four Node/PGlite tests install 091 before the exact 124 SQL. They verify
  ordinary and protocol policy and saves, 3112's existing tag and rejection
  without it, late stale-row rollback, exact properties/history for six rows,
  and preservation of sentinel/allocator/progress plus replay rejection.
- Chromium verifies six native problem routes in Mongolian and English
  at desktop dark and 390 px light (24 combinations). Samples, literal
  dialogue, visible read-only status/no submit button, rendered math,
  attribution, and overflow/page-error checks all pass. Only catalog
  transport is mocked.

Reproduce from the repository root:

    CSES_BATCH46_SOURCE_DIR=/path/to/captured-source python tests/verify-cses-statement-batch46.py
    CSES_BATCH46_PUBLIC_FIXTURE=/path/to/public-before.json node --test --test-concurrency=1 tests/cses-{statements-batch46,batch46-guarded-sql}.test.mjs
    CHROMIUM_PATH=/path/to/chromium python tests/browser/cses-statements-batch46.py

No production write or push was performed.
