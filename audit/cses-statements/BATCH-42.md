# Bilingual CSES statement batch 42

The anonymous catalog snapshot at 2026-11-29 15:56:59 UTC showed 1064
active problems and 336 native statement flags. All six scoped rows already
existed at revision 1 and lacked both native fields. The content-only
[SQL 119 candidate](../../supabase/119-cses-bilingual-statements-batch42.sql)
requires those exact identities, CSES metadata, PostgreSQL body fingerprints
and both installed post-091 validators. It only adds statement and
provenance, plus one edit-history record per target; visibility, unrelated
fields, the catalog, allocator, and progress stay unchanged.

| Catalog | Official CSES task | Verified meaning |
| --- | --- | --- |
| 517 | [Substring Reversals](https://cses.fi/problemset/task/2073) | One-indexed inclusive substring bounds; operations apply to the current string in input order. Only the final uppercase string is printed. |
| 518 | [Reversals and Sums](https://cses.fi/problemset/task/2074) | Same inclusive bounds on a mutable array; reversal emits nothing, and a type 2 query reads the current sum. The maximum sum is 200 trillion. |
| 519 | [Necessary Roads](https://cses.fi/problemset/task/2076) | In the initially connected two-way network, test deletion of a single edge and report the unordered set of disconnecting edges. |
| 520 | [Necessary Cities](https://cses.fi/problemset/task/2077) | Remove one vertex and all of its incident roads; only reachability between remaining cities counts. |
| 521 | [Eulerian Subgraphs](https://cses.fi/problemset/task/2078) | Keep all vertices, choose an edge subset, and require even degree at every vertex, not connectivity. The empty edge set counts; output is modulo 10^9+7. |
| 522 | [Monster Game I](https://cses.fi/problemset/task/2084) | Skipping earlier levels does not change the factor. Compute a fight with the factor held before it, then acquire the new factor. The final fight is compulsory; the official third/fifth witness gives 4800. |

Both language views visibly credit CSES Problem Set, link each original
and identify the English rephrasing and Mongolian translation. They link
the [CC BY-NC-SA 4.0 deed](https://creativecommons.org/licenses/by-nc-sa/4.0/)
and the [official CSES notice](https://cses.fi/problemset/text/2433).
Antti Laaksonen is listed by that notice as project contact, not an
individually credited author of these tasks. The license applies to this
adaptation and its unchanged samples, not to the surrounding site or code.
The source HTML and notice fingerprints, standard streams, all published
constraints, time and memory limits, and literal sample strings were verified.

Verification:
- Six exact official sample pairs and independent output/witness checks.
  900 deterministic differential comparisons use a lazy implicit sequence
  tree against direct slicing, lowlink against deletion and reachability,
  cycle-space counts against exhaustive edge subsets, and a monotone
  lower envelope against enumerating fight choices. Boundary checks use
  the maximum array length, operation counts and graph sizes, plus
  chronology, empty/disconnected subgraphs, modulo and 64-bit totals.
- Four native/local PostgreSQL checks pass without skips. Exact post-091
  function definitions are required; the old validators and a stale final
  row reject atomically. Six exact updates produce six history events
  without any unrelated change; stale editor CAS and SQL replay fail.
- Chromium opens all six existing routes in both languages in dark desktop
  and light mobile (24 combinations), checking literal samples, sample
  explanations where present, MathJax, visible license/source links,
  standard streams, no page errors, and horizontal fit. Only the catalog
  transport is simulated.

Reproduction:

    CSES_BATCH42_SOURCE_DIR=/path/to/source-42 python tests/verify-cses-statement-batch42.py
    CSES_BATCH42_PUBLIC_FIXTURE=/path/to/public-before.json node --test --test-concurrency=1 tests/cses-{statements-batch42,batch42-guarded-sql}.test.mjs
    CHROMIUM_PATH=/path/to/chromium python tests/browser/cses-statements-batch42.py

No production write or push was performed.
