# Dual public tutorial reader — v154 review only

**Historical f33d5a evidence:** on this follow-on rollout branch, use the [live-baseline atomic release candidate](../tutorial-dual-reader-rollout/README.md). The two-component/interim-installed assumptions and hashes below describe that earlier proof; do not deploy them. The real owner metadata reports the interim guard was never installed. Historical forward plans are not an approved migration queue.

Previous independent reviewed baseline: `ddefe8e58e11c6c7769849122319c4a9a19054ca`.
This branch does not modify that checkout. No production reads of private
data, production DDL/writes/conversions, push, merge or deployment.

## Contract and implementation

Old v150 and headerless v151/v152/v153 readers continue to call the two
existing public RPC signatures:

- `get_tutorials()` — list of published `{body, revision}`.
- `get_published_tutorial(text)` — published `{body, revision, updatedAt}`,
  null for missing/hidden ID.

The default now always means **legacy** visual representation, with the same
current metadata, revision, order and authored locale/section structure.
Only the exact request header `x-erdene-tutorial-reader: canonical-v1`
opts into canonical Graph Studio blocks. Unrecognized/malformed/duplicate
header values do not opt in. This is not an authentication or authorization
claim: both representations are the same already-public lesson and neither
grants access to hidden lessons or private drafts.

PostgREST documents lowercased request header names via its transaction-local
`request.headers` JSON and response headers via the transaction-local
`response.headers` array:
[transaction settings](https://docs.postgrest.org/en/v13/references/transactions.html).
Its [Vary contract](https://docs.postgrest.org/en/stable/references/api/vary_header.html)
is preserved (Accept, Prefer, Range), extended with Origin and the reader
header; both variants are `Cache-Control: no-store`. Existing unrelated
response headers are preserved. Do not confuse this with a cache key or
persistent session capability—the choice is evaluated for each request.

The v154 frontend uses the actual PostgREST SDK's request-scoped
[`setHeader`](https://supabase.com/docs/reference/javascript/setheader)
on the two public RPC queries only. No global header, auth/JWT change,
storage/write header, new endpoint, or grant. A missing SDK method or a
single CORS-style network failure falls back safely to the same public
request without the marker. Auth/SQL errors are not downgraded or retried.
The existing frontend import chain has a complete cache-epoch-154 closure;
old already-running JS remains valid without refreshing.

### Exact legacy overlays, not shadow lesson snapshots

Canonical body and revision remain authoritative in `tutorial_catalog`.
A new internal owner-only RLS relation
`study_private.tutorial_reader_legacy_blocks` stores **one exact previously
published source block** and its exact reviewed canonical block at a
language/section/block path, with the source revision. No ordinary caller
can select/insert/update these rows or call the internal helpers. The original
public read grants, RPC signatures, volatility and RLS configurations are
unchanged. No private draft content is needed for any projection.

Legacy reads start with the **current** canonical body; a recorded source
replaces its block only when the complete canonical block is still equal at
that exact position. New titles, summary, prose, other visuals, languages,
revisions and unrelated edits are never replaced by an old whole-lesson
snapshot. If the mapping is missing/stale while still necessary, the legacy
RPC fails closed rather than expose unsupported canonical information;
this is an exceptional integrity fault, not an ordinary publication path.
The server refuses installation if already-public incompatible bodies need
an unproven source. There is no guessed inverse projection.

The owner-only staging function checks the exact existing **published**
source at its path/revision and the recognized reviewed conversion.
The updated catalog trigger permits publication of an incompatible block
only when its matching original source is proven and canonical target exact.
New incompatible authoring (managed layers, pinned nodes, invented semantic
or height fallback) without proof remains deferred. A known mapped visual
cannot be edited or moved publicly using its obsolete fallback. Private
authoring remains permitted; unrelated public edits retain the mapping.
Owner review can later develop a new lossless mapping for a modified block.
When the canonical block is explicitly replaced/removed or rolled back to its
known source, obsolete overlay rows are removed transactionally. An unchanged
previously proven block can be hidden (both reads exclude the hidden lesson)
and later restored; a changed hidden block loses its obsolete mapping and
cannot be exposed without a newly reviewed source. The authenticated
Tutorial Editor continues to read canonical `admin_tutorial_document`
directly; it never adopts the headerless public fallback as an editable
server body.

## Recorded conversion inventory and plan

The previous (immutable) anonymous guest snapshot and prior public visual
review artifacts are used; no fresh private draft or live database data.
The dual-reader plan combines the 376 semantic tables and 28 deferred
artboards (14 exact short/fractional, 14 padded) into 404 exact localized
changes across 66 lessons. Five lessons appear in both original plans;
they are combined atomically per lesson and no path overlaps.

The two separately verified KMP square metadata-only positions from the
previous legacy-safe review are excluded from this dual migration, which
still contains KMP's two deferred semantic tables. Whichever KMP plan is
approved first changes the revision/hash; re-review the other rather than
replaying it against a stale snapshot.

Each plan records full-body sorted JSON and PostgreSQL JSONB digests,
current reviewed revision, exact paths, and exact source/canonical blocks.
The tool verifies both old historical artifacts, complete source and target,
per-block mapping/hashes and rollback; old `tutorial-visual-batch.mjs`
continues to defer unsafe forward publication. The new explicit dual tool
only emits reviewed **SQL text**. It never executes a conversion.

```sh
node tools/tutorial-dual-reader-batch.mjs --list
node tools/tutorial-dual-reader-batch.mjs --emit kmp apply
node tools/tutorial-dual-reader-batch.mjs --emit kmp rollback
```

No plan is production-authorized by this task. Each generated transaction
checks owner authority, reviewed database function fingerprints, current
publication status/revision/full body hash, exact source blocks, and **no
active draft** (existence only; no draft body). It atomically stages the
overlay, validates and changes the canonical body, advances revision, checks
that legacy projection is the exact original, and records history. The
inverse requires the exact migrated revision/body and overlay, prunes the
overlay and records the next revision. If unrelated edits occurred, the
historical inverse stops instead of overwriting those edits. Prepare a new
review against the current body and exact mappings for a later rollback.

## Verification evidence

**Final integrated targeted suite: 32/32 PASS** (sequential Node/PGlite + the actual locally installed Supabase JS 2.120.0 SDK, including prior writer/defer/rollback tests). The all-repository statement/translation suite was not run.

- [Historical public SQL overlay audit](public-overlay-sql.json):
  all 76 copied public lessons, 404 exact mappings across 66 guarded local
  publications, 4 aggregate reads and 264 individual RPC responses.
  All 66 default/legacy bodies match the prior source; all 66 remain exact
  after unrelated MN/EN metadata edits, with matching current revisions.
  The isolated fixture used synthetic reference placeholders; the actual
  recorded production migration emitter was not executed against any live
  or public lesson data.
- [Public browser parity](PUBLIC-PARITY.md) / [metrics](public-overlay-browser.json):
  1280/390 × MN/EN × light/dark; 112 artboard comparisons / 8,288
  object measurements (max 0.024475 CSS px), 1,504 semantic-table comparisons /
  34,016 cells and 3,756 MathJax instances (zero geometry delta), 48 actual
  reader route checks. The old projection remains visually identical to the
  original; the new native table projection preserves its semantic markup.
- Initial canonical table JSON increased client-derived reading time in 58
  of 132 localized checks. The runtime now counts an exact semantic native
  table through its original semantic projection (not its larger editor
  serialization). Repeated all 132 old-vs-canonical estimates: **0 difference**.
  Older array/DP projections and other graph reading behavior were not changed.
- [Synthetic actual-entry browser proof](synthetic-dual-reader-proof.json):
  real locally installed Supabase JS 2.120.0 and actual PostgreSQL/PGlite
  procedures via local HTTP bridge as anonymous; 1280/390, old a91afab,
  previous ddefe8e, new v154, both locales, both RPCs, invalid/absent/exact
  headers, atomic staging, old already-open/reload/reopen, identical
  metadata/revision, semantic HTML, short/fractional artboard geometry,
  and no-store/Vary. Explicit local OPTIONS probe passes. Native browser
  OPTIONS observation was not reliable under automation; actual managed
  Supabase PostgREST/Kong forwarding/preflight/cache remains **unverified**.
- Exact server role/authority and boundary tests: owner-only overlay/access,
  existing RPC ACLs, 16 legacy header variants, hidden/unpublished exclusion,
  same-session admin canonical read and marked publication, lossless
  source admissibility, all 404 known block pairs, hide/restore/pruning,
  CAS, no active draft, history and rollback, failed second-stage atomic
  install, missing fallback preflight, stale historical candidate refusal.

### Reproduce locally (no live service)

```sh
node --test tests/tutorial-dual-reader-v154.test.mjs tests/tutorial-reader-publication-v154.test.mjs tests/tutorial-dual-reader-atomic.test.mjs tests/tutorial-dual-reader-batch.test.mjs tests/tutorial-public-reader.test.mjs tests/tutorial-dual-reader-cache.test.mjs tests/graph-format.test.mjs
CHROMIUM_PATH=/tmp/chromium PYTHONDONTWRITEBYTECODE=1 python3 -u tests/browser/tutorial-dual-reader-e2e.py
```

The two SDK-specific Node tests require local Supabase JS 2.120.0
(the CDN alias version observed when tested), available in the isolated
test worktree's ignored node_modules or via SUPABASE_READER_SDK. No package
manifest/lock change. The HTML browser fixture uses that exact local SDK
bundle and a synthetic HTTP route; no external network/live auth.
The separate public-only parity commands are in PUBLIC-PARITY.md.
To regenerate the reviewed plan from the identical recorded public snapshot:

```sh
node tools/tutorial-dual-reader-batch.mjs --prepare published-tutorials.json | cmp - <(gzip -dc audit/tutorial-dual-reader/dual-reader-review.json.gz)
```

### Reviewed fingerprints

| Routine | Previous MD5 | New MD5 |
| --- | --- | --- |
| `get_tutorials()` | 02ec6f7e5cdebf27bab9565819a3b918 | 3f4d524cc0cd1f390ee3563eacb0863c |
| `get_published_tutorial(text)` | c88840f0cb1793892af5218ef7297112 | d01e5236cbf483e0a5cda44acdc37c54 |
| `check_tutorial_publication()` | c40ae4109d80e12950ec2f1e70c8fbb8 | ae1d08d6c756913a0409d153dbe7a394 |
| Private exact legacy projector | Absent | 5f1166258e3560228b4372b62dda7307 |
| Private exact header selector | Absent | 33db1ac7b0f6044084787941e5c55eb1 |
| Private cache header function | Absent | e54c2dc15b0afa734f59ad6ef9c868d5 |
| Private reviewed conversion matcher | Absent | 56d3f0c765bb479f3a7af341ff21cd17 |
| Private stage function | Absent | 7c0153df93d387d7d98c4dec8cff0a63 |

Unchanged shared validators: extended d722b002ca3f3778487239124208bf72,
body ace0c5da540dc4d21c34718ddbaa766e, publication
75ad9bcd99bfdb63a0fb533b5e9468f7.
Existing read RPC ACLs, trigger/table security configuration and body writer
handshake remain the same. New private functions and table are owner-only.
Exact proposal/full guarded batch fingerprints are embedded in the SQL
pre/post conditions; never skip them.

SHA-256:
- read proposal: d13c8b78da6a8d7dd017bb01f3ec32c96a6842d8f6dd98d6680008cbf4e0c64c
- publication/staging proposal: 6fcc075ebd6105f060290cb9bc1dd176ded1bb5492ce6859a87738b4c85fcdc0
- combined unexecuted SQL artifact: febb064255a8ef738bd9b7db52eedeb8ae59e49b3e272c5cc34927bf93197249
- reviewed compressed plan: 99651fb4a480bb9f23b05b8af53a7cf3997482a73d96c0767376cd87208a005a

## Installation and rollback gate (owner only; not executed here)

1. Confirm the exact previous writer and public reader defer stages in
   current schema metadata; a preimage mismatch or any already-public
   incompatible visual without a separately verified original source stops
   installation. No new permissions, access grant, JWT or identity change.
2. The steps here describe the historical f33d5a review. For the actual
   original live trigger baseline, follow the [live rollout candidate](../tutorial-dual-reader-rollout/README.md)
   instead; its builder now generates one guarded three-component artifact,
   requiring no separately installed interim stage. Do not apply any
   component independently. Data remains unchanged at installation.
3. Deploy the v154 reader asset cache closure after approval. Before any
   conversion, verify real **managed Supabase gateway** OPTIONS/CORS
   preflight, forwarding of the exact header, no-store/Vary responses and
   both guest RPC representations on a synthetic staging lesson; local
   PostgREST-like tests do not prove deployed gateway configuration.
   [PostgREST CORS](https://docs.postgrest.org/en/stable/references/api/cors.html)
   has a default header allowlist, and the hosted proxy can differ. If the
   header is stripped/blocked, leave conversions paused; safe legacy
   fallback still works but the canonical mobile/desktop experience is
   not confirmed.
4. Only after explicit owner approval, fresh exact public review, no-draft
   and revision/hash gates, consider one reviewed lesson at a time. Do not
   apply an old forward script, broad update, or any protected-five lesson.
5. Frontend-only rollback leaves the legacy projection safe for all
   headerless clients. Never remove the read compatibility functions or
   overlay table while canonical incompatible public blocks remain. First
   review reversible lesson rollbacks against current revisions (preserving
   later edits) or retain the dual server contract. An integrity failure
   due to unauthorized manual overlay deletion needs owner recovery, not
   a fallback to unsafe raw canonical data.

Problem statement/editorial visual compatibility remains outside this
public tutorial contract. No problem translations/content changes were
made. Current already-public/active-draft status in production is not known.
