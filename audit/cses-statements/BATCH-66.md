# Bilingual CSES statement batch 66

The anonymous catalog snapshot at 2026-11-29 17:13:12 UTC showed
1064 active problems and 485 native statement flags. All six scoped
rows already existed at revision 1 and lacked both native fields.
[SQL 153](../../supabase/153-cses-bilingual-statements-batch66.sql)
requires exact task identities, revisions, PostgreSQL body fingerprints
and both installed post-091 statement validators plus the installed 077
graph fingerprint. It adds only the statement and provenance and records
one history edit per row. Visibility, metadata, allocation, other rows
and progress remain unchanged.

| Catalog | Official CSES task | Verified distinction |
| --- | --- | --- |
| 661 | [Coin Arrangement](https://cses.fi/problemset/task/2180) | Move just one coin one orthogonal step per move. End with exactly one coin per cell of the 2-by-n grid. |
| 662 | [Replace with Difference](https://cses.fi/problemset/task/3159) | Remove two occurrences and insert their absolute difference. Retain all five official states. Print any legal n−1 operations ending in zero, or only −1. |
| 663 | [Grid Puzzle I](https://cses.fi/problemset/task/2432) | Meet each of the exact row and column obligations together. Any feasible X/dot grid is accepted; −1 if none exists. |
| 664 | [Grid Puzzle II](https://cses.fi/problemset/task/2131) | The total demands match, but that does not guarantee feasibility. Maximize total coins, then supply a maximizing X/dot grid, or −1. |
| 665 | [Bit Substrings](https://cses.fi/problemset/task/2115) | Count nonempty contiguous substrings by their exact number of ones. Equal texts at distinct positions count separately. Output n+1 counts, not residues. The official output’s space before the final newline is preserved. |
| 666 | [Reversal Sorting](https://cses.fi/problemset/task/2075) | Reverse inclusive consecutive ranges in the current permutation. Any sorted result with at most n reversals is accepted; do not require the minimum. |

Both language views credit CSES Problem Set, link the exact original,
identify the English restatement and Mongolian translation, and link the
[CC BY-NC-SA 4.0 deed](https://creativecommons.org/licenses/by-nc-sa/4.0/)
and [official CSES notice](https://cses.fi/problemset/text/2433).
Antti Laaksonen is listed as project contact, not as individual task
author. The license applies to the adapted statements and unchanged
examples, not the surrounding site or code. The six primary pages have
no illustrations beyond the original text and code examples.

Verification:
- Six exact official sample pairs and their bounds, time and memory
  matched the primary bytes. Replayed the original difference moves and
  all states, proved the two X/dot witnesses and weight 32, recomputed
  the bit counts including repeated positions, and replayed both
  original reversals.
- 900 seed-controlled comparisons check Manhattan assignment, exhaustive
  absolute-difference transitions and balanced partitions, weighted
  min-cost flow against enumeration and unweighted degree construction,
  direct bit substrings and replay of generated reversals.
- Maximum-size checks include 100,000 columns with 10^10 coin moves,
  1,000 difference inputs and 999 verified operations, full 50-by-50
  flow with 2,500 selected cells, 200,000 identical bits yielding
  20,000,100,000 substrings, and a 200,000-position permutation.
- Four zero-skip native/PostgreSQL tests pass for the exact validators
  and guarded SQL. Old validators and a stale final target roll back
  atomically; exact history edits match and replay is rejected.
- Actual Chromium verifies six routes in both languages at desktop dark
  and 375 px light mobile (24 combinations), exact sample whitespace,
  formula and explanation rendering, source and license links, and no
  page errors or overflow. Only catalog transport is simulated.

Reproduction:

    CSES_BATCH66_SOURCE_DIR=/path/to/source-66 python tests/verify-cses-statement-batch66.py
    CSES_BATCH66_PUBLIC_FIXTURE=/path/to/public-before.json node --test --test-concurrency=1 tests/cses-{statements-batch66,batch66-guarded-sql}.test.mjs
    CHROMIUM_PATH=/path/to/chromium python tests/browser/cses-statements-batch66.py

No production write or push was performed.
