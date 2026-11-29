# Bilingual CSES statement batch 39

At 15:44:53 UTC on 2026-11-29, the anonymous catalog showed 1064 active
problems and 316 native statements. All six scoped problems were active
at revision 1 and lacked both native statement fields. The
[114 candidate](../../supabase/114-cses-bilingual-statements-batch39.sql)
pins their identifiers, numbers, revisions, PostgreSQL JSONB body hashes
and the validator definitions installed by 091. It adds only the native
statement and provenance to each row and records six history edits. No
problem metadata, progress, allocator, access or visibility changes.

| Catalog | Official task | Reviewed statement semantics and sample |
| --- | --- | --- |
| 499 | [Minimum Euclidean Distance](https://cses.fi/problemset/task/2194) | The input points are distinct. Return only the smallest squared distance, an integer; do not return a witness point pair or square root. The sample minimum squared distance is 2. |
| 500 | [Convex Hull](https://cses.fi/problemset/task/2195) | Include every supplied point on the hull boundary, including collinear points along an edge. All supplied points are distinct and hull area is positive. Output may use any order; the four points appear in the source's exact sample order. |
| 501 | [Maximum Manhattan Distances](https://cses.fi/problemset/task/3410) | Respect insertion order and print one answer per prefix, with 0 immediately after the first insertion. The input points are distinct, not necessarily the individual coordinates. Sample: 0, 3, 4, 4, 7. |
| 502 | [All Manhattan Distances](https://cses.fi/problemset/task/3411) | Sum the Manhattan distances of unordered pairs once apiece, not a maximum or two contributions per pair. Distinctness is of points; coordinate ties are allowed. Sample: 36. |
| 503 | [Intersection Points](https://cses.fi/problemset/task/1740) | All nondegenerate segments are horizontal or vertical. The source guarantees no parallel intersections and no intersection at any endpoint, so valid crossings are interior to both segments. Sample: 2. |
| 504 | [Line Segments Trace I](https://cses.fi/problemset/task/3427) | All segments have integer slopes and span both x=0 and x=m. Output the maximum height at each integer x, including endpoints; arbitrarily many segments may tie or overlap without changing the output. Sample: 10, 8, 6, 5, 5, 6. |

Both views credit CSES Problem Set, link each original problem and the
[CC BY-NC-SA 4.0 deed](https://creativecommons.org/licenses/by-nc-sa/4.0/)
and the [official notice](https://cses.fi/problemset/text/2433). Antti
Laaksonen is identified as the listed project contact. The rephrased English
and Mongolian translation with their unchanged examples are covered by
that license, not the surrounding site code. Both views state the source's
standard I/O conventions, preserve all official sample bytes including
final newlines, and pin the task and notice hashes.

Verification:
- All source samples recomputed independently, with convex-hull witness
  verification insensitive to accepted output order. 840 seeded cases
  compare brute geometry with closest pair divide-and-conquer, strict-turn
  hull chains, Manhattan extrema and prefix sums, crossing sweep, and an
  exact integer envelope. Cases exercise collinear boundary points,
  repeated coordinates on distinct points, empty pairs, overlapping trace
  segments, tied heights, and event positions without illegal endpoint
  crossings. Extreme fixtures cover a squared distance of 8×10¹⁸,
  a valid Manhattan sum exceeding signed 64-bit under the stated bounds,
  2.5 billion distinct crossings, and full 200,000-point or 100,000-segment
  scales.
- Four Node/PGlite tests install 091 before 114, covering native statement
  policy and saves, late stale rollback, only the six statement/history
  pairs, unchanged sentinel, allocator and progress, and replay rejection.
- Chromium checks all six native routes in Mongolian and English, in
  desktop dark and 390 px light (24 combinations). Exact sample whitespace,
  MathJax, I/O conventions, attribution links, no page errors and no
  horizontal overflow pass. Only catalog transport is mocked.

Reproduce from the repository root:

    CSES_BATCH39_SOURCE_DIR=/path/to/captured-source python tests/verify-cses-statement-batch39.py
    CSES_BATCH39_PUBLIC_FIXTURE=/path/to/public-before.json node --test --test-concurrency=1 tests/cses-{statements-batch39,batch39-guarded-sql}.test.mjs
    CHROMIUM_PATH=/path/to/chromium python tests/browser/cses-statements-batch39.py

No production write or push was performed.
