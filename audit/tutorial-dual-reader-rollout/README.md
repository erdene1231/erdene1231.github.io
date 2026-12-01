# v154 production rollout candidate (review only)

This is the follow-on candidate to immutable local
`f33d5a17973a66a179f3d705824ca207148019de` in a distinct clean worktree.
Do not apply previous component/batch SQL independently. This task performs
no live write/deployment, push, merge, tutorial conversion, private-draft
body read, new database/identity/grant, or translation change.

## Owner-supplied live metadata (not re-queried here)

- Remote main `3c9f6aa` has the `ddefe8e` tree, per owner verification. Local `ddefe8e^{tree}` is `53be1ac9143b3a991c9ec3a89ea48ffdbd58c4c6`; the remote ref was not fetched by this task.
- Existing `check_tutorial_publication()` MD5:
  `72bab7959d632cf4ae60227d7d532ebe` (**v153 interim never installed**).
- Existing `get_tutorials()` MD5 `02ec6f7e5cdebf27bab9565819a3b918`;
  `get_published_tutorial(text)` MD5 `c88840f0cb1793892af5218ef7297112`.
- 76 published tutorials; 0 already-public v152-incompatible protected
  bodies; no legacy overlay relation.
- Hosted OPTIONS requests for BOTH RPCs returned 200 with correct allowed
  headers using Origin `https://erdeneclub.com` and request header
  `x-erdene-tutorial-reader`. This is the owner's observed preflight,
  not proof that the header reaches the database after installation.

All baseline metadata remain guarded by exact function/ACL checks inside
the candidate. If actual owner-side metadata disagree, abort rather than
replay history, weaken a precondition, or assume production equivalence.

## One atomic live-baseline bootstrap

The rollout builder orders the existing v153 interim publication guard,
v154 read/overlay component, and final publication/staging guard in one
transaction. The intermediate trigger is never externally visible and is
not an independent production operation. All pre/postimages retain the
existing public RPC grants, publication validator fingerprints and catalog
RLS. The new relation and helpers are private owner-only, as previously
reviewed. The combined artifact does not alter any content row or draft.
A second/third-stage failure rolls back the interim and BOTH read functions.

Only [release-live-baseline.sql](release-live-baseline.sql) produced by
`tools/build-tutorial-dual-reader-v154.mjs` is a candidate for owner approval.
Reproduce without a database connection:

```sh
node tools/build-tutorial-dual-reader-v154.mjs | cmp - audit/tutorial-dual-reader-rollout/release-live-baseline.sql
sha256sum audit/tutorial-dual-reader-rollout/release-live-baseline.sql
```

Artifact SHA-256
`52c7299de488d4e12a1f68dae177a95641fa040425a44503a224e7dcfc3e8ae4`.
Exactly one outer BEGIN/COMMIT. Component SHA-256s in order:
- interim: `c8dc466b5d35819f249b1ae444ff1bcead643e26696d225cb55ceb32cd31c002`
- read: `296835135898fe0dc25ca25b405ba94e6ce3f6ea1b32983c75a744e208275c5c`
- final publication/staging: `8b592ae2b4ae902940d992696211927e7991de9f021bebec7cf7785b0be94fd5`

Exact compiled definition MD5s in the successful fixture:
- live trigger `72bab7959d632cf4ae60227d7d532ebe` → interim
  `c40ae4109d80e12950ec2f1e70c8fbb8` → final `ae1d08d6c756913a0409d153dbe7a394`
- list `02ec6f7e5cdebf27bab9565819a3b918` → `3f4d524cc0cd1f390ee3563eacb0863c`
- single `c88840f0cb1793892af5218ef7297112` → `d01e5236cbf483e0a5cda44acdc37c54`
- private ack/cache helper `4b57080af6cba4f759a8dbed1f438b87`
- owner stage `97336a32a6f1c77bc8242fac67c48e3e`
- reviewed conversion matcher `56d3f0c765bb479f3a7af341ff21cd17`

All shared validators remain unchanged; existing public ACL/RLS unchanged.
Do not run the old f33d5a two-component generator or interim alone.

A bootstrap failure rolls back all three stages. A frontend-only rollback
is safe because headerless readers receive the original projection. After
successful conversion, do not remove the server compatibility layer while
any protected public canonical visual remains: keep the dual contract or
first use freshly reviewed, exact per-lesson inverse plans, preserving
later edits. An unauthorized overlay deletion must not be repaired by
serving raw incompatible canonical data. Server teardown is not part of
this proposal and requires separate owner review.

## Wire acknowledgement before any lesson is touched

Both existing anonymous public RPCs retain their signatures and JSON result
contracts. Response header:

`X-Erdene-Tutorial-Reader-Mode: legacy` or
`X-Erdene-Tutorial-Reader-Mode: canonical-v1`.

The header is a deterministic acknowledgement of the actual requested
representation selected in PostgreSQL (not an auth claim). Missing,
malformed, duplicate or wrong mode remains `legacy`. Only exact
`x-erdene-tutorial-reader: canonical-v1` chooses canonical. No IDs, user,
JWT, session, private data, or database metadata appear in acknowledgement.
The previous `Cache-Control: no-store` and Vary dimensions remain intact;
existing unrelated and CORS response headers are not widened. Direct SQL
SELECT without request GUC remains the legacy fallback.

**After owner approval and actual atomic bootstrap, before any migration**:
use the existing anonymous public key and explicit target URL to check
both RPCs with missing/wrong/exact headers (POST and GET). Read-only raw
HTTP response header verification is intentional; browser fetch JS need
not have custom CORS response-header exposure. The existing frontend
continues its safe per-query opt-in and network-error fallback. A missing,
wrong, stripped or cache-mixed acknowledgment is a hard stop, even though
OPTIONS previously passed. The probe does not print response bodies,
credentials or public lesson IDs.

See the [owner acknowledgement probe instructions](../tutorial-dual-reader/owner-ack-probe.md) and `tools/verify-tutorial-reader-ack.mjs`. A successful probe produces a metadata-only receipt for the rollout emitter (exact twelve cases).
No actual hosted acknowledgement has been verified by this task because
the new response proposal is not installed.

## First rollout cohort from owner metadata, not a stale snapshot

The owner provided a fresh metadata-only comparison of historical 66
lessons / 404 positions:
- 54 lessons / 294 positions exactly match old source revision and full
  PostgreSQL JSONB hash.
- 1 lesson / 6 positions has an active draft: exclude whole lesson.
- 11 lessons / 104 positions have public revision/body drift:
  bfs, combinatorics, geometry, kmp, lazy-segment-tree, lca, paths-circuits,
  probability, scc, sweep-line, tree-basics.

Independent tracked manifest audit separates all 14 intentional padded
frames from the first lossless rollout. Twelve are within the drift set;
`matrices` has the remaining two exact-source padded positions and is
held wholly. Thus **53 lessons / 292 positions**, all ordinary-to-native
semantic table pairs, are the possible first exact lossless cohort.
This is an eligibility count, not a permission or an emitted migration
list. Do not infer the unnamed active-draft lesson. Require the owner's
per-lesson metadata receipt (IDs, revisions, PG full body hashes and active
draft boolean only, no bodies), and recheck under the transaction locks
at actual execution. Five protected lessons always remain excluded.

| Current disposition | Lessons | Positions |
| --- | ---: | ---: |
| Exact/no-draft/lossless first review | 53 | 292 |
| Exact but padded hold (matrices) | 1 | 2 |
| Active-draft hold | 1 | 6 |
| Drift: re-review only | 11 | 104 |
| Total historical deferred | 66 | 404 |

Padded mappings remain separately reviewed as intentional frame-space
changes, not included in first lossless publication. Do not treat their
geometric object parity as authorization to change the outer frame.
The reviewed conversion matcher still recognizes all 404 old/new pairs,
but the owner staging helper for this release explicitly rejects padding
with `PADDED_TUTORIAL_READER_CONVERSION_HELD` (22023) without creating
an overlay. It has no bypass parameter.

Generate only a metadata SELECT for the existing unimpersonated owner,
not a mutation or new database access:

```sh
node tools/tutorial-reader-rollout-metadata.mjs > /tmp/reader-owner-metadata.sql
```

The SELECT returns a single receipt JSON with reviewed 66 IDs, published
revision + PG body hash, and `hasActiveDraft` existence only. Hidden or
missing lessons have no body hash. No draft bodies or private fields are
selected; the query was tested only on disposable synthetic rows here.
The separate [metadata audit](../tutorial-dual-reader/ROLLOUT-METADATA.md)
independently confirms counts from the owner's aggregate statement.

### Drift re-review and KMP revision 15

The owner confirms KMP's previous square metadata plan was applied and KMP
is now revision 15. The historical combined plan was revision 14; neither
old forward nor old inverse may run against it. A later re-review starts
from the exact **current canonical public** response acknowledged by the
new RPC, not the default legacy projection, and a fresh owner metadata
receipt. Compare the original known source block at its original path,
language, section and context (section identity/neighbor digests). Never
relocate a matching block by scanning or silently apply a changed context.
Human review/approval must bind the exact new body revision/hash, candidate
paths and current context. Construct the new target from the current body,
modify only explicitly approved exact source blocks, and preserve KMP's
already converted square and all intervening edits. Recompute both full
PG hashes and exact inverse; if further edits or active draft occur,
fail closed instead of overwriting them.

The owner subsequently supplied a **pre-bootstrap anonymous public**
snapshot, `/tmp/erdene-tutorial-public-20261201-pre-v154.json`, SHA-256
`7cab24ca791046078fd9245a0657f479092fa1b281bffdbbb2767f92f4a39163`
(76 rows, KMP revision 15). The snapshot is public evidence only. It is
not an acknowledgment of the uninstalled reader mode and cannot be used
as the post-bootstrap canonical receipt or prove active-draft identity.
No actual rebase, approval, or emitted SQL is authorized by that snapshot.

**Independent public/owner preflight discrepancy (conversion hard stop):**
The fresh snapshot's recorded bytes were verified. Local PostgreSQL JSONB
hashing validates all 66 historical source hashes. In the supplied fresh
public response, 65 lessons / 402 positions still have the exact historical
revision and full body hash, and only KMP (2 positions) differs. Of the 11
owner-metadata-declared drifted lessons, ten / 102 positions therefore still
look historical in this response. All 104 old source blocks and exact
edition/section/neighbor contexts match, including 12 padded holds and 92
nonpadded context matches. This conflicts with the owner metadata aggregate;
we do not resolve it by assuming a cache state, source identity, or draft
identity. Retain the conservative 53/292 aggregate-based *possible* first
cohort, not an approved plan. Obtain a fresh authoritative metadata receipt
and acknowledged canonical public response and reconcile their exact hashes
before converting anything. The two snapshots are not interchangeable.

Actual KMP revision 15 has PostgreSQL full-body SHA-256
`8af0ea97a189ab3d9c5abc507640ac9f1bdba94d155da1d55c0e589b4ad50ce1`,
exactly the previously approved square-after plan. Both square block hashes
match the approved outputs, with `heightUnits=100` in both languages.
This is pre-bootstrap public evidence, not authorization to apply the rest.
See [body-free audit](prebootstrap-fresh-public-audit.json) (SHA-256
`7a1246221ec142f493851dd30a793dde46709c85e32884cd72fbe30dff951a53`) and
`tests/tutorial-dual-reader-fresh-public-audit.mjs` for reproduction using
the specified historical and fresh public files; no network access.

## Offline fresh planner entry points

The historical public response retained in the shared worktree environment
is `/tmp/erdene-roundtrip-reader-public-all.json` (public only, SHA-256
`77664ed5c7c3fb866ed6b3a7a595bc1e5e3d46db11e090d5975be0de1e35e1ba`).
The original compressed public review is pinned at SHA-256
`99651fb4a480bb9f23b05b8af53a7cf3997482a73d96c0767376cd87208a005a`.
Use the exact recorded public bytes, not a private editor/export response.

The rollout generator is `tools/tutorial-dual-reader-rollout.mjs`.
The owner metadata query returns the strict metadata receipt schema:
`{format:1,mode:"owner-metadata-preflight",historicalManifestSha256,checkedAt,rows}`,
each row containing only `id,revision,published,pgBodySha256,hasActiveDraft`.
Every reviewed ID must occur exactly once. Missing/unknown/duplicate/private
fields fail closed. Receipts/approval must be within 24h (5-minute clock
grace for future times); refresh if stale. The owner ack probe emits the
separate strict twelve-case receipt. It may allow exactly one Vary "*" or
all five required dimensions. The source/receipt checks are independent
of the transaction's repeated current CAS, published and active-draft guards.

**First exact cohort, review only before bootstrap:**

```sh
node tools/tutorial-dual-reader-rollout.mjs --prepare-first historical-public.json owner-metadata.json > first-review.json
```

The review computes full exact source and subset target PG hashes from
historical public bytes ONLY when the owner current receipt matches exactly.
It puts drift, active-draft, hidden/missing and padded positions on hold.
After separately approved bootstrap and successful hosted wire ack, the
owner can generate the forward and exact inverse text for a specific reviewed
lesson, never execute it through this tool:

```sh
node tools/tutorial-dual-reader-rollout.mjs --emit-first historical-public.json owner-metadata.json hosted-ack.json LESSON apply > one-apply.sql
node tools/tutorial-dual-reader-rollout.mjs --emit-first historical-public.json owner-metadata.json hosted-ack.json LESSON rollback > one-rollback.sql
```

Generate inverse alongside forward while receipts are fresh, then retain
it privately for review. The SQL still checks exact migrated revision/hash,
current mapping and active draft; it fails if later edits occurred. Never
reuse a historical inverse to overwrite later edits; prepare a new review.
The earlier broad historical `--emit apply` CLI fails closed; it is not an
alternate production path.

**Explicit drift re-review (not first cohort):**

Obtain an owner-verified *current canonical public* response from the same
existing RPC AFTER hosted ack; retain exact response bytes and metadata-only
receipt. Canonical receipt schema:
`{format:1,mode:"owner-canonical-public-response",ack:"canonical-v1",snapshotSha256,checkedAt,requestHeader:"canonical-v1",cacheControl:"no-store",vary,verifiedByOwner:true}`.
The fresh response must match actual current owner revision and PG body
digest. The original path, source block and exact context (lang, edition
title, section key/title and immediate neighbor digests) are checked; a
moved, edited, unknown or context-drifted visual is **held**, not remapped.
Even a context-identical source needs human approval on a drifted lesson.

```sh
node tools/tutorial-dual-reader-rollout.mjs --review-fresh historical-public.json current-canonical.json owner-metadata.json canonical-receipt.json LESSON > fresh-review.json
```

Only after inspecting this review, the owner independently supplies an
approval receipt containing precisely `{format:1,mode:"owner-approved-fresh-dual-reader-plan",approvedAt,lessonId,revision,beforePgSha256,canonicalSnapshotSha256,contextSha256,reviewSha256}`.
It binds exact review hash/path/context/current revision and must be later
than source receipts. The emitter recomputes the review from all actual
inputs (not a trusted saved plan), then checks the approval and hosted ack.
Generate both forward and inverse:

```sh
node tools/tutorial-dual-reader-rollout.mjs --emit-fresh historical-public.json current-canonical.json owner-metadata.json canonical-receipt.json hosted-ack.json approval.json LESSON apply > one-apply.sql
node tools/tutorial-dual-reader-rollout.mjs --emit-fresh historical-public.json current-canonical.json owner-metadata.json canonical-receipt.json hosted-ack.json approval.json LESSON rollback > one-rollback.sql
```

No actual owner per-lesson metadata receipt with active-draft existence
nor acknowledged post-bootstrap canonical snapshot has been supplied.
The owner's pre-bootstrap public snapshot does not satisfy either gate;
therefore no real first-cohort plan or SQL batch was emitted. Do not use
synthetic test receipts as evidence of a hosted deployment or actual
active-draft identity.

## Completed local verification so far

- Stable integrated suite: 29/29 PASS (live-baseline atomic install,
  rollback, acknowledgment, metadata SELECT, exact old/new public
  identity/security, cache, real SDK and historical format checks).
- Fresh rollout unit suite: 3/3 PASS; independent synthetic revision-15 KMP
  exact source/context re-review: 2/2 PASS; existing historical batch
  integration with new padded-stage guard: 3/3 PASS (8/8 together).
- Actual browser E2E at 1280/390 with real Supabase SDK 2.120.0 and combined
  PGlite SQL from the old trigger: 146 anonymous list/single HTTP
  request/response pairs, exact selector/ack modes, no-store/Vary and
  unrelated header preserved. Old already-open/hash navigation, reload and
  reopen, both locales, current headerless and new canonical figures
  preserved. Synthetic apply rev7→8 (six mappings), rollback rev9 (zero
  mappings), reapply + later ordinary edit rev11; stale rollback refused
  with catalog/overlay/history/draft invariant and later prose visible.
  See [exact local browser proof](synthetic-dual-reader-proof.json) and
  28 synthetic screenshots in this directory.
- Probe helper local HTTP 5/5; real SDK 6/6 (included in integrated suite);
  direct owner read-only SQL diagnosis 6/6, no hosted call.

### Additional regression gates

- Existing marked prose-only save/publish regression extended and passed:
  both list/detail and both dialects return revision 10/current MN and EN
  prose; their complete bodies differ only at the two overlay visual paths.
  Published lesson ID/order/revision parity was checked across the full
  catalog. In a new shifted-block case, owned draft save succeeds at base
  revision 17, but real `admin_publish_tutorial_draft` rejects the moved
  protected visual with `PUBLIC_READER_COMPATIBILITY_REQUIRED`/22023;
  catalog/revision/history/overlay and the saved private fixture remain
  exact. This extends, rather than duplicates, existing coverage.
- Immutable v150 Groups (1280/390) and candidate Groups (1280) passed
  with actual SDK and local authenticated PostgreSQL RLS. Two clicks on
  Add today’s tutorials append the current title/link exactly once. The
  signed-in user's activity is visible, a synthetic different user's
  activity is not, both public representations preserve catalog metadata,
  and closing/reopening without Save produces no report write. Group/report
  read RPCs are synthetic; learning-record owner RLS and public tutorial
  RPCs are actual SQL. [Proof](synthetic-groups-reader-proof.json) and
  three synthetic screenshots.
- Immutable v150 Admin importer (1280/390) passed through original
  learning.js UI and a real SDK/SQL-backed public list. Both dialects
  return all two published fixture IDs in exact order/revision (hidden
  fixture excluded); an importer with both candidates existing selects no
  write, adding one absent sentinel selects exactly that revision-0
  sentinel, intercepted before write. The focused UI component harness
  stubs session UI/local learning store; no live request.
- Existing `tests/browser/tutorial-semantic-table-studio.py` passed on
  desktop MN and mobile EN. The actual legacy and canonical reader table
  metrics match exactly including MathJax, row/col merges, cell colors and
  text style. Both reader entry points open the same **native editable**
  shape in Graph Studio. Edit a native cell, reload and confirm persisted
  MathJax edit without modifying the published fixture. This proves actual
  native-format conversion, not merely a static legacy view fallback.
- Existing `tests/browser/graph-tutorial-roundtrip.py`: **4/4** (1280/390,
  default/managed layers) on local synthetic data. Saved Graph Studio
  library → bilingual tutorial publication → guest reader → editable
  Graph Studio copy; exact exported document, MathJax, and original
  published fixture unchanged after copy edit.
