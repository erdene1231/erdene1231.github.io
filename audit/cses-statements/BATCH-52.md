# Bilingual CSES statement batch 52

The anonymous catalog snapshot at 2026-11-29 16:30:40 UTC showed
1064 active problems and 401 native statement flags. The six scoped
rows already existed at revision 1, with both native fields absent.
[SQL 134](../../supabase/134-cses-bilingual-statements-batch52.sql)
requires exact task identity, revision, PostgreSQL body fingerprints,
and the installed post-091 statement and 077 graph definitions.
It adds only statements and provenance and records one edit per target.
Visibility, metadata, sequence allocation, unrelated rows and progress
are unchanged.

| Catalog | Official CSES task | Verified distinction |
| --- | --- | --- |
| 577 | [Even Outdegree Edges](https://cses.fi/problemset/task/2179) | Direct each edge once. Count outgoing, not incoming or total, edges; every vertex’s count must be even. Accept any valid orientation, or only IMPOSSIBLE. |
| 578 | [Graph Girth](https://cses.fi/problemset/task/1707) | Measure by edge count and return −1 when there is no cycle. Preserve the original one-edge-per-pair guarantee without adding extra restrictions not stated in the source. |
| 579 | [Fixed Length Walk Queries](https://cses.fi/problemset/task/3357) | Exactly x moves, with repeated edges/vertices allowed. Zero moves only reaches the starting vertex. Retain all three published witness walks. |
| 580 | [Transfer Speeds Sum](https://cses.fi/problemset/task/3111) | Take the slowest connection on the unique route for each unordered distinct pair, then sum. Render the actual sample network as an editable graph, including all three speed labels and the six worked pair values. |
| 581 | [MST Edge Check](https://cses.fi/problemset/task/3407) | For each edge separately, ask whether some MST contains it. Equal weights can permit multiple witnesses. |
| 582 | [MST Edge Set Check](https://cses.fi/problemset/task/3408) | One MST must contain the entire query set together. The published text states that the total listed edges across all sets is at most m, but its sample lists 3+1+2+2=8 with m=6. Both details are retained and explicitly distinguished in both languages. No corrected bound is conjectured. |

Both language views credit CSES Problem Set, link the exact original,
identify the English rephrasing and Mongolian translation, and link
the [CC BY-NC-SA 4.0 deed](https://creativecommons.org/licenses/by-nc-sa/4.0/)
and [official CSES notice](https://cses.fi/problemset/text/2433).
Antti Laaksonen appears as project contact, not as individual task
author. The license covers these adaptations, retained examples and
the redrawn figure, not the surrounding code or site.

The #580 figure links the [official source PNG](https://cses.fi/file/16b814426d2f0b3ccec778ce5c70779d0d400d53fd7a8b6c152803effe49c302)
and records its SHA-256. The 313 × 177 native artboard places the
same four labeled computers at the original layout’s rounded pixel centers, preserving the
three undirected connections and weights 5, 1, 2. Boxed vertices and
editable keyboard/stand shapes replace the original monitor ink;
no raster or external image is embedded. The accessible description
enumerates every computer and weighted connection.

Verification:
- Six original samples and constraints matched exactly. The supplied
  orientation, three walkthrough routes and six bottleneck values were
  checked against independent computations. The #582 sample outputs
  were independently validated despite its conflicting input-size prose.
- 900 seeded comparisons plus 2,500-vertex/5,000-edge girth, 100,000
  exact-length queries, 100,000-vertex/200,000-edge orientation and
  MST cases, 200,000 edge-set queries, and exact 64-bit bottleneck sums.
  The tests include equal-weight cycles, independent eligible edges
  that fail together, disconnected components and zero-length walks.
- Four zero-skip local native/SQL tests use the exact validator
  definitions and verify editable Graph Studio round-trip. Old statement
  or graph definitions and a stale last row reject atomically. The
  migration edits only its six targets and their history; replay fails.
- Actual Chromium tests all six routes in both languages at desktop
  dark and 375 px mobile light widths (24 combinations). It checks
  exact samples, MathJax and source/rights links, the illustration’s
  weights, accessibility and viewport fit, no embedded raster or
  reader controls, and no page errors or horizontal overflow. Only
  catalog transport is simulated.

Reproduction:

    CSES_BATCH52_SOURCE_DIR=/path/to/source-52 python tests/verify-cses-statement-batch52.py
    CSES_BATCH52_PUBLIC_FIXTURE=/path/to/public-before.json node --test --test-concurrency=1 tests/cses-{statements-batch52,batch52-guarded-sql}.test.mjs
    CHROMIUM_PATH=/path/to/chromium python tests/browser/cses-statements-batch52.py

No production write or push was performed.
