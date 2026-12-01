# Offline exact public verification for one approved lossless next batch

After the owner independently executes the exact approved apply or rollback
transaction, verify both public reader projections before proceeding to another
lesson. The verifier does **not** issue HTTP requests, access production or inspect
private drafts. Inputs are local, owner-attested raw public HTTP response bytes,
the approved review, its original native-table-publish schema receipt, and the exact owner history/overlay metadata proof. Retain raw
responses and receipts locally; do not commit them.

## Inputs and timing

1. Before apply, first retain the exact post-install native schema receipt bound to the review and approval. It must precede fresh source captures. Retain the exact canonical list and selected lesson detail
   bytes/receipts used by the approved `createNextBatchReview`. Also retain the
   same list/detail without the opt-in header (legacy). Capture the visibility
   manifest and null detail responses in both modes for all owner-known hidden
   public lesson IDs that must remain absent. Collect these pre-apply captures
   before approving; all must be fresh at approval. The same pre-apply bundle
   is reused to verify rollback.
2. The owner uses the independent owner-history proof tool after the operation.
   Its metadata-only receipt proves exact current revision/hash and the required
   history/overlay state. Only then capture the new public list/detail bytes in
   both modes and the post visibility manifest; the post captures must be after
   the verified owner-proof timestamp and fresh (24 hours).
3. Pass the original approved review, approval, schema receipt, owner history receipt and a JSON
   bundle index to this local command:

   `node tools/verify-tutorial-lossless-next-batch.mjs --verify REVIEW.json APPROVAL.json SCHEMA_RECEIPT.json OWNER_HISTORY.json BUNDLE.json`

   Every capture must retain the original HTTP response bytes **without** a
   JavaScript JSON.parse/stringify roundtrip. Fetch success, reader mode, cache
   policy and actual header values must be attested by the owner in the receipt;
   the offline verifier validates the receipt and byte digest, not the network.

## Exact local bundle format

The bundle index has three fields: `direction` (`apply` or `rollback`),
`pre`, and `post`. Each phase has the same four fields:

```json
{
  "visibility": "phase-visibility.json",
  "canonicalList": {"raw":"phase-canonical-list.raw","receipt":"phase-canonical-list.receipt.json"},
  "legacyList": {"raw":"phase-legacy-list.raw","receipt":"phase-legacy-list.receipt.json"},
  "details": [
    {
      "lessonId":"selected-public-lesson",
      "canonical":{"raw":"phase-canonical-detail.raw","receipt":"phase-canonical-detail.receipt.json"},
      "legacy":{"raw":"phase-legacy-detail.raw","receipt":"phase-legacy-detail.receipt.json"}
    }
  ]
}
```

Include one detail pair for the selected lesson and one for every known hidden
ID in the visibility manifest. Hidden detail raw bytes must be valid JSON
`null`. Paths are local and relative to the bundle index, or absolute.

Visibility receipt (both phases):

```json
{
  "format":1,
  "mode":"owner-public-catalog-visibility",
  "phase":"preapply",
  "reviewSha256":"<exact approved review SHA256>",
  "checkedAt":"<timezone-bearing timestamp>",
  "publishedIds":["<complete public list IDs in returned order>"],
  "hiddenIds":["<only pre-existing owner-known absence-check IDs>"],
  "verifiedByOwner":true
}
```

Set post `phase` to `apply` or `rollback` as appropriate. Complete public
IDs/order and known-hidden IDs must remain unchanged. Hidden IDs are intentionally
not emitted in the final proof. Do not include private draft content or IDs here.

Use the existing owner canonical receipt format for canonical list/detail:

- list mode `owner-canonical-public-response`; detail mode
  `owner-canonical-public-detail`;
- exact fields `format:1`, `mode`, `ack:"canonical-v1"`,
  `snapshotSha256` (digest of the actual raw bytes), `checkedAt`,
  `requestHeader:"canonical-v1"`, `cacheControl:"no-store"`, `vary`
  (array of HTTP Vary tokens), `verifiedByOwner:true`;
- details additionally require `rpc:"get_published_tutorial"` and `lessonId`.

For headerless legacy captures, use the same exact fields but use mode
`owner-legacy-public-response` / `owner-legacy-public-detail`,
`ack:"legacy"`, and `requestHeader:null`. Both modes must have either
`Vary: *` or all of Accept, Prefer, Range, Origin and
X-Erdene-Tutorial-Reader. The original approved canonical pre-list and
pre-detail receipts must match the approved digest exactly. The original owner
schema receipt is validated against the exact allowlisted `native-table-publish`
profile and patch fingerprint, and its digest must be part of both review and
approval. Old v154-only review/approval receipts cannot authorize verification
under this new release.

## Pass criteria

The verifier hashes full PostgreSQL JSONB text directly from the raw public
bytes with local PGlite. It never reconstructs the source from SDK-parsed
numbers. Apply requires the canonical exact new body, legacy exact old body and
catalog/envelope revision base+1; rollback requires both views to equal the raw
old body at base+2. Selected lesson list/detail must match in each mode.
Every other lesson's full raw digest, revision and order must remain unchanged
within each dialect (including previously mapped lessons). It also verifies
both complete public catalog orders and that known hidden details remain null.

A stale revision or capture, a numeric scale change even with equal JSONB
numeric value, missing/incorrect acknowledgment or cache metadata, any unrelated
public change, or a mismatch with the approved source fails closed. Do not
proceed to another lesson or blindly roll back if the verifier fails; investigate
with the owner without changing unrelated lessons.

Success prints a body-free proof with exact digests, counts and target revision.
It contains neither lesson body text nor known-hidden IDs.

## Synthetic regression

`node tests/browser/tutorial-lossless-next-verifier.mjs` uses the real SDK
against an isolated local HTTP/PGlite fixture and the actual dual-reader and
paired batch SQL. It additionally exercises the offline CLI using disposable
synthetic input files. The resulting
`synthetic-public-verifier-proof.json` in `audit/tutorial-lossless-rebind/` contains only local synthetic identifiers,
hashes/counts, and rejected-case names. It is not evidence of hosted CORS, cache
behavior or execution on production.
