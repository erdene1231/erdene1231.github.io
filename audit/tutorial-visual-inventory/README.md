# Published tutorial visual inventory

**Current reader compatibility gate:** this historical geometry/semantic review is not permission to migrate. All 376 table forward plans now defer while v150 readers remain; see [reader compatibility](../tutorial-reader-compatibility/README.md). Exact rollback remains available.

The 1 December 2026 guest reader snapshot contains 76 published lessons and 1,304 localized diagram, table and image blocks. The compressed review includes the lesson ID, published revision, language, zero-based block path and SHA-256 of every source block.

The separate [artboard-height review](ARTBOARD.md) classifies all 888 diagram
positions and records 30 reversible geometry candidates without changing
their published sources.

| Classification | MN | EN | Treatment |
| --- | ---: | ---: | --- |
| Native graph or tree | 271 | 271 | Existing vector document round-trips through the Graph Library format |
| Native lesson grid | 142 | 142 | Already converted at its original position by #423 |
| Legacy array/DP diagram | 31 | 31 | Retain source in the five protected lessons and open a local Studio copy from the reader |
| Compatible semantic table outside the protected five | 188 | 188 | Include exact in-place replacement and rollback data for review |
| Compatible semantic table in a protected lesson | 16 | 16 | Retain the stored source |
| Semantic table outside the Studio row limit | 1 | 1 | Retain the 21-row table in section 0, block 12 of `segment-tree` |
| Tutorial image | 3 | 3 | Preserve the existing image block, public asset path, width, alignment, alt text and caption |
| **Total** | **652** | **652** | |

## Local review and reversal

[The review file](public-review.json.gz) includes 376 candidate positions in 65 lessons. Each replacement contains the exact original and proposed JSON blocks. Only the addressed block changes. The checker applies the proposed changes to an in-memory copy of each public lesson, reverses them at the same positions, and compares the restored lesson with the original. The review includes SHA-256 digests of UTF-8 compact JSON with lexically sorted object keys. Each lesson plan also includes the PostgreSQL SHA-256 of its complete original and proposed body in `jsonb::text` form. Array order is preserved in both representations.

Regenerate the review from a local JSON export of the guest reader's `get_tutorials` response.

```sh
node tools/tutorial-visual-inventory.mjs published-tutorials.json > public-review.json
gzip -dc audit/tutorial-visual-inventory/public-review.json.gz | cmp - public-review.json
```

[The one-lesson generator](../../tools/tutorial-visual-batch.mjs) reads the compressed review and emits one standalone SQL transaction. These commands list the deferred batches and write a reverse script for an already-converted exact lesson. Forward table emission is now deliberately blocked.

```sh
node tools/tutorial-visual-batch.mjs --list
node tools/tutorial-visual-batch.mjs introduction apply # deferred; no SQL emitted
node tools/tutorial-visual-batch.mjs introduction rollback > introduction-rollback.sql
```

The SQL expects the [named layer validator](../../supabase/proposals/graph-studio-layers.sql) followed by the [semantic table validator](../../supabase/proposals/semantic-table-projection.sql) and the corresponding reader. The subsequent [canvas height and force pin validator](../../supabase/proposals/graph-canvas-height-force.sql) also accepts the reviewed tables. The generator recognizes the exact validator definitions after stage two and stage three. It checks the full source revision and PostgreSQL body hash, compares the exact old block at each path, validates the assembled target and its hash, advances the revision, and records the change in history. Rollback restores the previous body at the following revision and also records its history. A changed revision or an active draft by **any** editor aborts either direction inside the transaction. The public reader snapshot does not expose draft status. The protected IDs `sorting`, `segment-tree`, `complexity`, `binary-search` and `monotonic-stack` have no candidate changes. All 130 forward and reverse scripts were generated locally during the original review; old forward artifacts must not be used now. In an isolated PGlite database the validator proposals ran in order. All 376 proposed blocks passed after stage two and again after stage three. A synthetic bilingual lesson completed an exact apply/rollback round trip at each stage. The test also exercised stale revision, source, block, target and active draft guards.

## Reader and Studio checks

- The 376 proposed replacements project back to the exact original semantic table JSON, including headers, colors and optional metadata. The original reader and the candidate reader produced identical table markup at 1280 px and 390 px touch widths. After MathJax typesetting, each width had 8,504 corresponding header/data cells and 939 formula occurrences. All cell edges, widths and heights agreed within 0.1 px.
- All 62 protected legacy diagrams opened from their published reader positions in independent Graph Studio tabs at both widths. Each run checked raw cell values, captions, cell colors, highlights, the number of rendered cells and MathJax readiness. Across the 124 opens this covered 1,200 cell observations and 888 compiled math labels.
- Three distinct WebP screenshots appear in both languages of the VS Code and Dev-C++ setup lessons. All six positions loaded from their original paths in both viewport sizes. Chromium decoded each image and preserved the published alt text, caption and width.

The checks used the anonymous public reader response as input to a local guest Chromium session. Browser traffic to other origins was blocked.
