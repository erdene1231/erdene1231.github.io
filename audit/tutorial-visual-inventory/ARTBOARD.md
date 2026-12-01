# Published diagram artboard review (50–1000 units)

**Current reader compatibility gate:** this historical broad geometry review includes intentionally incompatible v150 candidates. Only the two exact KMP 100-unit paths are legacy-safe review candidates; defer the other 28. See [reader compatibility](../tutorial-reader-compatibility/README.md) for the tested forward gate and exact safe subset.

This is an offline, read-only review of the same December 1, 2026 public guest
snapshot as [the visual inventory](README.md). The new authoring coordinate
width is 100 units; the height is 50–1000. The legacy `width` and `height`
fields in a JSON artboard retain its design-pixel reference dimensions. The
drawing uses `width * heightUnits / 100` as its height.

| Stored diagram category | MN | EN | Review treatment |
| --- | ---: | ---: | --- |
| Authored graph/tree, old ratio at least 50 | 8 | 8 | Exact aspect metadata, no artwork coordinate change |
| Authored graph/tree, old ratio below 50 | 7 | 7 | Preserve old object geometry by bottom padding to 50 |
| Native lesson grid, old ratio at least 50 | 74 | 74 | Keep original compact projection and source |
| Native lesson grid, old ratio below 50 | 68 | 68 | Keep original compact projection and source |
| Responsive graph/tree outside protected lessons | 251 | 251 | Keep legacy responsive reader; no exact single aspect |
| Responsive graph/tree in protected lessons | 5 | 5 | Keep source |
| Legacy array/DP in protected lessons | 31 | 31 | Keep source, reader-only local Studio copy |
| **Total diagrams** | **444** | **444** | |

There were no authored dimensions corresponding to a ratio above 1000 and no
pre-existing explicit `heightUnits` values in this snapshot. The 136 native
grids whose old ratio is below 50 deliberately retain the current semantic
table representation; automatically padding them would invalidate their
compact projection. The protected IDs are `sorting`, `segment-tree`,
`complexity`, `binary-search` and `monotonic-stack`; none are candidates.

## Mapping and safeguards

- **Exact**: set `heightUnits = 100 * oldHeight / oldWidth` without rounding;
  normalized coordinates, labels, styles, colors and design-pixel sizes
  remain unchanged. Keep the reference dimensions.
- **Padded**: a legacy ratio below 50 cannot be reproduced in an allowed
  frame without some extra area. Keep width, preserve the old object's
  design-pixel position and size by rebasing vertical coordinates by
  `oldHeight / newHeight`, add blank area at the bottom, and report the
  larger artboard. The 14 padded public candidates contain no self-loops
  or native shapes. Do not apply a padded candidate without its intentional
  frame-height change being accepted.
- **Responsive**: the older HTML/SVG reader uses CSS heights of 320px
  (desktop) and 240px (narrow mobile), while the width follows the article.
  Fonts, strokes and vertex sizes also behave differently. There is no
  single proportional height that exactly preserves both widths. Preserve
  the old source/rendering; a new-artboard authoring choice is explicit.
- **Compact grids**: preserve the existing native object and metadata in
  storage so the reader can still project its accessible compact table.
  A deliberate author resize may opt the drawing out of the compact
  geometry; it is not an automatic migration.
- **Greater than 1000 or unfit artwork**: do not crop or force the mapper;
  retain the legacy source and report the blocker for manual review.

[The 14 KB review-only file](artboard-review.json.gz) contains exactly 30
localized candidate positions in 7 lessons, grouped by lesson revision.
Each position has exact original and proposed JSON plus hashes. Every
candidate passes the frontend block and whole-lesson validators; the
generator applies and reverses every replacement to an in-memory copy and
checks that the original body is restored exactly. All 30 original block
hashes also match the source records in `public-review.json.gz`. Digests are
SHA-256 of UTF-8 compact JSON with lexically sorted object keys and the
original array order.

```sh
node tools/tutorial-artboard-inventory.mjs published-tutorials.json > artboard-review.json
 # The current generator adds compatibility annotations to the historical review.
# Compare existing plans/source hashes and the new compatibility classification separately.
node --test tests/tutorial-artboard-inventory.test.mjs
```

There is deliberately no executable production migration in this file. The
anonymous snapshot does not expose current active-draft state. A later
approved publication transaction must recheck the current revision, full
body and exact block at each path, reject any active draft, require the
approved database validators, and keep the reversible backup and revision
history. The semantic-table proposal and artboard review can touch the same
lesson; whichever is approved second must be regenerated against the
current published revision instead of applying stale body hashes. The
public source, private drafts and production database were not modified.

## Reader test

Run the real guest reader comparison on the local full 76-row snapshot.
It intercepts external traffic, serves original static files from the
specified Git revision and current local candidate code separately, and
uses the actual tutorial URL/language paths. It measures figure size,
corresponding SVG item / CSS object positions and colors, path samples,
text, and math-label readiness; representative retained responsive, old-grid,
and native-grid cases are included. Candidate padding is treated as the
intended frame height difference, not a deformation of existing artwork.

```sh
TUTORIAL_PUBLIC_SNAPSHOT=published-tutorials.json \
ARTBOARD_BASE_REF=1d1662f CHROMIUM_PATH=/usr/bin/chromium \
python tests/browser/tutorial-artboard-parity.py
```

**Passed** at 1280px desktop and 390px mobile touch widths in Mongolian and
English, in both light and dark themes: 120 candidate figure comparisons
(64 exact, 56 intentionally padded) and 32 retained representative figure
comparisons. 9,032 corresponding object observations and 64 math-label
checks passed. The largest discrepancy across all object rectangle and
sampled path coordinates was **0.02448 CSS px**. The intentional padded
frame height was asserted separately as width/2.

The existing protected-reader regression was also rerun after the artboard
changes: every one of the 62 localized public legacy array/DP positions
opened a reader-only copy in Studio at both widths (124 opens, 1,200
observed cells, 888 compiled math labels). No protected source or private
draft was opened for editing or written.
