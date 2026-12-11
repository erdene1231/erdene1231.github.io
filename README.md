# think-cp
### Refresh problem link previews

Run `node tools/build-problem-previews.mjs` after adding, renaming, or archiving
catalog problems, then commit the generated `problem/` pages and
`problem-preview-ids.js`. This reads the anonymous public catalog and publishes
only the public title, source, number, and URL, not the statement or any progress.
New problems keep working via their original hash link until previews are rebuilt.
Existing `/#problem/<id>` bookmarks remain valid. Opening a problem with a
published preview leaves its path-based URL in the address bar for sharing.
