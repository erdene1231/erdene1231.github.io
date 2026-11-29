# CSES Problem Set: bilingual statement batch 02

These four native statements belong to existing catalog rows. No IDs, references, URLs, other metadata, hints, progress, or solutions are replaced.

| Existing Erdene Club ID | Number | Original CSES task |
| --- | ---: | --- |
| `cses-1070` | 18 | [Permutations](https://cses.fi/problemset/task/1070) |
| `cses-1092` | 19 | [Two Sets](https://cses.fi/problemset/task/1092) |
| `cses-1072` | 20 | [Two Knights](https://cses.fi/problemset/task/1072) |
| `task-87` | 87 | [Number Spiral](https://cses.fi/problemset/task/1071) |

The source is the **CSES Problem Set**, whose [introduction](https://cses.fi/problemset/text/2433) identifies Antti Laaksonen as the project contact and states the license. The four task pages do not identify individual authors. Erdene Club rephrased the original English statements, translated them into Mongolian, and redrew the Number Spiral illustration as a native 5×5 table. The bilingual adaptation and its official, unchanged samples are separately licensed under [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/), as stated in both language versions. The owner confirmed noncommercial use. The license does not cover unrelated site content or application code; the adaptations do not imply CSES endorsement.

[statement-patches-02.json](statement-patches-02.json) records the hash of each exact, unauthenticated CSES HTML response as captured on 2026-11-29 UTC, the official license notice, and the original Number Spiral image. Published row revisions and any body guards must be obtained fresh before any production content write. Backend `038` is already installed as `20261031095842`; no migrations are required.

## Verification

```sh
python tests/verify-cses-statement-batch02.py
node --test tests/cses-statements-batch02.test.mjs
CHROMIUM_PATH=/path/to/chromium python tests/browser/cses-statements-batch02.py
```

All six official sample pairs are literal, including trailing newlines. The tests enumerate choices and confirm the supplied constructions are valid (rather than demanding one particular permutation or partition); independently count knight placements; and enumerate the spiral to verify coordinates, orientation, table and large-value formulas. Exact 038 in isolated PGlite validates bilingual bodies and their attribution, preserves existing numbers/ref/URL, rejects stale revisions, and returns lazy catalog metadata. Desktop dark and mobile light Chromium cover the real routes in both languages with synthetic Supabase and bundled MathJax. No publication, production write or migration replay was performed during preparation.
