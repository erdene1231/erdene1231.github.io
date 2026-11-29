# Bilingual CSES statement batch 36

The anonymous catalog snapshot at 2026-11-29 15:37:53 UTC showed 1064
active problems and 297 native statements. Each of the six existing targets
was revision 1 and lacked both native fields. The content-only
[SQL 110 candidate](../../supabase/110-cses-bilingual-statements-batch36.sql)
guards exact identities and revisions, canonical PostgreSQL hashes, CSES
source metadata and installed post-091 validators. It adds only the
statement and its provenance with one audit edit per target. It does not
change counts, progress, problem allocation or visibility.

| Catalog | Official CSES task | Reviewed meaning and sample |
| --- | --- | --- |
| 481 | [Palindrome Queries](https://cses.fi/problemset/task/2420) | Replace one indexed letter in type 1; only type 2 outputs uppercase YES/NO for the inclusive substring after prior edits. Sample: YES, NO, YES. |
| 482 | [Finding Patterns](https://cses.fi/problemset/task/2102) | For each pattern, print whether any contiguous occurrence exists, in input order. |
| 483 | [Counting Patterns](https://cses.fi/problemset/task/2103) | Count every starting position, including overlap and repeated input query lines, without taking a modulus. An absent pattern gives zero. |
| 484 | [Pattern Positions](https://cses.fi/problemset/task/2104) | Print the lowest matching 1-based start, or −1 if absent. Sample: 3, −1, 1. |
| 485 | [Distinct Substrings](https://cses.fi/problemset/task/2105) | Contiguous nonempty strings; equal text at different starts counts once. No modulus. The exact eight official sample strings are preserved. |
| 486 | [Distinct Subsequences](https://cses.fi/problemset/task/1149) | Kept characters need not be adjacent and duplicate deletion outcomes count once. The official sample's 103 counts the nonempty outcomes; counting the empty string would give 104. Apply the official modulus 10⁹+7. |

Both language versions credit CSES Problem Set, link their original source,
identify the rephrased English and Mongolian translation, and link the
[CC BY-NC-SA 4.0 deed](https://creativecommons.org/licenses/by-nc-sa/4.0/)
and the [official CSES notice](https://cses.fi/problemset/text/2433).
Antti Laaksonen is the project contact listed by CSES, not an individually
credited author of these tasks. The license applies to this adaptation and
unchanged examples, not the surrounding site or code. Source and notice
fingerprints, standard I/O convention, official limits and literal bytes of
the sample data including final newlines are preserved.

Verification:
- Six exact official sample pairs and the eight listed substrings independently
  validated. Double hashed dynamic substring comparison, automaton/failure
  propagation, suffix-automaton counts and subsequence recurrence are
  cross-checked against literal enumeration. 900 deterministic differential
  scenarios plus repeated/overlapping patterns, 1-based earliest
  occurrence, pinned emptiness rules, 64-bit substring count and the stated
  upper text bounds pass.
- Native JS/prose lint and exact 091 fingerprints, lazy reads and CAS
  validation. Local 110 rejects pre-091, rolls back a late-stale target
  atomically, changes only exact six rows with six audit edits on success,
  and rejects replay while preserving unrelated state.
- Native Chromium checks all six existing URLs in each language at dark
  desktop and light-mobile widths (24 combinations). MathJax, visible
  source/licenses, exact sample text, standard streams and no page errors or
  page-wide horizontal overflow are verified. Only catalog transport is
  simulated.

Reproduction:

    CSES_BATCH36_SOURCE_DIR=/path/to/source-36 python tests/verify-cses-statement-batch36.py
    CSES_BATCH36_PUBLIC_FIXTURE=/path/to/public-before.json node --test --test-concurrency=1 tests/cses-{statements-batch36,batch36-guarded-sql}.test.mjs
    CHROMIUM_PATH=/path/to/chromium python tests/browser/cses-statements-batch36.py

No production write or push was performed.
