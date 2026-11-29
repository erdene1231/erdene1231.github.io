# Bilingual CSES statement batch 51

The anonymous catalog snapshot at 2026-11-29 16:24:34 UTC showed
1064 active problems and 388 native statement flags. The six scoped
rows already existed at revision 1, with both native fields absent.
[SQL 132](../../supabase/132-cses-bilingual-statements-batch51.sql)
requires those exact task identities, revisions, canonical PostgreSQL
body fingerprints, the installed post-091 statement validators, and the
077 graph validator fingerprint. It only adds the statement and
provenance, and records one edit per target. Visibility, metadata,
allocator, unrelated rows, and progress are unchanged.

| Catalog | Official CSES task | Verified behavior |
| --- | --- | --- |
| 571 | [Nearest Shops](https://cses.fi/problemset/task/3303) | Use two-way road distance. A shop in the starting city never counts, and an unreachable qualifying shop yields −1. |
| 572 | [Prüfer Code](https://cses.fi/problemset/task/1134) | The smallest-labeled current leaf determines the next code entry via its sole neighbor. Reconstruct the labeled tree and accept any ordering of its edges. |
| 573 | [Tree Traversals](https://cses.fi/problemset/task/1702) | The binary tree has distinct labels and ordered left/right subtrees. The first node of each preorder interval is the root; postorder visits that root last. |
| 574 | [Course Schedule II](https://cses.fi/problemset/task/1757) | Optimize positions of courses 1, 2, and so on in that priority order. This is not the usual lexicographically smallest list of course labels. Input always has a valid schedule. |
| 575 | [Acyclic Graph Edges](https://cses.fi/problemset/task/1756) | Direct each original edge exactly once and prohibit directed cycles. Do not add a simplicity requirement that the source does not state. |
| 576 | [Strongly Connected Edges](https://cses.fi/problemset/task/2177) | The source does require a simple undirected graph. A valid orientation permits directed travel from every vertex to every other; otherwise print only IMPOSSIBLE. |

The six primary sources contain no statement illustrations. Both language
views credit CSES Problem Set, link the exact original, identify the
English rephrasing and Mongolian translation, and link the
[CC BY-NC-SA 4.0 deed](https://creativecommons.org/licenses/by-nc-sa/4.0/)
and [official CSES notice](https://cses.fi/problemset/text/2433).
Antti Laaksonen appears as project contact, not as the individual author
of these tasks. The license covers the adapted bilingual conditions and
unchanged samples, not the surrounding code or site.

Verification:
- Six official samples matched byte for byte and all published constraints
  and time/memory limits matched. Direct BFS, independent tree encoder and
  traversal, exhaustive priority schedules, and graph connectivity and
  orientation checks validate the numeric answers and allowed witnesses.
- 900 deterministic differentials passed, with extra no-road, self-shop,
  bridge, disconnected components, and inverse order-priority boundaries.
  Maximum-size cases reached 100,000 vertices, 200,000 edges, a degenerate
  100,000-node ordered binary tree, and a 200,000-node Prüfer tree.
- Four zero-skip local PostgreSQL/native checks passed against the exact
  validator definitions. Drift of either statement or graph policy and a
  stale final row reject atomically. Six exact changes produce six audit
  entries, with no unrelated changes and no replay.
- Actual Chromium (24 language/viewport combinations) renders all six
  existing routes, validates the native samples, MathJax, links,
  standard streams and traversal definitions, and finds no page errors
  or horizontal overflow. Only catalog transport is simulated.

Reproduction:

    CSES_BATCH51_SOURCE_DIR=/path/to/source-51 python tests/verify-cses-statement-batch51.py
    CSES_BATCH51_PUBLIC_FIXTURE=/path/to/public-before.json node --test --test-concurrency=1 tests/cses-{statements-batch51,batch51-guarded-sql}.test.mjs
    CHROMIUM_PATH=/path/to/chromium python tests/browser/cses-statements-batch51.py

No production write or push was performed.
