# CSES Problem Set: bilingual statement batch 10

This content-only batch prepares native Mongolian/English statements for six existing active rows. IDs, numbers, links, hints, other metadata, and progress are unchanged.

| Erdene Club ID | Catalog number | Original CSES task |
| --- | ---: | --- |
| `cses-2162` | 325 | [Josephus Problem I](https://cses.fi/problemset/task/2162) |
| `cses-2163` | 326 | [Josephus Problem II](https://cses.fi/problemset/task/2163) |
| `cses-2168` | 327 | [Nested Ranges Check](https://cses.fi/problemset/task/2168) |
| `cses-2169` | 328 | [Nested Ranges Count](https://cses.fi/problemset/task/2169) |
| `cses-1164` | 329 | [Room Allocation](https://cses.fi/problemset/task/1164) |
| `cses-1630` | 330 | [Tasks and Deadlines](https://cses.fi/problemset/task/1630) |

The source is the **CSES Problem Set**. The task pages name no individual authors. The [CSES introduction](https://cses.fi/problemset/text/2433) lists Antti Laaksonen as the project contact and states the collection license. Erdene Club independently rephrased the English and translated into Mongolian, retaining exact official examples. Both versions visibly credit the source and link [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/) for these bilingual statements and corresponding examples. The owner approved noncommercial use. The license does not apply to unrelated content or application code and the changes do not imply endorsement.

[statement-patches-10.json](statement-patches-10.json) contains the captured source HTML and license-notice SHA-256 references. The 13:29:46 UTC anonymous snapshot on 2026-11-29 confirmed the six active targets lacked a statement/provenance at revisions 1, 1, 1, 1, 2 and 1, with 129 native flags among 1064 public rows. The [067 content-only candidate](../../supabase/067-cses-bilingual-statements-batch10.sql) guards the six exact JSONB hashes, revisions, identities and validator fingerprints. It only adds native statement/provenance, increments each revision and adds exactly six audit entries. It has no schema effects and refuses replay.

## Verification

```sh
python tests/verify-cses-statement-batch10.py
node --test tests/cses-statements-batch10.test.mjs tests/cses-batch10-guarded-sql.test.mjs
CHROMIUM_PATH=/path/to/chromium python tests/browser/cses-statements-batch10.py
```

The exact transaction test also takes `CSES_BATCH10_PUBLIC_FIXTURE` pointing to the captured original public rows. The independent sample checks cover Josephus counting at zero and large offsets, both directions of closed-interval containment with shared endpoints, Room Allocation's strict between-stay inequality and an independently optimal witness, and task reward maximization including negative large totals. The exact local transaction check verifies each original fingerprint, atomic rollback from a stale final target, successful six-row edit, unchanged unrelated data and replay denial. Chromium uses bundled MathJax and simulated Supabase to load both languages for all six existing routes at desktop and phone sizes. No production write, push or replay occurred during preparation.
