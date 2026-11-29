# Bilingual CSES statement batch 53

The anonymous catalog at 16:30:49 UTC on 2026-11-29 showed 1064 active
problems and 401 native statements. All six scoped rows were active at
revision 1 and had neither native statement field. The
[135 candidate](../../supabase/135-cses-bilingual-statements-batch53.sql)
pins exact identifiers, numbers, revisions, PostgreSQL JSONB body hashes,
and the native validator definitions installed by 091. It adds only the
six statements and provenance, with one history edit per row. Existing
metadata, visibility, progress, allocator and access remain unchanged.

| Catalog | Official task | Reviewed statement semantics and sample |
| --- | --- | --- |
| 583 | [MST Edge Cost](https://cses.fi/problemset/task/3409) | Include the specified edge, minimize the entire spanning tree weight independently for each edge, and keep input order. The source guarantees a connected, simple, undirected graph. Sample: 10, 8, 8, 8, 9, 8. |
| 584 | [Network Breakdown](https://cses.fi/problemset/task/1677) | Each listed undirected connection is permanently removed. Count components after each removal, including isolated computers, with no initial-state count. Sample: 2, 2, 3. |
| 585 | [Tree Coin Collecting I](https://cses.fi/problemset/task/3114) | Minimize total traversals from the requested start to the requested end while visiting at least one coin vertex. Endpoints count; detours and zero-length routes are allowed when valid. Sample: 2, 3, 0, 4. |
| 586 | [Tree Coin Collecting II](https://cses.fi/problemset/task/3149) | Same route definition as I, but all coin vertices must be visited. Coins are the same for each independent query. Sample: 6, 5, 6, 8. |
| 587 | [Tree Isomorphism I](https://cses.fi/problemset/task/1700) | Compare adjacency under a vertex bijection that preserves root 1, not arbitrary vertex numbers. Sample: NO, YES. The global n bound sums one n per test. |
| 588 | [Tree Isomorphism II](https://cses.fi/problemset/task/1701) | Compare the unrooted trees, so an isomorphism may move the vertex labeled 1. On the same examples as I, the output is YES, YES. |

Both language views credit CSES Problem Set and identify Antti Laaksonen as
listed project contact. They identify the English rephrasing and Mongolian
translation and link the official task, the
[CC BY-NC-SA 4.0 deed](https://creativecommons.org/licenses/by-nc-sa/4.0/),
and the [official notice](https://cses.fi/problemset/text/2433). This
license covers the adaptations and their unchanged samples, not the
surrounding site code. Both views state the official standard I/O
convention. Provenance pins task and license hashes. All source sample
text is unchanged. No source task-body figures were present.

Verification:
- Independently compute all official outputs. 1,080 seeded small
  comparisons pit spanning tree enumeration against MST exchange, forward
  connectivity against reverse insertion, explicit walks against tree
  distance/subtree formulas, and permutation enumeration against exact
  rooted/unrooted canonicalization. Boundary fixtures cover 100,000
  vertices and 200,000 distinct edges, spanning tree weights beyond
  32-bit, all failures including an initially disconnected case, 200,000
  tree vertices and queries, same endpoints, 100,000-vertex tree pairs,
  1,000 tests at the aggregate bound, and moving a root without changing
  the unrooted tree.
- Four Node/PGlite tests install 091 before exact 135, check native policy
  and save semantics, reject a stale late row atomically, touch only the
  six statement/history pairs, preserve allocator/progress/sentinel, and
  reject replay.
- Chromium opens six actual route entries in Mongolian and English in
  desktop dark and 390 px light (24 combinations). Exact sample spacing,
  MathJax, I/O text, and attribution links render without page errors or
  page-wide horizontal overflow. Only the catalog transport is mocked.

Reproduce from the repository root:

    CSES_BATCH53_SOURCE_DIR=/path/to/captured-source python tests/verify-cses-statement-batch53.py
    CSES_BATCH53_PUBLIC_FIXTURE=/path/to/public-before.json node --test --test-concurrency=1 tests/cses-{statements-batch53,batch53-guarded-sql}.test.mjs
    CHROMIUM_PATH=/path/to/chromium python tests/browser/cses-statements-batch53.py

No production write or push was performed.
