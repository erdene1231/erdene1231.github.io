# Bilingual CSES statement batch 23

The anonymous catalog read at 2026-11-29 14:58:41 UTC showed 1064 active
problems and 212 with native statements. The six existing targets had
neither native field; the observed revision of each was 1. The content-only
[093 candidate](../../supabase/093-cses-bilingual-statements-batch23.sql)
matches the exact IDs, numbers, revisions, CSES metadata and canonical
PostgreSQL hashes. It adds only the statement and statement provenance,
records one edit per row, and leaves learner progress, allocator,
publication state and problem counts unchanged.

The prepared SQL uses the existing 038-compatible validator
fingerprints. If the installed validators change before deployment, verify
their new source definitions and fingerprints and rerun the full exact
transaction test against those installed versions before applying. The
source payload and public row guards are independent of that compatibility
gate; do not weaken either of the validator fingerprint checks.

| Catalog | Official CSES task | Reviewed meaning and example |
| --- | --- | --- |
| 403 | [List Removals](https://cses.fi/problemset/task/1749) | Positions are 1-based ranks in the current list after prior deletions. The sample removes 1, 2, 2, 6, 4; both languages retain the initial list and all intermediate states. |
| 404 | [Salary Queries](https://cses.fi/problemset/task/1144) | An exclamation-mark operation replaces one salary; a question-mark operation counts employees in a closed salary interval. Only the latter produces output, 3 then 2 in the official example. |
| 405 | [Prefix Sum Queries](https://cses.fi/problemset/task/2166) | A nonempty prefix starts at the left endpoint, and may stop before the right endpoint. The allowed empty prefix has sum 0. Official answers: 5, 2, 0. |
| 406 | [Pizzeria Queries](https://cses.fi/problemset/task/2206) | Point replacements change the base price. Delivery costs the distance in building indices, and ordering from the same building is allowed. Official answers: 5, 4. |
| 407 | [Visible Buildings Queries](https://cses.fi/problemset/task/3304) | Each interval ignores buildings outside it and counts strictly taller records from its left. Previous equal height blocks visibility. Official answers: 1, 3, 1. |
| 408 | [Range Interval Queries](https://cses.fi/problemset/task/3163) | Positions must be in the inclusive index interval and their values in the inclusive value interval. Qualifying positions with duplicate values count separately. Official answers: 2, 0, 8, 1. |

Both language views credit CSES Problem Set, link the original task, identify
the rephrased English and Mongolian translation, and link the
[CC BY-NC-SA 4.0 deed](https://creativecommons.org/licenses/by-nc-sa/4.0/)
and [official CSES notice](https://cses.fi/problemset/text/2433).
Antti Laaksonen is the listed project contact, not an individually credited
author of these tasks. The license applies to the bilingual adaptation and
unchanged examples, not the surrounding site or code. Both views follow the
official standard stream conventions and retain all sample characters and
final newlines. The source and licensing notice fingerprints are pinned.

Verification:
- Exact official sample pairs and explanation states, and 900 deterministic
  differential checks against independent list simulation, salary scanning,
  prefix-by-prefix enumeration, delivered-cost enumeration, direct visibility
  and direct interval filtering. Boundaries include duplicate salaries and
  values, strict heights, closed endpoints, empty negative-prefix behavior,
  billion-scale prices and bounds, and sums over 32-bit range.
- Native JS policy/math prose, exact legacy 038 validator save/catalog
  behavior, and local execution of 093 with a late stale target, rollback
  and replay rejection. A successful fixture apply changes exactly six
  rows and audit entries, with unrelated sentinel, allocator and progress
  intact.
- Actual Chromium renders all six existing routes in both languages on
  desktop dark and narrow light-mobile layouts (24 combinations). It checks
  exact sample text, syntax, MathJax formulas, resource limits, standard
  streams and visible attribution, with no page errors / page-wide overflow.
  Catalog transport is simulated.

Reproduction:

    CSES_BATCH23_SOURCE_DIR=/path/to/source-23 python tests/verify-cses-statement-batch23.py
    CSES_BATCH23_PUBLIC_FIXTURE=/path/to/public-before.json node --test --test-concurrency=1 tests/cses-{statements-batch23,batch23-guarded-sql}.test.mjs
    CHROMIUM_PATH=/path/to/chromium python tests/browser/cses-statements-batch23.py

No production write or push was performed.
