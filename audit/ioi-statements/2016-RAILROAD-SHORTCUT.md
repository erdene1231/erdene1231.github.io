# IOI 2016: Roller Coaster Railroad and Shortcut
Two existing problem IDs only. The official English PDFs byte-match the judge copies. Archived Mongolian versions were checked against function signatures, constraints and exact sample fixtures. GPT-6.2 Sol reviewed the bilingual text and independently enumerated the sample optima.

- Roller Coaster Railroad (task-925), Kento Nikaido: input in ZIP has an extra first-line token. Removed only that token so the sample runs with both shipped sample graders and matches the official statement. ZIP and raw member digests remain in provenance.
- Shortcut (task-933), Gleb Evstropov: examples 2–4 use the official English endpoints and length where the archived Mongolian text disagrees. The two editable Graph Studio figures preserve weights, branch topology and the express-line endpoints. The 110 cm example has another optimum in addition to the one shown; no claim of uniqueness.
- The existing v150 reader and grader API already support these document shapes. No runtime, entitlement, schema or unrelated catalog changes.
- Local checks: two focused Node suites verify bilingual matching, all sample optimum values by exact enumeration, 64-bit output cases, scoped SQL with a late-drift rollback, and denial of historical replay. Browser smoke covers both statements in both languages on mobile and desktop.
