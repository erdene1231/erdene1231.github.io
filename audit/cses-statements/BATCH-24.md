# Bilingual CSES statement batch 24

The anonymous catalog read at 2026-11-29 15:04:23 UTC showed 1064 active
problems and 224 with native statements. All six existing targets had neither
native statement field and were revision 1. The content-only
[095 candidate](../../supabase/095-cses-bilingual-statements-batch24.sql)
matches their exact identities, CSES metadata, revisions, canonical
PostgreSQL body hashes, and native validator fingerprints. It adds only
statement and provenance, records one edit per target, and leaves all
other fields, progress, allocator, visibility and problem counts unchanged.

This SQL is pinned to the exact validator definitions **after 091**.
Apply only after the installed learning/native fingerprints match these two
guards. The local test first proves legacy 038 alone rejects 095 without
changing any row, then applies the exact approved 091 SQL from the trusted
fixture and measures both resulting fingerprints before testing the
transaction. It does not stage or install 091 in production.

| Catalog | Official CSES task | Reviewed meaning and examples |
| --- | --- | --- |
| 409 | [Subarray Sum Queries](https://cses.fi/problemset/task/1190) | Point replacements persist. After each update, query any contiguous subarray of the entire current array. The allowed empty subarray has sum zero. |
| 410 | [Subarray Sum Queries II](https://cses.fi/problemset/task/3226) | Fixed array; query a contiguous subarray wholly inside both inclusive endpoints. An all-negative range may have answer zero. |
| 411 | [Distinct Values Queries](https://cses.fi/problemset/task/1734) | Count different values in each fixed inclusive interval, not occurrences. |
| 412 | [Distinct Values Queries II](https://cses.fi/problemset/task/3356) | Process updates in order and answer only the type-2 questions; output YES/NO for pairwise distinctness, not a count. |
| 413 | [Increasing Array Queries](https://cses.fi/problemset/task/2416) | Add one per operation; equality is allowed in the resulting nondecreasing range. Every query independently starts from the original array. |
| 414 | [Movie Festival Queries](https://cses.fi/problemset/task/1664) | Whole movies only. End time may equal the next start time; arrival and departure can equal a movie endpoint. Each stay is independent. |

Both native language views credit CSES Problem Set, link the task, identify
the rephrased English and Mongolian translation, and link the
[CC BY-NC-SA 4.0 deed](https://creativecommons.org/licenses/by-nc-sa/4.0/)
and [official CSES notice](https://cses.fi/problemset/text/2433). Antti
Laaksonen is the listed project contact, not an individually credited task
author. The license applies to this adaptation and unchanged examples, not
the surrounding site or code. Exact sample characters/final newlines and
source/license fingerprints are preserved. The official standard input and
output convention is visible in both languages. All six examples retain
the original noninteractive sample format.

Verification:
- All six official sample pairs and results match independent implementations.
  900 deterministic differential comparisons with subarray enumeration,
  distinct-value scans, direct increments and exhaustive feasible movie
  schedules pass. Boundary tests include singleton/all-negative subarrays,
  duplicates introduced and removed, independent repeated queries, 200,000
  elements or movies, 64-bit totals and touching movie times.
- Native JS policy/math prose, installed 091 save and CAS behavior, and exact
  local 095: old validator rejected; late-row stale baseline rollback
  atomic; exactly six edits and history entries; unchanged progress and
  sequence; replay rejected.
- Chromium validates both languages at each existing route on desktop dark
  and mobile light (24 combinations). It checks MathJax, visible limits and
  license links, exact literal samples, standard streams text and horizontal
  overflow. Only catalog transport is simulated.

Reproduction:

    CSES_BATCH24_SOURCE_DIR=/path/to/source-24 python tests/verify-cses-statement-batch24.py
    CSES_BATCH24_PROTOCOL_091=/path/to/exact/091-native-problem-protocol-examples.sql CSES_BATCH24_PUBLIC_FIXTURE=/path/to/public-before.json node --test --test-concurrency=1 tests/cses-{statements-batch24,batch24-guarded-sql}.test.mjs
    CHROMIUM_PATH=/path/to/chromium python tests/browser/cses-statements-batch24.py

The verified exact 091 fixture has SHA-256
8c05539bd1994803e9e4ccc0ee869a005443ca8051e6e6124629c86b24d9fb73.
No production write or push was performed.
