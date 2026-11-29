# Bilingual CSES statement batch 33

The anonymous catalog read at 15:28:13 UTC on 2026-11-29 showed
1064 active problems and 278 native statements. All six scoped rows were
active at revision 1 and lacked the native statement and provenance fields.
The [105 candidate](../../supabase/105-cses-bilingual-statements-batch33.sql)
guards those identifiers, numbers, revisions, exact PostgreSQL JSONB body
hashes and the two validator definitions installed by 091. It adds only
the bilingual statements and their provenance, with one history edit per
row. Catalog metadata, visibility, progress, numbering and access are
unchanged.

| Catalog | Official task | Reviewed statement semantics and sample |
| --- | --- | --- |
| 463 | [Dice Probability](https://cses.fi/problemset/task/1725) | Sum independent uniform rolls of a six-sided die; both range endpoints count. The sample probability is 0.194444. |
| 464 | [Moving Robots](https://cses.fi/problemset/task/1726) | Begin with exactly one robot per square on the 8×8 board. Each robot chooses among valid, on-board orthogonal neighbors only; robots do not block one another. Find the expectation of squares empty after exactly k steps, not squares never visited. The sample has six places: 23.120740. |
| 465 | [Candy Lottery](https://cses.fi/problemset/task/1727) | Independent uniform integers from 1 through k. Take expectations of the maximum, not of a particular child or of the number tied for first. The sample returns 2.444444. |
| 466 | [Inversion Probability](https://cses.fi/problemset/task/1728) | Every position has its own inclusive uniform range. Only a strictly larger value at the earlier index gives an inversion; tied values do not. The sample returns 1.057143. |
| 467 | [Stick Game](https://cses.fi/problemset/task/1729) | Alternating play on one heap. Remove exactly an allowed amount that fits what remains, and the last stick wins. One is an allowed amount; emit a contiguous uppercase W/L string for the independent starts 1 through n. Sample: WLWWWWLWLW. |
| 468 | [Nim Game I](https://cses.fi/problemset/task/1730) | One move removes one or more sticks from exactly one nonempty heap, possibly emptying it. The last stick across all heaps wins. The tokens are lowercase first and second, one per test; the aggregate input-size limit is also stated in both languages. |

The four expectation/probability problems specify six decimal places and
the source's round-half-to-even rule in each language, including trailing
zeros. All sample inputs/outputs match the originals byte for byte,
including the final newline. Each language credits CSES Problem Set and
identifies the English rephrasing and Mongolian translation. They link the
original, the [CC BY-NC-SA 4.0 deed](https://creativecommons.org/licenses/by-nc-sa/4.0/)
and the [CSES license notice](https://cses.fi/problemset/text/2433), with
listed project contact Antti Laaksonen. The license applies to these
adaptations and unchanged examples, not the surrounding site code. Both
versions give the official standard I/O convention. Provenance pins the
license notice and task-page hashes.

Verification:
- All official samples recomputed independently. Exact rational arithmetic
  checks the true halfway cases from valid Candy Lottery and Inversion
  Probability inputs, on opposite sides of the even-digit rule.
  700 seeded comparisons cover dice enumeration versus inclusion/exclusion,
  candy maxima via counting and distribution methods, strict inversions,
  exact legal removal of sticks, and optimal Nim outcomes against a game
  tree. Forward integer-mass robot walks versus high-precision backward
  recurrences agree through 100 steps; mass conservation and chessboard
  parity are verified. Boundary cases cover low/high inclusive ranges,
  maximum heap sizes, millions of printed game states, equal-value ties,
  and legal moves to zero Nim XOR.
- Node native statement policy and editor saves. Exact PGlite setup installs
  091 before 105, verifies rollback on a late stale row, touches only six
  expected rows/history edits, preserves allocator/progress/sentinel, and
  rejects replay.
- Chromium verifies six existing routes in Mongolian and English in desktop
  dark and 390 px light (24 combinations). It checks exact sample whitespace
  and trailing zeros, standard I/O, MathJax, links, and no page errors or
  horizontal overflow. Only catalog transport is mocked.

Reproduce from the repository root:

    CSES_BATCH33_SOURCE_DIR=/path/to/captured-source python tests/verify-cses-statement-batch33.py
    CSES_BATCH33_PUBLIC_FIXTURE=/path/to/public-before.json node --test --test-concurrency=1 tests/cses-{statements-batch33,batch33-guarded-sql}.test.mjs
    CHROMIUM_PATH=/path/to/chromium python tests/browser/cses-statements-batch33.py

No production write or push was performed.
