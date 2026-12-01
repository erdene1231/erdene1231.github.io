# Local verification and limits

Base: `0ef1fcd821707b2d3b169d0789d47c4949d9beb2` (v151).
Browser-only release: `4954c54faa14e28fbae8e7e80b3e1729b99055ab`
(cache epoch 152); complete release uses writer protocol 152 and cache epoch 153.
No production connections, DDL, real account fixtures, private body reads,
tutorial conversion, publication, push or merge were performed in this task.

| Test | Result / evidence |
| --- | --- |
| Focused Node client/cache/workflow/local storage and release builder | 39/39 passed (`tests/{graph-format-safety-cache,graph-tutorial-cache,graph-local-workspace,graph-write-protocol,graph-library,draft-session,tutorial-workflow,graph-writer-release-builder}.test.mjs`) |
| Graph saver guard PGlite | Passed. Actual old v150 Graph Library serializer output omits named layers; old update with correct current revision rejected, exact stored row unchanged. Invalid/missing/marked cases, owner/CAS/name collision, ACL/RLS all exercised. |
| Tutorial guard PGlite | Passed. All five tutorial body RPCs guarded; old strip/reassociated member at current revision denied; existing legacy saves, marked save/publish, malformed marker, actor/CAS, private draft separation and marker stripping passed. |
| Atomic combined SQL PGlite | Passed: synthetic drift rolled back both guards without a capability response, then exact combined SQL installed. Late confirmations prepared on old server (one already flushed, one still protected) were denied after activation even at matching revisions; marked same-revision publish succeeded; catalog body/revision/history and private state invariant on failure. |
| Existing validator and migration parity | Exact v151 extended/body/publication MD5s invariant. Synthetic owner visual-batch apply→rollback revisions 7→8→9 and exact body hashes passed. Existing graph-library and canvas-force PGlite specs passed independently. |
| Actual Chromium v150/v151/v152 source on shared origin | Both 1320px/MN and 390px/EN passed: old tabs autosave without affecting new key, fixed/layers preserved, old/new workspace keys, corrupt JSON, copy quota, recovery download, stale same-version sequential warning, popup copy, cached old shell/current JS. Screenshots in `audit/graph-format-safety-v152/`. |
| Mixed saved Graph Studio → tutorial → publication → guest reader → Studio | Four combinations passed again after explicit caller protocol: 1280/390 × legacy/managed layers. |
| Additional real Chromium user paths | Graph Studio (28 scenarios), Force, height, Layers/workbench, contextual controls, CP destination, semantic table Studio, guest reader, account library, templates, tutorial graph library/picker, standalone tutorial editor, 2+ tabs with draft conflict, and publication workflow passed on local RPC fixtures. |

An unscoped all-repo npm run was stopped after 446 passing cases and one
process-level failure in an unrelated CSES statement test, to prioritize the
requested graph/tutorial suite instead of paused translation work. Full npm
is not certified. Three supplemental browser specs were not green:
`graph-edge-list.py` reached its account-save checks but stopped on the older
CP sample-text assertion; `tutorial-visual-staging.py` stopped at picker
closure after section removal before any write; `tutorial-media.py` had a
Chromium renderer crash in the image picker. No unrelated runtime changes
were made to conceal those. Core requested browser flows passed.

Do not infer old-reader compatibility from a v152 roundtrip. v150 whole-lesson
filtering / hidden-layer interpretation / semantic rendering, the separate
problem document writer/reader, explicit delete/reset, and non-atomic truly
simultaneous v2 localStorage writes remain the separately disclosed limits in
[README.md](README.md). Do not convert or publish incompatible public visual
content until those reader gates are resolved.

## Final explicit late-confirmation and split-release evidence

- `CHROMIUM_PATH=/tmp/chromium PYTHONDONTWRITEBYTECODE=1 python3 -u tests/browser/tutorial-old-confirmation-writer.py`: exit 0, six cases across actual immutable v150 `a91afab` and current editor, at 1280px and 390px. A v150 confirmation was open before guard activation, its old draft had already flushed, then its exact-current-revision unmarked Confirm RPC was rejected without any second draft save or change to catalog body/revision/history/private draft. A newly opened old client with current revision was also denied after removing the protected graph. The opted-in modern editor published once, retained the layers/shapes, and left no transport marker in storage or history. Browser uses synthetic RPC state; exact SQL counterpart passed separately in PGlite.
- `GRAPH_DRAFT_CURRENT_REF=4954c54faa14e28fbae8e7e80b3e1729b99055ab CHROMIUM_PATH=/tmp/chromium PYTHONDONTWRITEBYTECODE=1 python3 -u tests/browser/graph-draft-version-isolation.py`: exit 0. Repeated the complete isolation, cached-shell, recovery, corrupt/quota workflows directly from the exact standalone storage-only Git commit, at 1320px/MN and 390px/EN.
- Reviewed combined SQL generated with `node tools/build-graph-writer-v152.mjs` has SHA-256 `4c0a22d189aa9174895c719c38b328dfe6c924ddcbe651d11925ef61090cabe9`. This is the build output, not an executed production migration.
