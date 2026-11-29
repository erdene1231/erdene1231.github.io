# Graph Studio private library
The Studio and the tutorial editor use the same Supabase session. This change
adds one isolated table and three owner-scoped RPCs. It does not change the
existing catalog, draft records, profile policies or Auth configuration.

Deploy the compatible graph reader/editor before users publish mixed-direction
diagrams. Missing library RPCs are handled as an unavailable account feature;
device-local drafts and JSON remain usable. The SQL migration is not triggered
by a GitHub Pages deploy. Apply `supabase/042-graph-studio-library.sql` through
the authenticated owner migration workflow only, after read-only verification of
the target project, the existing validator, and all four new object names being
absent. Do not replay after success or a timeout; first read back the migration
history and object definitions.

Verify the private table is in `study_private`, has RLS enabled, and has no direct
anonymous/authenticated grants. Verify only authenticated clients can execute the
three public RPCs. Owner identity is derived from the session; no client owner
parameter is accepted. A saved graph is an independent, validated snapshot;
inserting it into an editor draft does not publish the lesson or link a public
reader to private data. Save updates use the loaded revision, so changes made
from another tab are not silently overwritten.

The local SQL test uses the existing real PostgreSQL validator and synthetic
owners. It covers anonymous/session-denied execution, distinct owners, direct
table denial, malformed graphs, all direction values, conflict detection,
owner-specific count cap and no changes to existing tutorial rows.
