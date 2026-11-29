# Bilingual CSES statement batch 15

The existing public problem rows below lacked both native statement fields in
the anonymous API snapshot of 2026-11-29 14:09:10 UTC (1064 active rows, 159 with
native statements). All six target rows had revision 1. The candidate in
[supabase/079](../../supabase/079-cses-bilingual-statements-batch15.sql)
guards their ID, number, CSES reference and URL, title, revision, exact
PostgreSQL body hash, native validator fingerprint, and previously empty fields.
Only statement and provenance are added. The transaction writes one audit edit
per target and does not alter problem counts, progress or ID allocation.

| Catalog | Official CSES task | Meaning verified independently |
| --- | --- | --- |
| 355 | [Projects](https://cses.fi/problemset/task/1140) | A project occupies its start and end dates. The sample's best compatible total is 7. |
| 356 | [Elevator Rides](https://cses.fi/problemset/task/1653) | A ride may exactly meet its weight limit. The official sample needs two rides. |
| 357 | [Counting Tilings](https://cses.fi/problemset/task/2181) | Nonoverlapping horizontal/vertical dominoes cover every square. The 4×7 grid has 781 tilings; reduce modulo 10⁹+7. |
| 358 | [Counting Numbers](https://cses.fi/problemset/task/2220) | Both endpoints count; no padded leading zeros; zero itself is valid. The official closed interval has 171 valid integers. |
| 359 | [Increasing Subsequence II](https://cses.fi/problemset/task/1748) | Strictly increasing nonempty subsequences are distinguished by selected indices. The explanation names all five official sample subsequences. |
| 360 | [Counting Rooms](https://cses.fi/problemset/task/1192) | Floor and wall symbols are literal. Rooms are maximal four-neighbor floor components; the sample has three. |

The English statements are rephrased and the Mongolian statements translated.
Both language views credit CSES Problem Set, link the original, identify the
adaptation, and link the scoped [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/)
license and [official CSES notice](https://cses.fi/problemset/text/2433).
The notice identifies Antti Laaksonen as project contact, not as an individually
credited author of these tasks. All original sample input and output strings
are preserved exactly in both views, including their final newlines. The seven
raw source fingerprints are recorded in the content payload. This adaptation
does not relicense the surrounding website or code.

Checks:
- CSES sample answer oracles cross-check disjoint interval enumeration, a
  bin-partition search, exact domino placements, direct decimal inspection,
  exhaustive nonempty index choices, and union-find against independent
  implementations. 535 differential cases and the documented scale/boundary
  checks pass. If the source path is provided, the test compares literal
  samples and hashes against the raw source and CSES licensing notice.
- Both native document validations, no math-prose warnings, exact 038 database
  roundtrip, lazy catalog, CAS, and exact candidate integration. The local
  PostgreSQL fixture checks a late stale target is atomic, six edits preserve
  every previous body field and record history, unrelated state is untouched,
  and replay is rejected.
- Chromium opens each existing route in both languages, at dark desktop and
  light mobile widths, with real MathJax and a local catalog transport
  fixture. It checks rendered formula syntax including both floor/wall
  tokens, all five subsequences in the sample note, literal sample text, safe
  attribution links, no page errors, and no page-wide horizontal overflow.

Reproduction (repository root; use the archived public inputs when available):

    CSES_BATCH15_SOURCE_DIR=/path/to/source-15 python tests/verify-cses-statement-batch15.py
    CSES_BATCH15_PUBLIC_FIXTURE=/path/to/public-before.json node --test --test-concurrency=1 tests/cses-{statements-batch15,batch15-guarded-sql}.test.mjs
    CHROMIUM_PATH=/path/to/chromium python tests/browser/cses-statements-batch15.py

No production write or push was performed in candidate preparation.
