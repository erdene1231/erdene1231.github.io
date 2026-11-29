# Bilingual CSES statement batch 44

The anonymous catalog at 16:02:54 UTC on 2026-11-29 showed 1064 active
problems and 349 native statements. All six scoped rows were active at
revision 1 and had neither native statement field. The
[122 candidate](../../supabase/122-cses-bilingual-statements-batch44.sql)
pins exact identifiers, numbers, revisions, PostgreSQL JSONB body hashes,
and the native validator definitions installed by 091. It adds only the
six statements and provenance, with one history edit per row. Existing
metadata, visibility, progress, allocator and access remain unchanged.

| Catalog | Official task | Reviewed statement semantics and sample |
| --- | --- | --- |
| 529 | [Signal Processing](https://cses.fi/problemset/task/2113) | Slide the mask in its input orientation from first partial overlap to last, left to right. Output all n+m−1 overlap sums. The source explanation of the second output, 11, is preserved, and the complete sample is 3, 11, 13, 10, 16, 9, 4. |
| 530 | [New Roads Queries](https://cses.fi/problemset/task/2101) | Each undirected road joins the graph on its input day. Answer the earliest connecting day, 0 if the source is already the destination, and −1 when never connected. Sample: 2, −1, 4. |
| 531 | [Dynamic Connectivity](https://cses.fi/problemset/task/2133) | Apply the valid edge additions/removals in order. Count components, not edges, and include isolated vertices. The initial state precedes the k post-event answers. Sample: 2, 2, 2, 1. |
| 532 | [Parcel Delivery](https://cses.fi/problemset/task/2121) | Deliver all k parcels through directed links, counting capacity across all parcels and paying cost per parcel on each used link. Output only the optimal total or −1. The retained example sends one parcel through city 2 and two through city 3, for a cost of 750. |
| 533 | [Task Assignment](https://cses.fi/problemset/task/2129) | Output the minimum cost and a bijection between employees and tasks; any optimal witness is valid. The source assignment and its total (33) are preserved. |
| 534 | [Distinct Routes II](https://cses.fi/problemset/task/2130) | Exactly k directed routes share no directed teleporter across days, although rooms can be shared. Minimize the total number of teleporter uses and output each route's room count followed by its room labels. An impossible instance outputs only −1. The example's two four-room routes cost six coins; the exact source route and input spacing are preserved. |

Both language views credit CSES Problem Set and identify Antti Laaksonen as
listed project contact. They identify the English rephrasing and Mongolian
translation and link the official task, the
[CC BY-NC-SA 4.0 deed](https://creativecommons.org/licenses/by-nc-sa/4.0/),
and the [official notice](https://cses.fi/problemset/text/2433). This
license covers the adaptations and their unchanged samples, not the
surrounding site code. Both views state the official standard I/O
convention. Provenance pins task and license hashes. All official sample
bytes, including two trailing blanks in both the input and the output of
Distinct Routes II, are preserved.

Verification:
- Independently compute all six sample answers and check the weighted
  assignment and directed-route witnesses. 840 seeded comparisons exercise
  cross-correlation order, earliest connectivity, edge lifetimes,
  capacity-constrained path packing, and bijective assignment. Boundary
  fixtures include 200,000 elements per signal/mask, day zero/redundant roads,
  200,000 cities/roads/queries, 100,000 edge events, a flow case that needs
  reassignment of an earlier parcel, impossible routes, equal-cost
  assignments, shared rooms with distinct directed edges, and 499 routes.
- Four Node/PGlite tests install 091 before exact 122, check native policy
  and save semantics, reject a stale late row atomically, touch only the
  six statement/history pairs, preserve allocator/progress/sentinel, and
  reject replay.
- Chromium opens six actual route entries in Mongolian and English in
  desktop dark and 390 px light (24 combinations). Exact sample spacing,
  MathJax including source notes, I/O text, and attribution links render
  without page errors or page-wide horizontal overflow. The catalog
  transport is mocked; reading uses native site code.

Reproduce from the repository root:

    CSES_BATCH44_SOURCE_DIR=/path/to/captured-source python tests/verify-cses-statement-batch44.py
    CSES_BATCH44_PUBLIC_FIXTURE=/path/to/public-before.json node --test --test-concurrency=1 tests/cses-{statements-batch44,batch44-guarded-sql}.test.mjs
    CHROMIUM_PATH=/path/to/chromium python tests/browser/cses-statements-batch44.py

No production write or push was performed.
