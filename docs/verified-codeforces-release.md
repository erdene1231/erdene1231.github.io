# Verified Codeforces solve totals

Visitors' Profiles previously read native progress only. The separate ranking opt-in did
not change the profile, and legacy Codeforces snapshots are browser-writable: an
ownership proof alone does not authenticate claimed verdicts. Migration 217 adds a
trusted, private snapshot and makes ordinary solved projections count its matches.
No rows are inserted into native progress, no date is derived from an import, and
group standings/reports are untouched. Legacy AtCoder behavior is unchanged.

## Rollout
1. Audit the deployed definitions/ACLs against 003, 004, 018, 204, 205, 207 and 209.
   Confirm that the two profile RPCs and relevant views keep their existing visibility
   scope. Review migration 217 on staging/PGlite before applying it to production.
   Do not replay earlier SQL or migrate the browser-writable snapshots.
2. Apply **217 only** and deploy the existing **verify-judge-account** Edge Function
   with the new codeforces-sync.mjs module. Roll out the frontend after both pieces
   are ready. The server checks the authenticated session and uses only the
   proof-linked handle; public RPCs expose normal problem IDs/statuses (and existing
   native activity dates), never Codeforces handles, submission keys, receipts or
   emails. No new permission was granted to client roles.
3. Existing imports are verified automatically the first time their owner loads a
   new signed-in page, then refreshed at most once per 24 hours automatically.
   Explicit Sync remains available. Failed/incomplete fetches preserve the last
   verified result; two-minute per-owner lease prevents rapid retries. Codeforces
   paging pauses between requests and never publishes an incomplete result.
   Large histories above the bounded 40,000-row run or sustained judge throttling
   need a separately tested resume/backfill workflow.
4. To make a specifically authorized existing owner's data visible without a
   visit, run **only for that owner**:
   `node tools/backfill-verified-codeforces.mjs <authorized-user-uuid>` from a
   trusted runner with the already-provisioned SUPABASE_URL and
   SUPABASE_SERVICE_ROLE_KEY in its environment. Verify target identity privately
   before use. The script acquires the same lease and looks up the proof itself,
   re-fetches Codeforces independently of old snapshots, and publishes the result
   through the transactional RPC only after all pages are verified. There is no
   bulk endpoint. Logs only the outcome and matched count. It does not insert dated
   progress, and a fresh result is a no-op. Do not copy secrets into CLI arguments,
   files or chat. If a service credential cannot be safely supplied, wait for the
   owner to visit rather than promoting cached metadata.
5. Verify the requester's own vs anonymous and second-user profile totals and
   leaderboard. Compare date/streak totals before and after. Because an old owner
   count can include local-only, unavailable or unverified progress, do not promise
   that the previous owner UI's number is the authoritative public total.

Rollback: restore the pre-change definitions of the three public RPCs, leaderboard,
preferences and community_summary from 003/004/018/207 (do not replay the whole
migration files); revert the frontend and Edge Function if required. Leave verified
snapshots private until reviewed rather than dropping rows during an incident.
