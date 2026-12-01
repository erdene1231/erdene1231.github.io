# Public tutorial reader compatibility — review only

**Follow-on review:** the separate [v154 dual-reader proposal](../tutorial-dual-reader/README.md) now supplies exact known legacy overlays and canonical opt-in. This historical defer report and its original guards remain valid until the new protocol is approved and installed; do not apply any old forward scripts.

Baseline: v150 immutable Git ref `a91afab06861d21787b32ef66a10dfbb058d50e8`.
Current reader/writer baseline: `cbe1fafd6320d5079b8870d2350565e9a019e168`.
This separate worktree is not the writer-release checkout. No production SQL,
public conversion, private draft lookup, publish, merge or push has been run.

## Why frontend refresh is insufficient

Both older and current `tutorials.js` call the same unversioned
`get_tutorials()` RPC (guest allowed), which returns the complete published
bodies and revisions. Both then validate complete MN/EN lessons in
`accept()`; one invalid block can exclude the entire lesson. Hash navigation
uses the already-loaded in-memory `topics`, not a new per-lesson request.
The alternative public `get_published_tutorial(text)` also returns the full
body unchanged; it is not a fallback in this reader. The index RPC is
metadata-only. Learning seed import and groups also consume `get_tutorials`
identities. Do not filter out an incompatible lesson on the server, because
that changes discovery and can mislead these other consumers.

Actual local guest Chromium tests served immutable old and current Git
assets, the real index/tutorial URL and synthetic unversioned RPC responses.
At 1280px/MN and 390px/EN:

| Synthetic public body returned by server | Old v150 behavior | Current reader behavior |
| --- | --- | --- |
| Integer 100 or 200 explicit canvas | Valid and same proportional figure | Valid, same geometry |
| 50, 75, 99 or fractional canvas height | Whole lesson absent after reload or reopening | Full lesson renders |
| Incompatible height in English only | Entire bilingual lesson absent | Both editions retained |
| Managed hidden layer | Hidden marker visibly rendered | Hidden marker not rendered |
| Native semantic table | SVG drawing; semantic HTML table absent | Accessible HTML table |

In the test, v150 after the updated response kept only 5 of 10 synthetic
lesson cards; current kept all 10. An already-loaded old tab on the first
legacy-safe response navigated by hash without refreshing (only epoch 1
requested), while reload fetched epoch 2 and reopened v150 fetched epoch 2
directly. A newer asset query string cannot modify already-executing old JS.

Reproduce: `CHROMIUM_PATH=/tmp/chromium PYTHONDONTWRITEBYTECODE=1 python3 -u tests/browser/tutorial-reader-version-compatibility.py`.
See [structured observations](synthetic-reader-proof.json) and synthetic PNGs
in this directory. The tested 100/200 boards measured 722×722 and 722×1444
on desktop; 350×350 and 350×700 on mobile. The pure topology 560×560 square
before/after and old/current screenshots are byte-identical in both themes
and widths.

## Exact public inventory

[Path/hash-only inventory](inventory.json) uses the already recorded
anonymous public snapshot, not a fresh private or production query.
All 76 published bodies passed both pinned old/current validators and all
1,304 visual positions' public source paths/revisions/hashes match the
tracked prior review. Active draft status is deliberately **unknown**.

| Treatment | Localized positions |
| --- | ---: |
| Preserve unchanged (existing native, protected, images, responsive, etc.) | 898 |
| Defer native semantic-table conversion (old reader loses semantic projection) | 376 |
| Defer artboard conversion (14 padded, 14 exact but old-incompatible) | 28 |
| Exact legacy-safe artboard candidate | 2 |
| Total | 1,304 |

The 404 deferred positions are not an executable migration queue. Preserve
all 106 visual positions of the five protected lessons, including the 62
legacy array/DP positions. Existing native grids are not re-normalized;
original image/alt/caption/path references remain unchanged. No active-draft
existence or private content was queried.

### Only currently reviewed safe candidate

`kmp`, public snapshot revision 14:
- `sections[2].blocks[1]`
- `translations.en.sections[2].blocks[1]`

Both add only `artboard.heightUnits:100` to the same 560×560 authored frame.
All graph geometry, labels, colors, design-pixel dimensions and source order
remain byte-equivalent in the body after removing the new metadata key.
Independent local actual-public-fixture browser parity across old-before,
old-after and current-after, 1280/390 × MN/EN × light/dark, measured 16
comparisons / 800 SVG object/path observations, maximum **0 CSS px** delta.
See [actual KMP parity proof](public-kmp-parity.json). Reproduce using only
the recorded public snapshot:

```sh
TUTORIAL_PUBLIC_SNAPSHOT=published-tutorials.json CHROMIUM_PATH=/tmp/chromium python tests/browser/tutorial-legacy-safe-kmp-parity.py
```

The proof is pinned to both Git reader refs and the snapshot/review hashes;
it contains measurement totals and paths, not the public lesson body.

[Exact review plan](legacy-safe-artboard.json) is public-only and contains the
two before/after blocks plus full-body digests (no private draft status):
- before PostgreSQL SHA-256 `6fe1a2a207bb420ac176f016ed280d7e85d1332efebf720ee585a28389e0e783`
- after PostgreSQL SHA-256 `8af0ea97a189ab3d9c5abc507640ac9f1bdba94d155da1d55c0e589b4ad50ce1`
- sorted JSON before `ab894d7b26562af4539b0e4d6a6b1ea1f9664b51ba7abdb8175183812c3ef7ce`
- sorted JSON after `297897ebe7e5be6e52b8cff86bfb5bd937a4b3f50b66f8735ef66c112341034f`

This is not authorization to apply the change. The snapshot may be stale and
a draft may exist. The owner must verify current exact revision, whole-body
hash, exact paths, no active draft by any editor and explicit approval inside
the guarded transaction; otherwise skip the whole lesson and re-review.

## Implemented fail-closed conversion tooling

- `tools/tutorial-artboard-compatibility.mjs` adds structural review to the
  existing artboard inventory. Only a validated pure old-schema graph/tree
  whose integer height is 100–1000 and whose sole changed field preserves
  exact design-pixel dimensions qualifies. Short, fractional, padded,
  responsive, managed/hidden, pinned, semantic, shapes/connectors, groups,
  explicit stacks, unknown fields, malformed and protected inputs defer;
  already canonical blocks are preserved.
- `tools/tutorial-reader-safe-artboard.mjs` assembles ONLY the compatible
  subset of the exact tracked previous artboard review, checks the whole
  source hash/revision and every block digest, verifies the complete before
  and after bodies, and computes PostgreSQL JSONB digests in isolated PGlite.
- `tools/tutorial-visual-batch.mjs <lesson> apply` now refuses every
  semantic-table forward conversion with `READER_COMPATIBILITY_DEFERRED`
  before emitting SQL. All 65 old plans remain available for exact rollback
  if an already-converted public row has the expected revision/hash and no
  active draft. Mixed and unknown forward operations also fail closed.
  `--list` explicitly lists deferred semantic plans.
- The distinct `--artboard` route only emits the reviewed safe candidate.
  Its forward SQL contains an independent assertion of exact one-field
  integer/aspect/no-incompatible-feature mapping. Owner, advisory lock,
  revision, both whole-body hashes, position equality, full publication
  validation, all-editor active-draft existence check, history and inverse
  remain in the transaction.

Offline review only (commands generate text; do NOT submit in this task).
To reproduce the exact safe artifact with the historical anonymous snapshot
identified by its SHA-256 in the plan file:

```sh
node tools/tutorial-reader-safe-artboard.mjs published-tutorials.json | cmp - audit/tutorial-reader-compatibility/legacy-safe-artboard.json
```

```sh
node tools/tutorial-visual-batch.mjs --list
node tools/tutorial-visual-batch.mjs --list-artboard
node tools/tutorial-visual-batch.mjs --artboard kmp apply
node tools/tutorial-visual-batch.mjs --artboard kmp rollback
node tools/tutorial-visual-batch.mjs kmp apply  # deferred, exit nonzero, no SQL
```

## Separate server-side safety proposal

The offline tool alone cannot block a previously generated owner SQL script
or a new marked editor write. Review-only
[`tutorial-publication-reader-gate-v153.sql`](../../supabase/proposals/tutorial-publication-reader-gate-v153.sql)
patches ONLY the existing `check_tutorial_publication()` function attached to
`tutorial_catalog`. It preserves ordinary validation, existing table/trigger
identity, ACL/RLS, auth rules, RPC signatures and both read endpoints.
It blocks new, restored, moved or changed incompatible public blocks
with `PUBLIC_READER_COMPATIBILITY_REQUIRED`, SQLSTATE 22023, even if the
caller uses the new writer marker or direct owner SQL. It permits saving a
private draft, hiding, public legacy-compatible writes and retaining exact
already-public incompatible blocks at their unchanged edition/path;
removing an incompatible block or rolling it back to a safe predecessor
is allowed while other already-public protected positions remain exact.

This gate is not a projection or a repair of historical incompatible public
content. It does not constrain problem statement/editorial storage, graph
library or private draft serialization; those are separate contracts. New
future format features must be explicitly reviewed and included in the guard
before enabling them publicly. The strict conversion allowlist already
defers unknown transformations.

Exact previous and proposed trigger definition MD5:
`72bab7959d632cf4ae60227d7d532ebe` → `c40ae4109d80e12950ec2f1e70c8fbb8`.
The shared validator fingerprints are unchanged:
- `validate_tutorial_extended_block(jsonb)` `d722b002ca3f3778487239124208bf72`
- `validate_tutorial_body(text,jsonb)` `ace0c5da540dc4d21c34718ddbaa766e`
- `validate_tutorial_publication(text,jsonb)` `75ad9bcd99bfdb63a0fb533b5e9468f7`

A synthetic historical cbe1faf owner-forward SQL file, a marked current
publisher, hidden-to-public restore and both language editions were blocked
as intended in the actual proposed trigger fixture. Private drafts,
legacy-compatible 100 height, exact stable-path metadata/prose edits and
rollback remained valid. No production DDL has run.

### Owner review / rollout gate

1. Review the independent cbe1faf writer release first. Do not merge/push
   this branch on behalf of this task.
2. Keep all incompatible public visual authoring/conversion paused. Recheck
   fresh schema metadata against the strict SQL preimages (including
   `graph_v152_fields` and writer capability). Any drift aborts. No private
   body query is needed.
3. If approved, install the server-side catalog guard first, while retaining
   the writer handshake and existing public reader contracts. Do not run any
   older pre-generated forward scripts; the new guard rejects them.
   Public content already incompatible before installation remains unchanged
   and needs a separate read-only public inventory and owner decision.
4. Only after independent approval and unchanged hash/revision/no-draft
   check, the KMP two-position plan can be considered. This task has not
   applied it.
5. To resume the other 404 positions, require verified compatibility for
   already-running old JS without refresh (e.g. a versioned canonical read
   endpoint plus exact legacy-compatible representation on BOTH existing raw
   public-body RPCs, with no permission expansion). A semantic SVG fallback
   or hiding the entire lesson is not parity. If no exact legacy projection
   can be guaranteed, retain original source and defer until an explicitly
   approved old-reader end-of-support decision. Cache busting alone is not
   sufficient. Do not silently inverse-transform or discard source.

## Verification

The integrated targeted suite passed **38/38** (bounded local Node/PGlite):
`graph-artboard`, `tutorial-artboard-inventory`, `tutorial-reader-conversion-gate`,
`tutorial-semantic-table-sql`, `tutorial-graph-writer-v152`,
`tutorial-publication-reader-gate-v153`, `reader-compat`,
`graph-canvas-force-proposal`, `graph-library-writer-v152-sql` and
`graph-write-protocol` test files. Browser tests are separately described above.
The safe artifact regenerates byte-for-byte from the recorded public snapshot.
No all-repository translation/statement regression suite was run.

Proposal SHA-256:
`c8dc466b5d35819f249b1ae444ff1bcead643e26696d225cb55ceb32cd31c002`.
Inventory SHA-256:
`50e74b38bb388c4f1cd669f1b34f6419843056b25fd5dc4c6257294bafc3d05d`.
Safe plan artifact SHA-256:
`4bbe10c0092184759412f1cfc50cbd1c2453f39e1de40b55b98e2d1417e7d4cf`.

## Previous release supplemental regression comparison

On exact immutable `0ef1fcd` and `cbe1faf`, matching fixture mocks and
Chromium 143 (see [recorded run summaries](supplemental-baseline.json)):
- `tutorial-visual-staging.py`: both passed 1280/390, including section
  removal, picker closure, recoverable staged image and destination selection,
  on both core and complete static bundles. Earlier failure did not reproduce.
- `tutorial-media.py`: both passed all six groups (PNG/JPEG/WebP,
  picker/paste/drop, synthetic upload→draft and logout) with one bounded
  renderer; earlier crash cause not verified.
- `graph-edge-list.py`: both stopped at the same stale display-string
  assertion (`//custom утгууд` expected vs both exact sources
  `// custom`). A temp-only semantic assertion clicked the actual sample,
  verified all five input lines/three vertex values, and both passed all
  remaining weights/custom/ignore and isolation assertions. No release-only
  regression was found. No runtime edit was made to conceal it.

All tests use synthetic/no-network local fixtures, except the separate
read-only public inventory/KMP parity using the already recorded guest
snapshot. No statements, editorials, translations or private draft bodies
were read or modified in this task.
