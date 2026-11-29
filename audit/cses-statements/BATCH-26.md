# Bilingual CSES statement batch 26

At the anonymous catalog read of 2026-11-29 15:10:25 UTC, there were 1064
active problems and 230 native statements. These six existing targets
had neither native field, all at revision 1. The content-only
[097 candidate](../../supabase/097-cses-bilingual-statements-batch26.sql)
guards their exact IDs, numbers, revisions, CSES metadata, PostgreSQL body
hashes, and the installed post-091 validators. It changes only the two
statement fields and adds one audit edit per target. Counts, publication
state, progress and problem allocation remain unchanged.

| Catalog | Official CSES task | Reviewed meaning and witness |
| --- | --- | --- |
| 421 | [Tree Matching](https://cses.fi/problemset/task/1130) | Count the maximum edges with disjoint endpoints, not the vertices matched. The sample’s pair of edges is disjoint and optimal. |
| 422 | [Tree Diameter](https://cses.fi/problemset/task/1131) | Distance counts edges, not vertices. The official four-vertex route uses three edges and is a diameter. |
| 423 | [Tree Distances I](https://cses.fi/problemset/task/1132) | Output each vertex’s individual farthest distance in label order. In a one-vertex tree it is zero. |
| 424 | [Tree Distances II](https://cses.fi/problemset/task/1133) | Output each vertex’s distance sum to all other vertices in label order. These sums can exceed 32-bit range. |
| 425 | [Company Queries I](https://cses.fi/problemset/task/1687) | Go up exactly k direct-manager links under the official bounds 1 ≤ k ≤ n; print −1 beyond the root. The input gives parent labels less than the corresponding employee label. |
| 426 | [Company Queries II](https://cses.fi/problemset/task/1688) | Each employee’s chain includes the employee. The deepest common member is returned, including an endpoint or the director when applicable. |

Both language views credit CSES Problem Set, link each original task,
identify the rephrased English and Mongolian translation, and link the
[CC BY-NC-SA 4.0 deed](https://creativecommons.org/licenses/by-nc-sa/4.0/)
and the [official CSES notice](https://cses.fi/problemset/text/2433).
Antti Laaksonen is the project contact named in the notice, not an
individually credited author of these tasks. The license applies to this
adaptation and unchanged examples, not the surrounding site or code. Both
languages keep the official standard-stream convention, literal samples and
final newlines, and independently rephrase the two official example
explanations. Source and notice fingerprints are pinned in the payload.

Verification:
- Independent exhaustive matching and all-pairs tree distances validate the
  sample witness edges, diameter witness path, farthest distances and rerooted
  distance sums. Parent-walk and ancestor-set oracles cross-check binary
  lifting for both manager query modes. 900 deterministic differential cases,
  path matching parity, distance-sum parity, 200,000-node paths, exact kth
  ancestor limits, same-node LCA and 64-bit totals pass.
- Native JS/prose lint and exact repository 091 file fingerprint, then both
  measured post-091 validator hashes, native save/CAS, and exact local 097
  transaction. The old validator is rejected with no changes; one stale last
  row rolls back the whole transaction; correct application updates six
  target rows and six audit edits while preserving everything unrelated,
  including progress and allocation; replay is rejected.
- Actual Chromium checks each existing route in both languages on desktop
  dark and narrow mobile light (24 combinations). It validates native inline
  MathJax, both explanation witnesses, visible source/licensing and standard
  streams, code-block text and no page-wide overflow. Only catalog transport
  is simulated.

Reproduction:

    CSES_BATCH26_SOURCE_DIR=/path/to/source-26 python tests/verify-cses-statement-batch26.py
    CSES_BATCH26_PUBLIC_FIXTURE=/path/to/public-before.json node --test --test-concurrency=1 tests/cses-{statements-batch26,batch26-guarded-sql}.test.mjs
    CHROMIUM_PATH=/path/to/chromium python tests/browser/cses-statements-batch26.py

No production write or push was performed.
