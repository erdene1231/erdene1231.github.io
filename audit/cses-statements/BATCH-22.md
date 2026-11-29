# Bilingual CSES statement batch 22

On 2026-11-29 at 14:56:43 UTC, the anonymous catalog contained 1064 active
problems, of which 206 already had native statements. Each of the six scoped
CSES problems was active at revision 1 without either native statement field.
The [092 candidate](../../supabase/092-cses-bilingual-statements-batch22.sql)
pins their identifiers, problem numbers, revisions, exact PostgreSQL JSONB body
hashes and the native validator definitions. It adds only the native bilingual
statement and its provenance and records one history edit per row. It does not
alter problem visibility, progress, the problem number sequence or access.

| Catalog | Official task | Reviewed statement semantics |
| --- | --- | --- |
| 397 | [Dynamic Range Sum Queries](https://cses.fi/problemset/task/1648) | Type 1 replaces a single value, not adds to it. Type 2 sums the current values at both inclusive endpoints and between them; the sample produces 14, 2, 11. |
| 398 | [Dynamic Range Minimum Queries](https://cses.fi/problemset/task/1649) | The same point replacement is followed by questions about the minimum value, not its index. Ties, an overwritten minimum and single-element queries are valid. The sample produces 2, 1, 3. |
| 399 | [Range Xor Queries](https://cses.fi/problemset/task/1650) | Every query is exactly two inclusive positions, with no update or command prefix. The operation is bitwise XOR, and equal values can cancel to zero. The sample produces 3, 0, 6, 4. |
| 400 | [Range Update Queries](https://cses.fi/problemset/task/1651) | Type 1 adds a value to the full inclusive interval. Type 2 reads exactly one current position. Repeated overlapping additions accumulate and can exceed 32-bit limits. The sample produces 5, 6. |
| 401 | [Forest Queries](https://cses.fi/problemset/task/1652) | Rectangles count trees at and within their borders. Each corner is given row first and column second; an asymmetric rectangle detects a coordinate swap. The sample produces 3, 1, 2. |
| 402 | [Hotel Queries](https://cses.fi/problemset/task/1143) | A group gets the lowest-numbered hotel with sufficient free rooms on its own; that hotel's capacity decreases immediately. No combination of hotels is allowed. An unassigned group produces 0 and changes no capacity. The sample produces 3, 5, 0, 1, 1. |

Both language views credit CSES Problem Set, link the original task,
identify the English rephrasing and Mongolian translation, and link
[CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/) and the
[CSES license notice](https://cses.fi/problemset/text/2433). Antti Laaksonen is
identified as the listed project contact. The license applies to the
adaptation and unchanged source examples, not the surrounding site or code.
Both views state the notice's standard input and output convention. Every
literal source sample is preserved, including all final newlines. Provenance
records the source and license notice hashes.

Verification:
- Complete official sample and raw source hash checks. Independently compare
  direct implementations against range trees, XOR and forest prefixes, a
  difference Fenwick tree, and first-fit via a max tree. Includes 720
  differential streams, non-symmetric forest coordinates, minimum ties,
  same-position endpoints, maximum-sized inputs and 200-trillion values for
  both sum and accumulated range updates.
- Native JS statement/policy and math prose checks; installed validator
  and native editor save; exact 092 application in local PGlite using the fresh
  anonymous bodies. A late stale target rolls the transaction back, and the
  correct application touches only the six intended statements/history edits;
  the sentinel, progress and allocator remain unchanged, and replay fails.
- Chromium opens all six existing problem routes, in Mongolian and English
  in 1440 px dark and 390 px light (24 combinations). Checks exact sample
  text and whitespace, rendered MathJax and standard I/O, source and license
  links, and no page errors or page-wide overflow. Only the public catalog
  transport is mocked.

Reproduce from the repository root:

    CSES_BATCH22_SOURCE_DIR=/path/to/captured-source python tests/verify-cses-statement-batch22.py
    CSES_BATCH22_PUBLIC_FIXTURE=/path/to/public-before.json node --test --test-concurrency=1 tests/cses-{statements-batch22,batch22-guarded-sql}.test.mjs
    CHROMIUM_PATH=/path/to/chromium python tests/browser/cses-statements-batch22.py

No production write or push was performed.
