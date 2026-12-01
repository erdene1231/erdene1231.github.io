# Native semantic-table draft publication · review-only candidate

## Scope and exact baseline

This isolated worktree starts at the actual merged PR #443 commit
`dee3b0e0147554853170f990c2a2256d560ccd0a`, tree
`8a8f57f4008437d832f00867accc185c3fe17f04`. GitHub PR metadata independently
confirmed it is merged; the local tree is byte-identical to the reviewed
`19562cd` reconciliation tree. The previous `5630558` next-batches planner
and earlier release checkouts are untouched. Production v154 is owner-
deployed; this task never connects to or writes production, publishes a
PR, merges, reads a real draft body, or touches translations.

The current v154 editor already saves Graph Studio native changes into an
owner draft, but previously could not publish them: the exact approved
canonical block no longer matched the immutable legacy overlay. The
owner's `string-hashing` production pilot is not modified. The reproduction
uses an independent synthetic bilingual String Hashing-shaped lesson with
exactly two historical compatible mappings, one per locale.

## Patch and safety contract

The separately committed server release does not change JavaScript, visual
assets, UI labels, RPC signatures, new public RPCs, cache configuration,
ACL/RLS policy, or reader functions. The existing v154 frontend and legacy
immutable v150 reader both work with that server-only candidate. An
independent optional v155 UI guidance commit below only improves the
message after an existing server rejection.

Only two existing routine definitions are replaced; two new private
SECURITY INVOKER owner-only helper functions are installed:

- `study_private.project_tutorial_native_semantic_table(jsonb)` performs
  the narrowly reviewed deterministic inverse of the compact native table.
  Accepts exact semantic canonical shape/single table/dummy node/frame,
  compatible row/column/cell changes, unchanged keys, MathJax grammar,
  representable merged cells, ordered style metadata, color/font values.
  It validates the actual synthetic legacy wrapper with the existing
  legacy body validator and canonical native extended-block validator, and
  uses the existing exact reviewed forward matcher. Numeric frame/style
  representations are copied directly from JSONB or checked as raw text;
  no double/JS reserialization of saved source data. Unknown fields,
  additional shapes, stale metadata/unsupported layout or math, hidden
  distinct merged values, invalid/oversize tables reject without fallback.
- `study_private.refresh_tutorial_native_table_overlays(text,integer,jsonb,jsonb,jsonb)`
  is callable only by the existing function owner, and only the marked
  editor draft-publish routine invokes it. Authenticated existing admin
  and same actor, both original draft/base/current revision CAS and shared
  advisory lock precede the call. It reads only that editor's locked
  draft, not other drafts. Only previously published exact mapped native
  semantic tables at the same path can change. Prior map source and
  canonical must be exact raw pairs, source revision must precede the
  publication, newly published block must exactly match the saved draft
  visual, key/frame/edition/section placement must remain. Duplicate keys,
  ambiguous unkeyed same-edition edits, cross-language/other-map swap,
  missing/stale/corrupt maps and moved/removed paths refuse.
- When any mapped visual changes, the rest of the entire before/after
  `body::text` matches exactly after masking only those changed paths.
  This protects unrelated values, raw decimal scale and intervening
  edits; a simultaneous prose/visual change is held, and an existing
  mixed semantic/artboard mapped lesson is held for visual changes.
  Prose-only publish with unchanged maps remains supported as before.
- The existing `admin_publish_tutorial_draft` RPC keeps the original
  v152+ transient writer marker check, admin/actor check, exact own draft
  and catalog CAS, history actor, return shape and draft rebase/recovery.
  Existing row uses explicit UPDATE (new lesson still INSERT), avoiding
  the double BEFORE INSERT/UPDATE trigger of UPSERT. If the raw draft
  differs from the published snapshot (including decimal scale only), it
  is retained/rebased rather than discarded. No unmarked writer bypass.
- The existing publication trigger independently verifies the newly
  refreshed exact mapping, revision increment, authenticated admin actor,
  exact own saved visual, prior/native deterministic projection. A direct
  authenticated legacy/modern save/store cannot regenerate mappings,
  nor can any client call the helpers. Owner-staged old conversion and
  exact owner rollback still use their original guarded path. A direct
  public write cannot remove a mapping. No session GUC is trusted as a
  marker and no new public permission is created.
- Locked mapping replacement, catalog revision bump, history insert, and
  own draft cleanup/rebase are in one existing RPC transaction. Failure,
  stale CAS, validator rejection, or a later history failure rolls every
  change back. Other actors' concurrent drafts are preserved.

### What works and what remains held

**Works:** published mapped semantic table cell/formula edits using real
Graph Studio, undo/redo, editor Apply, explicit private save/recover,
Publish, new canonical and new plain-table legacy reader list/detail.
Compatible rows/columns and already-exact style ordering/color/font/merge
changes can also publish. Subsequent reads and refresh/reopen preserve
both locales and entire unchanged lesson content. Prose-only publish
remains possible in mapped lessons.

**Held:** newly unreviewed native visual, graphical/artboard/path/edge
mapped edits, padding, moves/removals, duplicate/ambiguous identity,
changed table frame or stale/incompatible style metadata, oversized or
unsupported math/format, mixed nonsemantic mapped lesson with semantic
change, mixed simultaneous prose plus mapped visual edit, raw changes
outside mapped visuals, an unsaved/changed draft visual, another actor's
stale publication. Save/recovery remains possible for otherwise valid
private drafts. Cached v154 assets still surface their original server error code. The
optional v155 UI guidance below localizes explanatory status only; the
same existing server code and draft behavior remain.

## Exact atomic release and schema inverse

No actual production SQL was generated from a user's content or applied.
Only the proposed schema definitions below are generated for owner review.
The installer and inverse contain exactly one outer transaction each,
acquire the existing global tutorial advisory lock then catalog/history,
draft and overlay table locks, and enforce exact before/after routine
fingerprints, owner/ACL/volatility/search_path/SECURITY DEFINER identity,
private overlay ACL/RLS/FK and existing publication trigger metadata.
No content rows are modified by either install or inverse.

```sh
node tools/build-tutorial-native-table-publish.mjs apply | cmp - audit/tutorial-native-table-publish/release.sql
node tools/build-tutorial-native-table-publish.mjs rollback | cmp - audit/tutorial-native-table-publish/rollback.sql
sha256sum audit/tutorial-native-table-publish/{release,rollback}.sql
```

| Artifact | SHA-256 |
| --- | --- |
| `release.sql` | `3b978c8524d6cfcba70267a72632b0c306967263c550700027a8045d70fbd0d0` |
| `rollback.sql` | `4f6490f0c11b292641380d570394937be437f7a9295c77a8afb8a47059a97c16` |
| `tutorial-native-table-projector.sql` | `527af78dae383f1c1550da7325903cfba0e480f8c21fad6ea447736b748a1a44` |
| `tutorial-native-table-publish.sql` | `ddd0814af7a011f960ac2ccd411f9a2fe07fb32341298503720636a701dcb3b2` |

Compiled `pg_get_functiondef` MD5:

| Definition | Existing v154 | Candidate |
| --- | --- | --- |
| `public.admin_publish_tutorial_draft(text,jsonb,integer,integer,uuid)` | `33b4cfd352e5ae14be1f9428b8a09783` | `5e4d46b20f41be79f345bac6b0695e21` |
| `public.check_tutorial_publication()` | `ae1d08d6c756913a0409d153dbe7a394` | `4066ee017a712da89b84904b8109c3b8` |
| `study_private.project_tutorial_native_semantic_table(jsonb)` | absent | `fd4e047adc84fe793bfca31830bf81ee` |
| `study_private.refresh_tutorial_native_table_overlays(text,integer,jsonb,jsonb,jsonb)` | absent | `6c9251d1255f1482e6aa0bb0c4dca042` |

Exact existing publication/editor/save/rebase/read/capability/validator
signatures checked with the builder's fixed before fingerprints; private
functions have only `{postgres=X/postgres}`. Existing public reader RPCs,
acknowledgment/cache helper, legacy projection, conversion matcher, owner
stage, and writer guards are unchanged. No new public grant/RLS change.

**Rollback:** the separately reviewed `rollback.sql` restores the exact
previous trigger and publisher definitions, then drops the two private
helpers, with old fingerprints/absence rechecked. It is a **schema-only**
rollback, not a removal or reversion of authored content. A legitimately
published revised native table and its exact new legacy overlay remain
readable in both modes. Restoring the old guard blocks subsequent changed
mapped native publication again but keeps draft recovery and prose-only
publishing. Never overwrite a new author revision with an old migration
inverse. All old rollout/batch generator artifacts pin the original
`ae1d08...` trigger; this patch intentionally makes those artifacts fail
closed. The 5630558 planner is not modified here. Before resuming broader
conversions, get fresh current raw metadata/read receipts, review new
schema fingerprints and generate a new separately tested batch tool/plan.

## Repairing a saved structural edit in Graph Studio

Choose the affected MN or EN lesson edition in Tutorial Editor, reopen its table in Graph Studio, and select the table in Properties. Cell addresses below use the four-row, three-column synthetic example. A rejected publish leaves this editor's private draft available to reopen.

| What changed | Монгол үйлдэл | English controls and values |
| --- | --- | --- |
| Appended fifth row | **Мөр нэмэх** дарсны дараа A5, B5, C5 нүд бүрийг сонгож **Нүдний утга** талбарт агуулгыг нь оруулна. Жишээлбэл B5-д `$h_5$` бичнэ. | **Add row** creates three empty cells. Select A5, B5 and C5 in turn and enter each **Cell value**. B5 can contain `$h_5$`. |
| Appended fourth column | **Багана нэмэх** дарсны дараа D баганын бүх нүдийг бөглөнө. D1-ийг сонгоод **Баганын гарчиг** талбарыг тусад нь бөглөнө. | **Add column** creates empty body cells and a separate empty header. Fill D1 through the last body cell, then select D1 and fill **Column label**. Filling the body alone leaves the header empty. |
| Inserted row inside a vertical merge | Нэгтгэсэн нүдийг сонгож **Нүд салгах** дарна. Нэгтгэлд хамрагдах бүх нүдэнд эхний нүдтэй яг ижил утга, үсгийн хэмжээ өгнө. **Сонгосон нүдний үсгийн хэмжээ** тохиргоогоор бүгдийг ижил хэмжээнд оруулах эсвэл бүгдийг **Автомат хэмжээнд буцаах** үйлдэл хийж болно. Дахин нэгтгэх бол **Муж сонгох** болон **Нүд нэгтгэх** үйлдлийг ашиглана. | Select the merged cell and use **Unmerge cells** to expose the inserted cell. Before merging again, match each covered cell's complete text and explicit font size to the top-left cell, or select **Reset automatic size** for all via **Font size of selected cells**. Use **Select range**, then **Merge cells**. An automatic size and an explicit size can look identical but represent different settings. |

Use **Хэрэглэх / Apply**, save the draft, then publish. If a styled table still fails after repairing the visible cells, undo the structural change and keep the saved draft for review. A stale style mapping, a changed artboard, or a simultaneous unrelated lesson edit can each prevent a lossless publication.

## Deployment boundary / owner gate

Review locally, recheck owner-side metadata exactly, apply the one SQL
only after independent owner approval. It should not change catalog
revision/history/overlay count or content; any disagreement is a hard
stop. Recheck actual hosted anonymous legacy and canonical ack/no-store/
Vary for both RPCs and owner publication metadata. Do not mutate production
pilot or actual user drafts for testing. No bulk conversion before the
native publication release is accepted and the separately pinned next-
batch tooling is re-reviewed. Production state and deployment remain
owned by the coordinating root.

## Local proof on the exact final candidate

**Final combined focused Node suite: 32/32 PASS**, including new projector,
publication authority/CAS/integration/placement/atomic release and exact
rollback, inherited v152 writer/refresh protocol, v154 dual reader/cache
and previous lossless/pilot guards. No all-repository translation suite was
run.

- Preimage #443 reproduction both 1280 and 390: supported native cell edit
  saved and recovered, but publish refused and public revision stayed 7.
  [Preimage proof](editor-preimage-proof.json).
- [Actual mounted editor/Studio proof](editor-browser-proof.json) for the
  final release SHA: at 1280, MN cell edit with unchanged EN mapping; at
  390, both MN and EN edits in one publish. Actual Undo/Redo, private Save,
  fresh-browser draft recovery, MathJax DOM render after reopening and
  explicit Publish advanced to revision 8 in each synthetic fixture.
  In MN at 1280 and EN at 390, Add row created blank A5, B5 and C5.
  The saved row reopened in a fresh browser and publish rejected it.
  Filling all three cells, including MathJax in B5, published revision 9.
  Add column with every new body cell filled left just the D header blank:
  the draft reopened but publish rejected it. Filling only the column label
  published revision 10. Both list/detail RPC dialects, the complete lesson,
  exact history and both mappings were checked at every publication.
  A later native highlight saved privately but publish returned SQLSTATE
  22023. A fresh context recovered it. Every rejected edit left the catalog,
  history and both overlay rows unchanged.
- [Actual reader/Groups proof](synthetic-native-reader-proof.json): both
  widths, immutable v150 and current v154 entry points, 48 anonymous wire
  reads, locale/hash navigation, reload/reopen, both exact updated legacy
  table and native canonical render, four authenticated Groups workflows,
  owner-scoped activity, no duplicate append/no report save. Four old
  unmarked save/publish attempts **with current revision and actual draft
  token** safely rejected, with exact state unchanged. 20 screenshots.
- [SQL integration evidence](integration-proof.json): actual two distinct
  synthetic admin drafts based on same lesson revision, first publisher
  wins, other actor's exact draft preserved, stale CAS rejected, explicit
  rebase then publish succeeds. PGlite interleaving, not a claim about
  multiple physical PostgreSQL sessions. Direct writer/auth/actor/old
  protocol, missing/stale/corrupt/moved/removed/ambiguous maps, invalid
  styles/MathJax, oversized, mixed edits, raw scale, deep exact draft
  comparison and injected history failure rollback/retry covered.
- Exact atomic install test proves deliberate final DDL failure restores
  before definitions and data, wrong baseline function config fails before
  installation, final apply preserves existing data and authority metadata,
  helper EXECUTE denied to public client roles, real native authored update
  succeeds, schema-only rollback restores old definitions and leaves new
  published canonical/legacy bodies/history/mappings intact and new rejected
  old-style draft recoverable. Existing schema release hash remains intact.

Reproduce independently from this worktree (local dependencies and
Chromium; no live network requests):

```sh
node --test --test-concurrency=1 tests/tutorial-native-table-projector.test.mjs \
  tests/tutorial-native-table-publish-authority.test.mjs \
  tests/tutorial-native-table-publish-integration.test.mjs \
  tests/tutorial-native-table-publish-placement.test.mjs \
  tests/tutorial-native-table-publish-release.test.mjs
CHROMIUM_PATH=/tmp/chromium PYTHONDONTWRITEBYTECODE=1 python3 -u tests/browser/tutorial-native-table-publish.py
CHROMIUM_PATH=/tmp/chromium PYTHONDONTWRITEBYTECODE=1 python3 -u tests/browser/tutorial-native-table-reader.py
```

Desktop/mobile are real Chromium viewport tests (not physical Windows/macOS
or phone devices). Supabase JS and actual local PostgreSQL/PGlite SQL are
used; hosted deployment/gateway and live content were not exercised here.

## Optional UI guidance (separate local commit, no SQL changes)

The additional requested MN/EN guidance runs **only after** the exact
existing `PUBLIC_READER_COMPATIBILITY_REQUIRED` error. It inspects the
submitted local document to point out common native-table issues, without
re-reading a draft, calling another RPC, auto-filling values, rewriting a
merge, weakening validation, or affecting any other error. The original
server sentinel remains visible. Examples: “Blank body cells: A5, B5,
C5” / “Хоосон нүд: A5, B5, C5”; “Blank column headers: D” / “Хоосон
баганын толгой: D”. Merge hints name the anchor and each mismatched covered
cell, distinguishing text and font (including automatic vs explicit).
They include edition (MN/EN), section and block index; output is bounded
and says additional compatibility checks may still apply. If no recognized
issue exists, a localized generic hold asks the author to check Studio.

The actual UI language, not the edited edition, determines the message.
`v155` cache reverse closure is documented in [guidance-cache-closure.json](guidance-cache-closure.json);
unchanged importer files contain only version substitutions. The original
v154 reader and protocol behavior are unaffected. These are interface
status strings only, not tutorial/problem statement translations.

Pure guidance, exact error routing, original publication/draft-session
behavior and v152/v154/v155 cache regression suite: **22/22 PASS**.
Additional structural projector suite: **9/9 PASS** (includes the seven
original tests plus two actual Graph Studio track/merge helper cases).
The focused actual vertical merged-track RPC test **1/1 PASS**: both
covered text and font mismatches rejected with saved draft, catalog/history/
overlay raw state unchanged; explicit unmerge then published, preserving
distinct cell values/font sizes in both reader modes.

[Actual v155 editor guidance proof](editor-guidance-proof.json): 1280px
MN and 390px EN, locale switched through the site picker. Both viewports
showed exact A5/B5/C5 blank body, D blank header and A1/A2 merge anchor/
covered text+font mismatch hints with edition/section/block, original
server sentinel and wrapped multiline feedback. Five real Publish calls
per viewport (three held, two repaired), no extra retry. Saved draft
recovery and exact reader body after repairs verified. Reproduce:

```sh
CHROMIUM_PATH=/tmp/chromium PYTHONDONTWRITEBYTECODE=1 python3 -u tests/browser/tutorial-native-table-guidance.py
node --test tests/tutorial-native-table-publish-merged-track.test.mjs
```
 The server artifact SHA, guarded function
fingerprints, rollback artifact, earlier browser proofs and exact old
writer contract are unchanged.

The unchanged admin document RPC has the same three execute grants in either previously known order. The gate accepts these two exact ACL strings and rejects any extra or missing grant. The function source, owner, volatility, search path and all security settings are still pinned. The original browser proof predates this metadata-only guard correction.
