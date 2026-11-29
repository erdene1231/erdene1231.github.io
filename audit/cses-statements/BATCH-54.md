# Bilingual CSES statement batch 54

The anonymous catalog at 16:35:03 UTC on 2026-11-29 showed 1064 active
problems and 408 native statements. All six scoped rows were active at
revision 1 and had neither native statement field. The
[137 candidate](../../supabase/137-cses-bilingual-statements-batch54.sql)
pins exact identifiers, numbers, revisions, PostgreSQL JSONB body hashes,
and the native validator definitions installed by 091. It adds only the
six statements and provenance, with one history edit per row. Existing
metadata, visibility, progress, allocator and access remain unchanged.

| Catalog | Official task | Reviewed statement semantics and sample |
| --- | --- | --- |
| 589 | [Flight Route Requests](https://cses.fi/problemset/task/1699) | Add the fewest directed flights so that every distinct request can travel, allowing layovers. No route witness is printed. Preserve the source example's four direct connections and the path from 3 to 4 via 1 and 2. |
| 590 | [Critical Cities](https://cses.fi/problemset/task/1703) | Report cities on every feasible directed route from 1 to n, including both endpoints. Count, then sorted labels. Sample: 3 followed by 1, 2, 5. |
| 591 | [Visiting Cities](https://cses.fi/problemset/task/1203) | Report cities shared by every cheapest route, not every feasible route or a single selected cheapest path. Count, then sorted labels. Sample: 4 followed by 1, 3, 4, 5. |
| 592 | [Graph Coloring](https://cses.fi/problemset/task/3308) | Optimize the number of colors for the given simple graph, and supply an optimal coloring in vertex order. Each color label is between 1 and k. The example coloring is preserved, but other optimal witnesses are accepted. |
| 593 | [Bus Companies](https://cses.fi/problemset/task/3158) | A company ticket connects any pair of its listed cities at that company's price. Read two lines per company and enforce the total incidence bound. Output all city distances including city 1; sample 0, 5, 4, 4, 3. |
| 594 | [Split into Two Paths](https://cses.fi/problemset/task/3358) | Assign every vertex of the DAG to exactly one directed path. Edges need not all be used, one path may be empty, and any valid witness is accepted. Both original examples appear in order: the exact two output path lines in the positive case, then the negative case. |

Both language views credit CSES Problem Set and identify Antti Laaksonen as
listed project contact. They identify the English rephrasing and Mongolian
translation and link the official task, the
[CC BY-NC-SA 4.0 deed](https://creativecommons.org/licenses/by-nc-sa/4.0/),
and the [official notice](https://cses.fi/problemset/text/2433). This
license covers the adaptations and their unchanged samples, not the
surrounding site code. Both views state the official standard I/O
convention. Provenance pins task and license hashes. All seven official
input/output pairs are unchanged. No source task-body figures were present.

Verification:
- Independently compute all seven official answers and check the example
  flight, coloring, and path-cover witnesses. 576 seeded small cases
  compare graph enumeration with directed reachability structure, explicit
  routes with deletion and shortest-route counting, complete color
  assignments with symmetry-reduced search, company cliques with incidence
  graphs, and vertex partitions with matching. Boundary cases include
  equal-price routes and a more expensive bypass, cycles, 64-bit costs,
  limits on vertices, edges and company incidence, 16-color and empty
  graphs, both witness alternatives, and an empty path.
- Four Node/PGlite tests install 091 before exact 137, check native policy
  and save semantics, reject a stale late row atomically, touch only the
  six statement/history pairs, preserve allocator/progress/sentinel, and
  reject replay.
- Chromium opens the six actual route entries in Mongolian and English,
  desktop dark and 390 px light (24 combinations). Exact sample spacing,
  both numbered examples for the final task, MathJax including source
  notes, I/O text, and attribution links render without page errors or
  page-wide horizontal overflow. The catalog transport is mocked.

Reproduce from the repository root:

    CSES_BATCH54_SOURCE_DIR=/path/to/captured-source python tests/verify-cses-statement-batch54.py
    CSES_BATCH54_PUBLIC_FIXTURE=/path/to/public-before.json node --test --test-concurrency=1 tests/cses-{statements-batch54,batch54-guarded-sql}.test.mjs
    CHROMIUM_PATH=/path/to/chromium python tests/browser/cses-statements-batch54.py

No production write or push was performed.
