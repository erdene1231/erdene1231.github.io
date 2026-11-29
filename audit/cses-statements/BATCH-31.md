# Bilingual CSES statement batch 31

The anonymous catalog read on 2026-11-29 at 15:22:33 UTC showed 1064 active
problems and 264 native statements. The six scoped rows were active at revision
1 and lacked the statement and provenance fields. The
[103 candidate](../../supabase/103-cses-bilingual-statements-batch31.sql)
pins those identities, numbers, revisions, exact PostgreSQL body hashes and
the native validator definitions installed by 091. It adds only each bilingual
statement and its provenance and records a history edit for each row. Existing
problem metadata, allocator, visibility, progress and access stay unchanged.

| Catalog | Official task | Reviewed statement semantics and sample |
| --- | --- | --- |
| 451 | [Permutation Rounds](https://cses.fi/problemset/task/3398) | Move the element at position i to pᵢ simultaneously with every other element. Find the first positive round that restores order, then reduce that number modulo 10⁹+7. The official example has four rounds; both versions preserve all four intermediate arrays in order. |
| 452 | [Bracket Sequences I](https://cses.fi/problemset/task/2064) | Count strings of the given full length, with equal numbers of opening/closing brackets and no negative prefix balance. All five literal strings from the length-six source example are included. |
| 453 | [Bracket Sequences II](https://cses.fi/problemset/task/2187) | The first k characters are fixed; only append the rest, and do not read k separately. Impossible prefixes have count zero. The sample has exactly the two retained completions. |
| 454 | [Counting Necklaces](https://cses.fi/problemset/task/2209) | Colors have distinct labels and a color can be reused; only circular rotations identify necklaces. A reflected arrangement counts as the same only if a rotation already makes it match. The official 4-pearl/3-color example has 24 classes. |
| 455 | [Counting Grids](https://cses.fi/problemset/task/2210) | Identify black/white colorings under square rotations only: 0°, 90°, 180°, and 270°. Reflection and swapping black/white are not operations. The 4×4 example has 16,456 classes. |
| 456 | [Fibonacci Numbers](https://cses.fi/problemset/task/1722) | Use zero-based indexing and the three original recurrence/base definitions. The example asks for index 10 and returns 55; index 0 is valid and returns 0. |

Both views credit CSES Problem Set, identify Antti Laaksonen as the listed
project contact, and link the original task, the
[CC BY-NC-SA 4.0 deed](https://creativecommons.org/licenses/by-nc-sa/4.0/),
and the [official CSES notice](https://cses.fi/problemset/text/2433). The
license covers the rephrased English and Mongolian translation and their
unchanged examples, not the surrounding site code. Both views state the
standard I/O convention. Official sample strings are byte-exact, including
ending newlines; source and license notice hashes are pinned.

Verification:
- Independent official sample computations and all intermediate notes.
  873 exhaustive permutations verify simultaneous positional movement and
  positive cycle orders, with an LCM above signed 64-bit and 200,000-position
  boundaries. 480 randomized comparisons test bracket enumeration versus
  reflection formulas, labeled necklace orbits versus two independent
  Burnside sums, and Fibonacci iteration versus matrices and fast doubling.
  Explicit reflection counterexamples distinguish rotations-only from
  dihedral equivalence, and direct grid enumeration/cycle decomposition
  witness the square-grid formulas. Includes the one-million bracket/pearl
  bounds, grid-side odd/even bounds near 10⁹, and Fibonacci index 10¹⁸.
- Node native policy, structure, samples and editor save. Exact local PGlite
  installs 091 before 103. A late stale row rolls the whole transaction back;
  successful application adds only the six expected rows' statement fields
  and history edits. Sentinel, allocator and progress remain unchanged and
  replay fails.
- Chromium covers all six native routes in Mongolian and English at
  1440 px dark and 390 px light (24 combinations). It checks byte-exact
  samples, source links, MathJax in the original explanations and
  no page errors or page-wide overflow. Only catalog transport is mocked.

Reproduce from the repository root:

    CSES_BATCH31_SOURCE_DIR=/path/to/captured-source python tests/verify-cses-statement-batch31.py
    CSES_BATCH31_PUBLIC_FIXTURE=/path/to/public-before.json node --test --test-concurrency=1 tests/cses-{statements-batch31,batch31-guarded-sql}.test.mjs
    CHROMIUM_PATH=/path/to/chromium python tests/browser/cses-statements-batch31.py

No production write or push was performed.
