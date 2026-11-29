# Bilingual CSES statement batch 37

At 15:39:07 UTC on 2026-11-29, the anonymous catalog showed 1064
active problems and 303 native statements. The six scoped rows were
active at revision 1 and had neither a native statement nor provenance.
The [111 candidate](../../supabase/111-cses-bilingual-statements-batch37.sql)
pins their exact identifiers, numbers, revisions, PostgreSQL JSONB body
hashes and the native validator definitions installed by 091. It adds only
a bilingual statement and provenance to each row and records six history
edits. Unrelated fields, access, numbers, visibility and progress remain
unchanged.

| Catalog | Official task | Reviewed statement semantics and sample |
| --- | --- | --- |
| 487 | [Repeating Substring](https://cses.fi/problemset/task/2106) | The same nonempty contiguous text must occur at different starts; overlaps are allowed. Return any longest repeated text or the literal integer −1 if there is none. The sample's overlapping repeats are abab. |
| 488 | [String Functions](https://cses.fi/problemset/task/2107) | The 1-based Z convention sets z(1)=0. The prefix function π(i) uses a proper prefix of the prefix ending at i, never longer than i−1, and accepts a zero-length match. Print Z first and π second, exactly as in the example. |
| 489 | [Inverse Suffix Array](https://cses.fi/problemset/task/3225) | Sort nonempty suffixes and use their 1-based starts, not ranks in the opposite direction. Print any compatible lowercase string, or −1 if the required ordering cannot fit the alphabet. The official witness aybabtu has the specified order. |
| 490 | [String Transform](https://cses.fi/problemset/task/1113) | Append the single # sentinel before sorting all cyclic rotations, then collect the last character from each row in that order. The input length is n+1; output the n original letters. Both languages retain the five sample rotations leading to cb#ab. |
| 491 | [Substring Order I](https://cses.fi/problemset/task/2108) | Rank distinct nonempty texts lexicographically starting at 1. The separate bound guaranteeing a valid distinct rank is included. Both views retain all ten original example texts, culminating in aba. |
| 492 | [Substring Order II](https://cses.fi/problemset/task/2109) | Rank all nonempty occurrences, with one entry per interval even when text is duplicated. Both views retain the ten-entry example, including four copies of a and two copies of aa; rank 10 is ab. |

Both languages credit CSES Problem Set, identify Antti Laaksonen as the
listed project contact, and link the original task, the
[CC BY-NC-SA 4.0 deed](https://creativecommons.org/licenses/by-nc-sa/4.0/),
and the [CSES license notice](https://cses.fi/problemset/text/2433).
That license covers these English rephrasings, Mongolian translations and
unchanged official examples, not surrounding site code. Both views state
the standard I/O convention. Literal sample inputs and outputs include all
original newlines. Provenance pins the official task and notice hashes.

Verification:
- Independently recheck all samples, including the constructive suffix
  witness and the full transform/substring-rank explanations. Compare
  direct substrings and sorted-suffix oracles, Z/KMP tables, explicit
  rotation-table reversal versus last-to-first indexing, and substring
  counts with and without occurrences. Check 2,619 exhaustive inverse
  suffix orders across smaller alphabets, 510 exhaustive binary strings,
  100 randomized strings, a forced impossible full-alphabet suffix order,
  ties and empty matches. Maximum lengths go to 10⁶. Both ranking variants
  verify valid ranks over 2³², with an independently counted unique-window
  construction for distinct ordering and rank 5,000,050,000 for occurrences.
- Four Node/PGlite tests install 091 before the exact 111 candidate. Native
  policy, editor saves, late stale rollback, exactly six target/history
  pairs, unchanged sequence, progress and sentinel, and replay rejection
  all pass.
- Chromium verifies the six native problem routes in Mongolian and English
  at desktop dark and 390 px light (24 combinations). It checks exact
  sample bytes, standard I/O and safe attribution links, plus MathJax for
  sentinel and ordered examples, without horizontal page overflow or page
  errors. Only catalog transport is mocked.

Reproduce from the repository root:

    CSES_BATCH37_SOURCE_DIR=/path/to/captured-source python tests/verify-cses-statement-batch37.py
    CSES_BATCH37_PUBLIC_FIXTURE=/path/to/public-before.json node --test --test-concurrency=1 tests/cses-{statements-batch37,batch37-guarded-sql}.test.mjs
    CHROMIUM_PATH=/path/to/chromium python tests/browser/cses-statements-batch37.py

No production write or push was performed.
