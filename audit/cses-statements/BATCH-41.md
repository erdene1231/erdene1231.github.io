# Bilingual CSES statement batch 41

The anonymous catalog on 2026-11-29 at 15:51:55 UTC showed 1064 active
problems and 323 native statements. The scoped six rows were active at
revision 1 without either native statement field. The
[117 candidate](../../supabase/117-cses-bilingual-statements-batch41.sql)
pins their identifiers, numbers, exact PostgreSQL JSONB body hashes,
revisions, and the native validator definitions installed by 091. It
adds only the statements and provenance and records six history edits.
Existing IDs, metadata, access, visibility, allocator and progress remain
unchanged.

| Catalog | Official task | Reviewed statement semantics and sample |
| --- | --- | --- |
| 511 | [Hamming Distance](https://cses.fi/problemset/task/2136) | Minimize differing positions over two distinct input entries, whose bit strings need not be different. Preserve leading zeros and output only the minimum, not a pair. The source example identifies 101000 and 001000 as differing at the first bit; the output is 1. |
| 512 | [Corner Subgrid Check](https://cses.fi/problemset/task/3360) | Test existence separately for the first k uppercase letters and output YES or NO in alphabetic order. Only the four corners are constrained; both dimensions must span at least two cells. The sample has YES for A and B only. |
| 513 | [Corner Subgrid Count](https://cses.fi/problemset/task/2137) | Count all qualifying rectangles, not colors or existence. All four corners must be black (1); interior and non-corner edge cells may be any color. The sample count is 4. |
| 514 | [Reachable Nodes](https://cses.fi/problemset/task/2138) | Directed acyclic graph. Count distinct reachable vertices, including the source itself and never counting several paths to the same vertex twice. The sample gives 5, 3, 2, 2, 1. |
| 515 | [Reachability Queries](https://cses.fi/problemset/task/2143) | General directed graph, including cycles, with a YES/NO answer per ordered vertex pair. The adaptation makes explicit that a vertex is already reachable from itself. The source's first-paragraph “edges” numbering typo is clarified as vertex numbering, consistent with the input and sample. The sample runs through a directed cycle and answers YES, NO, YES. |
| 516 | [Cut and Paste](https://cses.fi/problemset/task/2072) | Use the current uppercase string and one-based inclusive positions at every operation. Remove that part and append it without reversal or duplication. Two cuts at the same positions in the source sample operate on different contents and produce AYABTUB. |

Both views credit CSES Problem Set and link the original task, the
[CC BY-NC-SA 4.0 deed](https://creativecommons.org/licenses/by-nc-sa/4.0/)
and the [CSES notice](https://cses.fi/problemset/text/2433). Antti
Laaksonen is identified as the listed project contact. The license applies
to these English rephrasings and Mongolian translations and their unchanged
official examples, not the surrounding site code. Both versions state the
standard I/O convention. Official samples preserve all bytes, including
final newlines, and provenance pins the task and notice hashes.

Verification:
- All official sample answers and the Hamming explanation independently
  checked. 840 seeded comparisons between literal oracles and bit
  arithmetic, corner-mask tests, DAG/SCC reachability and an implicit
  sequence tree. Boundaries include duplicate bit strings (0), 30 differing
  positions, an absent letter and a 1×1 grid, four corners separated by
  unrestricted cells, a full 3000×3000 grid with 20,236,502,250,000 rectangles,
  an isolated vertex, multiple paths to a shared target, one-way
  reachability around a directed cycle, 50,000 vertices/100,000 edges
  and queries, inclusive no-op suffix cuts and 200,000 cuts.
- Four Node/PGlite tests install 091 before exact 117 to validate
  native editor saves, stale-last rollback, the six expected
  statement/history pairs and no other changes, preserved allocator and
  progress, and rejection of replay.
- Chromium checks all six native routes in Mongolian and English at
  desktop dark and 390 px light (24 combinations), with exact sample
  whitespace, rendered math, standard I/O, attribution links and no page
  errors or horizontal overflow. Only catalog transport is mocked.

Reproduce from the repository root:

    CSES_BATCH41_SOURCE_DIR=/path/to/captured-source python tests/verify-cses-statement-batch41.py
    CSES_BATCH41_PUBLIC_FIXTURE=/path/to/public-before.json node --test --test-concurrency=1 tests/cses-{statements-batch41,batch41-guarded-sql}.test.mjs
    CHROMIUM_PATH=/path/to/chromium python tests/browser/cses-statements-batch41.py

No production write or push was performed.
