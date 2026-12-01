# First pilot candidate · string-hashing

**Nominate `string-hashing`, public revision 6, for a two-position review.** Each edition has a three-column table with four body rows, two dollar-delimited MathJax expressions and one editable native table shape after conversion. Both positions are plain tables with no merges or presentation overrides. The historical plan contains only these two positions for this lesson. It has no artboard conversion or padding and falls outside the named drift and protected sets.

The owner-supplied pre-v154 diagnostic was used locally to reconcile publication, revision and raw body hash; no per-lesson draft receipt is retained here. A release still requires a fresh, post-install canonical public read with the required hosted acknowledgments, fresh owner metadata confirming the same revision/hash and no active draft, and owner approval of the exact pilot. No forward or rollback SQL was generated.

## Raw PostgreSQL evidence

The public snapshot file SHA-256 was `7cab24ca791046078fd9245a0657f479092fa1b281bffdbbb2767f92f4a39163`. The tracked historical manifest SHA-256 was `99651fb4a480bb9f23b05b8af53a7cf3997482a73d96c0767376cd87208a005a`.

A local PGlite SELECT bound the original public response text as JSONB, selected exactly one row for the lesson, and checked both source blocks against the manifest by PostgreSQL text equality. Two in-memory `jsonb_set` operations computed the candidate target from the raw source. Restoring the original blocks at the same paths reproduced the source's exact PostgreSQL JSONB text. The complete context also matched by text equality after substituting JSON null at the two positions in both documents. Hashes below are SHA-256 of UTF-8 PostgreSQL JSONB text.

| Full body check | SHA-256 |
| --- | --- |
| Public source and recomputed inverse | `6e24bbba05a07eeaf04923a61f1530ccddd7ef1a0a4d1ef3f7f6b388644d680a` |
| Candidate target | `d40807a9e76110058bf2c12949acccf1b1d391a27398911684972d4ae8d1604f` |
| Complete context with both positions masked, before and after | `aba7b0f45b4dc0b6c1bac95ea82cd21e7d5a94ed9e98a1a607605e81708bcab3` |

| Zero-based position | Source block SHA-256 | Native block SHA-256 |
| --- | --- | --- |
| `sections/1/blocks/2` | `97d98279c2611f1896db6b82f8769f1675c522b5dc5a613006387817ad115867` | `c02674f64e4329ebed8662eafa5e3a99120d7b4ef201f8883690be096eb44256` |
| `translations/en/sections/1/blocks/2` | `c75cc99b0886b414f31ec9c527de05e5ab690e556e7ab49e1fcffa650838f491` | `9d6eef741d038aa89b9ba38f456530a565396fe4b17f5ec092a256c9e83c4956` |

The raw source and candidate target full-body hashes both match the historical manifest. For each edition, the application’s `asSemanticTable` function produced the recorded native target and `compactNativeLessonGrid` reconstructed the exact source table in memory. The graph-library split, JSON serialization, and tutorial restore functions preserved each native result.

## Reader and editing check

The existing `tests/browser/tutorial-semantic-table-studio.py` browser exercise ran locally with each edition's reviewed source and target in its synthetic public lesson fixture, MN at 1280 px and EN at 390 px. In both runs the original table and compact native table matched cell text, styling, spans and relative geometry, and displayed both MathJax expressions. Opening each version through the reader action produced a separate editable Graph Studio workspace. Editing cell B2, reloading that workspace and rendering the edited formula succeeded. The fixture lesson retained its original content. This check used isolated browser storage and made no production request.
