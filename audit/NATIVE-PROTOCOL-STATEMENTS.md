# Read-only native problem protocol examples

For an **Interactive** problem or one explicitly tagged `interactive` or `communication`, the existing statement editor can opt into the fifth section's interactive protocol example format. Keep the native bilingual task, grader/program protocol, limits, scoring and source/rights sections. The reader does not run a judge. Link an external judge only if verified, otherwise link the official source and any official local testing tool.

Each native **Text** code block in the fifth section is a complete transcript. Copy actual protocol lines exactly, in the observed order, preceded by their role:

```text
[grader] 5
[program] ? 0 2 4
[grader] 3
```

Use `[grader phase=1]` and `[program phase=1]` for phases, or `[grader instance=0]` and `[program instance=0]` for multiple instances. Keep both speakers in each labeled scope, with phases in their recorded order. A speaker-only line records an empty message. Use the exact same transcript blocks, order and text in both languages. Translate explanations, not protocol tokens. Do not promote a testing tool input that exposes hidden state into a submission sample. Preserve an official sample's test eligibility caveat.

Absent `exampleMode` continues to mean standard I/O pairs, with the former exact review policy intact. Explicit mode `protocol-v1` does not change grading, testdata, credentials or policies. No problem bodies ship with the platform code or validator migration.

## Release sequence

1. Finish or refresh any pending content migration that pins the pre-091 validator hashes. Apply 091 only via the catalog owner and verify function definition hashes, owners, privileges and read-only positive/negative conditions.
2. Verify new Pages HTML and all five suite asset URLs `?v=133` before enabling any protocol documents. Confirm new navigation from a fresh normal browser session. The anonymous catalog must remain metadata-only, and the reader should fetch only the opened statement as before.
3. Publish only separately reviewed and guarded content. An already-open v132 session or page cached on old HTML still rejects a protocol statement until a full reload; the outer source hyperlink remains usable. Do not claim instantaneous cache adoption or weaken the old pair validator to accommodate it. Verify both fresh and warmed/reloaded sessions before data release. No service worker participates in this graph.
