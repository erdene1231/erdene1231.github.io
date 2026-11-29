# Bilingual CSES statement batch 20

The anonymous catalog read on 2026-11-29 at 14:47:21 UTC showed 1064 active
problems and 200 native statements. The six existing scoped problems had
revision 1 and neither native field. The
[088 candidate](../../supabase/088-cses-bilingual-statements-batch20.sql)
checks those IDs, numbers, revisions, CSES metadata, exact PostgreSQL body
hashes, and native validation fingerprints. Only the native statement and
its provenance are added; the six history edits do not change the problem
count, allocator, visibility or progress.

| Catalog | Official CSES task | Reviewed meaning and source witness |
| --- | --- | --- |
| 385 | [Coin Collector](https://cses.fi/problemset/task/1686) | Directed tunnels with free endpoints and repeated rooms allowed; coins in a room count once. The sample maximum is 16. |
| 386 | [Mail Delivery](https://cses.fi/problemset/task/1691) | The closed route starts/ends at 1 and uses every undirected street exactly once. The official route consumes all 8 streets. Even-degree disconnected streets still make a route impossible; isolated crossings without streets need not be visited. |
| 387 | [De Bruijn Sequence](https://cses.fi/problemset/task/1692) | Use literal contiguous windows of a linear binary string, without wrapping. The sample's 5 bits contain all four length-two patterns and are minimal. |
| 388 | [Teleporters Path](https://cses.fi/problemset/task/1693) | Use each distinct directed edge once from 1 to n and list m+1 level visits. The witness uses all 6 teleporters in order; a disconnected directed cycle would not work. |
| 389 | [Hamiltonian Flights](https://cses.fi/problemset/task/1690) | Count directed routes starting at 1, finishing at n, and visiting every city exactly once. The sample has two routes; the count is modulo 10⁹+7. |
| 390 | [Knight’s Tour](https://cses.fi/problemset/task/1689) | The sample labels the 8×8 grid in visit order. By the official sample, x is column, y is row, and cell (2,1) contains 1. All 63 consecutive moves are legal. |

Both language views credit CSES Problem Set, link the original task, identify
the rephrased English and Mongolian translation, and link the
[CC BY-NC-SA 4.0 deed](https://creativecommons.org/licenses/by-nc-sa/4.0/)
and [official CSES notice](https://cses.fi/problemset/text/2433). Antti
Laaksonen is the contact listed by the project, not an individually credited
author of these tasks. The license covers this adaptation and its unchanged
examples, not the surrounding site or code. The official notice also
establishes the standard input and output convention, which is stated in
both languages. The payload pins source and license notice fingerprints and
preserves all characters of each input/output sample, including seven original
trailing spaces in the Knight’s Tour matrix and all final newlines.

Verification:
- Raw source hashes, exact sample strings, and independent answer/witness
  validation for all six. Tested state-space coin walks, Euler tour
  edge-identity accounting versus brute traversal, binary window coverage and
  exhaustive short minimums, permutation and bitmask Hamiltonian counts, and
  complete knight move validation. The suite covers 600 differential cases,
  disconnected-even edge sets, directed endpoint/degrees, all 15 binary
  pattern lengths and all 64 knight starts.
- Native JS policy and prose lint, installed 038 validator and native save
  behavior, and exact local 088 transaction tests. A late stale target rolls
  back edits/history, correct application touches only the six rows, sequence
  and progress remain unchanged, and replay fails.
- Chromium reads all six routes in desktop dark and mobile light, each in
  Mongolian and English (24 combinations). It verifies MathJax expressions,
  standard I/O text, exact samples/whitespace, attribution links and limits
  without page errors or page-wide overflow. Only the catalog transport is
  simulated.

Reproduction (from repository root):

    CSES_BATCH20_SOURCE_DIR=/path/to/source-20 python tests/verify-cses-statement-batch20.py
    CSES_BATCH20_PUBLIC_FIXTURE=/path/to/public-before.json node --test --test-concurrency=1 tests/cses-{statements-batch20,batch20-guarded-sql}.test.mjs
    CHROMIUM_PATH=/path/to/chromium python tests/browser/cses-statements-batch20.py

No production write or push was performed.
