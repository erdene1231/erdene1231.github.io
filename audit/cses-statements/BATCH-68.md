# Bilingual CSES statement batch 68

The anonymous catalog at 2026-11-29 17:19:38 UTC contained 1,064 active
problems and 497 native statement flags. The four scoped rows already
existed at revision 1 and had neither native field.
[SQL 155](../../supabase/155-cses-bilingual-statements-batch68.sql)
requires their exact CSES source IDs, catalog numbers, revisions and
PostgreSQL body fingerprints. It also pins the installed 091 statement
validators and 077 graph validator. The candidate changes only the native
statement and provenance, with one edit history entry per target; it
preserves metadata, visibility, sequence, progress and unrelated rows.

| Catalog | Official CSES task | Verified distinction |
| --- | --- | --- |
| 673 | [Stick Divisions](https://cses.fi/problemset/task/1161) | A split costs the unsplit piece's length. Minimize total split cost to get the given lengths; preserve the two-split sample explanation. |
| 674 | [Stick Difference](https://cses.fi/problemset/task/3401) | Positive integer pieces, exactly k cuts for each independent answer, not at most k or one shared sequence of optimal cuts. The minimum can increase, as in the official sample. |
| 675 | [Coding Company](https://cses.fi/problemset/task/1665) | Partition individual coders into teams, with each team penalized by its range. Count partitions with total penalty no greater than x, modulo 10⁹+7. |
| 676 | [Two Stacks Sorting](https://cses.fi/problemset/task/2402) | Push the first unread value onto either stack; pop only either top and append it to output. Return valid stack assignments or IMPOSSIBLE. Preserve the source's output description without adding an indexing convention it does not state. |

Both language views credit CSES Problem Set, link the exact original,
describe the English restatement and Mongolian translation, and link
the [CC BY-NC-SA 4.0 deed](https://creativecommons.org/licenses/by-nc-sa/4.0/)
and [official CSES notice](https://cses.fi/problemset/text/2433).
Antti Laaksonen is named only as the listed project contact. The
license applies to the adapted statements and unchanged examples, not
the surrounding site or code. These four source pages have no figures.

Verification:

- Four literal official sample pairs, source-binary fingerprints, bounds,
  time and memory check against the originals. Recompute the split
  and cut optima, count the coding sample's distinct partitions, and
  replay each supplied stack assignment in input sequence order.
- 600 seeded comparisons cover exhaustive split trees versus reverse
  merges, literal cut transitions versus interval feasibility, direct
  team partitions versus open-team counting, and exhaustive stack
  push/pop moves versus conflict graph coloring and replay.
- Boundary witnesses exercise 200,000 pieces and stack positions, a
  length of 10⁹, a 100,000-stick case with 200,000 cuts, and 100 coders
  at both skill extremes with penalty limits 0 and 5000. A separate
  stack example is provably impossible.
- Four native and local PostgreSQL tests pass with zero skips. Exact real
  public starting body hashes match; old validator combinations and a
  stale final target roll back. The successful transaction changes only
  the four rows and adds exactly four matching audit entries. Replay is
  rejected without mutation.
- Real Chromium exercises four native routes in Mongolian and English,
  desktop dark and 375 px light (16 combinations), preserving exact code
  bytes with expected MathJax formulas, credits and rights navigation.
  No horizontal overflow or page errors; only catalog/auth are stubbed.

    CSES_BATCH68_SOURCE_DIR=/path/to/source-68 python tests/verify-cses-statement-batch68.py
    CSES_BATCH68_PUBLIC_FIXTURE=/path/to/public-before.json node --test --test-concurrency=1 tests/cses-{statements-batch68,batch68-guarded-sql}.test.mjs
    CHROMIUM_PATH=/path/to/chromium python tests/browser/cses-statements-batch68.py

No production write or push was performed.
