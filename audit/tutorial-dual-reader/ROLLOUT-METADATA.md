# Rollout eligibility reconciliation (metadata only)

Baseline: `f33d5a17973a66a179f3d705824ca207148019de`. The frozen 66-lesson,
404-position review manifest has SHA-256
`99651fb4a480bb9f23b05b8af53a7cf3997482a73d96c0767376cd87208a005a`.
Its recorded-source artifact hashes and all deferred paths/revisions/block
hashes reconcile with the tracked visual review and compatibility inventory.
This check used **no fresh public lesson body, private draft body, or live
database access**. Current revision/hash and draft counts below are supplied
metadata, not independently queried or assumed current at execution time.

## Exact arithmetic and holds

The provided owner-side metadata report partitions the historical cohort
into 54 lessons / 294 positions with matching historical revisions and full
PostgreSQL JSONB hashes, one active-draft lesson / 6 positions (identity
unavailable), and 11 drifted lessons / 104 positions. No active-draft slug
has been inferred. Every potentially matching six-position plan is
semantic-only, so the following calculation is independent of the unknown
slug.

| Disjoint group | Lessons | Positions | Semantic tables | Exact artboards | Padded artboards |
|---|---:|---:|---:|---:|---:|
| Historical deferred inventory | 66 | 404 | 376 | 14 | 14 |
| Drift (hold all pending fresh review) | 11 | 104 | 78 | 14 | 12 |
| Active draft (hold entirely) | 1 | 6 | 6 | 0 | 0 |
| Exact revision/hash but padding hold | 1 | 2 | 0 | 0 | 2 |
| Remaining nominally eligible exact non-padding | **53** | **292** | **292** | **0** | **0** |

The 14 padded positions occupy five lessons: tree-basics (2), geometry (2),
sweep-line (2), combinatorics (6) and matrices (2). The first four are
already within the drift hold; the matrices plan consists entirely of its
two padded positions and is the only additional hold among otherwise exact
plans. The remaining drift lessons are bfs, kmp, lazy-segment-tree, lca,
paths-circuits, probability and scc. No separate subtraction of 14 from the
294 exact group is warranted: 12 of those positions were already in drift.
The two separately tracked safe KMP square conversions were never in the
404 deferred cohort; KMP's two deferred semantic tables remain in drift.
The five protected lessons remain excluded outright.

## Release prerequisites (no authorization implied)

The aggregate report cannot authorize any particular lesson. Each candidate
must have an owner-supplied, explicit per-lesson metadata receipt binding:

- The exact reviewed lesson ID, published state, applicable current revision
  and full-body PostgreSQL `jsonb::text` SHA-256, the frozen artifact/review
  digest, and confirmation of no active draft. Unknown or stale evidence
  must stop emission; an aggregate count cannot substitute for a receipt.
- The reviewed deployed reader/validator/publication contract, including
  canonical header forwarding, CORS, no-store, both reader representations,
  and deployment/cache verification. Offline browser/SQL proofs do not
  attest that the actual hosted gateway is configured correctly.
- The specific non-padding positions, current localized source-block and
  section context digests, and exact target representation. Any changed
  source or context requires a separate fresh owner review; no old path
  guessing, old-body replay or silent relocation.
- Explicit per-lesson approval, a narrow exact inverse and revision/hash
  expectations. Existing server-side owner authorization, function
  fingerprints, advisory locks, full current body/revision comparison,
  active-draft check and rollback guards remain mandatory.

Drift review needs a separately supplied **already-public canonical** fresh
body with a matching current receipt; a default legacy projection is not an
authoritative canonical source. It must preserve prior independently
converted visuals, unrelated edits, other locales and non-target metadata.
No protected draft body or data is needed. This audit does not approve or
perform any production operation.

Reproduce the static counts and artifact/path check:

```sh
node --test tests/tutorial-dual-reader-rollout-audit.test.mjs
```

## Synthetic KMP revision-15 independent regression

`tests/tutorial-dual-reader-kmp-rereview.test.mjs` exercises the actual
rollout re-review helper with synthetic bodies only. The source revision 14
has two localized semantic tables and two square artboards. The synthetic
revision 15 has both squares already converted to 100-unit height,
updated summaries, and unrelated Mongolian/English prose edits. Its exact
source PG hash is different from revision 14.

**2/2 tests passed.** The returned fresh plan binds revision 15, the new
complete source/target PostgreSQL digests, and both unchanged target paths
and contexts. The square geometry, later prose, metadata and language
content survive; the exact inverse restores the synthetic revision-15
body rather than replaying the old revision-14 body. A legacy ack, stale
hash, active draft, changed edition title, changed adjacent context, and
stale approval are all held or rejected as appropriate. Synthetic
apply/inverse SQL emission uses the new digests only and was not executed.
The test does not establish any actual current KMP body hash or permission.

```sh
node --test tests/tutorial-dual-reader-kmp-rereview.test.mjs
```
