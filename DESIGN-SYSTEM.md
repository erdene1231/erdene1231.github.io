# Erdene Club interface system

## Approved reference
The Problems catalog is the visual and behavioral reference. Its original CSS,
HTML, page structure, color values and event handlers remain authoritative.
The shared navigation and header also stay on their original styles: they
already serve all app routes. The new component rules guard the `library` route;
globally shared account dialogs can use the new system, while the catalog's
score dialog and filter overlays are left alone.

## Audit and cascade
- `studio-palette.css` is the only light/dark palette source. It defines
  surface, primary and secondary ink, control fills and lines, hover and
  action pairs. `site-appearance.css` still supplies older aliases for the site.
- `design-system.css` maps these colors to `--ui-*` interface tokens and adds
  Problems-derived typography, 4/8/14/20 spacing, 1px strokes, control and panel
  radii, 44px ordinary controls, dense editor sizes, icon metrics and focus.
  Load it last at both HTML entry points. Do not repeat palette hex values in a
  component.
- App routes are identified by `body[data-site-page]`. The public scope covers
  home, profile, problem detail, CSES and Olympiad collections, tutorials,
  learning plan, community/leaderboard, and groups including problem sets and
  standings. Their original grids, sticky headers, navigation and overflowing
  data regions are retained.
- Auth, recovery, profile settings, public profile, group forms and pickers,
  tutorial preview and lesson library share the dialog treatment. Admin routes
  use the same forms and panels. Treat new dialogs as named component scopes
  rather than styling all dialogs indiscriminately.
- Tutorial Studio, Graph Studio standalone, and the tutorial popup/embedded
  workspace share chrome and focus tokens, without changing editor panel
  positions, control keyboard bindings, tool dimensions, or saved artboards.
  Major action heights are intentionally distinct from dense toolbar sizes.
- Semantic colors (verdicts, ranking scores, chart series, code syntax), authored
  output, and dedicated controls (canvas and resize handles, compact score
  cells, calendar tiles, inline editing tools) are not decorative theme
  colors. Keep their meaning and keep scrolling inside the respective region.

## Regression checks

Use two clean checkouts, one at the reference revision and one at the proposed
revision. These browser-only fixtures do not read or write production accounts.

```sh
export CHROMIUM_PATH=/path/to/chromium
python3 tests/browser/design_golden.py /path/to/baseline /path/to/candidate --lang both
python3 tests/browser/design-routes.py /path/to/candidate --langs mn,en
npm test
```

The first command strictly compares Problems screenshots at three viewport
sizes in both themes and both languages, with the filters closed, open, and
with a source popup visible. The second captures route screenshots and checks
the fixture-backed app for missing surfaces, page errors, and root horizontal
overflow. For interactions, also run the site menu, catalog multifilter,
auth, admin, studio layer/chrome and tutorial popup browser regressions.
The site is static; GitHub Pages publishes the actual files, without a
JavaScript transpilation or bundling stage.

### Migration verification
The approved reference checkout is `082a5ec`. The Problems comparison
returned **36/36 exact pixel matches** (3 widths × 2 themes × 2 languages × 3
filter states), with no masks or pixel tolerance. The route smoke matrix
exercised 24 surfaces at 390, 834 and 1440 pixels in both themes. Auth and admin
checks use local fixtures; they do not sign in or mutate production accounts.
