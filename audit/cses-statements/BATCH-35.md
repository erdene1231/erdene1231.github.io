# Bilingual CSES statement batch 35

At 15:33:54 UTC on 2026-11-29, the anonymous catalog showed 1064 active
problems and 290 native statements. The six scoped rows were active at
revision 1 and had neither statement nor provenance. The
[108 candidate](../../supabase/108-cses-bilingual-statements-batch35.sql)
pins their identifiers, numbers, revisions, exact PostgreSQL body hashes,
and the two native validator definitions installed by 091. It adds only
the six bilingual statements and their provenance with a history edit per row,
leaving problem metadata, visibility, numbering, progress and access unchanged.

| Catalog | Official task | Reviewed statement semantics and sample |
| --- | --- | --- |
| 475 | [Finding Borders](https://cses.fi/problemset/task/1732) | A border is a nonempty **proper** prefix equal to the suffix of the same length. Overlap is allowed and the entire string is excluded. The example's retained borders are ab and abcab, with lengths 2 and 5. |
| 476 | [Finding Periods](https://cses.fi/problemset/task/1733) | Repeat the candidate prefix exactly, truncating just the last repetition if necessary. Include the entire string; shorter period lengths need not divide n. The retained sample periods have lengths 3, 6 and 7. |
| 477 | [Minimal Rotation](https://cses.fi/problemset/task/1110) | Repeatedly move the first letter to the end, including the zero-move rotation, and output the lexicographically smallest entire string, not its index. Both languages retain the cyclic sample order acab, caba, abac, baca; the answer is abac. |
| 478 | [Longest Palindrome](https://cses.fi/problemset/task/1111) | Choose a contiguous palindrome; any one of multiple maximizers is valid. Print the substring itself, not its length. The sample returns bab. |
| 479 | [All Palindromes](https://cses.fi/problemset/task/3138) | For each exact ending position, print the length of the longest palindrome ending there. Do not report a prefix maximum or a palindrome starting there. The output contains exactly one positive integer per character in left-to-right order. |
| 480 | [Required Substring](https://cses.fi/problemset/task/1112) | Count uppercase length-n strings containing the uppercase pattern contiguously at least once. Count a string, not its occurrences. The source has independent n/m bounds and the sample retains both placements of ABCDB, totaling 52. |

The first five items read only the lowercase string, not a separate length,
with bounds of one million characters for the first four and 200,000 for All
Palindromes. Both languages preserve the samples byte for byte, including
final newlines. Every statement credits CSES Problem Set, identifies the
English rephrasing and Mongolian translation, and links the original task,
[CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/), and
the [official CSES notice](https://cses.fi/problemset/text/2433). Antti
Laaksonen is identified as the listed project contact. The license covers
the adaptations and unchanged examples, not the surrounding site's code.
Both versions state the standard I/O convention; provenance pins the
task-page and license-notice hashes.

Verification:
- All six official samples and examples verified. 510 exhaustive binary
  strings and 140 randomized strings tested using direct enumeration against
  prefix/Z tables, rotation elimination, Manacher and online palindromic
  suffixes. Cases distinguish proper/full and overlapping borders, incomplete
  periods, zero/ambiguous rotations, odd/even palindrome ties, and a per-position
  palindrome that shrinks after a previous record. Length limits reach 10⁶
  and 200,000. An additional 161 pattern comparisons independently check
  brute strings, overlap-aware inclusion/exclusion and a prefix automaton;
  the full 26-letter alphabet, m>n, multiple matches and n=1000/m=100 are
  tested with a separate repeated-letter recurrence.
- Node validates native policy, exact sample contracts and admin save. Local
  PGlite installs 091 before 108 and verifies late stale rollback, only six
  statement/history pairs, unchanged allocator/progress/sentinel, and replay
  rejection.
- Chromium verifies six real route entry points in Mongolian and English,
  desktop dark and 390 px light (24 combinations). Native MathJax renders
  string examples and constraints, samples retain exact whitespace, legal
  links work as expected, and no page errors or horizontal overflow occur.
  Only the catalog transport is mocked.

Reproduce from the repository root:

    CSES_BATCH35_SOURCE_DIR=/path/to/captured-source python tests/verify-cses-statement-batch35.py
    CSES_BATCH35_PUBLIC_FIXTURE=/path/to/public-before.json node --test --test-concurrency=1 tests/cses-{statements-batch35,batch35-guarded-sql}.test.mjs
    CHROMIUM_PATH=/path/to/chromium python tests/browser/cses-statements-batch35.py

No production write or push was performed.
