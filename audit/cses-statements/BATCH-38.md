# Bilingual CSES statement batch 38

The anonymous catalog snapshot at 2026-11-29 15:44:12 UTC contained 1064
active problems and 310 native statements. All six existing scoped rows
were revision 1 and lacked both native statement fields. The content-only
[SQL 113 candidate](../../supabase/113-cses-bilingual-statements-batch38.sql)
guards exact identities, numbers, revisions, CSES metadata, PostgreSQL
body hashes and installed post-091 validators. It changes no unrelated
fields, counts, allocator, visibility or progress; each edited row gets one
audit record.

| Catalog | Official CSES task | Reviewed meaning and sample |
| --- | --- | --- |
| 493 | [Substring Distribution](https://cses.fi/problemset/task/2110) | Exact distinct contiguous strings counted separately for every length 1 through n. The sample answers are 2, 2, 2, 1. |
| 494 | [Point Location Test](https://cses.fi/problemset/task/2189) | Left and right are relative to the direction from the first point to the second. TOUCH means anywhere on the infinite line, not only inside the defining segment. |
| 495 | [Line Segment Intersection](https://cses.fi/problemset/task/2190) | Closed segments intersect if they have at least one common point; endpoints, endpoint-to-interior contact and collinear overlap count. Collinear but disjoint segments do not intersect. |
| 496 | [Polygon Area](https://cses.fi/problemset/task/2191) | Output the exact doubled unsigned area, including the closing edge, for either boundary orientation. The sample gives 16. |
| 497 | [Point in Polygon](https://cses.fi/problemset/task/2192) | Separate strict interior, exterior, and boundary; a vertex is also boundary. The official page lists both 3 ≤ n,m ≤ 1000 and 1 ≤ m ≤ 1000. Both are reproduced explicitly without guessing the intended lower query limit. |
| 498 | [Polygon Lattice Points](https://cses.fi/problemset/task/2193) | Print strictly interior integer points first, then boundary points. Edge corners count once. The exact sample is 6 8. |

Both language views credit CSES Problem Set, link their original task,
identify the rephrased English and Mongolian translation, and link the
[CC BY-NC-SA 4.0 deed](https://creativecommons.org/licenses/by-nc-sa/4.0/)
and [official CSES notice](https://cses.fi/problemset/text/2433). That notice
lists Antti Laaksonen as the project contact, not as an individually credited
task author. The license applies to the adaptation and unchanged examples,
not other site code or content. The payload pins official page and rights
notice fingerprints, preserves exact sample bytes after HTML unescaping,
and keeps the standard stream convention and limits in both languages.

Verification:
- Six exact official samples and 900 deterministic differential checks.
  Substring-length counts use direct sets for the independent oracle;
  geometry cross-checks integer orientation against fractional lines,
  segments against rational parameter intervals, signed area against
  rational integration, interior/boundary against rational rays, and lattice
  counts against direct point enumeration. Boundary checks include collinear
  points beyond the segment, nearly collinear large integer points,
  touching/overlap/disjoint segments, both polygon orientations, concavity,
  and doubled area 8×10¹⁸ at the official coordinate bound. One-query
  parsing is checked synthetically; no claim is made about judge data at
  either of the two published lower query bounds.
- Native JS policy/prose lint, exact installed 091 validator/CAS, and exact
  local 113 rollback, history and scope checks. Old definitions are rejected
  before writes, a stale final target rolls back the whole batch, and valid
  application edits exactly six rows and records exactly six history
  entries without touching unrelated state. Replay is rejected.
- Actual Chromium opens all six native routes simultaneously verified in
  English and Mongolian at dark-desktop and narrow light-mobile widths (24
  combinations). It checks MathJax, literal code blocks, both published
  bounds, visible source/license links and no page-wide overflow or errors.
  Only catalog transport is simulated.

Reproduction:

    CSES_BATCH38_SOURCE_DIR=/path/to/source-38 python tests/verify-cses-statement-batch38.py
    CSES_BATCH38_PUBLIC_FIXTURE=/path/to/public-before.json node --test --test-concurrency=1 tests/cses-{statements-batch38,batch38-guarded-sql}.test.mjs
    CHROMIUM_PATH=/path/to/chromium python tests/browser/cses-statements-batch38.py

No production write or push was performed.
