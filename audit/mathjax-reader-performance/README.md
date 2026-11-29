# Native reader performance and correctness

Chromium 158, local HTTP, desktop engine emulating a 393px viewport. Both
checkouts use the real native UI, bundled lessons, bundled MathJax 3.2.2 and
original vendored components. No external traffic, live accounts or database
changes. The comparison is against 79c73b4 (#270).

| Native scenario | Before | After |
|---|---|---|
| Problem bank, default SVG: hidden tutorial cards / unsolicited math requests | 56 / 9 (3,058,080 source bytes) | 0 / 0 |
| Same, saved CHTML output | 56 / 11 (3,384,767 source bytes) | 0 / 0 |
| Detached MathItems retained after binary search → DP → binary search | 288 (both renderers) | 0; the article still has 155 → 133 → 155 formulas |
| Long inline CHTML equation in a 275px column | Output overflows by 1,238px without local scrollbar | Scrolls inside its own box, short expression unaltered |
| Reviewed bilingual problem statement + editorial opened with an earlier tutorial's MathJax request held | 0 / 0 sections readable before release | 6 / 7 sections readable before release |
| Geometry shoelace and trapezoid subscript separations | SVG ≈2.67px, CHTML 0px | Same, neither pair overlaps |

The test intercepts the config only to select the bundled offline dataset, and
one native problem route uses the checked-in, reviewed Typical 90 A document.
In the blocked-request test, switching the statement to English before release
preserves the selected language and the editorial's Mongolian fallback. A real
503 on the safe component leaves raw text readable; the native Retry button
restores all 155 expressions. The directory includes the actual JSON output.
No production timing or mobile-network speedup is implied; source bytes are
uncompressed file sizes, not wire-transfer sizes.

Run from the repo, adding `CHROMIUM_EXECUTABLE=/path/to/chromium` if needed:

```sh
python3 tests/browser/mathjax-reader-performance.py --baseline --root /path/to/79c73b4
python3 tests/browser/mathjax-reader-performance.py
node --test tests/mathjax-loader.test.mjs tests/mathjax-vendor.test.mjs tests/mathjax-module-instance.test.mjs
```
