# Bilingual CSES statement batch 65

The anonymous catalog at 17:11:59 UTC on 2026-11-29 showed 1064 active
problems and 479 native statements. All six scoped rows were active at
revision 1 and had neither native statement field. The
[152 candidate](../../supabase/152-cses-bilingual-statements-batch65.sql)
pins exact identifiers, numbers, revisions, PostgreSQL JSONB body hashes,
and the native validator definitions installed by 091. It adds only the
six statements and provenance, with one history edit per row. Existing
metadata, visibility, progress, allocator and access remain unchanged.

| Catalog | Official task | Reviewed statement semantics and sample |
| --- | --- | --- |
| 655 | [Binary Subsequences](https://cses.fi/problemset/task/2430) | Construct a shortest bit string with exactly n distinct non-empty subsequences. Identical strings from different position choices count once. Preserve the sample 101 and its six listed subsequences. |
| 656 | [School Excursion](https://cses.fi/problemset/task/1706) | Requests require both children to choose the same attraction, including transitive constraints. Emit the size-n feasibility bit string indexed from 1. Preserve the possible Korkeasaari counts 1, 4, and 5. |
| 657 | [Coin Grid](https://cses.fi/problemset/task/1709) | Clear rows or columns to remove all coins in as few moves as possible, then give any optimal witness. Keep lowercase o and the original sample's row/column operations. |
| 658 | [Grid Coloring II](https://cses.fi/problemset/task/3312) | Change every cell to a different letter from the same three-letter alphabet. Only side-adjacent cells must differ. Keep the original legal recoloring and the IMPOSSIBLE token. |
| 659 | [Programmers and Artists](https://cses.fi/problemset/task/2426) | Fill both exact quotas with disjoint applicants and sum the selected-role scores. Preserve the 9+4+7=20 source assignment. |
| 660 | [Removing Digits II](https://cses.fi/problemset/task/2174) | A subtraction uses a digit in the current value, not the initial value. Minimize the number of moves all the way to zero. Preserve the five-move sample trajectory. |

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
- Independently recompute the source answers or check the constructive
  witnesses. 34,734 differential checks combine binary subsequence
  enumeration and arithmetic reconstruction, direct excursion assignments
  and grouped bitsets, exhaustive coin covers and matching certificates,
  exhaustive recoloring and implication graphs, hiring assignments and
  partition heaps, and digit DP and decimal block processing. Boundary
  checks include n=10⁶ subsequences, 100,000 coupled or independent
  children, full/empty 100-square coin grids, a 500-by-500 recoloring,
  an impossible grid, 64-bit scores at 200,000 applicants, and the
  full 10¹⁸ digit-subtraction endpoint.
- Four Node/PGlite tests install 091 before exact 152, check native policy
  and save semantics, reject a stale late row atomically, touch only the
  six statement/history pairs, preserve allocator/progress/sentinel, and
  reject replay.
- Chromium opens all six existing routes in both languages at desktop
  dark and 390 px light (24 combinations). Exact samples, MathJax,
  literal lowercase coin markers and the impossible token, I/O text, and
  license links render without page errors or page-wide horizontal
  overflow. The catalog transport is mocked.

Reproduce from the repository root:

    CSES_BATCH65_SOURCE_DIR=/path/to/captured-source python tests/verify-cses-statement-batch65.py
    CSES_BATCH65_PUBLIC_FIXTURE=/path/to/public-before.json node --test --test-concurrency=1 tests/cses-{statements-batch65,batch65-guarded-sql}.test.mjs
    CHROMIUM_PATH=/path/to/chromium python tests/browser/cses-statements-batch65.py

No production write or push was performed.
