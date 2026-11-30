# Native editable tutorial figures

Audit of the live 76 published lessons found 888 diagram-language occurrences: 542 already portable native graph/tree occurrences, and 346 legacy array/DP occurrences. The editable native grid model supports 20 rows × 30 columns, color and highlight per cell, merges, independent math/font sizing, column labels and optional caption. Original colors, geometry and accessibility come from the same editable grid, not a second diagram copy. Existing screenshots remain screenshots.

Exactly 284 legacy occurrences in 36 draft-free tutorials were selected for in-place replacement (SQL 172 contains exact old/new blocks, paths, hashes and revisions). 62 occurrences in five lessons with active editor drafts were left out of stored-catalog changes; they use the lossless runtime conversion when opened in Studio. The synthetic unpublished test lesson was excluded. No problem/progress/learning-account updates or protected draft edits.

Browser QA: compared all 346 original and converted reader figures, 7,360 visible cells, original text/TeX, highlight/merge/color/geometry/caption parity and no duplicate figures. The 30 existing but previously invisible column labels now display. All 346 also rendered in the Studio SVG pipeline with 1,478 compiled MathJax labels and zero cell overflows at design size. Tested actual reader-to-Studio routes, high-index edits and JSON export/import on desktop and mobile. A narrow responsive reader projection recreates the original grid appearance from the single editable shape; author changes to artboard/layout/stack fall back to the authored vector rendering.

Deploy compatible runtime first, apply validator-only SQL 171 once, verify unchanged privileges, then apply exact replacement SQL 172 once. Never replay.
