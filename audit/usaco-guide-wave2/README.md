# USACO Guide practice expansion, November 30, 2026

This second batch links 312 distinct Codeforces tasks found in the first-party
[USACO Guide module data](https://github.com/cpinitiative/usaco-guide/tree/c8e1d834d2aed8da882c87f5e60e6207c583e6a5/content).
Pinned Guide problem URLs were joined by contest ID and problem index against the
[official Codeforces API](https://codeforces.com/apiHelp/methods#problemset.problems).
Official title, problem index, tags and rating come from that API. The five
reviewed manifests preserve provenance links to 91 Guide modules. They do not
copy statements, examples, editorials, images, solutions or tests. No third-party
content license for such material is inferred.

The preflight compares canonical IDs and URL aliases against all existing
catalog rows, including archived rows. Potential same-title Codeforces aliases
are skipped rather than creating a duplicate. Every new task has the
`usaco guide` tag, so it is discoverable independently of its source or topic.
This is not a complete mirror of the Guide: non-Codeforces links were not part
of this batch. The first batch of 62 official USACO contest links remains intact.

`173a`–`173e` are disjoint per-task one-time operations (64/64/64/64/56).
Each checks the exact manifest seal and current validator, validates all rows
before allocating IDs, and verifies its paired history plus preservation of all
existing rows and history. Do not retry a timed-out write until read-only
verification has resolved whether it committed. No changes to existing tasks,
statements, recommendations, permissions or database schema are part of this
operation. Statements and their translations are tracked separately.
