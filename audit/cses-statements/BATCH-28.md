# Bilingual CSES statement batch 28

The public catalog snapshot of 2026-11-29 15:16:29 UTC showed 1064 active
problems and 246 native statements. These six existing rows lacked both
native fields. #437 was revision 2; the other five were revision 1. The
content-only [SQL 100 candidate](../../supabase/100-cses-bilingual-statements-batch28.sql)
checks the exact row identities, revisions, body fingerprints, source/license
metadata, and installed post-091 validator definitions. A successful
transaction adds only the statement and its provenance and records one edit
per target. It does not affect catalog counts, publication state, allocator
or learner progress.

| Catalog | Official CSES task | Reviewed rules and examples |
| --- | --- | --- |
| 433 | [Finding a Centroid](https://cses.fi/problemset/task/2079) | Check every root child’s subtree, equivalently every component after removal. Each has at most floor(n/2) vertices. The official vertex 3 is valid; multiple valid vertices are accepted. |
| 434 | [Fixed-Length Paths I](https://cses.fi/problemset/task/2080) | Count unordered endpoint pairs at exactly k edges, not reversed duplicates. The sample has 4 paths. |
| 435 | [Fixed-Length Paths II](https://cses.fi/problemset/task/2081) | Both count limits are inclusive; an interval with equal endpoints reduces to an exact length. The sample has 6 paths. |
| 436 | [Josephus Queries](https://cses.fi/problemset/task/2164) | Skip child 1 first and remove child 2 if it exists. The next remaining child becomes the next skipped child, and removals continue across wraparound. The official result gives the original label at each requested removal rank. |
| 437 | [Exponentiation](https://cses.fi/problemset/task/1095) | Compute one residue modulo 10⁹+7 per pair, including the official 0⁰=1 rule. |
| 438 | [Exponentiation II](https://cses.fi/problemset/task/1712) | Apply the right-associated power: the exponent on a is b raised to c. The 0⁰=1 rule applies to both inner and outer powers. |

Both language views credit CSES Problem Set, link the original task, identify
the rephrased English and Mongolian translation, and link the
[CC BY-NC-SA 4.0 deed](https://creativecommons.org/licenses/by-nc-sa/4.0/)
and [official CSES notice](https://cses.fi/problemset/text/2433). The notice
names Antti Laaksonen as project contact, not as an individually credited
author. The license applies to the adaptations and their unchanged examples,
not the surrounding site or code. The official standard streams, limits, and
all sample characters including final newlines are preserved. Source and
licensing notice fingerprints are stored with both languages' shared provenance.

Verification:
- All six exact official samples independently check against tree-component
  walks, path-distance enumeration, circular queue simulation, and
  independent modular arithmetic. 900 deterministic comparisons plus
  200,000-node trees, counts over 32-bit range, equal endpoints, odd/even
  circles, billion-sized indices, and every relevant zero-power branch pass.
- JS policy/prose lint and installed exact 091 validator behavior. Locally
  executed SQL 100 refuses old validator fingerprints without changes,
  accepts only scoped matching current rows, rolls back a late stale row
  atomically, adds exactly six edit records, keeps unrelated state unchanged,
  and rejects replay.
- Native templates render all six existing routes in both languages with
  MathJax on dark desktop and light mobile (24 combinations). Exact samples,
  standard streams, limits, source/license links, and absence of page
  errors and page-wide overflow are verified. Only the catalog transport
  is simulated.

Reproduction:

    CSES_BATCH28_SOURCE_DIR=/path/to/source-28 python tests/verify-cses-statement-batch28.py
    CSES_BATCH28_PUBLIC_FIXTURE=/path/to/public-before.json node --test --test-concurrency=1 tests/cses-{statements-batch28,batch28-guarded-sql}.test.mjs
    CHROMIUM_PATH=/path/to/chromium python tests/browser/cses-statements-batch28.py

No production write or push was performed.
