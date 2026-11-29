# Bilingual CSES statement batch 60

The anonymous catalog at 16:53:13 UTC on 2026-11-29 showed 1064 active
problems and 452 native statements. The six scoped rows were active and
had neither statement field. Advertisement was at revision 2; the other
five were at revision 1. The
[146 candidate](../../supabase/146-cses-bilingual-statements-batch60.sql)
pins exact identifiers, numbers, revisions, PostgreSQL JSONB body hashes,
the native validators installed by 091, and the current graph validator
from 077. It adds only the six statements and provenance, with one history
edit per row. Existing metadata, visibility, progress, allocator and access
remain unchanged.

| Catalog | Official task | Reviewed statement semantics and sample |
| --- | --- | --- |
| 625 | [Nearest Campsites I](https://cses.fi/problemset/task/3306) | For every free campsite take its minimum Manhattan distance to a reserved site, then maximize those distances. Sample: 5, attained by the free site on the right. |
| 626 | [Nearest Campsites II](https://cses.fi/problemset/task/3307) | Report each free site's minimum Manhattan distance, preserving the input order. Sample: 2 for the left site and 5 for the right. |
| 627 | [Advertisement](https://cses.fi/problemset/task/1142) | Find the largest rectangle that fits fully within the fence of unit-width boards; use the stated board order. Sample: 10. |
| 628 | [Special Substrings](https://cses.fi/problemset/task/2186) | Every letter appearing anywhere in the original string must occur equally often in a qualifying substring. Keep all five source witness strings. |
| 629 | [Counting LCM Arrays](https://cses.fi/problemset/task/3169) | Count arrays of positive integers whose every consecutive pair has the specified LCM. Preserve all three sample cases and all eleven arrays in the first case's explanation. |
| 630 | [Square Subsets](https://cses.fi/problemset/task/3193) | Count indexed subsets of the input with square product, including the empty subset (product 1). Equal values at different positions are distinct choices. Sample: 4. |

Both language views credit CSES Problem Set and identify Antti Laaksonen as
listed project contact. They identify the English rephrasing and Mongolian
translation and link the official task, the
[CC BY-NC-SA 4.0 deed](https://creativecommons.org/licenses/by-nc-sa/4.0/),
and the [official notice](https://cses.fi/problemset/text/2433). This
license covers the adaptations, figure and unchanged samples, not the
surrounding site code. Both views state the official standard I/O
convention. Provenance pins task and license hashes.

Both campsites tasks refer to the same
[original illustration](https://cses.fi/file/45b7b852bdf48b322f1483feefeabeda616551cec6714a282481c84e32a748d5).
The verified native replacement reproduces the eight-by-eight grid, the
four orange tents and the two green marked sites in the correct cells.
Each language version presents one editable artboard in the original
sample explanation, with no new visible caption, reader controls or
embedded raster. No other source task contains a figure.

Verification:
- Compute all six official answers and validate the source witnesses and
  map positions. 800 seeded comparisons check quadrant sweeps against
  direct distances, histogram stacks against all intervals, whole-string
  alphabet substring counts against explicit counts, LCM transfers
  against divisor enumeration, and parity rank against exact subset
  products. A further 1,000 maximum-range LCM cases compare matrix and
  polynomial powers. Boundary checks include 100,000 free plus 100,000
  reserved sites, extreme coordinates and tied distances, 64-bit area
  and substring counts, and 5,000 duplicate or square subset values.
- Four Node/PGlite tests install the exact graph and statement validators,
  check native policy and portable graph round trips, reject a stale row
  atomically, touch only the six statement/history pairs, preserve
  allocator/progress/sentinel, and reject replay.
- Chromium checks all six actual routes in Mongolian and English at
  desktop dark and 390 px light. Both sample maps render 56 native
  shapes, preserve the free-site coordinates and show no extra controls.
  Graph Studio imports and exports the map unchanged at both widths.
  The catalog transport is mocked.

Reproduce from the repository root:

    CSES_BATCH60_SOURCE_DIR=/path/to/captured-source python tests/verify-cses-statement-batch60.py
    CSES_BATCH60_PUBLIC_FIXTURE=/path/to/public-before.json node --test --test-concurrency=1 tests/cses-{statements-batch60,batch60-guarded-sql}.test.mjs
    CHROMIUM_PATH=/path/to/chromium python tests/browser/cses-statements-batch60.py

No production write or push was performed.
