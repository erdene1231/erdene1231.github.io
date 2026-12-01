# IOI 2019 Vision Program and IOI 2023 Longest Trip — publication candidate

Prepared from the two existing reviewed bilingual payloads; no translation restarted, no change to metadata, hints, schema, access, or other problem IDs. Nothing was published, pushed, or merged by this task.

## Source and semantic review

- [IOI 2019 competition archive](https://ioi.te.lv/locations/ioi19/contest/): CC BY, author Danylo Mysak. The official English PDF matches the current public judge statement byte for byte; the archive Mongolian PDF, judge ZIP, and fixture/header members match the recorded SHA-256 hashes. The archived Mongolian final call typo is corrected to `add_or`.
- [IOI 2023 competition archive](https://ioi.te.lv/locations/ioi23/contest/): CC BY, author Hazem Issa. The English archive and public judge statement PDFs are byte-identical; Mongolian PDF, grader ZIP, and fixture/header hashes are checked.
- Vision: clarify that the local grader prints binary results only for valid coordinate pairs of distinct black pixels; out-of-range/coincident coordinates print -1 on stdout and in log.txt, then processing continues. The final -1 field remains the end-of-input sentinel.
- Longest Trip: replace the unnatural Mongolian wording for a non-adaptive grader with the explicit invariant that the road network is fixed regardless of the queries. No change to the statement's meaning or query trace.

## Read-only baseline and guarded publication candidate

At review on 2026-12-01, remote main was 1d1662fcc429faed1e2b72e3008743ebe4011b1a (#435). The actual public catalog returned 1,706 non-archived rows and 528 with native statements. Both target rows were active, revision 1, and had no statement/provenance. Baseline bodies and PostgreSQL JSONB text seals are recorded in the local tests/data file:

| ID | Before revision | Before seal | Predicted revision | Predicted after seal |
|---|---:|---|---:|---|
| task-843 | 1 | 39fa676a640b63cf49628b394ec3115e | 2 | c6bf25ca86282fea46c5163fb6b87c49 |
| task-934 | 1 | 0e85370a4564d4990f06d7682b0ea501 | 2 | 31b91b03f17514f660b249658cc8a3c7 |

`supabase/183-ioi-vision-longesttrip-statements.sql` is local and unexecuted in production. It uses the exact predecessor validator fingerprint guard from #435, locks both catalog/history tables within one transaction, rejects stale revision/body/URL/archived/statement state, and inserts one history row per target. The local test proves an artificial late conflict rolls back both updates, replay is rejected, metadata and unrelated rows are unchanged, and the published native diagram validator accepts both languages. Privileged production validation was unavailable in this task because the tracked Supabase client reported missing runtime variables; the publication guard must be rechecked immediately before execution. The coordinator owns release order and any necessary migration number adjustment.

## Reproduction

- `node --test tests/ioi19-vision-ioi23-longesttrip.test.mjs` — 3/3 passed; exact native documents, current validator functions, isolated two-row transaction and replay rejection.
- `python tests/verify-ioi19-vision-ioi23-longesttrip.py /workspace/shared/ioi-future` — archive/judge/member hashes, independent Vision Manhattan distances for all 15 pixel pairs, real grader fixture output, invalid coordinate continuation and log shape; Longest Trip exact four-query trace, graph edges, density checks, independent optimal lengths 5, 2, 256, and actual C++ grader byte-for-byte output for both fixtures. The fixture replay is not a general solution.
- `CHROMIUM_PATH=/tmp/chromium python tests/browser/ioi19-vision-ioi23-longesttrip.py` — 8/8 cases on the actual current app reader route (390px/light and 1240px/dark, English and Mongolian each); synthetic local catalog/RPC, actual renderer and diagrams, code panels, MathJax, and attribution. The environment's /usr/bin/chromium points to a missing binary; the existing /tmp/chromium executable succeeds. No browser production mutation.

Expected catalog after coordinator publication, absent other releases: 1,706 total / 530 bilingual native statements. Do not treat that projection as production state.
