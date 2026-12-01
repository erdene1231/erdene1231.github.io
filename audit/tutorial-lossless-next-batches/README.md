> **Historical v154 planner evidence only.** The native publication release
> changed the trigger and publisher. Current next-batch procedures live in
> [the exact #444 rebind](../tutorial-lossless-rebind/README.md); do not
> replay these old commands or reviews. The updated CLI refuses the former
> schema/receipt and requires exact native projector inverse.

# Lossless next batches after the verified pilot · review only

This worktree is isolated from the release, raw-reconciliation and pilot
checkouts. Base `19562cda4ecb8ff8d1b779918fbe5221ccd41883`. It contains
local/offline review, SQL text generation, and synthetic verification only.
No production connection/write/deployment/push/merge, private draft body
read, or translation was performed in this task.

## Supplied public proof and nomination (not approval)

The owner separately completed and verified `string-hashing` revision 6→7,
with two bilingual semantic-table positions and exactly one history / two
overlay rows. The supplied post-pilot canonical public list has SHA-256
`491b9dcbde18727d1065c9c4e6ce9af58f3d180b5fab335db55597f07803e06c`.
An independent local PostgreSQL comparison of the supplied raw pre/post
lists found exactly 76 public rows in both and **75/75 nonpilot raw full
body hashes/revisions unchanged**. The pilot is excluded from this planner.

Prior post-bootstrap owner metadata proved 66/66 raw hashes/revisions and
one aggregate draft hold. That metadata predates the pilot, so it is
**not** a current receipt. Independently tested the actual supplied postpilot
raw bytes with that older receipt: the pinned completed-pilot gate rejects
the mismatch. Do not infer the draft identity or list held
lesson IDs. Three next nominees have exact old/current raw source, context,
proposed native target and inverse and remained unchanged after the pilot:

| Nominee | Revision | Bilingual positions | Source / exact inverse PG SHA-256 | Proposed native PG SHA-256 |
| --- | ---: | ---: | --- | --- |
| `difference-array` | 8 | 2 | `185bd6d9ef9c5f19d46d1a69e1712aa3007215a1cbca9708ceab48132713ec7d` | `816dc7a2d98fb446d410d876cfcf8d1dfd414b659ad71eb8684a8820b5373c73` |
| `gcd` | 7 | 2 | `274fba47ae1299f92db10652ffa7d0672f7ba9b793037187b331c512a3f3dd98` | `62d2da2cc51d618b2cf9472759538e69ad4f6b136908020328a72bca3518f3e5` |
| `invariant` | 6 | 2 | `40c5ebcb6be7fd05f5724213ec324606439d0363fdd8829accc306a9995c523d` | `0fcddef60c81c5486efb25f62f3d207fa7f268d9a2791ced744f87fbf260fbd7` |

All have one same-path semantic table in each edition; no padded artboard
or unrelated body rewrite. Rank by minimal ordinary table change (8, 30,
30 total cells). Masking the exact two positions before/after produced the
same raw PostgreSQL text. The exact paths, per-block and context SHAs, and
repeatable evidence are in [shortlist-public-proof.json](shortlist-public-proof.json),
SHA-256 `b85300b863b1195972d71047fd0e4237a2d9192d1942f26257e8f1cdfe4d9c13`.

Reproduce this **diagnostic-only** comparison with already supplied bytes:

```sh
node tools/tutorial-jsonb-next-shortlist.mjs \
  /tmp/erdene-roundtrip-reader-public-all.json \
  /tmp/ec-v154-canonical-public-after-bootstrap.json \
  /tmp/ec-v154-owner-after-bootstrap.json \
  /tmp/ec-v154-host-ack.json \
  /tmp/ec-v154-pilot/after-list-canonical.json
```

## Guarded whole-lesson policy

- One lesson per transaction, whole historically reviewed position set,
  at most 8 positions (owner may lower cap). First requests should choose
  the smallest bilingual two-position lessons, and verify sequentially.
- No pilot repeat, five protected IDs, draft, hidden/missing or stale current
  raw metadata match, already-incompatible canonical source, or partial
  mapping. Any padded position holds the whole lesson; all 14 padded
  historical positions remain held. A larger lesson is held rather than
  divided by an arbitrary path selection. Final SQL rechecks the exact
  locked revision, full `body::text` SHA, no draft, zero existing overlay,
  expected source and target raw block text, v154 validator/RPC fingerprints,
  ACL, RLS, and history invariants. A stranded overlay fails, never cleared.
- Full historical raw and current raw source equality by default.
  Explicit KMP-only rev14→15 re-review may preserve the approved exact
  square conversion and intervening edits only when all old positions and
  raw contexts are unchanged. For drift even a same-path source is held
  if the same exact source+neighbor+section context occurs elsewhere in
  the same edition; no scanning to relocate. A changed path or block or
  any other drift is held, not silently remapped.
- Derive target/inverse using raw PostgreSQL text and `jsonb_set` (not
  JavaScript serialization). Unchanged bytes, numeric notation and high
  precision survive. A semantic-table source with unreviewed numeric token
  changes is held. An exact nonpadding artboard modifies only the reviewed
  height property and preserves the raw original geometry/style numbers.
  No compatible artboard-containing lesson fits this first whole-lesson
  cap (geometry/combinatorics also contain padded positions; lazy-segment-
  tree has 12 positions; remaining artboard lessons are padded-only).

## Prepare one next batch (read-only)

1. Refresh hosted acknowledge 12 GET/POST/mode checks (existing tool) and
   a new metadata-only 66-ID receipt after the pilot. The actual pinned
   pilot source must show its completed exact rev7 target in both list and
   metadata. Do not mix old prepilot receipt with current list.
2. Capture anonymous canonical list and chosen detail from actual hosted
   responses as unchanged raw bytes (`response.text()` or byte stream, not
   `response.json()` followed by stringify). Verify returned `canonical-v1`,
   `Cache-Control: no-store`, Vary includes Accept/Prefer/Range/Origin and
   x-erdene-tutorial-reader or `*`, and record exact UTC timestamps and
   snapshot byte hashes. All receipts must be fresh (24h window; 5-minute
   future clock grace) and at/after hosted acknowledgment. Retain files
   privately; no receipt/metadata row containing draft/hidden IDs is
   committed or published.
3. Obtain list and detail receipt using exact historical schemas. List:
   `{format:1,mode:'owner-canonical-public-response',ack:'canonical-v1',snapshotSha256,checkedAt,requestHeader:'canonical-v1',cacheControl:'no-store',vary,verifiedByOwner:true}`.
   Detail: same fields except mode `owner-canonical-public-detail`, plus
   `rpc:'get_published_tutorial'` and `lessonId` of the chosen nominee.
   Both must attest actually observed hosted response headers.
4. Generate a body-free ranking only, never SQL or writes:

```sh
node tools/tutorial-lossless-cohort.mjs --max-positions=2 \
  historical-public.json raw-canonical-list.json owner-metadata.json hosted-ack.json list-receipt.json
```

5. Select exactly one lesson, and review only:

```sh
node tools/tutorial-lossless-next-batch.mjs --review --max-positions=2 difference-array \
  historical-public.json raw-canonical-list.json raw-canonical-detail.json \
  owner-metadata.json hosted-ack.json list-receipt.json detail-receipt.json > one-review.json
```

   Optional KMP is explicit `--rereview-kmp kmp` (separate owner decision,
   current exact rev15); it is not part of the first three nominees.
   The review binds raw pre/post hashes, exact paths, source/target locators
   and context SHA, ordered position SHA, all four source receipt digests,
   raw bytes, and review digest. Any changed receipt causes a new review.
6. Owner proof preflight before approval: generate the existing-owner
   SELECT and verify its metadata-only result locally:

```sh
node tools/tutorial-lossless-owner-proof.mjs --query one-review.json preflight > owner-preflight.sql
# owner executes SELECT only through existing authorized owner session, saves receipt locally
node tools/tutorial-lossless-owner-proof.mjs --verify one-review.json preflight owner-preflight.json
node tools/tutorial-lossless-owner-proof.mjs --visibility one-review.json preapply > owner-visibility-pre.sql
```

   Visibility SELECT outputs only ordered published IDs and hidden IDs, no
   bodies or drafts. The supplied post-pilot list has 76 rows, 56 distinct
   order values (16 tied values), so the SELECT derives the actual ordered
   IDs from the existing public RPC and checks exact catalog publication
   ID-set parity. It does not invent a tie-breaker. The public verifier
   still requires pre/post ID ordering unchanged. The three nominees each
   have a unique order value. The owner receipt remains private/local;
   never commit hidden IDs. Capture both preapply list dialects and chosen
   (and each known hidden) detail dialect. For a hidden detail expect JSON
   `null` and no body. The canonical list/detail used for preapply must be
   the exact review-bound bytes/receipts. These captures are read-only.
7. Owner explicitly approves exact pair from review (after all receipts):
   `{format:1,mode:'owner-approved-raw-jsonb-next-batch-pair',approvedAt,lessonId,revision,beforePgSha256,afterPgSha256,positionsSha256,receiptsSha256,reviewSha256}`.
   Generate paired text only:

```sh
node tools/tutorial-lossless-next-batch.mjs --emit-pair --max-positions=2 difference-array \
  historical-public.json raw-canonical-list.json raw-canonical-detail.json \
  owner-metadata.json hosted-ack.json list-receipt.json detail-receipt.json approval.json > pair.json
```

   Pair is JSON with separate `applySql`, `rollbackSql`, `applySha256`,
   `rollbackSha256`, review/approval hashes. Retain both exact scripts. Never
   concatenate or run both accidentally; this CLI never executes SQL.
   Independent owner execution/approval only. Recheck receipt freshness at
   actual emission, locks and no-draft at execution. If later unrelated
   editing occurs, prepare fresh review rather than use stale inverse.

## Post-apply and rollback proof (read-only)

After one owner-executed apply, no other batch should run before verifying.
Expected body revision is base+1, canonical target exact, legacy original
whole body exact (even nonvisual fields), one owner history entry, overlay
count equals positions, no unrelated changes. For an immediate exact
rollback expect base+2 and both dialects original full body, two history
entries, zero overlays. Stale rollback or draft rejects. If a subsequent
legitimate edit or other batch occurred, hold this verification and reconcile
fresh evidence; do not overwrite or mislabel later work as unchanged.

```sh
node tools/tutorial-lossless-owner-proof.mjs --query one-review.json apply > owner-after.sql
node tools/tutorial-lossless-owner-proof.mjs --visibility one-review.json apply > owner-visibility-after.sql
# owner runs the SELECTs, saves exact local receipts
node tools/tutorial-lossless-owner-proof.mjs --verify one-review.json apply owner-after.json
```

Owner history proof reads exact current body SHA, publication, no-draft
existence, specified review+1/+2 history hashes/null actor, and review
path/raw block overlay hashes only; no bodies. For rollback use phase
`rollback` instead of `apply`, and retain original preapply proof.

After owner proof, capture BOTH raw public dialects for new list and
chosen detail, and hidden detail nulls. Legacy receipts use
`mode:'owner-legacy-public-response'` (list) or
`mode:'owner-legacy-public-detail'` (detail), `ack:'legacy'`,
`requestHeader:null`; other fields as canonical. Verify no-store and Vary
in both old/new responses. The manifest from `--visibility` binds ordered
public/hidden IDs and exact review; maintain private local files. See
`tools/verify-tutorial-lossless-next-batch.mjs` for bundle schema:

```json
{
 "direction":"apply",
 "pre":{"visibility":"visibility-pre.json",
  "canonicalList":{"raw":"list-pre-canonical.json","receipt":"list-pre-canonical.receipt.json"},
  "legacyList":{"raw":"list-pre-legacy.json","receipt":"list-pre-legacy.receipt.json"},
  "details":[{"lessonId":"difference-array",
    "canonical":{"raw":"detail-pre-canonical.json","receipt":"detail-pre-canonical.receipt.json"},
    "legacy":{"raw":"detail-pre-legacy.json","receipt":"detail-pre-legacy.receipt.json"}}]},
 "post":{"visibility":"visibility-post.json",
  "canonicalList":{"raw":"list-post-canonical.json","receipt":"list-post-canonical.receipt.json"},
  "legacyList":{"raw":"list-post-legacy.json","receipt":"list-post-legacy.receipt.json"},
  "details":[{"lessonId":"difference-array",
    "canonical":{"raw":"detail-post-canonical.json","receipt":"detail-post-canonical.receipt.json"},
    "legacy":{"raw":"detail-post-legacy.json","receipt":"detail-post-legacy.receipt.json"}}]}
}
```

Add one `details` entry per known hidden ID, with both public detail raw
nulls/receipts, to each pre/post bundle. Paths are relative to bundle file.
The tool verifies raw PostgreSQL full hashes for all public rows, non-target
canonical and non-target legacy independently, metadata revision/order/IDs,
list vs single parity, both target dialects, hidden null/absence for both,
mode headers/cache, and exact verified history/current owner proof:

```sh
node tools/verify-tutorial-lossless-next-batch.mjs --verify \
  one-review.json approval.json owner-after.json verification-bundle.json
```

Only after the single verified batch should the owner refresh receipts and
review a later lesson. **Do not** reuse captured canonical list/detail or
metadata across a completed batch. Actual production conversion is outside
this task. This task has no approval for a new lesson.

## IMPORTANT product gate: native visual edits cannot yet be published

The real mounted Tutorial Editor + embedded Graph Studio path was exercised
with disposable local SQL and real SDK at 1280px and 390px. A prose-only
edit of a converted lesson saved and published (rev8→9); existing native
blocks and exact legacy overlays were unchanged. Changing native cell B2
(including a formula) produced a private draft that saved and recovered
correctly, **but actual `admin_publish_tutorial_draft` rejected publication
with SQLSTATE 22023 `PUBLIC_READER_COMPATIBILITY_REQUIRED`**, even though
compact semantic projection provided an exact revised old-style table.
The guard authorizes only the exact previously approved native block/path.
Published revision 9, two history entries, both overlay rows and both
public bodies remained unchanged. Fresh browser storage recovered the
saved native edit at base9/draft5.

See [native-editor-publication.md](native-editor-publication.md) and
[body-free browser results](synthetic-native-admin.json). Reproduce:

```sh
CHROMIUM_PATH=/tmp/chromium python3 -u tests/browser/tutorial-lossless-native-admin.py
```

**Do not interpret the three nominees as ready for the full editable
publication goal.** The narrow lossless conversion plan is correct, but
expanding it now would impose this authoring limitation on additional
published visuals. Recommend pausing further bulk rollout until a
separately reviewed workflow can atomically update approved legacy
mappings alongside a changed canonical visual and its publication, with
exact locked current/draft/mapping CAS, parity, rollback and recovery. Do
not simply weaken the existing reader compatibility guard. This task
identified the blocker and did not change the production schema or UI.

## Artboard and KMP independent evidence

[Artboard/KMP body-free audit](../tutorial-jsonb-reconciliation/artboard-kmp-lossless-review.json)
proves all 14 padded positions rejected. Removing only the added reviewed
height from each held geometry/lazy-segment-tree artboard restores the
entire old block raw text; across the two examples, 148 and 1474 old
numeric tokens respectively were retained, including 100 and 1152 scaled
tokens. None meets the whole-lesson cap/no-padding policy. A separate
synthetic high-precision case uses an exact coordinate with more digits
than JS and shows all retained; a true subminimum artboard near the JS
rounding boundary must hold, not be silently padded.

KMP raw rev15 before `8af0ea97a189ab3d9c5abc507640ac9f1bdba94d155da1d55c0e589b4ad50ce1`
→ optional two-native-table target
`7050180a0a0fc71c769ad72d3f03eea2262f8781da8cb6239067467fda53893f`.
Prior square-only delta and exact inverse were independently proven; both
remaining source/context occurrences are unique within their original
edition. These are prepilot public re-review fingerprints, not an approved
postpilot plan; fresh current metadata, explicit opt-in and approval still
required, and the native publication blocker applies here as well.

## Local verification evidence

- Final integrated focused Node suite: **23/23 PASS**, including cohort,
  duplicate raw JSON/key/context checks, paired emitter, prior pilot and
  SQL compiler, owner history/visibility, raw artboard precision and
  prior reconciliation. These use disposable local PostgreSQL/PGlite only.
- [Public verification contract](PUBLIC-VERIFIER.md),
  [body-free verifier proof](synthetic-public-verifier-proof.json): 18
  actual local SDK/HTTP raw responses across both list/detail modes and
  pre/apply/rollback, including a hidden synthetic lesson and previously
  mapped neighbor; 15 deliberate bad receipt/body/hash/order/cache/input
  cases denied. CLI also exercised. No live fetch by this task.
- Real local desktop/mobile native edit and publish/recovery test above
  verified the blocker, not successful visual publication. Distinguish
  this expected safe rejection from prose-only publish success.
