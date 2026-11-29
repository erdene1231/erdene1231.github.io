# Tutorial graph format: offline preflight only

## Representation

Tutorial diagrams and Studio documents already use `{type: "diagram", kind: "graph" | "tree", nodes, edges}`. The preflight does **not** move diagrams into anyone's private Graph Library. Each occurrence stays embedded where it is. Private account records are capped at 100 and have an independent owner/revision model.

The canonical document keeps node/edge order, positions (including absent positions and 0/100), IDs, labels, annotations, colors, weights, offsets, highlights, and captions. Each edge gets its existing explicit direction, or the old effective default (`forward` if the diagram was globally directed; otherwise `none`). The `directed` field is then removed. Mixed modes, loops, and parallel edges are supported without changing arrowheads or rerouting. We don't mint replacement vertex IDs, section IDs, block keys, or duplicate localized copies.

Tutorial-only fields stay in place. The reusable adapter can project to the private schema and keep contextual fields in a separate envelope; it won't silently drop unknown node or edge metadata. The database's existing tutorial and private-library formats already allow all four explicit directions and optional/absent `directed`.

## Snapshot result

The supplied offline public API snapshot included 76 published records. 37 contained 666 graph/tree blocks: 608 graph, 58 tree; 333 Mongolian and 333 English. There were 333 cross-language visual pairs ignoring captions (5 exact pairs), but each block remains an independent embedded occurrence.

- All 666 were already structurally valid and editable; **664 change** to the canonical encoding. Two zero-edge blocks already use the canonical encoding.
- There were 650 explicit old graph-wide flags (232 true, 418 false), 16 absent, and 314 blocks with existing edge styling. **4,008** edges receive explicit directions (1,844 forward, 2,164 none). No original explicit edge directions in this snapshot; tests cover preserving all four.
- All 4,440 nodes already had explicit X/Y. There were no malformed tutorials/diagrams, unknown private-library fields, or diagrams in unsupported locations. All 666 pass fidelity checks for the current reader's arrow semantics, routing at desktop/mobile sizes and the library payload projection/restoration.
- In the serialized tutorial body, the net size increase across these 37 records is 79,086 bytes; actual article text is unchanged. The existing reader estimates duration using serialized section length rather than text, so this encoding alone raises 31 per-language estimates by 1–5 minutes. This is not persisted tutorial metadata. The shared `graphIndependentReadingSize(sections)` helper preserves the existing estimate’s treatment of prose and style data but ignores direction fields and empty edge styles. The offline preflight verifies exact reading-size equality using this helper for every affected language and tutorial. Wire it into the reader before publication to avoid this change.

An isolated in-memory Postgres (PGlite) check using the repository’s tutorial-body validator, 0–100 diagram validator, and private Library RPC accepted all 76 preview bodies and round-tripped all 666 diagram payloads exactly through one disposable account record. This is local evidence, not verification of installed production SQL.

To reproduce the JavaScript checks without network access:
```sh
node --test tests/graph-format.test.mjs
node tools/check_tutorial_graph_format.mjs local-get-tutorials.json \
  --report fresh-report.json --preview fresh-preview.json
```
Existing output files are never overwritten. The preview preserves the source revision numbers because it is not a publication. The report lists exact block paths and per-tutorial sorted-JSON SHA-256 fingerprints. Its aggregate source fingerprint for the reviewed snapshot was `3e133ede3af14154d3990a5497d44bcb68338c3e460693870fcf093eeccd8548`. Do not use this export or these hashes as proof of current database state.

## Gated production plan, not executed

1. Ensure the backward-compatible reader and explicit-mode authoring flows are deployed and verified first. Keep legacy graphs readable for old backups, unpublished entries, private Library records and concurrently recovered drafts. Capture current server function definitions/permissions/triggers read-only; do not infer production state from migration files or replay numbered migrations.
2. Take a **fresh** authorized export of published targets (IDs, revision numbers, original bodies/content hashes, status, relevant timestamps). Archive pre-change bodies and the expected converted forms, digests, and a tested restore runbook in restricted storage. Use an authorized metadata-only draft/lock inventory and a scheduled editor pause; browser/device-local drafts cannot be proven absent server-side. Skip active, newly changed, draft-backed or locked targets until explicitly reconciled. Do not clear, update or silently rebase private draft records. If needed, reconvert from a fresh baseline after the owner's editor compares/rebases versions.
3. Regenerate the dry-run. Validate every rewritten full body and every diagram against verified current validators; compare unaffected body content and references, localized data, quiz/block identity and rendered graph routes, and make sure running it again yields zero changes. Test transaction, conflict, interruption and restore on a disposable database matching the current schema. Validate the public reader using a representative wide/phone sample and a prepared mixed-direction graph.
4. Use only a reviewed, authorized publication transaction with both revision **and body-content** CAS. Under the verified publication lock contract, lock affected rows in stable order, compare exact expected JSONB body or a digest of server-normalized JSONB and status for every row, and repeat the draft/lock guard inside the transaction. A JavaScript sorted-JSON preview hash is not directly interchangeable with a Postgres `jsonb::text` hash. Fail closed on drift; recalculate instead of resetting drafts. Inspect the installed write path before choosing it: publishing a draft can delete/rebase that editor's draft and change its publication timestamp, so do not bulk-call it on existing drafts. Apply only changed targets, preserve publication status, history and original publication timestamps, record exactly one audited next revision for each changed body, and avoid any change to owners, progress, quiz answers, media references, private graphs or unaffected tutorials.
5. Verify public readback against the planned body hashes/directions and paths, history/status and draft-preservation assertions; compare both languages. Record the post-change revision and content hash for every row. Any restore is another audited forward revision with CAS against those post-change values; never decrement revisions, overwrite intervening edits or delete history.

No production operation or mutation is part of this preflight.
