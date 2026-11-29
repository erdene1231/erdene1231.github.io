# Erdene Club EGOI 2026 — two native statement proposals

**Scope:** task-859 / 859 / EGOI26_cakes and task-901 / 901 / EGOI26_biscuits. Drafts only; no production reads or writes or source-URL changes. The recorded revision 2 is a historical audit observation, not authorization or a release guard; re-read current rows and require title/source/ref/ID and missing statement before applying any statement-only CAS.

| Task | Official author | Authoritative PDF | PDF SHA-256 | Official CMS runtime |
|---|---|---|---|---|
| Cakes | Hazem Issa | [English statement](https://egoi2026.it/competition/problems/cakes.pdf) | `0c7c4f59c14e8d35a62e84b6f9fe614a5c225e0bb79bb18b874d5f4d60c43b22` | 2 sec, 1024 MiB ([organizer configuration](https://raw.githubusercontent.com/egoi-org/egoi-2026/main/day2/cakes/task.yaml), since these runtime limits are not printed in the PDF) |
| Biscuits | Nemanja Majski | [English statement](https://egoi2026.it/competition/problems/biscuits.pdf) | `7da313761db3ca1734d70857844e2d13297ef59732208b35168949f53af878e5` | 3 sec, 1024 MiB (PDF, confirmed by [organizer configuration](https://raw.githubusercontent.com/egoi-org/egoi-2026/main/day1/biscuits/task.yaml)) |

The [organizer’s official index](https://egoi2026.it/competition/problems/) names each author, links the competition PDFs and points to the official CMS package. The [organizer’s rights notice](https://egoi2026.it/contacts/callforproblems/) authorizes CC BY use after the competition and does not specify a license version. Both bilingual documents credit their authors, link their official statements and license notice, and identify the independent English restatement and Mongolian translation. Public organizer PDFs and HTML, exact-byte SHA-256 hashes, package configuration snapshots, and verification scripts are available in the working folder. No PDF images or explanatory source paragraphs were copied. Cakes replaces the diagrams with their equivalent textual distributions; all three distributions were checked for cake count, inventory and equal tastiness.

## Semantic and format checks

- Both are ordinary standard-input/output tasks (official CMS: standard I/O, not output-only). Biscuits describes a game; the program is **not** an interacting player or a grader callback.
- Cakes: independent queries, same starting inventory, all toppings used, maximum per-type frequency on each cake, shared tastiness, nonempty cakes, $K_j$ up to $10^{18}$ and three official samples. A complete bounded enumeration independently reproduces the official outputs.
- Biscuits: two-player optimal play, no stack-size restriction on $X$, $0\le Y\le$ remaining and $Y\ne X$, the last item can be consumed by Aurora, throwaway stack per game, cumulative point updates, $Q=0$ case, output $Q+1$ integers and five official samples. Independent complete minimax reproduced all published outputs. The PDF, not editorial prose, controls the exact subtasks.
- Read both source PDFs by layout. The generation script takes numeric/text sample pairs directly from the official PDFs in official order. Paired sample blocks are literal and identical in both languages and native copies.
- `verify-native.mjs`: real JS statement and problem validators plus exact migration 038's native statement/problem validation on an isolated in-memory PGlite instance. Valid bodies round-trip unchanged; tampered samples and non-HTTPS permission references fail. No remote execution.
- `verify-browser.py`: native two problem hash routes, both languages, 375px light and 1360px dark, exact input/output text and copy controls, correct credit and permission links, no MathJax errors or horizontal page overflow; no eager catalog statement reads. Synthetic local SDK, no live authentication or publication.
