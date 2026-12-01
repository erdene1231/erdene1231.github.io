# Graph Studio / Tutorial Editor mixed-version writer safety (v152)

Writer protocol 152; full frontend cache epoch 153 (distinct from the optional storage-only epoch 152).
Review candidate from main `0ef1fcd821707b2d3b169d0789d47c4949d9beb2` (#439).
This is a local, review-only release candidate, not an authorization to apply SQL,
migrate lessons, publish content, or merge/push. No real graph or draft body is a
fixture. All regression data are synthetic.

## Why a new protocol, rather than just another cache version?

An old writer may obtain the **current** document revision and still lose data:
v150's Graph Library allowlist projects away the v151 `layers` array, and its
tutorial graph editing does not remap managed layer members reliably. A normal
revision check cannot detect that semantic incompatibility. v150 also only
accepts integer explicit canvas heights 100–1000 and does not understand
persisted Force vertex pins or semantic lesson-table projection. Unchanged,
old-format content must remain writable.

The capability is distinct from authentication and is not an authorization
token. Only an affirmative server response from the existing authenticated
`get_my_studio_graph` RPC for the reserved intentional-null probe means the full
writer gate is installed. Normal graph-ID reads retain their previous contract.
The v152 format-aware editor must also explicitly opt in at the caller
boundary; merely loading a newer transport module into a stale editor does not
qualify it. The opted-in writer adds `__erdeneGraphWriter: 152` to the
**outbound RPC envelope body** (not to editor state, the graph file format, or the stored lesson).
The guard strips it before validation, size checks, canonical storage, history,
and the response. Absent capability is the legacy writer; malformed/unknown
capability is an error, not an upgrade. Old clients do not acquire capability
just by opening a protected stored document.

## Guard contract

| Existing RPC | Current state checked before body rewrite | Legacy rejection |
| --- | --- | --- |
| `save_my_studio_graph(uuid,text,jsonb,integer)` | Owner-owned graph, row lock, matching revision; incoming graph | `GRAPH_WRITER_UPGRADE_REQUIRED` (22023) |
| `admin_save_tutorial_draft(text,jsonb,integer,integer,uuid)` | Own draft, existing published/current catalog, incoming body | Same |
| `admin_publish_tutorial_draft(text,jsonb,integer,integer,uuid)` | Own draft/current catalog under locks, incoming body; existing publish CAS | Same |
| `admin_rebase_tutorial_draft(text,jsonb,integer,integer,uuid)` | Own draft/current catalog, current/draft revisions, incoming body | Same |
| `admin_save_tutorial(text,jsonb,integer)` | Existing catalog/current revision plus own draft and incoming body | Same |
| `admin_store_learning_tutorial(jsonb,integer)` | Existing path delegates to guarded direct saver; new path checks own draft and incoming body | Same |

Protected diagrams (graph or tree) contain at least one of the following:
managed `layers`; any node's `fixed` property (including false);
`artboard.heightUnits` below 100 or fractional; semantic
`lessonGrid.kind == "table"`. This covers native blocks and every language
section, not textual mentions of these words. A marked operation still obeys
normal permission, revision, size, and publication validation. The exact
marker value must be JSON number 152; invalid values return
`INVALID_GRAPH_WRITER_PROTOCOL` (22023). Draft saves intentionally retain the
existing ability to store incomplete draft content rather than substituting
strict publication validation. Legacy-safe old-format saves remain permitted
even after an explicit modern reversion to a supported legacy representation.

The private predicate accepts no ordinary caller; it does not read any table.
No new public RPC or existing grant is introduced. The authenticated null probe
returns no document, owner identifier or row content. It does not permit a
non-admin to call the existing tutorial administration operations.

## Release order and verification

1. Freeze unrelated tutorial conversions and graph-format-changing publication.
   Confirm the exact current main and SQL function definitions, owners, signature,
   configuration, volatility and ACLs in the proposals. This review did not run
   a new production query. #439 already verified stage-3 graph validator and
   saver definitions and ACL metadata. Ensure no newer conflicting schema
   change. Preimage mismatch is a stop, not a reason to bypass a guard.
2. Review the two component proposals:
   `supabase/proposals/graph-library-writer-v152.sql` and
   `supabase/proposals/tutorial-graph-writer-v152.sql`. Generate the **single**
   atomic owner-reviewed artifact locally with
   `node tools/build-graph-writer-v152.mjs > /tmp/graph-writer-v152.sql`.
   This command only emits SQL text; it does not connect to any database.
   The builder retains both component bodies and orders graph before tutorial,
   with one BEGIN/COMMIT. Do not apply the components as independent production
   transactions (there would be an unprotected tutorial-writer interval).
   The final stage verifies the graph helper/saver before enabling the probe.
   No proposal rewrites existing graph, tutorial, draft, or history rows or
   changes existing RPC grants/table RLS. Normal ownership and edit revision
   checks remain required. The new private predicate is owner-only. Do not give
   the operation to an impersonated actor.
3. Verify both guard installations together via catalog metadata, then the
   authenticated capability response. Never turn the probe on with either
   half absent. The interval between installing server guards and the v152 UI
   intentionally fails closed for unmarked protected writes (including v151);
   it is not a data migration. No real user write is needed for this check.
4. Publish the complete cache-epoch-153 frontend closure, refresh editor tabs, and
   smoke-test with authorized **synthetic** data in staging: legacy save, marked
   save, malformed marker, unmarked protected update with current CAS revision,
   auth/owner denial, published reader, mobile editor, old/new tab autosaves.
   Never direct a staging fixture at production.
5. Keep public graph conversions and introduction of incompatible public diagram
   features on hold until legacy reader exposure is independently resolved.
   v150 can reject an entire lesson containing a height below 100 or a fractional
   height; it also ignores managed layer visibility and lacks semantic table
   recognition. The write handshake does not fix already-loaded old reader tabs.
   Staging v152 reader parity is necessary, not proof that old cached readers
   can display new content safely.

### Emergency client-only split

Browser-storage v2 namespace isolation and copy-only fallback are separately
reviewable in local commit `4954c54faa14e28fbae8e7e80b3e1729b99055ab` on
this branch, based on exact main 0ef1fcd. Its cache epoch is 152; it includes
only storage-specific behavior, UI and test fixtures, plus a 36-asset reverse
cache closure (see `storage-only-cache-closure.json`). No protocol or SQL
proposal is in that commit. The full release uses cache epoch 153, so the
optional hotfix and full protocol client cannot reuse identical cache URLs.
It can be shipped independently without changing a server contract.
It does **not** prevent stale v150/v151 server writes; it only prevents them
overwriting the v152 browser key. The server gate is the protection for online
library/draft/catalog persistence. Prefer server-first for the full rollout.
The updated client must not send a capability marker to a backend that has not
affirmatively signaled the fully installed guard.

### Roll-forward, rollback, and residual limits

- Prefer roll-forward with guards intact. Rolling only the frontend back leaves
  protected online writes blocked rather than silently downgraded. Legacy-safe
  data can still be saved subject to the old authority/revision checks.
- Do not roll the backend back to unguarded definitions while v152-only data or
  active stale tabs may exist. A rollback would reintroduce the exact proven loss.
  Restore old definitions only after separate review with backups and an explicit
  safe-write freeze; do not bulk inverse-transform content to make an old frontend
  work.
- Browser migration never alters the v1 original; an already-loaded old tab can still write its own v1 copy, but cannot touch v2. v2 is authoritative after its copy, not
  automatically replaced by a later v1 write. Reverting to v150/v151 will not
  automatically expose v2 edits. Recover via JSON or the current v152 interface;
  never overwrite v1 from v2, and never clear shared localStorage as a deployment
  remedy. Ordinary stale v2 tabs compare the exact stored value and offer a
  recovery copy; cross-process simultaneous comparisons/sets are not a database
  transaction, and do not provide an absolute same-version atomic CAS guarantee.
- Existing explicitly confirmed reset, delete, unpublish/restore and title-only
  operations are not body serializers. Their existing authority, revision and
  deletion semantics remain; they are not silently treated as protected saves.
- The shared graph editor can also appear in problem statement/editorial
  authoring. A synthetic Chromium reproduction on the exact v151 source
  opened an existing graph in both independent problem document editors,
  changed the board height to 50 and applied/saved; both
  `admin_save_problem` payloads contained that height with the unchanged
  caption and expected revision. v150's problem document validator rejects
  that height. Its inline read path directly selects the catalog body; a
  tutorial GET-only adaptation cannot fix that route. This gate deliberately
  does not modify the problem writer, statement/editorial content, or any
  translation. Freeze incompatible problem visual authoring too, pending a
  separately authorized compatibility design.

### Catalog function fingerprint checklist

The proposal enforces these reviewed PostgreSQL definition MD5 values
(`md5(pg_get_functiondef(oid))`); authority metadata pre/post checks are
embedded in the SQL. Re-audit a fresh owner-side catalog before any production
action rather than skipping a mismatch.

| Function | Preimage | Final |
| --- | --- | --- |
| `save_my_studio_graph` | `87e6d72942d5aa8d5d8b7a2ad9a6c7f7` | `dc816516c9c6864f152c411571661ca8` |
| `get_my_studio_graph` | `112b3cf31cd5913f197e18f7dd119b42` | `c63ab7af9a227f352110010cda8ca03d` |
| `admin_save_tutorial_draft` | `55d7fa5a2b24bcb99554f61cc01e8768` | `a1ac6af63dea7bd7ad4395b6d9052604` |
| `admin_publish_tutorial_draft` | `81108a26f946a44fdb092377979d0ce6` | `33b4cfd352e5ae14be1f9428b8a09783` |
| `admin_rebase_tutorial_draft` | `01f6a8cd2db1ea5602240a2b4feef690` | `e50dbe581bfa3b20c3b6975c0e98581b` |
| `admin_save_tutorial` | `28f80adfe60e7d936995c61cf76f6f96` | `0602751b1fc6d18fe6e1219217d94238` |
| `admin_store_learning_tutorial` | `6fa7841d73c7a425cff10847acea33fc` | `6a7be0a345409771c4fc6abd9e78ade5` |
| `study_private.graph_v152_fields` | Absent | `056f15f0d649f5d4105f18236422fc83` |
| `validate_tutorial_extended_block` | `d722b002ca3f3778487239124208bf72` | Unchanged |
| `validate_tutorial_body` | `ace0c5da540dc4d21c34718ddbaa766e` | Unchanged |
| `validate_tutorial_publication` | `75ad9bcd99bfdb63a0fb533b5e9468f7` | Unchanged |

Historical catalog snapshots supply the less-recent direct/store/rebase
preimages. The latest #439 catalog QC supplied graph saver, getter, draft,
publish and validator preimages. The proposal stops on any mismatch.

### Existing visual-batch tool

Both publication validators retain their exact v151 definitions:
`validate_tutorial_extended_block(jsonb)` MD5
`d722b002ca3f3778487239124208bf72` before and after, and
`validate_tutorial_publication(text,jsonb)` MD5
`75ad9bcd99bfdb63a0fb533b5e9468f7` before and after.
`tools/tutorial-visual-batch.mjs` gates its forward and rollback owner-only SQL
on these exact validator hashes (the extended validator also accepts the
previous semantic-table-stage hash). The tool writes catalog/history directly,
not through the six guarded document RPCs, so its existing fingerprint, hash,
revision, active-draft and protected-lesson checks are mechanically unchanged.
This is **not** permission to run a batch: incompatible public reader exposure
still blocks conversion; the tool can bypass the client writer handshake
by design as an unimpersonated owner operation. No real batch was run.
