# Bilingual CSES statement batch 45

The anonymous catalog snapshot at 2026-11-29 16:03:04 UTC showed 1064
active problems and 349 native statement flags. Each of the six scoped
rows already existed at revision 1 and lacked both native fields.
[SQL 123](../../supabase/123-cses-bilingual-statements-batch45.sql)
requires exact task identities, revisions, PostgreSQL body fingerprints,
and both installed post-091 validators. It only adds the statement and
provenance plus an edit-history row per target. Visibility, metadata,
allocator, unrelated rows and progress are unchanged.

| Catalog | Official CSES task | Verified distinction |
| --- | --- | --- |
| 535 | [Sliding Window Sum](https://cses.fi/problemset/task/3220) | XOR all window sums; a sum can exceed 32 bits. |
| 536 | [Sliding Window Minimum](https://cses.fi/problemset/task/3221) | XOR the minima, one minimum per window even with duplicate elements. |
| 537 | [Sliding Window Xor](https://cses.fi/problemset/task/3426) | XOR within each window and again across the window results. |
| 538 | [Sliding Window Or](https://cses.fi/problemset/task/3405) | OR within each window, but XOR across the window results. |
| 539 | [Sliding Window Distinct Values](https://cses.fi/problemset/task/3222) | Read the explicit array and print all counts from left to right; no final XOR. |
| 540 | [Sliding Window Mode](https://cses.fi/problemset/task/3224) | Read the explicit array, choose the numerically smallest value among highest-frequency ties, and print each result from left to right. |

The first four tasks use their shared generator with an unreduced seed and
permit up to ten million elements. The last two use up to 200,000 explicit
positive entries. Both language views visibly credit CSES Problem Set,
link the exact original and identify the English rephrasing and Mongolian
translation. Each links the
[CC BY-NC-SA 4.0 deed](https://creativecommons.org/licenses/by-nc-sa/4.0/)
and the [official CSES notice](https://cses.fi/problemset/text/2433).
Antti Laaksonen is listed as project contact, not as the individual author
of these tasks. The license applies to the bilingual adaptation and its
unchanged samples, not the surrounding website or code.

Verification:
- Six official sample pairs were checked byte for byte. The primary source
  fingerprints, exact constraints, recurrence, output shape, time and
  memory limits, and four worked example calculations were checked.
- 1,200 seeded comparisons use an aggregate queue versus direct slices,
  incremental counting/heap versus independently counted snapshots, and
  separate affine recurrence checks. Edge cases include the unreduced
  initial value, modulus one, moving duplicate minima, OR-versus-XOR
  separation, and numeric tie-breaking. The tests actually process
  ten million generated entries for maximum-size sums and XOR and
  200,000 explicit entries for counting and ties.
- Four zero-skip local PostgreSQL/native tests pass. Old validators
  and a stale final target reject atomically. Six updates produce six
  corresponding history edits, no unrelated changes, and reject replay.
- Actual Chromium renders six routes in two languages in dark desktop
  and light mobile (24 combinations). Exact stdin/stdout blocks, sample
  formula MathJax, source/license links, no page errors and horizontal
  fit were verified. Only catalog transport is simulated.

Reproduction:

    CSES_BATCH45_SOURCE_DIR=/path/to/source-45 python tests/verify-cses-statement-batch45.py
    CSES_BATCH45_PUBLIC_FIXTURE=/path/to/public-before.json node --test --test-concurrency=1 tests/cses-{statements-batch45,batch45-guarded-sql}.test.mjs
    CHROMIUM_PATH=/path/to/chromium python tests/browser/cses-statements-batch45.py

No production write or push was performed.
