# Bilingual CSES statement batch 25

The anonymous catalog read at 15:07:24 UTC on 2026-11-29 showed 1064 active
problems and 224 native statements. The six scoped active rows had no native
statement or provenance. The five range-query rows were at revision 1;
Subordinates (#420) was already at revision 2. The
[096 candidate](../../supabase/096-cses-bilingual-statements-batch25.sql)
pins all six exact PostgreSQL JSONB body hashes, current revisions, identifiers
and numbers, and the two native validator definitions installed by 091. It adds
just the bilingual statement and its provenance and appends six history edits.
It does not modify existing metadata, allocator, visibility, progress, or access.

| Catalog | Official task | Reviewed statement semantics and sample |
| --- | --- | --- |
| 415 | [Forest Queries II](https://cses.fi/problemset/task/1739) | Toggle a row-then-column cell, not an unconditional insertion. Count current trees in the inclusive rectangle. The queried rectangle has 3 trees before the example toggle and 4 after. |
| 416 | [Range Updates and Sums](https://cses.fi/problemset/task/1735) | Type 1 adds; type 2 overwrites; type 3 sums. Updates compose in their input order, including overlapping intervals and both endpoints. Sample: 7, 11, 15. |
| 417 | [Polynomial Queries](https://cses.fi/problemset/task/1736) | The added progression starts at 1 at the left endpoint of every update, not at the array's first position. Sample: 17, 32. |
| 418 | [Range Queries and Copies](https://cses.fi/problemset/task/1737) | Only type 3 appends an array. It snapshots the current content; later mutation of either the source or copy never changes another array. Samples query both arrays after editing only the copy, producing 13, 13, 13, 15. |
| 419 | [Missing Coin Sum Queries](https://cses.fi/problemset/task/2184) | Choose a subset of indexed coins inside the inclusive interval; no coin can be spent twice in one query. Equal values at different indices are allowed and queries never consume coins. Sample: 4, 1, 6. Both views retain the original explanation of which coins each query permits. |
| 420 | [Subordinates](https://cses.fi/problemset/task/1674) | Count direct and indirect reports, not the employee themself. Read the boss of each non-director; do not assume IDs are in hierarchy order. Sample: 4, 1, 1, 0, 0. |

Each language credits CSES Problem Set and links to the original task,
[CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/), and
the [official CSES notice](https://cses.fi/problemset/text/2433). Antti
Laaksonen is listed as the project contact, and the English rephrasing and
Mongolian translation are identified. The license covers the adaptations
and their unchanged official examples, not Erdene Club code or site content.
Both views state the official standard I/O convention. All source samples,
including final newlines, and hashes of the official task and license pages
are pinned.

Verification:
- Six official samples independently computed with direct and alternative
  implementations. 840 generated streams, including asymmetric and repeated
  toggles, overlapping adds/sets, progression offsets, copy-of-copy and
  mutations in both directions, duplicate coins and impossible positive
  sums, supervisors with higher numbers, and maximum-sized inputs. Explicit
  64-bit checks for range sums, progression sums, copy sums and coin totals.
- Node verifies statement/policy and native editor save. Exact local PGlite
  installs 091 before testing 096: stale last target rolls back the whole
  transaction, successful application touches only the six intended rows and
  history edits, allocator/progress/sentinel remain unchanged, and replay
  rejects the already-populated baseline.
- Chromium covers all six existing problem routes in Mongolian and English
  at 1440 px dark and 390 px light (24 combinations), with exact sample
  whitespace, correct I/O convention, MathJax including the sample note, safe
  source/license links and no page-wide overflow or page errors. Only public
  catalog transport is mocked.

Reproduce from the repository root:

    CSES_BATCH25_SOURCE_DIR=/path/to/captured-source python tests/verify-cses-statement-batch25.py
    CSES_BATCH25_PUBLIC_FIXTURE=/path/to/public-before.json node --test --test-concurrency=1 tests/cses-{statements-batch25,batch25-guarded-sql}.test.mjs
    CHROMIUM_PATH=/path/to/chromium python tests/browser/cses-statements-batch25.py

No production write or push was performed.
