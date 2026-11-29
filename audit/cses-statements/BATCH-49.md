# Bilingual CSES statement batch 49

The anonymous catalog snapshot at 2026-11-29 16:15:09 UTC showed
1064 active problems and 374 native statement flags. All six scoped
rows already existed at revision 1 and lacked both native fields.
[SQL 129](../../supabase/129-cses-bilingual-statements-batch49.sql)
guards their exact identities, source metadata, revisions, canonical
PostgreSQL body fingerprints, both installed post-091 statement
validators, and the installed 077 diagram validator definition.
It adds only statement and provenance and records one edit per target.
Visibility, counts, unrelated metadata, allocator, and progress stay
unchanged.

| Catalog | Official CSES task | Verified distinction |
| --- | --- | --- |
| 559 | [Xor Pyramid Diagonal](https://cses.fi/problemset/task/3194) | Use adjacent entries of the row below. Print the leftmost entries starting at the bottom and finishing at the peak. |
| 560 | [Xor Pyramid Row](https://cses.fi/problemset/task/3195) | The peak is row 1; print all k entries of row k from the top, left to right. |
| 561 | [SOS Bit Problem](https://cses.fi/problemset/task/1654) | Count in the published order: subset, superset, then nonzero intersection. Occurrences are counted separately, including the queried occurrence where appropriate. |
| 562 | [And Subset Count](https://cses.fi/problemset/task/3141) | Count nonempty subsets of positions, including distinct choices of equal-valued entries. Output exact-AND buckets from 0 through n, each reduced modulo 10^9+7. |
| 563 | [Inverse Inversions](https://cses.fi/problemset/task/2214) | Any permutation with exactly the requested inversion count is accepted; the bound n(n−1)/2 can exceed 32 bits. |
| 564 | [Monotone Subsequences](https://cses.fi/problemset/task/2215) | Use the longest of both increasing and decreasing subsequences; they need not be contiguous. Accept any exact witness or IMPOSSIBLE if none exists. |

Both language views credit CSES Problem Set, link the exact original
task, and describe the English rephrasing and Mongolian translation.
The first two also identify the redrawing of the shared
[original pyramid figure](https://cses.fi/file/382652cc16953396bbaeeabf0e98daec74a4bda09afb8db8da0e67870205fc76)
as the same editable, 36-cell triangular graph used by #558. The
three primary tasks reference a byte-identical original PNG. All 36
entries are preserved in their eight original centered rows and in the
reader's accessible figure description. Both language views link the
original PNG beside the credit, without embedding it, and pin its binary
SHA-256 in provenance. Both languages link
the [CC BY-NC-SA 4.0 deed](https://creativecommons.org/licenses/by-nc-sa/4.0/)
and [official CSES notice](https://cses.fi/problemset/text/2433).
The notice credits Antti Laaksonen as project contact, not the
individual task author. The license applies to these adaptations and
examples, not the surrounding site or code.

Verification:
- Exact primary constraints, time/memory, official task and license
  hashes, byte-identical I/O for all six, and every pyramid cell
  were checked independently. All three constructive sample witnesses
  and the one impossible case were verified (the latter exhaustively).
- 900 deterministic differential checks plus upper-bound tests:
  row-by-row pyramid simulation versus bit algebra; direct pair counts
  and subset enumeration versus mask transforms; inversion witnesses
  by Fenwick counting; and independent increasing/decreasing dynamic
  programs. Upper-bound cases include 200,000-entry arrays, a
  20-bit value domain, a 499,999,500,000-inversion permutation of one
  million numbers, and exact feasibility at the monotone threshold.
- Four zero-skip native/local PostgreSQL checks pass. The fixture
  reconstructs and fingerprints the exact 069/074/077 graph validator;
  the graph model also survives an editable Graph Studio round trip.
  Old statement or graph validators and a stale final target reject atomically. Six intended updates
  produce six history edits; no collateral change, stale editor save,
  or migration replay is allowed.
- Real Chromium opens the six existing routes in dark desktop and
  light mobile in both languages (24 combinations). It checks
  MathJax, license/source links, sample bytes, all 36 visible labels and
  accessible descriptions for both artboards, viewport fit and no page
  errors. The artboards do not embed a raster image or editor controls.
  Only catalog transport is simulated.

Reproduction:

    CSES_BATCH49_SOURCE_DIR=/path/to/source-49 python tests/verify-cses-statement-batch49.py
    CSES_BATCH49_PUBLIC_FIXTURE=/path/to/public-before.json node --test --test-concurrency=1 tests/cses-{statements-batch49,batch49-guarded-sql}.test.mjs
    CHROMIUM_PATH=/path/to/chromium python tests/browser/cses-statements-batch49.py

No production write or push was performed.
