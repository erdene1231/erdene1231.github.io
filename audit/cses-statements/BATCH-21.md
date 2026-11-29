# Bilingual CSES statement batch 21

At 2026-11-29 14:53:28 UTC, the anonymous catalog showed 1064 active
problems and 206 native statements. The six existing targets lacked both
native fields. #391–395 were at revision 1, while #396 was at revision 2.
The [090 candidate](../../supabase/090-cses-bilingual-statements-batch21.sql)
checks their exact IDs, numbers, revisions, CSES metadata and PostgreSQL body
hashes, and uses the installed native validator. It changes only the two
statement fields, increments each guarded revision, and records each edit
without changing publication state, problem counts, allocator or progress.

| Catalog | Official CSES task | Reviewed meaning and sample |
| --- | --- | --- |
| 391 | [Download Speed](https://cses.fi/problemset/task/1694) | Directed connections have separate capacity limits; the total rate can combine simultaneous flows and relays. The sample maximum is 6. The official bound permits n=1 and is preserved unchanged; the numerical flow oracle uses distinct endpoints and does not invent same-endpoint behavior. |
| 392 | [Police Chase](https://cses.fi/problemset/task/1695) | Close existing undirected streets in both directions. The two official closures disconnect bank and harbor, and one closure cannot. |
| 393 | [School Dance](https://cses.fi/problemset/task/1696) | Use only allowed pairs, with each student in at most one. The official two pairs are legal and attain the maximum. |
| 394 | [Distinct Routes](https://cses.fi/problemset/task/1711) | Each directed teleporter may be used at most once across all days. Routes may share rooms but not edges; output one room count and ordered list for each route. The official two routes are legal and optimal. |
| 395 | [Static Range Sum Queries](https://cses.fi/problemset/task/1646) | Sum an immutable 1-based inclusive interval, including singleton queries. Sample answers: 11, 2, 24, 4. |
| 396 | [Static Range Minimum Queries](https://cses.fi/problemset/task/1647) | Find the minimum in an immutable 1-based inclusive interval. Sample answers: 2, 1, 1, 4. |

Both language views credit CSES Problem Set, link the original tasks, identify
the rephrased English and Mongolian translation, and link the
[CC BY-NC-SA 4.0 deed](https://creativecommons.org/licenses/by-nc-sa/4.0/)
and [official CSES notice](https://cses.fi/problemset/text/2433).
Antti Laaksonen is identified as the project contact listed there, not as an
individually credited author of these tasks. The license applies to the
adaptation and unchanged examples, not unrelated site code or content.
The official conventions for standard input and output, exact limits and
all sample characters including final newlines are retained in both languages.
Source and notice SHA-256 fingerprints are included in the structured payload.

Verification:
- The raw official inputs, outputs and their actual numerical results or
  witnesses were independently checked. The harness compares augmentation
  with exhaustive cuts, undirected closures with direct reachability,
  bipartite matching with exhaustive assignment, edge-disjoint flow paths
  with feasible route sets, and range prefix/segment results with inclusive
  direct slices. 900 deterministic differential checks plus large capacities
  and sums, reroutes, reused-edge rejection and interval endpoint checks pass.
- Native JS policy/math prose, the exact installed 038 validation path and
  lazy catalog behavior, and exact 090 local transaction protection. A late
  stale target at revision 2 causes an atomic rollback. The successful
  apply changes only the exact six rows, adds six edit records, preserves
  allocator and progress, and rejects replay.
- Real Chromium renders the six native routes on desktop dark and mobile
  light in both languages (24 combinations). MathJax, literal samples,
  standard streams text, visible licenses, and no page-wide overflow/errors
  are checked. Only catalog transport is simulated.

Reproduction:

    CSES_BATCH21_SOURCE_DIR=/path/to/source-21 python tests/verify-cses-statement-batch21.py
    CSES_BATCH21_PUBLIC_FIXTURE=/path/to/public-before.json node --test --test-concurrency=1 tests/cses-{statements-batch21,batch21-guarded-sql}.test.mjs
    CHROMIUM_PATH=/path/to/chromium python tests/browser/cses-statements-batch21.py

No production write or push was performed.
