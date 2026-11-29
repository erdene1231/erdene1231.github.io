# CSES Problem Set: bilingual statement batch 03

These native statements target existing catalog rows. Only statement and provenance content are being prepared; no IDs, references, URLs, hints, progress, or solutions are replaced.

| Existing Erdene Club ID | Number | Original CSES task |
| --- | ---: | --- |
| `cses-1755` | 21 | [Palindrome Reorder](https://cses.fi/problemset/task/1755) |
| `cses-2165` | 22 | [Tower of Hanoi](https://cses.fi/problemset/task/2165) |
| `cses-1141` | 23 | [Playlist](https://cses.fi/problemset/task/1141) |
| `task-92` | 92 | [Coin Piles](https://cses.fi/problemset/task/1754) |

The source is the **CSES Problem Set**. Its [introduction](https://cses.fi/problemset/text/2433) identifies Antti Laaksonen as the project contact and states the license. The four item pages do not identify individual authors. Erdene Club rephrased the English and translated the statements into Mongolian. The bilingual adaptation and its official unmodified samples are provided separately under [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/), as stated in both language versions. The owner confirmed noncommercial use. This license does not cover unrelated site content or code, and the adaptations do not imply CSES endorsement.

[statement-patches-03.json](statement-patches-03.json) records the hash of each captured CSES HTML response and the official license-notice response. An anonymous read at 12:39:58 UTC on 2026-11-29 verified that all four identities are active and have no existing statement/provenance, at revisions 1, 2, 1 and 1 respectively. Publication requires fresh row guards. Backend `038` is already installed as `20261031095842`; no migration is required.

## Verification

```sh
python tests/verify-cses-statement-batch03.py
node --test tests/cses-statements-batch03.test.mjs
CHROMIUM_PATH=/path/to/chromium python tests/browser/cses-statements-batch03.py
```

Samples retain original case, spacing, and trailing newlines. The Palindrome Reorder verifier accepts any palindrome using exactly the original letters; the Tower of Hanoi verifier checks the actual move sequence and uses breadth-first search for an independent exact minimum. The Playlist and Coin Piles expected answers are verified by exhaustive subarrays and exhaustive reachable pile states. Brute-force reference checks also exercise feasible and impossible edge cases. Exact 038 in isolated PGlite validates both languages, visible attribution, CAS and lazy catalog metadata. Desktop dark and mobile light Chromium cover real routes, using bundled MathJax and synthetic Supabase. No production write, push or migration replay was performed.
