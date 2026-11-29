# Bilingual CSES statement batch 62

The anonymous catalog at 2026-11-29 17:00:37 UTC showed 1064 active
problems and 460 native statement flags. Each of the six existing
targets was active at revision 1 with both native fields absent.
[SQL 149](../../supabase/149-cses-bilingual-statements-batch62.sql)
requires exact identities, revisions, canonical body fingerprints,
both post-091 statement validators and the installed 077 graph
validator definition. It adds only the two native fields, plus one
history edit per target. Metadata, visibility, allocator, other rows
and progress remain unchanged.

| Catalog | Official CSES task | Verified distinction |
| --- | --- | --- |
| 637 | [Two Array Average](https://cses.fi/problemset/task/3361) | Pick a nonempty prefix from each array and divide the combined sum by the total number selected. Output the two lengths, not the average. The published absolute-or-relative tolerance is 10^-6. |
| 638 | [Pyramid Array](https://cses.fi/problemset/task/1747) | Minimize adjacent swaps on distinct values; an endpoint peak is allowed, including entirely increasing or decreasing arrays. |
| 639 | [Permutation Subsequence](https://cses.fi/problemset/task/3404) | Preserve order with gaps allowed. The two permutations may have different lengths. Output the maximum length and any maximizing witness. |
| 640 | [Bit Inversions](https://cses.fi/problemset/task/1188) | Apply each bit flip to the state left by the previous update. Report the longest equal contiguous run after each change. The three official bit strings retain their leading zeroes. |
| 641 | [Writing Numbers](https://cses.fi/problemset/task/1086) | Write the positive integers consecutively in ordinary decimal. Enforce the cap independently per key, and print the last whole integer. |
| 642 | [Letter Pair Move Game](https://cses.fi/problemset/task/2427) | Preserve the selected pair's left-to-right order. Empty boxes do not count toward A-before-B; the existence bound is 10n moves and the output cap is 1000. Follow the full-state output illustrated by both original samples and print −1 for an impossible start. |

No official task in this batch includes an illustration. Both language
views credit CSES Problem Set, link the original tasks, and identify the
English rephrasing and Mongolian translation. Both link the
[CC BY-NC-SA 4.0 deed](https://creativecommons.org/licenses/by-nc-sa/4.0/)
and the [official CSES notice](https://cses.fi/problemset/text/2433).
Antti Laaksonen is listed as project contact, not as the individual
author. The license covers these adaptations and their unchanged
examples, not the surrounding website or code.

Verification:
- Seven exact official pairs matched byte for byte, including the
  full state strings and both Letter Pair examples. Every
  constraint and time/memory limit matched the primary HTML. Sample
  explanations, tolerances, constructive witnesses and impossibility
  were independently checked.
- 900 seeded comparisons use rational prefix enumeration, exhaustive
  peak arrangements, independent LCS DP, literal flip simulation,
  direct digit consumption, and both single/start and multi/goal BFS.
  Upper-bound cases cover 100,000-entry prefixes and exact scaled
  arithmetic, 200,000-entry arrays and update streams, a swap total
  of 9,999,900,000, a 10^18 digit budget, and a legal 200-box witness.
- Four zero-skip local native/PostgreSQL tests verify the exact
  validator definitions, drift rejection, late stale rollback and
  replay rejection. Six intended statement/history pairs are the only
  changes to the fixture.
- Actual Chromium verifies all six routes in dark desktop and 375 px
  light mobile in both languages (24 combinations). It checks exact
  samples, MathJax, source and license links, standard streams and no
  page errors or horizontal overflow. Only catalog transport is simulated.

Reproduction:

    CSES_BATCH62_SOURCE_DIR=/path/to/source-62 python tests/verify-cses-statement-batch62.py
    CSES_BATCH62_PUBLIC_FIXTURE=/path/to/public-before.json node --test --test-concurrency=1 tests/cses-{statements-batch62,batch62-guarded-sql}.test.mjs
    CHROMIUM_PATH=/path/to/chromium python tests/browser/cses-statements-batch62.py

No production write or push was performed.
