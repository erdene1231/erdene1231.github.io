# Bilingual CSES statement batch 67

The anonymous catalog at 17:16:40 UTC on 2026-11-29 showed 1064 active
problems and 491 native statements. All six scoped rows were active at
revision 1 and had neither native statement field. The
[154 candidate](../../supabase/154-cses-bilingual-statements-batch67.sql)
pins exact identifiers, numbers, revisions, PostgreSQL JSONB body hashes,
and the native validator definitions installed by 091. It adds only the
six statements and provenance, with one history edit per row. Existing
metadata, visibility, progress, allocator and access remain unchanged.

| Catalog | Official task | Reviewed statement semantics and sample |
| --- | --- | --- |
| 667 | [Book Shop II](https://cses.fi/problemset/task/1159) | Respect the budget and the separate stock of each title; maximize pages, not copies. Preserve the three-plus-one book witness with price 9 and 28 pages. |
| 668 | [GCD Subsets](https://cses.fi/problemset/task/3161) | Count non-empty indexed subsets for each exact GCD k from 1 to n, modulo 1,000,000,007. Equal values are separate positions. |
| 669 | [Minimum Cost Pairs](https://cses.fi/problemset/task/3402) | Choose exactly k disjoint pairs for each k through floor(n/2). The costs are absolute differences; equal-valued elements at different positions may form a pair. Preserve all four optimal source pairings as explanation. |
| 670 | [Same Sum Subsets](https://cses.fi/problemset/task/3425) | Provide two disjoint non-empty equal-sum subsets, each with its count then its contents. Keep the source IMPOSSIBLE token and exact sum bound. Sample subsets: {2,3} and {5}. |
| 671 | [Mex Grid Queries](https://cses.fi/problemset/task/1157) | Find the smallest missing nonnegative integer from the union of cells to the left and above, using 1-based row y then column x. |
| 672 | [Maximum Building II](https://cses.fi/problemset/task/1148) | Count placements on empty cells for each height and width, not just the largest area. Output height-indexed rows and width-indexed columns; preserve the sample's three trailing blank characters and its five-place 2×4 explanation. |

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
- Independently compute all official answers, confirm each source
  witness, and run 4,896 differential checks: stock combinations vs
  binary bundles, literal subset GCDs vs divisor inversion, unrestricted
  pairings vs consecutive-pair DP and heap contraction, disjoint subset
  enumeration vs collision recovery, explicit two-dimensional MEX vs
  the XOR formula, and direct rectangle enumeration vs histogram
  contributions. Boundary checks include a budget of 100,000 with
  100 titles, both 200,000-entry tasks, a 40-element equal-sum witness at
  the exact sum bound, near-maximum MEX coordinates, and the full
  1,000×1,000 dimension table with a 64-bit aggregate checksum.
- Four Node/PGlite tests install 091 before exact 154, check native policy
  and save semantics, reject a stale late row atomically, touch only the
  six statement/history pairs, preserve allocator/progress/sentinel, and
  reject replay.
- Chromium opens all six existing routes in both languages at desktop
  dark and 390 px light (24 combinations). Exact samples, trailing
  spaces, MathJax, I/O text, and attribution links render without page
  errors or page-wide horizontal overflow. The catalog transport is
  mocked.

Reproduce from the repository root:

    CSES_BATCH67_SOURCE_DIR=/path/to/captured-source python tests/verify-cses-statement-batch67.py
    CSES_BATCH67_PUBLIC_FIXTURE=/path/to/public-before.json node --test --test-concurrency=1 tests/cses-{statements-batch67,batch67-guarded-sql}.test.mjs
    CHROMIUM_PATH=/path/to/chromium python tests/browser/cses-statements-batch67.py

No production write or push was performed.
