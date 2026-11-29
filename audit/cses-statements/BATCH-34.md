# Bilingual CSES statement batch 34

The anonymous catalog snapshot at 2026-11-29 15:32:54 UTC had 1064 active
problems and 284 native statements. Each of the six existing targets lacked
both native fields and was revision 1. The content-only
[SQL 107 candidate](../../supabase/107-cses-bilingual-statements-batch34.sql)
guards exact identities and revisions, source metadata, canonical
PostgreSQL body hashes and the installed post-091 validator fingerprints.
It adds only the statement and its provenance, with one audit edit per
target. Counts, visibility, sequences and progress are unchanged.

| Catalog | Official CSES task | Reviewed rules and actual output |
| --- | --- | --- |
| 469 | [Nim Game II](https://cses.fi/problemset/task/1098) | Remove 1–3 sticks from one pile. The last removal wins, so it is normal play, not misère or unrestricted Nim. Winner strings are lowercase. |
| 470 | [Stair Game](https://cses.fi/problemset/task/1099) | A move takes a positive number of balls down one stair, never away from stair 1. The last mover wins, and no move initially means the second player wins. Initial zero counts are allowed. |
| 471 | [Grundy’s Game](https://cses.fi/problemset/task/2207) | Begin with one pile. Split one chosen pile into two nonempty piles of strictly unequal sizes; the last legal move wins. |
| 472 | [Another Game](https://cses.fi/problemset/task/2208) | Choose one or more nonempty piles and remove one coin from each chosen pile in the same move. The last removal wins. |
| 473 | [Word Combinations](https://cses.fi/problemset/task/1731) | Concatenate unique dictionary entries in order, reusing a word when needed; count modulo 10⁹+7. The official two constructions are both retained. |
| 474 | [String Matching](https://cses.fi/problemset/task/1753) | Count literal matching start positions, including overlaps, with no modulus. Text and pattern lengths are separately bounded and the pattern may be longer. |

Both native language views credit CSES Problem Set, link each original task,
identify the rephrased English and Mongolian translation, and link the
[CC BY-NC-SA 4.0 deed](https://creativecommons.org/licenses/by-nc-sa/4.0/)
and [official CSES licensing notice](https://cses.fi/problemset/text/2433).
Antti Laaksonen is the contact listed there, not an individually credited
task author. The license applies to the adaptation and unchanged examples,
not the surrounding site or code. Source/notice fingerprints, official
standard streams, and exact sample characters/final newlines are preserved.

Verification:
- Six literal official example pairs independently checked. For each game,
  minimax verifies exact legal moves and normal-play outcomes against a
  separate model. Exhaustive dictionary segmentations and overlapping slice
  matches verify both string tasks. 900 deterministic differential checks
  plus normal-versus-misère separators, no-move stairs, unequal splits,
  simultaneous removals, modulo word counts at length 5000, and exact
  string matches at the million-character bound pass.
- Native JS policy/prose lint, exact 091 validators, lazy catalog and revision
  CAS. Local 107 rejects pre-091 definitions, atomically rejects a stale
  final target, changes only six rows and six edit records, preserves
  unrelated state, and rejects replay.
- Real Chromium visits each existing route in both languages at dark-desktop
  and light-mobile widths (24 combinations). Verified MathJax, literal
  samples, standard streams, visible limits and license links, with no
  page errors or page-wide overflow. Only catalog transport is simulated.

Reproduction:

    CSES_BATCH34_SOURCE_DIR=/path/to/source-34 python tests/verify-cses-statement-batch34.py
    CSES_BATCH34_PUBLIC_FIXTURE=/path/to/public-before.json node --test --test-concurrency=1 tests/cses-{statements-batch34,batch34-guarded-sql}.test.mjs
    CHROMIUM_PATH=/path/to/chromium python tests/browser/cses-statements-batch34.py

No production write or push was performed.
