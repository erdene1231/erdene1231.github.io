# Bilingual CSES statement batch 47

The anonymous catalog snapshot at 2026-11-29 16:08:09 UTC showed 1064
active problems and 356 native statement flags. All six scoped rows
already existed at revision 1 and lacked both native fields.
[SQL 125](../../supabase/125-cses-bilingual-statements-batch47.sql)
requires exact task identity, revision, canonical PostgreSQL body
fingerprint, and both installed post-091 validators. It only adds the
statement and provenance plus one edit-history row per target. Visibility,
metadata, allocator, unrelated rows and progress are unchanged.

| Catalog | Official CSES task | Verified semantics |
| --- | --- | --- |
| 547 | [Hidden Permutation](https://cses.fi/problemset/task/3139) | Comparison is strictly less-than, even if the indices are the same. At most 10,000 question lines; final answer is the entire permutation. |
| 548 | [K-th Highest Score](https://cses.fi/problemset/task/3305) | All scores are distinct, the two country ranks and overall rank are descending, and the request cap of 100 is combined across Finland and Sweden. |
| 549 | [Permuted Binary Strings](https://cses.fi/problemset/task/3228) | Send a contiguous binary string; reply position i gets input bit a_i, not the inverse mapping. At most 10 requests. |
| 550 | [Colored Chairs](https://cses.fi/problemset/task/3273) | The chair count is odd. The last chair and first chair are adjacent, and a final index of n is allowed. At most 20 queries. |
| 551 | [Inversion Sorting](https://cses.fi/problemset/task/3140) | Reverse inclusive endpoints, read the resulting inversion count, and stop on zero without a separate answer command. At most 4n operations. No extra flush or index-order requirement was added to the stated protocol. |
| 552 | [Counting Bits](https://cses.fi/problemset/task/1146) | Count all occurrences of bit one across the inclusive range 1 through n, up to 10^15; print an exact count. |

The first five are existing, explicitly tagged interactive problems. They
use native protocol-v1 code blocks with exactly one transcript per
language, identical speaker tags, and the original bytes after removing
the added tags. The browser confirms the reader identifies the transcript
as documentation and does not claim to run a grader. Counting Bits remains
a normal input/output pair. Both views credit CSES Problem Set, link the
original, and describe the English rephrasing, Mongolian translation,
and added dialogue labels where applicable. Both link the
[CC BY-NC-SA 4.0 deed](https://creativecommons.org/licenses/by-nc-sa/4.0/)
and the [official CSES notice](https://cses.fi/problemset/text/2433).
Antti Laaksonen is listed as project contact, not as individual task
author. The license applies to the bilingual adaptation and its examples,
not the surrounding website or code.

Verification:
- Five exact primary transcripts and one literal input/output pair,
  limits, official hashes, and publisher notice matched. Independent local
  judges replayed every published answer line and checked witnesses.
- 900 seeded protocol/count checks passed. They verify comparison and
  binary-mask directions, published query caps at maximum legal task
  sizes, order statistics, circular wraparound at 199,999 chairs, inversion
  deltas and zero termination, and inclusive bit counts through 10^15.
  These are local simulations, not remote CSES submissions.
- Four zero-skip local native/SQL checks passed. Old validators and a
  stale final target reject atomically. Six updates produce six history
  events without unrelated changes; stale editor save and replay fail.
- Actual Chromium opens both languages for all six existing routes in dark
  desktop and light mobile (24 combinations), verifies speaker-labeled
  sample bytes, protocol messaging, sample math, source/license links,
  standard streams, and no page errors or horizontal overflow. Only
  catalog transport is simulated.

Reproduction:

    CSES_BATCH47_SOURCE_DIR=/path/to/source-47 python tests/verify-cses-statement-batch47.py
    CSES_BATCH47_PUBLIC_FIXTURE=/path/to/public-before.json node --test --test-concurrency=1 tests/cses-{statements-batch47,batch47-guarded-sql}.test.mjs
    CHROMIUM_PATH=/path/to/chromium python tests/browser/cses-statements-batch47.py

No production write or push was performed.
