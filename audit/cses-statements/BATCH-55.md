# Bilingual CSES statement batch 55

The anonymous catalog snapshot at 2026-11-29 16:39:04 UTC showed
1064 active problems and 415 native statement flags. All six scoped
rows were already active at revision 1, with both native fields absent.
[SQL 139](../../supabase/139-cses-bilingual-statements-batch55.sql)
requires exact identities, revisions, canonical PostgreSQL body hashes,
the installed post-091 statement validators and the installed 077
graph validator. It adds only statements and provenance with one
edit-history row each. Metadata, visibility, progress and allocation
are unchanged.

| Catalog | Official CSES task | Verified distinction |
| --- | --- | --- |
| 595 | [Network Renovation](https://cses.fi/problemset/task/1704) | Add the fewest connections so the result remains connected after failure of any single connection. Accept any minimum-size valid set. |
| 596 | [Forbidden Cities](https://cses.fi/problemset/task/1705) | Test every query independently on an originally connected, undirected network. A valid route never visits the specified city. |
| 597 | [Creating Offices](https://cses.fi/problemset/task/1752) | Maximize the number selected. Every pair of offices must be at distance at least d, measured in roads on their unique route. |
| 598 | [New Flight Routes](https://cses.fi/problemset/task/1685) | Add the fewest directed flights to permit travel from every city to every other city. Print origin before destination for each new flight. |
| 599 | [Filled Subgrid Count I](https://cses.fi/problemset/task/3413) | Count homogeneous squares of consecutive rows and columns separately for each letter, including one-cell squares. |
| 600 | [Filled Subgrid Count II](https://cses.fi/problemset/task/3414) | Count homogeneous rectangles, including squares, by location and letter. Output counts for the first k uppercase letters in order. |

None of these six primary task pages includes an illustration.
Both language versions visibly credit CSES Problem Set, link the exact
original and identify the English rephrasing and Mongolian translation.
Both link the [CC BY-NC-SA 4.0 deed](https://creativecommons.org/licenses/by-nc-sa/4.0/)
and the [CSES notice](https://cses.fi/problemset/text/2433). Antti
Laaksonen is identified as project contact, not as individual task
author. The license applies to these adapted statements and unchanged
samples, not the surrounding website or code.

Verification:
- All six published input/output pairs match the original bytes and all
  published constraints, time and memory were independently checked.
  All three constructive sample answers were verified for both witness
  validity and optimality, with exhaustive tests on the sample graphs.
- 900 seeded graph/grid comparisons use literal edge deletion,
  reachability avoiding a vertex, exhaustive office/flight additions,
  and direct rectangle enumeration to cross-check the independent
  formulations. Maximum-size checks include 100,000 vertices and
  queries, 200,000 graph edges, a 200,000-city office boundary, and
  actual 3000-by-3000 square and rectangle counts. The latter reach
  9,004,500,500 and 20,263,502,250,000 respectively.
- Four zero-skip native/local PostgreSQL tests passed with the exact
  validator definitions. Old statement or graph policy and a stale
  final row reject atomically. Exactly six updates and six history
  entries survive, with unrelated state unchanged and replay rejected.
- Actual Chromium confirms all six existing routes in Mongolian and
  English in desktop dark and 375 px mobile light (24 combinations),
  exact samples, MathJax, license/source links and standard streams,
  with no page errors or horizontal overflow. Only catalog transport
  is simulated.

Reproduction:

    CSES_BATCH55_SOURCE_DIR=/path/to/source-55 python tests/verify-cses-statement-batch55.py
    CSES_BATCH55_PUBLIC_FIXTURE=/path/to/public-before.json node --test --test-concurrency=1 tests/cses-{statements-batch55,batch55-guarded-sql}.test.mjs
    CHROMIUM_PATH=/path/to/chromium python tests/browser/cses-statements-batch55.py

No production write or push was performed.
