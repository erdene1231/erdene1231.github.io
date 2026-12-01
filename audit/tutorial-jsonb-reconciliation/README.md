# Raw JSONB reconciliation · review only

This isolated follow-up starts from `8dd068b4d0732d1657fe443fe03ae5349e33dafd`.
The prior v154 release checkout, combined SQL and commit remain unchanged.
No live database connection, credentials, private draft bodies, production
mutations, deployment, push/merge, or translations are part of this work.

## Root cause proven on the actual owner-supplied public inputs

| Input | Historical manifest PG hash + revision matches |
| --- | ---: |
| Historical raw public response → PostgreSQL | 55 / 66 (296 / 404 positions) |
| Historical response after JS parse/stringify | 66 / 66 (404 / 404) |
| Fresh pre-v154 raw public response → PostgreSQL | 54 / 66 (294 / 404) |
| Fresh response after JS parse/stringify | 65 / 66 (402 / 404) |

The fresh raw snapshot matches **66/66** published owner metadata rows,
exactly on both envelope revision and SHA-256 of `body::text`. The owner
receipt was provided at 09:52:03.651Z; no receipt rows or per-lesson draft
existence identities are retained in this artifact. Draft existence is an
independent hold; aggregate count one. The receipt is diagnostic-only and
pre-install, not authorization for SQL or content changes.

The 11 lessons with raw-versus-JS differences contain 1,266 changed numeric
scalar representations (both snapshots). Every difference is integer-value
`.0` → no decimal scale. All are JSONB-equal; zero numerical value or
non-numeric changes were detected. The ten already-named non-KMP drift
lessons have exact historical/fresh **raw** body hashes and unchanged
revision; their manifest hashes represented normalized JS values. The
remaining unnamed numeric-scale difference is reported only in aggregate.
KMP alone genuinely changed revision/body (14 → 15); its raw rev15 body
and both square artboards are exactly the prior approved target. None of
the 66 tested bodies embeds `body.revision`; the separate RPC envelope is
authoritative.

[Body-free actual audit](raw-public-audit.json), SHA-256
`c3d7898d810b0559f73b0bb94e54d4893404aec58703174e321742b0d2ae51d3`.
Reproduce locally without network access using the already provided public
snapshots and optional receipt (never copy/report the receipt rows):

```sh
node tools/tutorial-jsonb-public-audit.mjs \
  /tmp/erdene-roundtrip-reader-public-all.json \
  /tmp/erdene-tutorial-public-20261201-pre-v154.json \
  /tmp/ec-v154-owner-receipt.json
```

This establishes the discrepancy mechanism for the supplied data, not a
claim about unanalyzed response caches. PostgreSQL JSONB returns numeric
values with fractional zero scale preserved; JavaScript's double precision
can also lose actual numeric precision. See [PostgreSQL JSON types](https://www.postgresql.org/docs/current/datatype-json.html#JSON-INPUT-OUTPUT).
The existing server-side CAS intentionally hashes exact JSONB text. Do not
replace it with JSONB equality, a normalized-body digest, a weaker hash,
or a revision-only gate.

## Independently reproduced read path / precision behavior

`node tests/browser/tutorial-jsonb-read-path.mjs`: 120 local HTTP reads;
60 real SDK POST and 60 raw GET, both existing public RPCs, missing/wrong
headers vs explicit canonical, before/after bootstrap and synthetic mapped
visual. Local gateway fixture sends the SQL-produced raw JSON text rather
than parsing/reserializing it in JavaScript. Exact raw source/digest,
legacy/canonical mode, cache headers, and authoritative envelope revision
verified. Embedded synthetic `body.revision=1` remained unchanged while
catalog envelope advanced 7→8; bootstrap itself did not revise data.

Synthetic `12.3400` and JS `12.34` have equal JSONB numeric value but different
PG text hashes; `12.340000000000000000001` changes both after the JS roundtrip.
Therefore **do not parse/stringify the RPC body for authoritative hashes**.
Read response bytes directly (`response.text()` or the original body bytes),
retain them unchanged, bind to PostgreSQL as text and cast to JSONB there.
Only parse JSON in JavaScript for structural/renderer validation. Capturing
fresh list and detail from exactly the same canonical mode verifies both
read paths and detects divergent revision, body or representation before
migration. A fallback headerless reader deliberately receives legacy after
conversion, even with the same envelope revision.

[Body-free synthetic proof](synthetic-read-path-proof.json). Local HTTP
and actual SDK behavior are proven; hosted proxy forwarding/cache behavior
still needs the owner-run acknowledgment probe after the v154 release.

## Lossless replacement / reconciliation

The historical compressed manifest and snapshot byte digests remain pinned.
The old JS-normalized digest is checked **as a historical review anchor**,
not used as the current PG CAS. The new planner extracts exact PostgreSQL
`body::text`, block `::text` and nearby context digests from the original
raw public bytes. It requires the fresh raw body digest and envelope revision
to match owner metadata exactly. Source block text and placement context
(edition, section title/key, previous/next block hashes) must remain exact.
It does not scan for or relocate a visual. Any unknown/moved/edited block,
context or already-incompatible source is held, not blindly repaired.

Compute target and inverse using `jsonb_set(..., false)` on the *current*
raw body with only approved paths substituted. Preserve all untouched
numbers, prose, fields and existing intervening edits. Independently
verify exact recovered source text, not merely JSONB value equality. For a
semantic table whose source numeric notation differs from the reviewed
conversion, conservatively hold until explicit lossless field mapping is
reviewed; for exact (non-padding) artboard metadata additions only the
reviewed height is added using PostgreSQL while other raw values remain.
All 14 padded frame changes and the five protected lessons stay held.
As before, do not convert a lesson with a draft. Nothing here changes
production permissions, reader SQL fingerprints, or locks.

The potential prior first cohort remains 53/292 pending owner approval;
raw reconciliation explains perceived drift but does **not** silently expand
it, rebase unrelated lessons, or authorize a bulk conversion. This task
prepares only one explicitly scoped bilingual pilot.

## Pilot — `string-hashing`, two ordinary tables (revision 6)

[Candidate, exact block/full-body/inverse hashes and browser proof](pilot-candidate.md).
Both original paths are `sections/1/blocks/2` and
`translations/en/sections/1/blocks/2`. Each has 3 columns, 4 body rows,
MathJax, no padding. Both native target tables open from the reader through
the existing Graph Studio action; cell edit + reload succeeded at
1280px MN and 390px EN, keeping the public lesson untouched.

| Exact full-body PostgreSQL SHA-256 | Digest |
| --- | --- |
| Source and exact inverse | `6e24bbba05a07eeaf04923a61f1530ccddd7ef1a0a4d1ef3f7f6b388644d680a` |
| Proposed native target | `d40807a9e76110058bf2c12949acccf1b1d391a27398911684972d4ae8d1604f` |
| Both visual positions masked (unchanged context) | `aba7b0f45b4dc0b6c1bac95ea82cd21e7d5a94ed9e98a1a607605e81708bcab3` |

These are **pre-install read-only** review fingerprints, not a ready-to-run
migration. Do not reuse pre-install receipt to authorize a SQL artifact.

### Owner-side gates after separate release approval/install

1. Run the established owner-side hosted reader acknowledgment probe for
   all 12 GET/POST/list/detail/selector cases, no-store and Vary. Do not
   substitute local evidence for hosted wire acknowledgment.
2. Obtain a new metadata-only receipt using the existing SELECT generator
   at or after the acknowledgment timestamp; confirm no draft via the
   receipt and repeat under execution locks. No private draft body required.
3. Capture the exact **raw** canonical list and detail RPC response bytes,
   each with `x-erdene-tutorial-reader: canonical-v1`, actual response
   `X-Erdene-Tutorial-Reader-Mode: canonical-v1`, `Cache-Control: no-store`
   and required Vary. Capture `get_published_tutorial('string-hashing')`
   additionally. Do not use `response.json()` or JSON.stringify on either
   captured body. Keep the receipt and public response files private/local.
4. Make the existing `owner-canonical-public-response` receipt for the list;
   for detail, use the same fields plus the following exact differences:
   `mode:"owner-canonical-public-detail"`, `rpc:"get_published_tutorial"`,
   `lessonId:"string-hashing"` (SHA is of the untouched detail bytes).
   Both receipts must actually reflect observed responses after hosted ack,
   not invented metadata. Pilot tool checks raw list/detail/current catalog
   digest and envelope revision exactly. Any mismatch is a hard stop.
5. Generate the body-free, two-position review (no SQL):

```sh
node tools/tutorial-jsonb-pilot.mjs --review \
  historical-public.json current-canonical-list.raw.json current-canonical-detail.raw.json \
  owner-metadata.json hosted-ack.json canonical-list-receipt.json canonical-detail-receipt.json \
  > pilot-review.json
```

6. Independently review and explicitly approve. Approval must bind exactly
   `{format:1,mode:"owner-approved-raw-jsonb-pilot",approvedAt,lessonId,revision,beforePgSha256,afterPgSha256,reviewSha256}`
   from that source and review, dated no earlier than all four receipts.
   Receipts expire after 24 hours (5-minute future clock grace); refresh
   rather than bypass. The tool recomputes plan/receipt digests, not a
   trusted saved review. Only after that, the owner can generate both exact
   forward/inverse SQL text without executing either:

```sh
node tools/tutorial-jsonb-pilot.mjs --emit \
  historical-public.json current-canonical-list.raw.json current-canonical-detail.raw.json \
  owner-metadata.json hosted-ack.json canonical-list-receipt.json canonical-detail-receipt.json \
  owner-pilot-approval.json apply > pilot-apply.sql
node tools/tutorial-jsonb-pilot.mjs --emit \
  historical-public.json current-canonical-list.raw.json current-canonical-detail.raw.json \
  owner-metadata.json hosted-ack.json canonical-list-receipt.json canonical-detail-receipt.json \
  owner-pilot-approval.json rollback > pilot-rollback.sql
```

7. Owner execution only, after separate review. Preserve all exact v154
   fingerprints/ACL/RLS, lock scope, current published revision/body digest,
   no-draft check and overlay checks. Re-evaluate if any precondition fails.
   Apply is expected to advance revision 6→7; inverse only when exact
   migrated rev7/hash/maps still hold advances 7→8 and restores exact original
   body text. A later edit or draft prevents the inverse; do not overwrite
   later work. Recheck both locales and canonical native editing vs legacy
   display after each approved operation.

Owner later reported the atomic v154 schema installed, with 12/12 hosted
ack cases at 09:56:31.650Z, and supplied a canonical raw catalog snapshot
(byte identical to the pre-install snapshot) and fresh owner metadata at
09:57:10.167Z. [Local recipe validation](postbootstrap-recipe-check.json)
confirms all 66 raw revision/hash matches, 76 public rows, and the exact
two-position pilot source/target/inverse digests. These are owner-performed
read/installation evidence, not
production actions by this task. At this checkpoint the raw canonical
single-lesson response and its receipt, and the explicit exact pilot
approval, have not yet been provided. Therefore **no real forward or
rollback SQL was emitted**. Only synthetic disposable fixtures exercise
generated transactions; no production content was changed by this task.

## Test evidence and boundary

- Existing batch/rollout/KMP and new reconciliation/pilot targeted run:
  **16/16 PASS** (including 6 raw planner assertions and 2 pilot receipt
  gates). Final pilot plus exact SQL apply/inverse: **3/3 PASS**. The shared
  emitter's prior parsed path retains its existing regression behavior and
  cannot consume a raw plan accidentally.
- Raw SQL integration tests use disposable PGlite with the actual reviewed
  validator/reader schema. Exact source and target hash, untouched decimal
  notation and numeric precision, raw source/overlay text, both public RPCs,
  history, and full inverse 7→8→9 verified. Stale revision/body (including
  numerically equal but differently scaled text), shifted path, active
  draft, padded pair, incorrect target, overlay tamper, replay and stale
  rollback reject without partial changes.
- 120 local real-SDK/read-path requests and local desktop/mobile native-table
  cell edit/reopen check passed. No private or production fixture was used
  for write tests; the actual public bytes were only used in read-only
  reconciliation and preview validation.
- The existing schema release artifact was regenerated and compared byte for
  byte; SHA-256 still
  `52c7299de488d4e12a1f68dae177a95641fa040425a44503a224e7dcfc3e8ae4`.
  There is no schema migration or release change in this follow-up.
