# Bilingual CSES statement batch 56

The anonymous catalog at 16:39:10 UTC on 2026-11-29 showed 1064 active
problems and 415 native statements. All six scoped rows were active at
revision 1 and had neither native statement field. The
[140 candidate](../../supabase/140-cses-bilingual-statements-batch56.sql)
pins exact identifiers, numbers, revisions, PostgreSQL JSONB body hashes,
and the native validator definitions installed by 091. It adds only the
six statements and provenance, with one history edit per row. Existing
metadata, visibility, progress, allocator and access remain unchanged.

| Catalog | Official task | Reviewed statement semantics and sample |
| --- | --- | --- |
| 601 | [All Letter Subgrid Count I](https://cses.fi/problemset/task/3415) | Count square subgrids covering the entire first-k alphabet; present grid letters alone do not redefine the alphabet. Sample: 15. |
| 602 | [All Letter Subgrid Count II](https://cses.fi/problemset/task/3416) | Count all rectangular subgrids, including squares and one-dimensional strips, covering the entire first-k alphabet. Sample: 70 on the same grid. |
| 603 | [Border Subgrid Count I](https://cses.fi/problemset/task/3417) | For each letter, count squares whose whole border is that letter without restricting the interior. A one-cell square has a one-cell border. Sample: 5, 14, 9. |
| 604 | [Border Subgrid Count II](https://cses.fi/problemset/task/3418) | Count rectangular borders separately for each letter, with all cells of a one-row or one-column rectangle on its border. Sample: 11, 38, 29. |
| 605 | [Raab Game II](https://cses.fi/problemset/task/3400) | Count both players’ ordered card plays for each requested score pair, with ties awarding no points. Results are modulo 1,000,000,007. All five input cases and outputs are unchanged. |
| 606 | [Empty String](https://cses.fi/problemset/task/1080) | Count deletion sequences of currently adjacent equal pairs, identifying moves by their positions, modulo 1,000,000,007. Sample: 3. |

Both language views credit CSES Problem Set and identify Antti Laaksonen as
listed project contact. They identify the English rephrasing and Mongolian
translation and link the official task, the
[CC BY-NC-SA 4.0 deed](https://creativecommons.org/licenses/by-nc-sa/4.0/),
and the [official notice](https://cses.fi/problemset/text/2433). This
license covers the adaptations and their unchanged samples, not the
surrounding site code. Both views state the official standard I/O
convention. Provenance pins task and license hashes. All six official
input/output pairs are unchanged. No source task-body figures were present.

Verification:
- Independently compute all six official sample outputs. 2,039 seeded or
  exhaustive comparisons check direct subgrid scans against summed-area
  counts, deletion enumeration against interval DP, and relative
  derangement recurrence against inclusion–exclusion (plus direct pairs
  of permutations for tiny games). Boundary checks cover absent letters,
  monochromatic borders enclosing a different letter, single cells and
  thin strips, exact maximum grid sizes with counts exceeding 32 bits,
  1,000 cases at n=5,000, all ties and impossible scores, and both
  reducible and irreducible strings of length 500.
- Four Node/PGlite tests install 091 before exact 140, check native policy
  and save semantics, reject a stale late row atomically, touch only the
  six statement/history pairs, preserve allocator/progress/sentinel, and
  reject replay.
- Chromium opens the six actual route entries in Mongolian and English
  in desktop dark and 390 px light (24 combinations). Exact sample
  spacing, MathJax, I/O text and attribution links render without page
  errors or page-wide horizontal overflow. The catalog transport is mocked.

Reproduce from the repository root:

    CSES_BATCH56_SOURCE_DIR=/path/to/captured-source python tests/verify-cses-statement-batch56.py
    CSES_BATCH56_PUBLIC_FIXTURE=/path/to/public-before.json node --test --test-concurrency=1 tests/cses-{statements-batch56,batch56-guarded-sql}.test.mjs
    CHROMIUM_PATH=/path/to/chromium python tests/browser/cses-statements-batch56.py

No production write or push was performed.
