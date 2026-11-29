# Bilingual CSES statement batch 16

The anonymous public API snapshot at 2026-11-29 14:15:47 UTC showed 1064
active problems and 165 with native statements. These six existing problems
were revision 1 and lacked both native statement fields. The content-only
[080 candidate](../../supabase/080-cses-bilingual-statements-batch16.sql)
checks the observed IDs, numbers, revisions, CSES references/titles/URLs,
PostgreSQL body hashes, and native validator fingerprints. It adds only the
two fields and one edit history entry per target. No catalog inserts,
publication settings or learner progress changes are included.

| Catalog | Official CSES task | Witness independently verified |
| --- | --- | --- |
| 361 | [Labyrinth](https://cses.fi/problemset/task/1193) | The sample's nine orthogonal steps avoid walls, reach the given destination, and match the minimum distance. |
| 362 | [Building Roads](https://cses.fi/problemset/task/1666) | The sample adds one previously absent road between distinct components; the resulting entire graph is connected and one addition is necessary. |
| 363 | [Message Route](https://cses.fi/problemset/task/1667) | The sample passes through three computers, counting both endpoints, and no shorter route exists. |
| 364 | [Building Teams](https://cses.fi/problemset/task/1668) | The team labels are in pupil order; every friendship crosses the two teams. |
| 365 | [Round Trip](https://cses.fi/problemset/task/1669) | The sample is a three-city simple closed trip with four printed labels, including the repeated start. |
| 366 | [Monsters](https://cses.fi/problemset/task/1194) | The five-step sample stays ahead of every possible monster arrival and reaches a boundary square. Equal arrival times are unsafe. Shortest path is not an output requirement. |

Both language views identify CSES Problem Set, link the original statements,
disclose the adaptation (rephrased English and Mongolian translation), and
link the [CC BY-NC-SA 4.0 deed](https://creativecommons.org/licenses/by-nc-sa/4.0/)
and the [official CSES licensing notice](https://cses.fi/problemset/text/2433).
Antti Laaksonen is identified as the project's listed contact, not as an
individually credited author of these tasks. The license scope is this
bilingual adaptation and the unchanged examples, not the neighboring site
or code. Raw official page and licensing notice fingerprints are recorded in
the payload. Both views preserve all input/output sample characters and
final newlines.

Local verification:
- All six source samples reproduce the official literal bytes after HTML
  unescaping and satisfy the relevant independent witness criteria. The
  deterministic small-case suite makes 960 differential checks across
  independent graph reachability, distance, component, team and cycle
  implementations, plus maze and monster escape. The monster oracle
  explicitly expands possible synchronized moves including waiting. A
  targeted case proves that admitting equal-time cells incorrectly renders
  an impossible labyrinth escapable. Boundary-start, absent monsters,
  blocked maze, disconnected components, odd cycle and upper-size cases
  are included.
- Native JS policy/MathJax prose validation and the exact database 038 native
  validator/lazy catalog/optimistic revision checks. Exact local 080
  transaction tests cover a late stale row and whole-batch rollback, exact
  body/metadata deltas, six new edit history entries, an unaffected sentinel,
  stable progress and sequence, and rejection of a replay.
- Real Chromium opens six native problem routes on desktop dark mode and
  narrow mobile light mode in both languages (24 combinations), exercising
  map characters and direction/answer tokens through actual MathJax,
  preserving literal code blocks and all source/license links, with no
  JavaScript error or page-wide horizontal overflow. Catalog transport alone
  is simulated.

Reproduction (repository root):

    CSES_BATCH16_SOURCE_DIR=/path/to/source-16 python tests/verify-cses-statement-batch16.py
    CSES_BATCH16_PUBLIC_FIXTURE=/path/to/public-before.json node --test --test-concurrency=1 tests/cses-{statements-batch16,batch16-guarded-sql}.test.mjs
    CHROMIUM_PATH=/path/to/chromium python tests/browser/cses-statements-batch16.py

No production write or push was performed in candidate preparation.
