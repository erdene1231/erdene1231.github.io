# Small lossless cohort — exact native publication schema rebind

Review-only local proposal. No production connection/write, push, merge,
private draft body read, real migration SQL emission, or translation.

## Exact minimum source and database base

This isolated local branch was first built against the reviewed
server-only candidate, then rebased cleanly onto the **actual merged
#444** commit supplied by the owner:
`ed4ff61e11834827da0d374daef63e491a7697bd`, tree
`a682709fae1297fc99a0dd5e2db16736d0ab8d33`.
The minimum Git base for this proposal is that exact merged tree (or an
owner-verified descendant with the exact corrected release). The
`56305581661d02b8788310c031823172105f7df5` planner was transplanted as
`1f91df08e6ac43c885221476dc990387b5730059`, with one synthetic test-bridge
overlap resolved to retain both classic and native editor modes; neither
prior checkout was changed. The owner installed v155 and reported all
76 public/583 history rows, original public digests and both exact pilot
mappings unchanged. These are owner-supplied deployment observations, not
production actions taken by this task.

Required exact native publish SQL artifact:
`audit/tutorial-native-table-publish/release.sql` SHA-256
`3b978c8524d6cfcba70267a72632b0c306967263c550700027a8045d70fbd0d0`.
This is the actual corrected merged release; it differs from the initial
server-only candidate solely by accepting the two exact historical/live
ACL array orders on existing unchanged `public.admin_tutorial_document(text)`.
It does not broaden any grant, role, or definition; **no other ACL order
or set is accepted**. The receipt proves the resulting exact reviewed
schema, not a historical SQL execution log, and pins the corrected artifact
bytes. All edited routine MD5s are unchanged. Key compiled definition MD5s:

| Routine | Required native schema MD5 |
| --- | --- |
| `public.check_tutorial_publication()` | `4066ee017a712da89b84904b8109c3b8` |
| `public.admin_publish_tutorial_draft(text,jsonb,integer,integer,uuid)` | `5e4d46b20f41be79f345bac6b0695e21` |
| `study_private.project_tutorial_native_semantic_table(jsonb)` | `fd4e047adc84fe793bfca31830bf81ee` |
| `study_private.refresh_tutorial_native_table_overlays(text,integer,jsonb,jsonb,jsonb)` | `6c9251d1255f1482e6aa0bb0c4dca042` |

Exact full reviewed native release functions/MD5s/ACL/owner/volatility,
existing trigger identity/security and private overlay/catalog ACL/RLS/FK
are required, not merely the four displayed hashes. No new grants,
new RPCs, role impersonation or database connection are needed by the
planner. The schema owner supplies a fresh system-catalog-only receipt.
The raw SQL compiler's explicit `schemaProfile:'native-table-publish'`
uses these exact new fingerprints under the existing advisory/table locks.
Old schema, pre-patch receipt, wrong owner/grant/definition or old next-
batch review must **stop**, not skip a failed guard or downgrade. Historical
pilot/legacy fixture generators remain archived and are NOT alternative
production routes. Any future schema change needs separately reviewed
new pins and regressions.

## Independent exact native inverse gate (in addition to raw CAS)

A prior legacy→canonical forward matcher or rendering parity is not enough
for editable **publication**. Ranking and selected whole-lesson review
now use a disposable local PGlite database installed with the exact native
release, and for every candidate position require:

```sql
study_private.project_tutorial_native_semantic_table(canonical_block)::text
  = historical_and_current_source_block::text
```

The check is raw PostgreSQL text, including numeric representation and
style metadata. Any NULL, mismatch, unknown or unrepresentable source,
nonsemantic/artboard or padded position holds the **entire** lesson. The
raw planner preserves exact prior body and mask context, two editions,
existing intervening edits, no draft, revision/hash, no path relocation,
no repeated/ambiguous re-review. Owner stage/rollback remains exact,
zero existing overlays, no active draft, and all locks are rechecked.
The five protected lessons remain excluded, the completed pilot cannot
be replayed, and artboard/graph edits remain held. KMP rev15 is optional
explicit re-review of its two remaining semantic tables only with exact
unique same-edition contexts and fresh approvals.

## Three next nominees — read-only evidence, not live approval

Independently rechecked the supplied postpilot anonymous canonical snapshot
`/tmp/ec-v154-pilot/after-list-canonical.json` SHA-256
`491b9dcbde18727d1065c9c4e6ce9af58f3d180b5fab335db55597f07803e06c`
against the previously reviewed raw historical source and the **actual
new private SQL projector** in a local installed release. None of the
three public lesson bodies were inserted, staged or published; only
read-only raw hash/projection calculations used them. All six positions
passed native inverse, exact old/current context and before/after/inverse
full-body checks. [Body-free public inverse proof](../tutorial-lossless-next-batches/native-projector-public-recheck.json).

| Candidate | Rev | Positions (MN/EN) | Source / inverse PG SHA-256 | Proposed target PG SHA-256 |
| --- | ---: | ---: | --- | --- |
| `difference-array` | 8 | 2 | `185bd6d9ef9c5f19d46d1a69e1712aa3007215a1cbca9708ceab48132713ec7d` | `816dc7a2d98fb446d410d876cfcf8d1dfd414b659ad71eb8684a8820b5373c73` |
| `gcd` | 7 | 2 | `274fba47ae1299f92db10652ffa7d0672f7ba9b793037187b331c512a3f3dd98` | `62d2da2cc51d618b2cf9472759538e69ad4f6b136908020328a72bca3518f3e5` |
| `invariant` | 6 | 2 | `40c5ebcb6be7fd05f5724213ec324606439d0363fdd8829accc306a9995c523d` | `0fcddef60c81c5486efb25f62f3d207fa7f268d9a2791ced744f87fbf260fbd7` |

Paths: `difference-array` MN/EN sections/5/blocks/16; `gcd` MN/EN
sections/1/blocks/2; `invariant` MN/EN sections/1/blocks/3 (zero based).
The original shortlist's owner metadata predates the pilot and native
release; it is diagnostic only. The new actual schema receipt and fresh
metadata/canonical list/detail are required before ranking/review/emission.
No real draft-existence ID is retained. Do not replay any previous plan.

## Owner-side workflow (read-only preparation, no execution by tools)

The owner separately installed the exact native SQL release and supplied
hosted v155 ack `/tmp/ec-v155-host-ack.json`, 12/12 cases at
10:51:21.160Z. This task uses it only as owner read evidence and does not
connect to production. Re-check hosted ack when expired; obtain a fresh
schema fingerprint receipt **after** hosted ack
and fresh exact 66-ID owner metadata receipt, then capture untouched raw
canonical list and selected detail responses with headers/receipts.
All receipts must be fresh and appropriately ordered; the list+metadata
must prove the known completed string-hashing pilot target, and each
reviewed lesson exact current published revision/raw hash. No draft bodies
read; active draft existence is a boolean only, local receipt never pushed.
The same `response.text()` raw byte capture rule applies; never SDK
parse/stringify an authoritative snapshot. See the previous [public
verification contract](../tutorial-lossless-next-batches/PUBLIC-VERIFIER.md)
for list/detail/legacy cache headers and private visibility captures.

Collect the new exact 23-routine system-catalog receipt after hosted ack
and before current metadata/raw captures. The owner runs the SELECT in the
existing unimpersonated owner session; the tools themselves never connect:

```sh
node tools/tutorial-lossless-native-schema.mjs --query > owner-schema.sql
# owner executes the exact read-only SELECT and saves JSON receipt locally
node tools/tutorial-lossless-native-schema.mjs --verify schema-receipt.json
node tools/tutorial-reader-rollout-metadata.mjs > owner-metadata.sql
```

The schema SELECT returns routine hashes and exact ACL/volatility/owner,
publication trigger, catalog/overlay exact table and column ACL/RLS/PK and FK/RI-trigger metadata,
not any lesson or draft contents. Require fresh not stale schema and raw
receipts. No scope broadening.

Generate cohort ranking only (body-free, one whole lesson limited to 2
positions here):

```sh
node tools/tutorial-lossless-cohort.mjs --max-positions=2 \
  historical-public.json raw-canonical-list.json owner-metadata.json hosted-ack.json list-receipt.json schema-receipt.json
```

Review one lesson only. Example (repeat from fresh receipts after each
verified prior apply, not a batch of three):

```sh
node tools/tutorial-lossless-next-batch.mjs --review --max-positions=2 difference-array \
  historical-public.json raw-canonical-list.json raw-canonical-detail.json \
  owner-metadata.json hosted-ack.json list-receipt.json detail-receipt.json schema-receipt.json > one-review.json
node tools/tutorial-lossless-owner-proof.mjs --query one-review.json preflight > owner-preflight.sql
node tools/tutorial-lossless-owner-proof.mjs --visibility one-review.json preapply > owner-visibility-pre.sql
```

Both owner SELECTs are metadata only, bind the reviewed exact schema, and
return no draft or history body. The owner privately executes only these
SELECTs; exact verification requires native schema, current published
revision/body digest, no draft, zero overlay/history at the next slots:

```sh
node tools/tutorial-lossless-owner-proof.mjs --verify one-review.json preflight owner-preflight.json
```

Review adds `schemaProfile:'native-table-publish'`, `schemaPatchSha256`,
`schemaReceiptSha256`, `nativeInversePgSha256` on each exact semantic
position, and the schema receipt digest in the aggregate receipt binding.
Owner explicitly approves exact reviewed pair with
`{format:1,mode:'owner-approved-raw-jsonb-next-batch-pair',approvedAt,lessonId,revision,beforePgSha256,afterPgSha256,positionsSha256,receiptsSha256,reviewSha256,schemaReceiptSha256}`.
Only the owner-approved fresh review emits both separate SQL strings and
hashes, not executes them:

```sh
node tools/tutorial-lossless-next-batch.mjs --emit-pair --max-positions=2 difference-array \
  historical-public.json raw-canonical-list.json raw-canonical-detail.json \
  owner-metadata.json hosted-ack.json list-receipt.json detail-receipt.json schema-receipt.json approval.json > pair.json
```

Do not concatenate the pair: `applySql` and `rollbackSql` each has its own
hash and intended revision. Rule for exact rollback: only immediately after
application at base+1 and exact reviewed target/full overlay/history, no
draft; inverse advances base+2 and restores entire original PostgreSQL
text. A later native author publication advances revision/old/new mapping
and makes the original inverse stale; do not overwrite an author's edit.
An explicit new reviewed inverse is necessary for later changes.

After owner execution (only once approved independently), verify one at a
time, both public dialects/list/single, full non-target catalog parity,
order and hidden detail nulls, exact owner history/overlay/current body:

```sh
node tools/tutorial-lossless-owner-proof.mjs --query one-review.json apply > owner-after.sql
node tools/tutorial-lossless-owner-proof.mjs --visibility one-review.json apply > owner-visibility-after.sql
node tools/tutorial-lossless-owner-proof.mjs --verify one-review.json apply owner-after.json
node tools/verify-tutorial-lossless-next-batch.mjs --verify one-review.json approval.json schema-receipt.json owner-after.json verification-bundle.json
```

`rollback` instead of `apply` uses the originally approved inverse and
fresh post-rollback metadata/public captures; any subsequent independent
edit or migration triggers verification mismatch. The public verifier
rejects former v154 reviews or misbound schema receipts. No old plans or
cached metadata can authorize a new batch. Root owns any deployment and
actual owner SQL execution. Bulk conversion remains on hold pending real
schema/receipt verification and owner approval.

## Final verification on the corrected #444 artifact

Local integrated test run (2026-12-01): **32 passed; 0 failed, 0 skipped**.
This includes both corrected-release installation/rollback cases, native schema
ACL exactness (including the live ACL-order variant), old-schema hard stop,
chronology/receipt tampering, raw CAS/inverse, native projector mismatch,
unique paths/context, precision/scale, and actual authenticated synthetic
draft→publish after migration for all three candidate-shaped fixtures. The
classic unmarked ordinary table draft remains saveable/reopenable/publishable;
an active draft blocks owner migration without changing raw catalog, draft,
history, or overlay. The stale migration inverse refuses to overwrite a
subsequent native author publication.

```sh
node --test --test-concurrency=1 \
  tests/tutorial-lossless-native-schema.test.mjs tests/tutorial-lossless-cohort.test.mjs \
  tests/tutorial-lossless-next-batch.test.mjs tests/tutorial-lossless-owner-proof.test.mjs \
  tests/tutorial-lossless-rebind-native-admin.test.mjs tests/tutorial-lossless-unique-context.test.mjs \
  tests/tutorial-lossless-artboard-precision.test.mjs tests/tutorial-jsonb-reconciliation.test.mjs \
  tests/tutorial-jsonb-pilot.test.mjs tests/tutorial-jsonb-lossless-batch.test.mjs \
  tests/tutorial-native-table-publish-release.test.mjs
```

Additional isolated tests:

* [Candidate native-admin workflow proof](candidate-native-admin-proof.json):
  5/5; exact before/after/inverse/publication with candidate-shaped synthetic
  fixtures only. Read-only public projector proof is unchanged after corrected
  schema installation (6/6 positions, three lessons).
* [Actual editor browser proof](editor-browser-proof.json): v155 desktop
  1280/MN and mobile 390/EN, actual native cell edit, blank row and column
  safe rejection and repair, reload and author publish rev7→10, MathJax;
  immutable v150 reader sees updated values, five rows and four headers.
* [Reader/Groups proof](synthetic-native-next-batch-reader-proof.json):
  desktop and mobile Chromium, 48 anonymous public responses, four actual
  classic Groups insertion flows, four old-writer denials without changes;
  actual native owner migration followed by marked author publication.
* [Public wire verifier proof](synthetic-public-verifier-proof.json):
  real Supabase JS SDK transport to disposable fixture, 18 raw reads for
  pre/apply/inverse, two dialects/list/detail/hidden checks; 18 negative
  cases and CLI execution. Physical phones and hosted post-migration writes
  were not tested by this task. All writes were against disposable fixtures.

Final exact implementation SHA-256:

| File | SHA-256 |
| --- | --- |
| `tools/tutorial-lossless-native-schema.mjs` | `64de1854a836da2cbbfe3eebf9a380a042ef3234d6a1b97516427fba8bd540e3` |
| `tools/tutorial-jsonb-lossless-batch.mjs` | `6c31e76a86bd8e399d6d2acb82056be8193e556c207d72398e92ef5a30027b2a` |
| `tools/tutorial-lossless-next-batch.mjs` | `c88aea18936f01b70c4ed5604c5100faa504547a1f157c62419ce13705ab0ee7` |
| `tools/tutorial-lossless-cohort.mjs` | `ea2dd80f8042fc669a07fda3ec059e919fc4ac911bd6dde375de611f26613b92` |
| `native-projector-public-recheck.json` | `106fe1a84ff4246b828065f04fb41ae6c516aa7cfbe401fe1adff70e6a0ffd86` |

The current hosted acknowledgement was supplied by the owner and validated
as protocol evidence. At this checkpoint no new owner exact-schema receipt,
post-v155 metadata, canonical list/detail capture, or explicit per-lesson
approval had been furnished to this task. The three read-only nominees are
therefore **not authorized production pairs**. Do not emit/replay or execute
migration SQL on those historical diagnostics; repeat the owner receipt flow.
