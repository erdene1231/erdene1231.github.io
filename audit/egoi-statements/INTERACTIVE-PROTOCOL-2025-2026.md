# EGOI native interactive protocol statements

Content-only release. No judge integration, auth, or catalog metadata changes. Platform reader tests use exact protocol support commit `75ae3d3660e270ff8dbcab52b6325c87af216b46`. Publish only after production 091 hash checks and Pages v133 module closure are verified; old fully loaded v132 tabs need a refresh. SQL SHA-256 `7a94b18f03b86e60e72976fcd9cfd5a2c448fdea4d5a022c6c0a76c8d74b2f3e`.

| ID | Revision guard | Actual source transcript(s) | Literal messages | Exact links |
| --- | --- | --- | --- | --- |
| task-730 Dark Ride | 2 → 3 | 3, official PDF pp.4–5 | 18 | Source, pinned package/tool, available oj.uz |
| task-736 Laser Strike | 3 → 4 | 1 with phases 1 and 2, p.6 | 28 | Source, pinned package/tool, available oj.uz |
| task-902 Census | 2 → 3 | 2 with instances 0…4 and 0…1, p.3 | 41 | Official source, statistics / translations (explicitly not a judge), pinned local tool. No public submission link verified. |
| task-904 Seating Plan | 2 → 3 | 1, p.3 | 9 | Source, pinned package/tool, available oj.uz |

`transcripts.json` preserves exact numeric/command text, actor, phase or instance, and source row order. The native examples prefix visible actor/scope for legibility, never treating streams or separate phases as batch I/O. Simultaneous Census same-row events are displayed left to right without changing scheduling or read-before-write rule. The documents preserve Laser Strike $N=7$ explanatory/nonjudgeable caveat and Seating Plan $N=5$ example-only caveat, and distinguish local tester private parameters from the actual protocol.

The two 2025 PDFs match byte for byte between the host site and pinned organizer package `e3bb2be66c3a837c57c7f8eac3b5173f40129e13`; exact YAML says `cc by-sa`, mapped to 4.0-or-later by Kattis legacy package spec, applied here as CC BY-SA 4.0. Both exact 2026 English PDFs match the pinned CMS package `08eedd32c99edf2223ea3987744898f7b774cb47`; official host CC BY notice applies, with no version or ShareAlike invented. Four task author credits, license/source links and adaptation notes are visible in both locales. Diagrams serve as source checks but are not imported.

Validation:
- `verify_transcripts.py` uses independent PDF word geometry to extract both actor columns / nested instance columns and compares all seven transcripts and 96 messages byte for byte with both candidate locales. Also replays Dark Ride light transitions, Laser Strike leaf removals and the carried message, Census simultaneous read-before-write/stop scheduling (4 and 5 days), and all candidate Seating Plan permutations consistent with the three printed replies.
- `verify_browser.py`: 32 actual reader route/locale/size/light-dark scenarios on v133 with only the anonymous backend fixture substituted; verifies literal code, MathJax block math, safe/relevant links, zero horizontal page overflow and no judge/submission controls or admin writes.
- `verify_sql_fixture.mjs`: applies exact 091 validators and unchanged exact 094 to PGlite with all four restored public baselines reproducing exact supplied production body hashes. Only statement and provenance change, CAS works, revision increments/history exact, last-row tamper fails atomically and replay rejects. Pure JS native model, math prose and SQL validate each; largest new serialized PostgreSQL body is 18,457 bytes versus 65,536 cap. Anonymous list exposes only original metadata plus hasStatement, not the body/provenance/mode.
