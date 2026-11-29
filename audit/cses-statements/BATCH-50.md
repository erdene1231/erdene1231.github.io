# Bilingual CSES statement batch 50

The anonymous catalog at 16:22:23 UTC on 2026-11-29 showed 1064 active
problems and 388 native statements. The six scoped rows were active at
revision 1, with both native statement fields absent. The
[131 candidate](../../supabase/131-cses-bilingual-statements-batch50.sql)
pins their identifiers, numbers, revisions, body hashes and installed
statement and diagram validator definitions (091 and 077). It adds only
the statements and their provenance and appends six matching history
edits. Existing metadata, visibility, numbering, progress and access stay
unchanged.

| Catalog | Official task | Reviewed statement semantics and sample |
| --- | --- | --- |
| 565 | [Third Permutation](https://cses.fi/problemset/task/3422) | The two input permutations already differ in every position. The output is any permutation of 1 through n that avoids both forbidden entries at each position, or IMPOSSIBLE. The sample output was verified as a witness, not assumed unique. |
| 566 | [Permutation Prime Sums](https://cses.fi/problemset/task/3423) | Output two complete permutations, with every paired sum prime; the two entries may both be 1, yielding 2. The exact sample includes two trailing spaces and all five explained sums. |
| 567 | [Chess Tournament](https://cses.fi/problemset/task/1697) | Meet every requested count exactly, including zero, with no self-games or repeat unordered matchups. Print the game count and any valid schedule, or IMPOSSIBLE. |
| 568 | [Distinct Sums Grid](https://cses.fi/problemset/task/3424) | Each value occurs n times in the entire grid, not once per row or column. Row and column sums must all differ across both groups. The sample retains four trailing spaces, and its explained set of ten sums is exact. |
| 569 | [Filling Trominos](https://cses.fi/problemset/task/2423) | Tile the entire board with L pieces of three cells. Side-neighbors share a letter exactly when they are in the same tile. Print YES and any conforming letter grid, or NO. The one native 4×6 figure matches every source cell color and the written sample. |
| 570 | [Grid Path Construction](https://cses.fi/problemset/task/2418) | Follow the specified 1-based row/column endpoints and visit each cell exactly once by side-adjacent steps. Print YES and any valid U/D/L/R string, or NO. One native 4×7 figure preserves precisely the sample's red path and endpoint cells. |

Both languages credit CSES Problem Set, identify Antti Laaksonen as
the listed contact, and link each original task, the
[CC BY-NC-SA 4.0 deed](https://creativecommons.org/licenses/by-nc-sa/4.0/)
and the [official notice](https://cses.fi/problemset/text/2433). The license
covers these adaptations, unchanged samples and redrawn figures, not the
surrounding site code. Both views state the official standard I/O convention.
Provenance pins source, license and official figure hashes. The figures are
editable native Graph Studio shapes with localized accessible captions and
links to the originals, not embedded images or special reader controls.

Verification:
- Independently check all sample witnesses and sample bytes, including
  whitespace and explanations. Exhaustively test small permutation
  impossibilities, verify the 100,000-position witnesses, cross-check chess
  degree realization against Erdős–Gallai, and check actual distinct-sum
  grids under the maximum n=1000. Additional tests cover exact cover for
  small tromino boards, a 100×99 labeled tiling, impossible endpoint cases
  and a 50×50 Hamiltonian witness. The original PNGs are checked
  pixel-by-pixel at each tromino cell center and along every possible grid
  path adjacency; graph data preserve all 24 colors, 28 board cells and 27
  path moves, with no repeated cells.
- Four Node/PGlite tests reconstruct the exact installed 069/074/077
  graph validator alongside 091 before testing 131. They verify lossless
  editing/export data for both actual diagrams, native save semantics,
  late stale rollback, exact statement/history edits, preserved sentinel,
  sequence and progress, and no replay.
- Chromium verifies six real routes at desktop dark and 390 px light
  in both languages (24 combinations). Both diagram tasks show exactly
  one native source-matching figure, with expected shapes, no raster or
  embedded controls, and valid attribution. Exact sample whitespace,
  math, I/O and no horizontal overflow or page errors are checked. Only
  catalog transport is mocked.

Reproduce from the repository root (the captured PNG checks use Pillow):

    CSES_BATCH50_SOURCE_DIR=/path/to/captured-source python tests/verify-cses-statement-batch50.py
    CSES_BATCH50_PUBLIC_FIXTURE=/path/to/public-before.json node --test --test-concurrency=1 tests/cses-{statements-batch50,batch50-guarded-sql}.test.mjs
    CHROMIUM_PATH=/path/to/chromium python tests/browser/cses-statements-batch50.py

No production write or push was performed.
