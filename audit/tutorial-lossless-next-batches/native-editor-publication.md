# Publishing changes to a converted native table

**The current editor can save a changed native cell to a private draft, but cannot publish it under the original reviewed table mapping.** This also affects a single-cell edit that the current semantic table renderer can represent losslessly. Expanding conversions would extend this authoring limitation to more published tables.

## Local verification

The test used independent disposable databases and Chromium contexts at 1280 px and 390 px, mounted the current Tutorial Editor in its dedicated page, and used the real Supabase JS SDK against a loopback RPC bridge. Only the synthetic fixture's ID and actor could reach its private save and publish endpoints. Its initial migration converted exactly two positions, one table in each edition.

| Operation | Observed in both runs |
| --- | --- |
| Convert two reviewed positions | Public revision advanced from 7 to 8. Two mappings and one history row existed. |
| Change the summary and use temporary Save | `admin_save_tutorial_draft` succeeded. Catalog, history and both mappings still matched their pre-save values. |
| Publish the summary | `admin_publish_tutorial_draft` succeeded at revision 9 and added one history row. The two native blocks and mappings matched their originals. Both public reader modes returned their expected complete bodies. |
| Edit B2 in embedded Graph Studio, apply and save | The native table stored the new cell and its dollar-delimited formula. Compact projection exactly reconstructed the ordinary table with that same one-cell edit. The authenticated private save succeeded. |
| Publish the edited cell | Publication captured and flushed the draft, then `admin_publish_tutorial_draft` returned SQLSTATE `22023`, `PUBLIC_READER_COMPATIBILITY_REQUIRED`. The editor displayed the rejection. Public revision remained 9 with two history rows. Catalog, history, both mappings and both public representations matched the state after the prose publication. |
| Reopen from fresh browser storage | `admin_tutorial_document` recovered the private body at base revision 9 and draft revision 5, the exact counters sent to the rejected publish RPC. Reopening the table in Studio showed the edited B2 cell. |

The projection at publication uses an existing reviewed mapping only for the exact canonical block at its reviewed path. A changed cell no longer matches that block. The renderer's ability to reconstruct an ordinary table does not establish a reviewed replacement mapping.

## Future workflow for review

Give the author a way to submit the saved draft and its proposed legacy table for explicit review. Compare the old and proposed canonical blocks, their legacy counterparts, both editions, cell contents, styles, and the unaffected lesson context. Check the ordinary and native reader views and Studio reopen behavior for the proposed change.

Applying an approved update would require a new, separately reviewed transaction. Under the publication locks, verify the exact current publication, approved draft revision/body and existing mappings. Replace only the approved mappings and publish the approved draft atomically, with the prior mappings and publication available for a guarded inverse. A stale revision, incompatible projection, or missing approval should leave the draft recoverable and the existing publication intact. The current guard remains in place.

Run the local verification from the repository root with the test SDK and Chromium installed.

```sh
CHROMIUM_PATH=/tmp/chromium python -u tests/browser/tutorial-lossless-native-admin.py
```

[Body-free run evidence](synthetic-native-admin.json) · [Browser regression](../../tests/browser/tutorial-lossless-native-admin.py)
