# CSES Problem Set: bilingual statement batch 04

This content-only batch targets six existing active catalog rows. The source links, IDs, numbers, hints, other metadata and user progress are not part of the change.

| Erdene Club ID | Catalog number | Original CSES task |
| --- | ---: | --- |
| `cses-1097` | 81 | [Removal Game](https://cses.fi/problemset/task/1097) |
| `cses-1624` | 82 | [Chessboard and Queens](https://cses.fi/problemset/task/1624) |
| `cses-2431` | 83 | [Digit Queries](https://cses.fi/problemset/task/2431) |
| `cses-2217` | 84 | [Collecting Numbers II](https://cses.fi/problemset/task/2217) |
| `cses-1623` | 85 | [Apple Division](https://cses.fi/problemset/task/1623) |
| `task-95` | 95 | [Factory Machines](https://cses.fi/problemset/task/1620) |

The source is the **CSES Problem Set**. The official item pages give no individual author names. The [CSES introduction](https://cses.fi/problemset/text/2433) identifies Antti Laaksonen as the project contact and states the collection license. Erdene Club independently rephrased the English statements and translated them into Mongolian, retaining the exact original samples. The Apple Division and Factory Machines sample explanations are also adapted in both languages. Visible attribution and change notices in both languages identify the [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/) license. The owner approved use as noncommercial. This does not relicense unrelated site content or source code and does not imply CSES endorsement.

[statement-patches-04.json](statement-patches-04.json) records the SHA-256 of each raw captured source and of the official license notice. A production anonymous read at 12:47:45 UTC on 2026-11-29 confirmed the six catalog identities, no native statement/provenance, and existing revisions 1, 1, 1, 1, 2 and 2, respectively. Verify these guards fresh before any write. The catalog at the check contained 1064 rows and 93 native statement flags. Existing migration `038` is already installed as `20261031095842`; no change to schema is required.

## Verification

```sh
python tests/verify-cses-statement-batch04.py
node --test tests/cses-statements-batch04.test.mjs
CHROMIUM_PATH=/path/to/chromium python tests/browser/cses-statements-batch04.py
```

Independent oracle checks cover the six sample pairs, queen placements on the exact literal sample chessboard, interval minimax with negative values, query indexing from one, successive array swaps, group sums, and simultaneous production. Additional differential cases compare against alternate formulations and exercise large counts. Exact checked-in 038 validates the documents and preserves lazy catalog and CAS behavior in an isolated database. The native reader is checked in both languages on desktop and phones with the bundled MathJax and simulated public Supabase responses. No production write, push or historical job replay occurred during preparation.
