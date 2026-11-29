# Bilingual CSES statement batch 27

At 15:11:29 UTC on 2026-11-29, the anonymous catalog showed 1064 active
problems and 236 native statements. All six scoped rows were active at revision
1 and lacked both statement and provenance. The
[098 candidate](../../supabase/098-cses-bilingual-statements-batch27.sql)
pins those identifiers, numbers, revisions, PostgreSQL JSONB body hashes and
the native validator definitions installed by 091. It adds only these six
bilingual statements and their provenance and creates the six corresponding
history edits. No catalog metadata, visibility, progress, privileges or
problem numbering changes.

| Catalog | Official task | Reviewed statement semantics and sample |
| --- | --- | --- |
| 427 | [Distance Queries](https://cses.fi/problemset/task/1135) | Count edges, not vertices, on the unique path. The distance to the same vertex is zero. Sample: 1, 3, 2. |
| 428 | [Counting Paths](https://cses.fi/problemset/task/1136) | Count how many supplied paths contain each vertex, not how many edges are traversed. Include both endpoints, count a one-vertex path once, and count repeated input paths separately. Sample: 3, 1, 3, 1, 1. |
| 429 | [Subtree Queries](https://cses.fi/problemset/task/1137) | Root the tree at 1. The operation changes just one value by replacement and subsequent sums include the selected vertex and every descendant. Sample: 8, 10. |
| 430 | [Path Queries](https://cses.fi/problemset/task/1138) | After point assignments, sum values along the root-to-target path, including both endpoints and no siblings. For the root itself, return its own value. Sample: 11, 8. |
| 431 | [Path Queries II](https://cses.fi/problemset/task/2134) | Arbitrary endpoints, with a point assignment or maximum of current vertex values on the inclusive path. This is neither a root-path query nor a sum. Sample: 4, 3, with the original one-line spacing. |
| 432 | [Distinct Colors](https://cses.fi/problemset/task/1139) | Root the tree at 1. Count different colors in every inclusive subtree; repeated colors contribute only once and a single-vertex subtree has one color. Sample: 3, 1, 2, 1, 1. |

The original tasks and samples are credited to CSES Problem Set in both
languages, and Antti Laaksonen is identified as the listed project contact.
The source links, [CC BY-NC-SA 4.0 deed](https://creativecommons.org/licenses/by-nc-sa/4.0/)
and [official CSES notice](https://cses.fi/problemset/text/2433) accompany the
English rephrasing and Mongolian translation. That license covers the
adaptation and unchanged examples, not the surrounding site code. Both
versions specify the official standard I/O convention and preserve every
sample character, including final newlines. Provenance pins the checksums
of the source tasks and notice.

Verification:
- Independent breadth-first witnesses for each sample, compared with
  heavy-path intervals, postorder path differences, Fenwick subtree sums,
  range-to-point propagation for root paths, segment maximums and
  small-to-large color sets. 840 differential streams cover randomly
  relabeled rooted trees. Boundary cases include both same-vertex queries
  and repeated paths, point assignments to a smaller value, the correct
  root/leaf/sibling behavior, duplicate versus all-distinct color sets,
  a 200,000-vertex chain, and 200-trillion subtree and path sums.
- Native policy, MathJax syntax and native editor save checks. Local
  PGlite installs exact 091 before 098; a late stale row rolls back all
  earlier changes, successful application touches only the expected rows
  and history, existing rows/progress/allocator remain unchanged, and
  replay is rejected.
- Chromium checks all six route entries in Mongolian and English in desktop
  dark and 390 px light (24 combinations), including exact samples, input
  and output convention, math, attribution and responsive no-overflow
  rendering. Catalog transport is mocked; rendering uses native site code.

Reproduce from the repository root:

    CSES_BATCH27_SOURCE_DIR=/path/to/captured-source python tests/verify-cses-statement-batch27.py
    CSES_BATCH27_PUBLIC_FIXTURE=/path/to/public-before.json node --test --test-concurrency=1 tests/cses-{statements-batch27,batch27-guarded-sql}.test.mjs
    CHROMIUM_PATH=/path/to/chromium python tests/browser/cses-statements-batch27.py

No production write or push was performed.
