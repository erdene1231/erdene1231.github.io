# think-cp
### Refresh problem link previews

Run `node tools/build-problem-previews.mjs` after adding, renaming, or archiving
catalog problems, then commit the generated `problem/` pages and
`problem-preview-ids.js`. This reads the anonymous public catalog and publishes
only the public title, source, number, and URL, not the statement or any progress.
New problems keep working via their original hash link until previews are rebuilt.
Existing `/#problem/<id>` bookmarks remain valid. Opening a problem with a
published preview leaves its path-based URL in the address bar for sharing.

### Group practice sets

Open a group and choose **Practice sets**. Group admins can create a dated set
(defaulting to today's Ulaanbaatar date), pick and reorder catalog problems, and
set the maximum for each problem (100 by default). **Shuffle** changes only the
order of the filtered candidates, not the selected problems.

Members record their own points; a group admin can record for members of that group.
**Solved** records the configured maximum. The personal catalog keeps the same raw score and maximum (e.g. 250/250), and derives completion from that maximum. Across different sets, a higher completion ratio wins; equal completion keeps the higher raw score. Scores are manual, not CMS imports.
Standings use the raw sum of available problem scores, share ranks for ties, and
distinguish missing scores, zero, partial, and full points. The standings are not
shown to nonmembers of public groups. Full group scores appear automatically in
that group's reports on the day they were recorded. Personal site solves prefill
the owner's report draft for the selected day and are shared only when they save.

Install migrations 189–193 before publishing the corresponding frontend.
The migration installs isolated tables and changes no existing group or catalog
data. Tests: `node --test tests/group-practice.test.mjs tests/report-activity.test.mjs`
and `python tests/browser/group-practice.py` with Playwright Chromium.
