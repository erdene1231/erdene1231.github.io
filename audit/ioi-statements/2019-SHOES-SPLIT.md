# IOI 2019: Arranging Shoes and Split the Attractions

Add both languages to existing tasks 712 and 928, with no new catalog entries or unrelated changes. The IOI 2019 competition archive states CC BY and credits Danylo Mysak (Shoes), Alireza Farhadi and Saeed Seddighin (Split). Both adaptations identify the authors, license, and changes. The English originals match their corresponding judge PDFs byte-for-byte. Exact organizer PDFs, judge public fixture member hashes and grader headers are in the JSON manifest.

- Shoes keeps the signed 64-bit return and positional left/right pairs. Breadth-first exploration of adjacent swaps proves example optima 4 and 1.
- Split accepts any size-correct partition with at least two internally connected groups. The first witness is one of 138 valid labeled partitions. The second graph is a star with no valid partition. The reader includes editable diagrams of both official graphs and the exact local input/output files.
- SQL 177 is a one-time scoped owner maintenance batch. It compares whole body and revision, checks both validators, preserves other fields, and inserts one history entry per target. The local SQL test rejects a drift in the second row, verifies atomic rollback, and rejects replay.

Run `node --test tests/ioi19-wave.test.mjs` and `CHROMIUM_PATH=/path/to/chromium python tests/browser/ioi19-wave.py`.
