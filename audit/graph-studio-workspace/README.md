# Graph Studio authoring benchmark

Reference: [USACO Guide Graph Studio](https://graph.usaco.guide/) and
[the author's workflow documentation](https://github.com/cpinitiative/graph-viz).
The reference separates viewport movement, graph editing, and presentation.
Erdene Club implements the viewport/layout ideas independently in its own
native diagram editor; no third-party source, project format, or assets are
copied.

- Hold Space and drag with the primary mouse button to pan temporarily. Use
  the mouse wheel inside the canvas to zoom around the cursor; outside, the
  wheel continues to scroll the page. Pan, zoom, fit and reset are view
  operations, not document changes; saved
  graph coordinates, native tutorial snapshots, and undo history remain
  independent from the viewport.
- The coordinate grid may be shown/hidden; snapping moves newly placed and
  dragged vertices to grid positions. Circle and tree layout complement
  Gravity; arranged positions are ordinary editable graph coordinates.
- The standalone board accepts the familiar contest edge list: first line
  `n m`, then exactly `m` rows `u v [weight]`, with 0- or 1-based IDs and
  optional graph-wide direction. It preserves isolated vertices, loops,
  parallel edges and labels. It does not overwrite a saved account graph.
- The release does not implement an animation timeline, reusable visual
  states, external project-file compatibility or animated export. No database
  migration is required for this release.
