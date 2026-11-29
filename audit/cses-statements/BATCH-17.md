# Bilingual CSES statement batch 17

The anonymous public API snapshot at 2026-11-29 14:22:52 UTC contained 1064
active problems and 171 native statements. The six existing targets lacked
both native fields, all at revision 1. The content-only
[082 candidate](../../supabase/082-cses-bilingual-statements-batch17.sql)
checks exact IDs, numbers, revisions, CSES references, titles and URLs, canonical
body hashes and native validation fingerprints. Each resulting edit adds only
the two native fields and one history entry. No inserts, publishing controls,
sequence updates or progress changes are included.

| Catalog | Official CSES task | Reviewed meaning and official sample |
| --- | --- | --- |
| 367 | [Shortest Routes I](https://cses.fi/problemset/task/1671) | One-way flights, start at 1, all cities reachable, and weighted distances shown in city order: 0, 5, 2. Parallel flights are not deduplicated incorrectly. |
| 368 | [Shortest Routes II](https://cses.fi/problemset/task/1672) | Two-way roads and a shortest-distance answer for each query, including −1 for unreachable pairs. Both directions and a disconnected city are verified. |
| 369 | [High Score](https://cses.fi/problemset/task/1673) | One-way tunnels allow repeated traversal and signed gains. Sample maximum is 5. Only a reachable positive cycle that still allows finishing at room n can cause unbounded score and the −1 sentinel. |
| 370 | [Flight Discount](https://cses.fi/problemset/task/1195) | At most one flight gets the coupon; it rounds that single fare down to an integer after halving. The sample costs 2. With positive original fares and distinct endpoints, at least one fare can always be reduced. |
| 371 | [Flight Routes](https://cses.fi/problemset/task/1196) | k distinct routes may repeat a city and may tie in price; print exactly k fares. Both 4-cost paths and the 7-cost path from the official example are described. |
| 372 | [Round Trip II](https://cses.fi/problemset/task/1678) | Directed flights and at least one city other than the repeated start. The sample lists four labels for a cycle visiting three distinct cities. |

Both language views credit CSES Problem Set, link the specific source, identify
the rephrased English and Mongolian translation, and link the
[CC BY-NC-SA 4.0 deed](https://creativecommons.org/licenses/by-nc-sa/4.0/) and
[official CSES license notice](https://cses.fi/problemset/text/2433). The notice
lists Antti Laaksonen as project contact, not as an individually credited author
of these tasks. The license applies to this adaptation and the unchanged
examples, and does not relicense the surrounding website or code. Viewable
limits, literal code-block characters and final newlines are preserved; all
source and notice fingerprints are recorded with the payload.

Verification:
- Independent directed and undirected shortest-path oracles, maximum score and
  relevant positive-cycle enumeration, two-state coupon checking, fare-count
  and route-heap models, and directed cycle witness plus reachability.
  All six source examples and 720 deterministic differential checks passed.
  Boundary checks include losing-money paths, positive cycles irrelevant to the
  destination, true unbounded scores, odd fares, exactly one discounted edge,
  tied fares and repeated cities, and distances bigger than 32-bit integers.
- Native JS validation and the installed native 038 validator, lazy catalog
  behavior and optimistic revision CAS. Exact local 082 execution includes
  a late stale row and full rollback, six exact content-only edits with
  history, unaffected sentinel/allocator/progress, and rejected replay.
- Chromium checks all six native routes in both languages on dark desktop and
  light mobile (24 combinations), with real MathJax, literal samples,
  source/license links and no page-wide overflow. It confirms the floor
  expression and the three illustrated route formulas render. Only the
  catalog transport is simulated.

Reproduction (repository root):

    CSES_BATCH17_SOURCE_DIR=/path/to/source-17 python tests/verify-cses-statement-batch17.py
    CSES_BATCH17_PUBLIC_FIXTURE=/path/to/public-before.json node --test --test-concurrency=1 tests/cses-{statements-batch17,batch17-guarded-sql}.test.mjs
    CHROMIUM_PATH=/path/to/chromium python tests/browser/cses-statements-batch17.py

No production write or push was performed during candidate preparation.
