# Bilingual CSES statement batch 48

The anonymous catalog at 16:14:01 UTC on 2026-11-29 showed 1064
active problems and 374 native statements. All six scoped rows were active
at revision 1 and lacked both native statement fields. The
[127 candidate](../../supabase/127-cses-bilingual-statements-batch48.sql)
pins exact identifiers, numbers, revisions, PostgreSQL JSONB body hashes
and the already-installed statement and diagram validator definitions
(091 and 077). It adds only the statements and provenance, and records
six history edits. Existing metadata, visibility, access, sequence and
progress are unchanged.

| Catalog | Official task | Reviewed statement semantics and sample |
| --- | --- | --- |
| 553 | [Maximum Xor Subarray](https://cses.fi/problemset/task/1655) | Maximize bitwise XOR over a nonempty **contiguous** subarray. Print the value only. Sample: 13. |
| 554 | [Maximum Xor Subset](https://cses.fi/problemset/task/3191) | Choose positions that need not be consecutive, using each at most once. Print only the maximum XOR. The different input sample also gives 13. |
| 555 | [Number of Subset Xors](https://cses.fi/problemset/task/3211) | Include zero from the empty subset and count equal XOR values only once. Both views preserve the four explicit original examples (0, 3, 5, 6). |
| 556 | [K Subset Xors](https://cses.fi/problemset/task/3192) | Keep a separate entry for all 2ⁿ subsets, including the empty one. The output is nondecreasing, not necessarily distinct; the sample retains both zeroes and the other duplicates. |
| 557 | [All Subarray Xors](https://cses.fi/problemset/task/3233) | List sorted distinct XORs of nonempty contiguous subarrays, preceded by their count. Zero is not included automatically, as shown by the seven-value sample. |
| 558 | [Xor Pyramid Peak](https://cses.fi/problemset/task/2419) | XOR adjacent children from the given bottom row until one apex remains. The separate source illustration matches the sample, with 36 cells across eight centered rows and apex 9. Both views reproduce it as a native editable graph of square cells. |

Both language views credit CSES Problem Set, identify the English
rephrasing and Mongolian translation, and link the official tasks,
[CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/), and
the [official CSES notice](https://cses.fi/problemset/text/2433).
Antti Laaksonen is identified as the listed project contact. This license
covers the bilingual adaptations, retained examples and redrawn
illustration, not the surrounding site code. Both views state the
standard I/O convention and preserve all original sample bytes, including
newlines. The illustration's original PNG is linked from the source
section and pinned by hash, but no raster or external image is embedded
in the statement. All 36 cells remain available to the editable graph
model and the reader's accessible figure description.

Verification:
- Six source samples independently recomputed. 840 seeded comparisons
  distinguish contiguous subarrays, arbitrary subsets, distinct XOR
  values and repeated subset entries. Double-check the figure's manually
  transcribed occupancy, all row contents and their recurrence against
  the sample. Boundary witnesses include 200,000 entries, 200,000
  returned values with huge multiplicity, 2³⁰ distinct subset XORs,
  all 2²⁰ subarray XOR values from allowed inputs, and parity-based and
  stepped-XOR methods for the apex.
- Node and PGlite validate source policy, samples, native Graph Studio
  export/import round-trip of the actual 36-cell figure, and editor saves.
  The fixture installs 091 and reconstructs the installed 069/074/077
  diagram validator with exact fingerprints before 127. Late stale rollback,
  six matching statement/history updates, sentinel/allocator/progress
  preservation, and replay rejection pass.
- Chromium verifies all six routes in Mongolian and English in desktop
  dark and 390 px light (24 combinations), including exact sample
  whitespace, all 36 native square cells and their text, accessible labels,
  proper viewport fit, MathJax, attribution and no page errors or
  horizontal overflow. Only catalog transport is mocked.

Reproduce from the repository root:

    CSES_BATCH48_SOURCE_DIR=/path/to/captured-source python tests/verify-cses-statement-batch48.py
    CSES_BATCH48_PUBLIC_FIXTURE=/path/to/public-before.json node --test --test-concurrency=1 tests/cses-{statements-batch48,batch48-guarded-sql}.test.mjs
    CHROMIUM_PATH=/path/to/chromium python tests/browser/cses-statements-batch48.py

No production write or push was performed.
