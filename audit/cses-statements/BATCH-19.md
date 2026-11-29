# Bilingual CSES statement batch 19

At 2026-11-29 14:38:51 UTC, the anonymous public catalog had 1064 active
problems and 189 native statements. These six public targets had revision 1
and lacked both native statement fields. The content-only
[086 candidate](../../supabase/086-cses-bilingual-statements-batch19.sql)
matches exact problem numbers, IDs, revisions, original CSES metadata, body
hashes and the installed native validators. It adds only the native statement
and its provenance, with one history entry per edit. It does not change
progress, problem sequence state, visibility, or the number of problems.

| Catalog | Official CSES task | Reviewed rules and sample witness |
| --- | --- | --- |
| 379 | [Planets Cycles](https://cses.fi/problemset/task/1751) | Count the final move that first revisits an already visited planet; the starting planet is already visited. A self-loop takes one move. |
| 380 | [Road Reparation](https://cses.fi/problemset/task/1675) | The repaired two-way roads must connect all cities at total minimum cost, 14 in the sample. The official memory limit is **128 MB**, not 512 MB. |
| 381 | [Road Construction](https://cses.fi/problemset/task/1676) | Report the number of components and largest size after each road in sequence. Isolated cities count. The sample is (4, 2), (3, 3), (2, 3). |
| 382 | [Flight Routes Check](https://cses.fi/problemset/task/1682) | Check all ordered city pairs; if the graph fails, print a pair whose first city cannot reach the second. The official pair 4→2 is unreachable despite 2→4 being reachable. |
| 383 | [Planets and Kingdoms](https://cses.fi/problemset/task/1683) | Same kingdom iff reachable in both directions. The sample partitions the five planets into two kingdoms; arbitrary correct labels are accepted. |
| 384 | [Giant Pizza](https://cses.fi/problemset/task/1684) | Each person needs at least one wish fulfilled; both may be true. The sample selection fulfills each pair of wishes with literal plus/minus output. |

Each language credits CSES Problem Set, links the original task, identifies
the rephrased English and Mongolian translation, and links both the
[CC BY-NC-SA 4.0 deed](https://creativecommons.org/licenses/by-nc-sa/4.0/)
and [official CSES notice](https://cses.fi/problemset/text/2433).
Antti Laaksonen is the listed project contact, not an individually credited
author of these tasks. This license applies to the adaptation and unchanged
examples, not the surrounding site or code. Both languages use the original
sample strings, including exact symbols and final newlines. The payload
records hashes of all official source pages and the licensing notice.

Verification:
- Literal public examples and actual constructions validated by independent
  algorithms: successor visit simulation versus cycle peel; exhaustive
  spanning trees versus Kruskal; repeated graph traversal versus online
  union-find; ordered reachability via transitive closure; SCC equivalence
  versus mutual reachability; and topping choices versus exhaustive Boolean
  assignments. 900 differential checks passed, with scale and boundary
  checks including duplicate roads, one-way witness orientation, self-loops,
  impossible pizzas and totals exceeding 32-bit range.
- Native JS policy/math prose, exact installed 038 validator, catalog laziness
  and stale CAS, and exact local 086 transactional verification. A late
  conflict rolls back all six prior operations and audit entries; successful
  application changes only the scoped rows and fields, keeps unrelated data
  unaffected and rejects replay.
- Real Chromium opens six existing routes on dark desktop and light mobile
  in both languages (24 combinations). It verifies all expected MathJax
  containers, signed toppings, literal samples, exact resource limits and
  visible source/license links without page errors or horizontal overflow.
  Only the catalog transport is simulated.

Reproduction (repository root):

    CSES_BATCH19_SOURCE_DIR=/path/to/source-19 python tests/verify-cses-statement-batch19.py
    CSES_BATCH19_PUBLIC_FIXTURE=/path/to/public-before.json node --test --test-concurrency=1 tests/cses-{statements-batch19,batch19-guarded-sql}.test.mjs
    CHROMIUM_PATH=/path/to/chromium python tests/browser/cses-statements-batch19.py

No production mutation or push was performed during candidate preparation.
