# Recorded dual-reader migration review (not executed)

**Historical f33d5a inventory:** use the [fresh rollout workflow](../tutorial-dual-reader-rollout/README.md) on this branch. Forward emission from the unrefreshed 404-position manifest is not authorized; padded positions are held separately.

The frozen plan `dual-reader-review.json.gz` is an offline review artifact for the
**404 deferred compatibility mappings**. It contains only previously reviewed
public visual conversions, grouped into 66 individual lesson transactions:

| Mapping | Localized positions |
|---|---:|
| Ordinary semantic table → exact native table diagram | 376 |
| Deferred legacy artboard → exact/padded native unit canvas | 28 |
| Total | 404 |

The two already legacy-safe KMP artboard positions are **excluded**, not applied
again. KMP's two semantic-table positions remain in this cohort against its
original recorded public revision and complete source hash. If the separate KMP
artboard plan has since been run, its semantic-table plan will refuse to run
until explicitly re-reviewed against the new source. The five protected
lessons remain excluded. No private draft was fetched, and active-draft status
is unknown.

The manifest pins the recorded 76-lesson public snapshot byte SHA-256
`77664ed5c7c3fb866ed6b3a7a595bc1e5e3d46db11e090d5975be0de1e35e1ba`
and historical review artifact byte hashes. The reviewed compressed manifest
SHA-256 is
`99651fb4a480bb9f23b05b8af53a7cf3997482a73d96c0767376cd87208a005a`.
Both source review artifacts' individual target hashes and inverse mappings
are checked against the original snapshot before merging. Overlaps require
the same source revision and complete original hashes, and every block path
must be disjoint. Each combined plan includes original and assembled target
SHA-256 in both deterministic sorted JSON and PostgreSQL `jsonb::text` form.

## Local inspection and SQL emission only

Regenerate from the exact recorded public JSON snapshot (no backend access):

```sh
node tools/tutorial-dual-reader-batch.mjs --prepare /path/to/recorded-public-snapshot.json \
  | gzip -n > /tmp/dual-reader-review.json.gz
cmp /tmp/dual-reader-review.json.gz audit/tutorial-dual-reader/dual-reader-review.json.gz
node tools/tutorial-dual-reader-batch.mjs --list
```

After reviewing the combined v154 backend proposal and actual reader proofs,
the explicit emitter can produce one candidate transaction or its exact inverse
for offline inspection. The tool verifies the **tracked manifest** digest and
exact reviewed block mappings before emitting. It never executes SQL.

```sh
node tools/tutorial-dual-reader-batch.mjs --emit LESSON_ID apply > /tmp/review-apply.sql
node tools/tutorial-dual-reader-batch.mjs --emit LESSON_ID rollback > /tmp/review-rollback.sql
```

The older `tools/tutorial-visual-batch.mjs` forward route remains deferred for
these incompatible visuals. It must not be used to bypass this gate.

## Owner-side preconditions and atomic inverse

A reviewed, separately authorized owner transaction must have the exact v154
public reader RPC, private projection/cache helpers, staging/conversion helpers,
publication trigger, validator fingerprints and authority metadata installed.
The proposed transaction holds the same advisory/catalog/history/draft locks,
plus the private overlay table lock. It requires an unimpersonated catalog
owner, a published lesson at the original revision, exact entire-body PG SHA,
exact source blocks at every path, and **no active draft**. It refuses any
pre-existing mapping for the lesson. It assembles and validates the full
canonical target before staging exact source/canonical overlays; then updates
the catalog and records history atomically. It checks that the old-reader
projection reproduces the complete reviewed original body.

Rollback is intentionally narrow: it requires the exact post-apply revision,
entire canonical body PG SHA, exact canonical blocks at the same positions, no
active draft, and all exact mappings (original source revision, source block
and canonical block). It restores the original blocks, increments revision,
and verifies that the trigger pruned every mapping before recording inverse
history. Any drift or partial/malformed mapping causes a transaction failure,
not an automatic repair. Do not run a stale plan after unrelated edits.

Only **synthetic** local PGlite fixture transactions are exercised by tests. No
recorded public plan or production data was applied or rolled back.
