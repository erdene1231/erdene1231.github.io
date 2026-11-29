# Bilingual CSES statement batch 40

The anonymous public catalog snapshot at 2026-11-29 15:49:57 UTC contained
1064 active problems and 316 native statements. All six scoped existing
rows were missing both native fields. #510 was revision 2, and the other
five were revision 1. The content-only
[SQL 116 candidate](../../supabase/116-cses-bilingual-statements-batch40.sql)
checks exact row identity and revision, CSES metadata, canonical PostgreSQL
body hashes and the installed post-091 validator fingerprints. It adds only
statement and provenance, records one audit edit per target, and leaves
counts, visibility, allocator and progress unchanged.

| Catalog | Official CSES task | Reviewed rules and sample |
| --- | --- | --- |
| 505 | [Line Segments Trace II](https://cses.fi/problemset/task/3428) | Integer slopes and closed segment endpoints. Evaluate the largest y for every integer x from 0 through m; use −1 only when no segment reaches that x. |
| 506 | [Lines and Queries I](https://cses.fi/problemset/task/3429) | Maximize over all lines added so far. The first operation adds a line, and only type 2 emits output. |
| 507 | [Lines and Queries II](https://cses.fi/problemset/task/3430) | Lines are active on the inclusive interval [l,r], including singleton intervals, and only after adding them. Missing lines give NO, unlike a genuine maximum of −1. |
| 508 | [Area of Rectangles](https://cses.fi/problemset/task/1741) | Use axis-aligned opposite corners. Count union area only once at overlaps. The sample is 24. |
| 509 | [Robot Path](https://cses.fi/problemset/task/1742) | Stop at the first visited point, even partway through a command; the origin is the first visited point. The official sample stops after traveling nine units. No unsupported discrete-step or immediate reversal rule has been added. |
| 510 | [Meet in the Middle](https://cses.fi/problemset/task/1628) | Count exact subsets of positions, not value multisets. The duplicate input values in the official example yield distinct choices. No modulus. |

Both language views credit CSES Problem Set, link the exact original task,
identify the rephrased English and Mongolian translation, and link the
[CC BY-NC-SA 4.0 deed](https://creativecommons.org/licenses/by-nc-sa/4.0/)
and [official CSES notice](https://cses.fi/problemset/text/2433).
Antti Laaksonen is the project contact listed by the notice, not an
individually credited author of these tasks. The license covers this
adaptation and unchanged examples, not the surrounding site or code.
Official source and notice fingerprints, standard streams, limits and
all sample characters/final newlines are preserved.

Verification:
- Six literal sample pairs verified against official HTML and independent
  oracles: rational interpolation, chronological line scans, rectangle
  unit-cell coverage, robot segment intersection and direct simulation
  of unambiguous paths, and exhaustive subset enumeration. 900
  deterministic differential checks plus inclusive endpoints, singleton
  activity, NO versus a negative valid value, overlapping rectangles,
  interior-of-command and origin revisits, 64-bit totals and 40-index
  subset counts all pass. The independent robot differential avoids
  consecutive exact reverse commands because its distance convention on
  immediate backtracking is not independently fixed by the public sample.
- Native policy/prose lint, exact installed 091 validator/CAS, and exact local
  116. Old validators are rejected before writes, a stale last target
  rolls back all prior work, six guarded updates produce six audit entries
  with no collateral changes, and replay fails.
- Real Chromium opens all six existing routes in both languages at dark
  desktop and light mobile widths (24 combinations). It verifies exact
  sample text, native mathematical syntax, visible links, standard streams,
  no page errors and no horizontal overflow. Only catalog transport is
  simulated.

Reproduction:

    CSES_BATCH40_SOURCE_DIR=/path/to/source-40 python tests/verify-cses-statement-batch40.py
    CSES_BATCH40_PUBLIC_FIXTURE=/path/to/public-before.json node --test --test-concurrency=1 tests/cses-{statements-batch40,batch40-guarded-sql}.test.mjs
    CHROMIUM_PATH=/path/to/chromium python tests/browser/cses-statements-batch40.py

No production write or push was performed.
