# IOI 2016: Detecting Molecules
Add Mongolian and English to existing task-115, without changing its metadata, hints, other rows, schema or permissions.

- IOI 2016 organizer archive releases the task under CC BY. The federation's official solutions booklet credits Shi-Chun Tsai. Both language texts credit the author and disclose the adaptation.
- The official English and public judge statement PDFs match byte-for-byte. The Mongolian archive calls the routine solve; both the current official English PDF and the judge's C/C++ headers use find_subset. Use the judge's real name in both languages, including the distinct C result-buffer signature.
- API example 1 returns the official witness [1,3], while the local judge file prints indices [2,1]. Both satisfy the same closed interval. Exhaustive test of all nonempty subsets finds 3, 0 and 4 valid unordered witnesses respectively. Raw judge file formatting is preserved.
- SQL 179 guards the exact existing row and validators, updates only the statement and its provenance, adds one revision/history, and rejects drift and replay. Browser tests cover the reader at both widths in both languages.

Run `node --test tests/ioi16-molecules.test.mjs` and `CHROMIUM_PATH=/path/to/chromium python tests/browser/ioi16-molecules.py`.
