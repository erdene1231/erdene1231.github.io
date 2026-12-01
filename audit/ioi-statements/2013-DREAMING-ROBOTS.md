# IOI 2013 Dreaming and Robots — reviewed publication candidate 186

Only existing problem IDs task-704 and task-705 are targets. No new translation, runtime, schema, permission, or unrelated catalog changes. The two supplied payloads are preserved semantically exactly (source file SHA-256 Dreaming `52a2aeabe2527083a179af428d0cd522db7d9d61f8c0c5d4840bc89f8f32b918`, Robots `36f09df0d4d8c83c3dd2af9ad09dfcc2195d50d0007f0d932730630d28ed51b7`).

- [Official IOI 2013 archive](https://ioi.te.lv/locations/ioi13/contest/) identifies both authors and grants CC BY 3.0. Source PDF, Mongolian PDF, judge attachment, and fixture-member digests are recorded in the manifest.
- **Dreaming**, Kazuhiro Hosaka: [judge](https://oj.uz/problem/view/IOI13_dreaming), [English PDF](https://ioi.te.lv/locations/ioi13/contest/day1/dreaming/dreaming.pdf), [archive Mongolian PDF](https://ioi.te.lv/locations/ioi13/contest/day1/dreaming/Dreaming%20mn%20%28MGL%29.pdf). Official PDF and judge PDF SHA-256 are identical. A sample-sized independent exhaustive oracle compiled with the unchanged archived `grader.c` and `dreaming.h` using the archive's compile command `g++ -DEVAL -static -O2 -o dreaming grader.c dreaming.cpp`. Running with `sample.in` copied to `dreaming.in` produced the exact archived `sample.out` bytes `31 38 0a` (18 followed by newline; SHA-256 `7ee29791fc17e986b97128845622b077fb45e349fdb80523fac9dba879b4ad60`). The C++ oracle verified all 5,760 connected three-road completions from 49 intercomponent candidates; 112 achieved the minimum 18. The illustrated three added edges give diameter 18. Both local examples and both native diagrams agree.
- **Robots**, Vytautas Gruslys: [judge](https://oj.uz/problem/view/IOI13_robots), [English PDF](https://ioi.te.lv/locations/ioi13/contest/day2/robots/robots.pdf), [archive Mongolian PDF](https://ioi.te.lv/locations/ioi13/contest/day2/robots/robots%20-%20MNG%20(mn).pdf). Independent exhaustive assignment returns 3 and -1 for the two byte-exact judge examples, and checks every toy in the first schedule exactly once against the corresponding strict robot eligibility. The statement discloses that the supplied sample grader restricts T to 500,000 whereas the official problem allows 1,000,000.

## Fresh read-only baseline

Read-only catalog query at `2026-12-01 07:24:49.065803+00` returned 1,706 problem rows and 77 tutorial rows; the two targeted IDs had two existing history records in aggregate. The tracked read-only client reported missing runtime variables, so the connected Supabase SQL read-only SELECT was used against the exact project in the repository configuration. Baseline row bodies are in `tests/data/ioi13-dreaming-robots-r1.json`; seal, revision and reviewed validator information are in the adjacent audit baseline JSON. Both rows are unarchived, revision 1, and do not yet contain a statement. No production write was issued.

| Problem ID | Revision before | MD5 of JSONB body before | Locally predicted MD5 after (revision 2) |
| --- | ---: | --- | --- |
| task-704 | 1 | afa8017a60c44960fb7beffd9d816a9f | 3a51f77bddb138a143c93f9ba3551233 |
| task-705 | 1 | f09354bdbefca86938c148daba80fa05 | 93720c0c147dc58e80fcb172daa735b5 |

Native statement validator MD5 `0650a087691df8621969af00548a66b9`, learning validator MD5 `9414531ec68e16ce9a7c5b1a97dab2c5`, zero non-internal triggers on the two involved tables. Migration uses the prior guarded compare-and-swap pattern, validates each full new body, preserves all unrelated body fields, increases each revision once and inserts one exact history record with null actor per changed target.

## Local verification

- `node --test tests/grader-api-statements.test.mjs tests/ioi13-dreaming-robots.test.mjs`: 5/5 passed. Exact sample bytes, identical API traces and independent optimization; native SQL validators; late drift on task-705 rolls back the first update and all new history; successful update preserves unrelated catalog and pre-existing history, then replay is rejected.
- `CHROMIUM_PATH=/tmp/chromium python tests/browser/ioi13-dreaming-robots.py`: 8/8 combinations passed (both IDs, both languages, mobile light and desktop dark). Actual native reader, mocked catalog/RPC responses, literal code blocks and diagram counts, no page errors.
- SQL SHA-256: `d291370add5407b34a162026ca84c50d0aadacbbbdab3f598619b934039a3f34`.
- Candidate only; no PR, remote push, merge or production operation was performed.
