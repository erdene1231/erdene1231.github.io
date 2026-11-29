# Bilingual CSES statement batch 18

The anonymous public API at 2026-11-29 14:31:37 UTC showed 1064 active
problems, of which 177 had native statements. The six existing target rows
were all at revision 1 and lacked both native fields. The content-only
[084 candidate](../../supabase/084-cses-bilingual-statements-batch18.sql)
guards row identities, exact revisions and PostgreSQL body hashes, the
original CSES metadata, and the already-installed native validators.
It adds only the statement and statement-provenance fields, and creates one
history edit per target. It does not insert problems or change progress,
sequence state or authoring controls.

| Catalog | Official CSES task | Reviewed behavior and literal sample |
| --- | --- | --- |
| 373 | [Course Schedule](https://cses.fi/problemset/task/1679) | A requirement orders the first course before the second. The sample prints every course once in a valid order. A cyclic requirement set is impossible. |
| 374 | [Longest Flight Route](https://cses.fi/problemset/task/1680) | Only directed flights in an acyclic graph. The witness from 1 to n has the maximum number of visited cities, four in the sample, with both endpoints counted. |
| 375 | [Game Routes](https://cses.fi/problemset/task/1681) | Count directed paths from 1 to n in an acyclic teleporter network, modulo 10⁹+7. The sample has three. |
| 376 | [Investigation](https://cses.fi/problemset/task/1202) | The four outputs are minimum fare, count of cheapest routes modulo 10⁹+7, and minimum/maximum flight counts on cheapest routes. The sample is 5, 2, 1, 2. |
| 377 | [Planets Queries I](https://cses.fi/problemset/task/1750) | Follow the outgoing teleporter exactly k times. Zero moves and teleporting to the same planet are permitted. Sample answers are 1, 2, 4. |
| 378 | [Planets Queries II](https://cses.fi/problemset/task/1160) | The query asks for the first arrival at the target via directed teleporters, or −1 if unreachable. A query from a planet to itself needs zero moves. Sample answers are 1, 2, −1. |

Both language views credit CSES Problem Set, link the original task, identify
the rephrased English and Mongolian translation, and link the
[CC BY-NC-SA 4.0 deed](https://creativecommons.org/licenses/by-nc-sa/4.0/)
and the [official CSES license notice](https://cses.fi/problemset/text/2433).
The notice lists Antti Laaksonen as its contact, not as an individually
credited task author. The license covers this adaptation and its original
examples, not unrelated site code or content. Both languages preserve the
literal sample strings including final newlines; the source and rights notice
hashes are recorded in the payload.

Verification:
- Six source samples matched exactly. Course permutations and exhaustive path
  enumeration cross-check the legal ordering and optimal longest-path
  witnesses, weighted cheapest-route statistics and modulo counts. Successor
  queries cross-check doubling against cycle enumeration, and reverse graph
  distance against forward first arrival. 900 deterministic differential
  checks passed, plus cycles/unreachable/zero-step cases, an over-32-bit fare,
  modulo wrap-around and large query/graph bounds.
- JS native policy and math-prose lint, installed native validator 038 and
  its CAS/lazy read behavior, and exact local 084 execution. Tests include
  late stale-target rollback, exact six updates and audit edits, unaffected
  sentinel/progress/sequence, and rejected replay.
- Real Chromium validates both languages on dark desktop and light mobile at
  each of the six existing routes (24 combinations). MathJax output, literal
  samples, source/license links, lack of page errors and no page-wide overflow
  are checked. Only the catalog transport is simulated.

Reproduction (repository root):

    CSES_BATCH18_SOURCE_DIR=/path/to/source-18 python tests/verify-cses-statement-batch18.py
    CSES_BATCH18_PUBLIC_FIXTURE=/path/to/public-before.json node --test --test-concurrency=1 tests/cses-{statements-batch18,batch18-guarded-sql}.test.mjs
    CHROMIUM_PATH=/path/to/chromium python tests/browser/cses-statements-batch18.py

No production write or push was performed during candidate preparation.
