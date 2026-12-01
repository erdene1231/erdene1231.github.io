# Graph Studio v151 and Tutorial Editor review

The branch retains the earlier native graph, image, table, layer, path and
Tutorial Editor authoring contracts. The final browser verification used
localhost, guest public snapshots or synthetic accounts and RPC responses.
All SQL tests use an isolated PGlite database. No production data was written.

## Changes and verification

| Area | Verified behavior |
| --- | --- |
| Canvas | 100 units wide, editable height 50–1000. 50/100/200/275/1000 editor, reader, export; 800×480 legacy reports 60 and retains JSON, typography and geometry. Fit width and full fit, curve anchors, undo and guarded shrink. |
| Force | 16 numerical tests; browser input at 1280×890 and 390px touch. Off-center component centroid, bounded springs/collision, disconnected components, transient dragging, double-click/tap and Properties pin, undo/reopen, locked layer protection. |
| Layers/Tools | Active-layer Ctrl/Cmd+A, touch select, hidden/locked selection, grouping/ordering, named layers, scroll/camera stability, top-bar controls, keyboard panel navigation, preserved palette and locales. |
| Pen/Properties | Anchor handle add/remove, linked angles, Alt drag, edge Bézier, open and closed paths, 39 Insert registry choices. 50/60 height × 1280/390 widths: 600-cell table, chart and compound diagram insertion. |
| Tutorial | Saved graph → bilingual editor → publish → guest reader → editable Studio copy, both legacy and managed layers at 1280/390. Unified picker, protected original image upload, staged image/raster paste/drop versus plain text, exact recovery destination, canceled/late upload, independent window drafts, preview/publish and conflict guards. |
| CP import | Direct input preview uses the exact new board geometry, with readable reference dimensions for small scenes. Separate tab and layer destinations, weighted edge editing and undo. |
| Workbench | Legacy Graph Studio suite: 28 scenarios. Desktop and phone UI, 1200/390/360/640 fullscreen, light/dark and MN/EN, active layer labels and authored names. |
| Cache | v151, 66 changed assets and reverse importers, plus cache-closure and shared MathJax module checks. |

The broad Node/PGlite regression command completed with **226 passed, 0
failed**. The final targeted height/force/cache/edge-list recheck passed
34 tests after the CP preview correction; the subsequent focused height
and cache recheck also passed. Individual real-browser regression scripts
passed, including:

- `graph-canvas-height.py`, `large-artboard.py`,
  `lazy-native-artboard.py`, `graph-force-local.py`,
  `graph-studio.py`
- `graph-vector-pen.py`, `graph-edge-curve-points.py`,
  `graph-active-layer-shortcuts.py`, `graph-managed-layers.py`,
  `graph-layer-order.py`, `graph-layer-scroll.py`,
  `graph-whole-layer-controls.py`
- `graph-workbench-core.py`, `graph-contextual-tools.py`,
  `graph-data-properties.py`, `graph-data-shapes.py`,
  `graph-data-typography.py`, `graph-rich-grid.py`,
  `graph-insert-gallery.py`, `graph-typography.py`,
  `graph-object-properties.py`
- `graph-tutorial-roundtrip.py`, `tutorial-semantic-table-studio.py`,
  `tutorial-graph-library.py`, `tutorial-visual-staging.py`,
  `tutorial-draft-multitab.py`, `tutorial-media.py`,
  `tutorial-studio.py`, `graph-edge-input-preview.py`,
  `graph-cp-destination.py`

Phone checks used Chromium touch/device emulation. Cmd+key tests simulate
the corresponding key events, not a physical Mac. The [Insert registry
matrix](../GRAPH-INSERT-PROPERTIES.md) and [cache manifest](cache-closure.json)
record the detailed coverage and delivery chain.

## Screenshots

- Current desktop: [English/light](workbench-en-light-1320.png) and
  [Mongolian/dark](workbench-mn-dark-1320.png).
- Current phone: [English/light](workbench-en-light-390.png) and
  [Mongolian/dark](workbench-mn-dark-390.png).
- Default canvas: `new-canvas-*.png`. The older 1280/390
  `workbench-<width>-<theme>.png` files are earlier checkpoint evidence.

## Public visual review and deployment dependency

The [visual review](../tutorial-visual-inventory/README.md) inventories
1,304 bilingual visual positions. The 376 compatible semantic-table
replacements in 65 lessons have exact before/after data, local
apply/rollback and per-lesson revision/hash/draft checks. The 62 protected
legacy diagrams were reopened 124 times (62 at each size) without editing.

The [artboard review](../tutorial-visual-inventory/ARTBOARD.md) includes 30
verified candidates (16 exact ratios, 14 intentional bottom-padding
alternatives). Its real reader comparison passed 152 scene comparisons
and 9,032 corresponding object observations, with a 0.02448 CSS px maximum
geometry difference. Old responsive and semantic-grid sources remain
unchanged where no single proportional representation is equivalent.
Intentional canvas resizing can reroute automatically positioned
self-loop edges. The automatic migration planner excludes a padding
change that would flip their orientation. Visual staging is scoped to
the current editor tab; original File and Graph JSON downloads are
available before closing the tab.

The review SQL proposals are separate, staged in this order:

1. `supabase/proposals/graph-studio-layers.sql`
2. `supabase/proposals/semantic-table-projection.sql`
3. `supabase/proposals/graph-canvas-height-force.sql`

All three were tested against the local database contract. The owner
must review the validators and matching frontend together before deployment.
Candidate content plans require fresh public revision/body hashes and no
active draft for the lesson. Nothing has been applied in production.
