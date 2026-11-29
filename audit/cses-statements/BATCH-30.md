# Bilingual CSES statement batch 30

The anonymous catalog snapshot on 2026-11-29 at 15:21:43 UTC showed 1064
active problems and 258 native statements. All six existing targets lacked
both native fields. #447 was at revision 2; the other rows were at revision 1.
The content-only [SQL 102 candidate](../../supabase/102-cses-bilingual-statements-batch30.sql)
guards exact IDs, numbers, revisions, CSES metadata and canonical PostgreSQL
body hashes, and the deployed post-091 validator definitions. It adds only
the statement and its provenance, with one history edit per target and no
changes to counts, publication, learner progress or ID allocation.

| Catalog | Official CSES task | Reviewed meaning and example |
| --- | --- | --- |
| 445 | [Next Prime](https://cses.fi/problemset/task/3396) | The answer is strictly greater than the input even if the input is already prime. The published maximum input is 10¹², not an output cap. |
| 446 | [Binomial Coefficients](https://cses.fi/problemset/task/1079) | Preserve the factorial quotient, modulus and permitted zero endpoints; the official answers are 10, 8, 126. |
| 447 | [Creating Strings II](https://cses.fi/problemset/task/1715) | Every occurrence of every input letter is used. Equal letters are not distinguished; the official five-letter string has 20 arrangements. |
| 448 | [Distributing Apples](https://cses.fi/problemset/task/1716) | Apples are identical, children are distinguishable, all apples are distributed, and a child may get zero. All six official allocations are retained in both language explanations. |
| 449 | [Christmas Party](https://cses.fi/problemset/task/1717) | Gifts are distinguished by their original child. Every child receives exactly one gift, but not their own. Four children yield nine distributions. |
| 450 | [Permutation Order](https://cses.fi/problemset/task/3397) | Numeric lexicographic order, 1-based rank, reciprocal rank and unrank operations, and the upper rank n! for n ≤ 20. The source’s two explanatory permutations and all six sample cases are preserved. |

Both language views credit CSES Problem Set, link each original task,
identify the rephrased English and Mongolian translation, and link the
[CC BY-NC-SA 4.0 deed](https://creativecommons.org/licenses/by-nc-sa/4.0/)
and [official CSES notice](https://cses.fi/problemset/text/2433).
Antti Laaksonen is the contact listed in that notice, not an individually
credited author of these tasks. The license applies to this adaptation and
unchanged examples, not the surrounding site or code. Standard streams,
official limits, exact sample characters/final newlines and the source
and licensing notice fingerprints are preserved.

Verification:
- Six immutable source samples independently checked using deterministic
  primality/trial division, Pascal and exact binomial counts, exhaustive
  anagrams and weak compositions, independent derangement counts, and
  permutation enumeration versus factoradic rank/unrank. 900 deterministic
  differential checks plus input 10¹², a million identical letters and gifts,
  zero allocations, and the 20! rank bounds pass.
- JS native policy and MathJax prose, exact local installed 091 validation
  and CAS. Exact SQL 102 refuses pre-091 definitions, rolls back a late stale
  row and all corresponding history, passes the exact six scoped edits with
  no collateral changes, and rejects replay.
- Actual Chromium opens the six existing routes on dark desktop and light
  mobile in both languages (24 combinations). It verifies the exact
  formula and example rendering, visible license/source links, standard
  streams, literal examples and no page errors/overflows. Only catalog
  transport is simulated.

Reproduction:

    CSES_BATCH30_SOURCE_DIR=/path/to/source-30 python tests/verify-cses-statement-batch30.py
    CSES_BATCH30_PUBLIC_FIXTURE=/path/to/public-before.json node --test --test-concurrency=1 tests/cses-{statements-batch30,batch30-guarded-sql}.test.mjs
    CHROMIUM_PATH=/path/to/chromium python tests/browser/cses-statements-batch30.py

No production write or push was performed.
