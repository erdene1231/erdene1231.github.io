# Bilingual CSES statement batch 43

The anonymous catalog at 15:57:39 UTC on 2026-11-29 showed 1064
active problems and 342 native statements. The six scoped rows were
active at revision 1 and had neither native statement field. The
[120 candidate](../../supabase/120-cses-bilingual-statements-batch43.sql)
pins their identifiers, numbers, revisions, exact PostgreSQL JSONB body
hashes and the native validator definitions installed by 091. It adds only
the bilingual statements and provenance to the six rows and records one
history edit for each. Other metadata, visibility, access, allocator and
progress stay unchanged.

| Catalog | Official task | Reviewed statement semantics and sample |
| --- | --- | --- |
| 523 | [Monster Game II](https://cses.fi/problemset/task/2085) | Every earlier encounter is optional; the last one is mandatory. The cost uses the factor **before** the encounter; it is replaced only after victory and neither strengths nor awarded factors are assumed to be sorted. Both languages retain the sample route on levels 2 and 5, totaling 2600. |
| 524 | [Subarray Squares](https://cses.fi/problemset/task/2086) | Split into exactly k nonempty contiguous parts without reordering, and square each part sum before adding. Both versions retain the official optimal cut and its arithmetic totaling 110. |
| 525 | [Houses and Schools](https://cses.fi/problemset/task/2087) | Put k schools at house positions, minimizing the sum over children rather than houses. Each child uses their nearest school; equal-distance choices do not change the cost. Both versions preserve houses 2 and 5 as sample locations of cost 11. |
| 526 | [Knuth Division](https://cses.fi/problemset/task/2088) | A move splits a current part at a single internal boundary and costs the sum of that part before the cut. Continue until all parts are singletons; a one-element array incurs zero. Sample optimum: 43. |
| 527 | [Apples and Bananas](https://cses.fi/problemset/task/2111) | Count one apple and one banana, not arbitrary fruit pairs; same-weight pieces are distinct choices. Print every weight from 2 through 2k, including zeros. Both views preserve the sample's four choices of total weight 8 and the two trailing spaces of its output. |
| 528 | [One Bit Positions](https://cses.fi/problemset/task/2112) | Count each pair of one-bit positions once at positive separation i−j=k. Output in increasing k order, from 1 through n−1, with zeros retained. |

Both language views credit CSES Problem Set, identify Antti Laaksonen
as listed project contact, and link the original problem, the
[CC BY-NC-SA 4.0 deed](https://creativecommons.org/licenses/by-nc-sa/4.0/),
and the [CSES notice](https://cses.fi/problemset/text/2433). The license
covers the English rephrasings, Mongolian translations and unchanged
official examples, not surrounding site code. Both state the source's
standard I/O convention. Provenance pins the task-page and notice hashes,
and sample bytes, spaces and ending newlines are preserved.

Verification:
- All six sample outputs and all four original explanations independently
  validated. 840 seeded comparisons cover optional earlier decisions and
  factor timing, exact partition boundaries, nearest-school assignments,
  ordered interval division, equal-weight choices and positive bit offsets.
  Alternate algorithms use exact integer arithmetic rather than floating
  point. Bounds include 200,000 encounters, 3,000 items/houses with large
  weights, 5,000 divisions, 40 billion fruit choices in one bin, zero
  bins and 199,999 output offsets.
- Node policy and editor-save checks plus exact PGlite 091/120 execution.
  A late stale row rolls back all edits, valid application affects only
  the six relevant statement/history pairs, allocator/progress/sentinel
  remain unchanged, and replay fails.
- Chromium covers six native routes in Mongolian and English at desktop
  dark and 390 px light (24 combinations). Math, original notes, exact
  sample whitespace, standard I/O and attribution links render without
  page errors or page-wide horizontal overflow. Only catalog transport
  is mocked.

Reproduce from the repository root:

    CSES_BATCH43_SOURCE_DIR=/path/to/captured-source python tests/verify-cses-statement-batch43.py
    CSES_BATCH43_PUBLIC_FIXTURE=/path/to/public-before.json node --test --test-concurrency=1 tests/cses-{statements-batch43,batch43-guarded-sql}.test.mjs
    CHROMIUM_PATH=/path/to/chromium python tests/browser/cses-statements-batch43.py

No production write or push was performed.
