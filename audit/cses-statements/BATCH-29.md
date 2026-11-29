# Bilingual CSES statement batch 29

At 15:17:41 UTC on 2026-11-29, the anonymous catalog showed 1064 active
problems and 252 native statements. The six target rows were active at
revision 1, without either statement field. The
[101 candidate](../../supabase/101-cses-bilingual-statements-batch29.sql)
pins their identifiers, numbers, revisions, exact PostgreSQL body hashes
and the native validator definitions installed by 091. It adds only the
statement and provenance and records one corresponding history edit per row.
Existing problem metadata, visibility, numbering, progress and access remain
unchanged.

| Catalog | Official task | Reviewed statement semantics and sample |
| --- | --- | --- |
| 439 | [Counting Divisors](https://cses.fi/problemset/task/1713) | Count positive divisors for each integer separately, including 1 and the input value. Count the square root of a perfect square only once. Sample: 5, 2, 6. |
| 440 | [Common Divisors](https://cses.fi/problemset/task/1081) | Choose two different positions rather than two different values. Output only the largest attainable GCD, not an index or pair. Sample: 7. |
| 441 | [Sum of Divisors](https://cses.fi/problemset/task/1082) | Sum the divisor sums of **all** integers from 1 through n, inclusive, then reduce modulo 10⁹+7. The mathematical example defines σ; the sample is 21. |
| 442 | [Divisor Analysis](https://cses.fi/problemset/task/2182) | The input gives distinct prime bases and their powers. Output divisor count, sum and product in that order, reducing each independently. The example factors represent 12 and produce 6, 28, 1728. |
| 443 | [Prime Multiples](https://cses.fi/problemset/task/2185) | The interval ends at n inclusively. Each integer divisible by at least one of the distinct supplied primes counts once, including multi-prime overlaps. Sample: 12; the complete original example set is retained. |
| 444 | [Counting Coprime Pairs](https://cses.fi/problemset/task/2417) | Count unordered index pairs whose values have GCD 1. Duplicated entries remain distinct positions, including pairs of ones. Sample: 19. |

Both languages credit CSES Problem Set and link the original tasks,
[CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/), and
the [official CSES notice](https://cses.fi/problemset/text/2433). Antti
Laaksonen is identified as the listed project contact. The license covers
the English rephrasing and Mongolian translation with their unchanged
examples, not Erdene Club code or surrounding content. Both language
versions specify standard input and output. All original sample characters,
including ending newlines, are preserved. Provenance pins official task and
license notice hashes.

Verification:
- All six sample answers checked independently. 840 differential cases
  compare brute enumeration with divisor factorization, exact and grouped
  divisor sums, two independent divisor-product formulas, inclusion/exclusion
  with a capped LCM, and indexed-pair counting. Boundary cases cover perfect
  squares, duplicate values, length and value bounds, 10¹² and 10¹⁸ inputs,
  count residues modulo 10⁹+7 versus product exponents modulo 10⁹+6, odd
  and even divisor counts, multiple intersections at and above n, k=20,
  and 4,999,950,000 coprime pairs.
- Native statement policy, math and editor save; exact local PGlite installs
  091 before 101. A stale last row rolls all earlier writes back; successful
  application touches only the six expected rows/history edits; unrelated
  state, allocator and progress stay unchanged. Replay is rejected.
- Chromium covers six existing routes in Mongolian and English at desktop
  dark and 390 px light (24 combinations), checking exact samples, native
  MathJax including inline examples and the Prime Multiples note, standard I/O, attribution
  links, no page errors and no horizontal page overflow. Only catalog
  transport is mocked; all rendering is native.

Reproduce from the repository root:

    CSES_BATCH29_SOURCE_DIR=/path/to/captured-source python tests/verify-cses-statement-batch29.py
    CSES_BATCH29_PUBLIC_FIXTURE=/path/to/public-before.json node --test --test-concurrency=1 tests/cses-{statements-batch29,batch29-guarded-sql}.test.mjs
    CHROMIUM_PATH=/path/to/chromium python tests/browser/cses-statements-batch29.py

No production write or push was performed.
