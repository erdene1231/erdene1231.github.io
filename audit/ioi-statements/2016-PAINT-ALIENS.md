# IOI 2016: Paint By Numbers and Aliens
Two existing problem IDs only. GPT-6.2 Sol authored both bilingual native statements from the official CC BY archive and cross-checked the actual C/C++ grader headers and public fixtures. Each official English PDF is byte-identical to the corresponding judge copy. No runtime, schema, privilege, or unrelated catalog changes.

- Paint By Numbers (task-848), Michal Forišek: the result uses a caller-provided buffer in C. Distinguish the unspecified input character from the indeterminate output character. All four fixture outputs were proven by enumerating every consistent coloring.
- Aliens (task-708), Chethiya Abeysinghe: independent exhaustive checks reproduce both sample optima, 25 and 16. The first diagram distinguishes 41 unique cells in the overlapping construction from 25 in the optimum. Both figures are editable native graphs with table objects.

Local validation includes exact fixture bytes, bilingual reader on desktop and mobile, the production-equivalent native shape validator, and two-row compare-and-swap tests with atomic rollback and replay rejection.
