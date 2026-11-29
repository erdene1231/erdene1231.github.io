# Bilingual CSES statement batch 58

The anonymous catalog at 16:45:52 UTC on 2026-11-29 showed 1064 active
problems and 428 native statements. All six scoped rows were active at
revision 1 and had neither native statement field. The
[142 candidate](../../supabase/142-cses-bilingual-statements-batch58.sql)
pins exact identifiers, numbers, revisions, PostgreSQL JSONB body hashes,
the native validators installed by 091, and the current graph validator
from 077. It adds only the six statements and provenance, with one history
edit per row. Existing metadata, visibility, progress, allocator and access
remain unchanged.

| Catalog | Official task | Reviewed statement semantics and sample |
| --- | --- | --- |
| 613 | [Counting Reorders](https://cses.fi/problemset/task/2421) | Count distinct strings on the same multiset, not permutations of labeled copies. No equal adjacent letters. The official six orders of aabc are retained. |
| 614 | [Tournament Graph Distribution](https://cses.fi/problemset/task/3232) | Each labeled pair has one directed edge. Count graphs separately by strongly connected component count, not weak connectivity. For n=3 the distribution is 2, 0, 6. |
| 615 | [Collecting Numbers Distribution](https://cses.fi/problemset/task/3157) | Each round is one left-to-right scan, continuing with the least uncollected number. Count arrays by their exact number of rounds. All six original permutation examples and their round counts are preserved. |
| 616 | [Functional Graph Distribution](https://cses.fi/problemset/task/2415) | Each labeled vertex chooses one outgoing edge, potentially to itself. Counts use weak components. The nine-vertex, two-component source drawing is a single native editable graph; the official distribution for n=3 is 17, 9, 1. |
| 617 | [Shortest Subsequence](https://cses.fi/problemset/task/1087) | Output any shortest string over the four-symbol alphabet that is not a subsequence, rather than a substring or the lexicographic minimum. The literal sample witness AAA is unchanged. |
| 618 | [Distinct Values Sum](https://cses.fi/problemset/task/3150) | Sum the distinct-value count of every non-empty contiguous subarray, with no modulus. The original count split and weighted sum 29 are retained. |

Both language views credit CSES Problem Set and identify Antti Laaksonen as
listed project contact. They identify the English rephrasing and Mongolian
translation and link the official task, the
[CC BY-NC-SA 4.0 deed](https://creativecommons.org/licenses/by-nc-sa/4.0/),
and the [official notice](https://cses.fi/problemset/text/2433). This
license covers the adaptations, figure and unchanged samples, not the
surrounding site code. Both views state the official standard I/O
convention. Provenance pins task and license hashes.

The [only source illustration](https://cses.fi/file/39a5e727e368197cdce7593736c5cfd1abf75b6439c0823e27c671ff10662377)
is in Functional Graph Distribution. Its source SHA-256 is
`39a5e727e368197cdce7593736c5cfd1abf75b6439c0823e27c671ff10662377`.
The native graph uses the nine measured circular vertices and all nine
original edge directions, including separate top/bottom curves for
2→5 and 5→2. Both language versions share the same topology and design
geometry. The original image is linked in attribution, not embedded.
No specialized reader controls or visible extra caption were added.

Verification:
- Six official input/output pairs are unchanged. Compute all answers and
  check the official shortest missing subsequence witness independently.
  468 checks compare multiset enumeration with bond contraction,
  orientation enumeration with strongly connected distribution,
  round-by-round scans with Eulerian counts, functional-map enumeration
  with cycle/forest counts, exhaustive absent words with greedy full
  alphabet scans, and direct subarray enumeration with two contribution
  oracles. Boundary checks cover exact maximum sizes, distributions that
  sum to all labeled objects, 1,000,000 characters and a shortest missing
  witness of length 250,001, and a subarray sum beyond 32 bits.
- Four Node/PGlite tests install the exact graph and statement validators,
  check native policy and portable graph round trip, reject a stale late
  row atomically, touch only the six statement/history pairs, preserve
  allocator/progress/sentinel, and reject replay.
- Chromium checks all six actual routes in Mongolian and English at
  desktop dark and 390 px light. The semantic figure has nine circles,
  nine arrowheads, two visibly separate opposing curves, accessible
  topology and no decoration or embedded raster. Graph Studio imports,
  edits, undoes and exports the same graph at both view widths. The
  catalog transport is mocked.

Reproduce from the repository root:

    CSES_BATCH58_SOURCE_DIR=/path/to/captured-source python tests/verify-cses-statement-batch58.py
    CSES_BATCH58_PUBLIC_FIXTURE=/path/to/public-before.json node --test --test-concurrency=1 tests/cses-{statements-batch58,batch58-guarded-sql}.test.mjs
    CHROMIUM_PATH=/path/to/chromium python tests/browser/cses-statements-batch58.py

No production write or push was performed.
