# EGOI 2026 bilingual statement pilot

This batch adds two-language statements to four **existing** active problem records: Ferris Wheel (857), Watering Plants (858), Cakes (859), and Biscuits (901). The exact reviewed statement/provenance payloads are embedded in the guarded data-only migration 047. It adds no problem, and changes no link, rating, hint, editorial, access or learner data.

## Authoritative material and attribution

- [EGOI 2026 official problem index](https://egoi2026.it/competition/problems/) gives the authors and exact English competition statements and links the organizer's judge packages.
- [EGOI 2026 official licensing notice](https://egoi2026.it/contacts/callforproblems/) identifies accepted competition tasks as CC BY; it does not specify a license version. Each native document credits its official author and links both the source PDF and license notice, and identifies itself as an adapted English/Mongolian edition rather than an official translation.
- Only the organizers' exact published task was used for each content/software interface. Existing Erdene Club source/submission links are untouched.

## Validation

- All 17 source sample pairs are literal in the two language variants. Ferris Wheel uses the printed output samples in both languages; different accepted constructive outputs in the judge package were independently checked and are not rewritten into the text.
- Native JavaScript and the deployed SQL statement/problem validators passed on each exact document, and independent bounded models checked official samples. See the retained review receipts.
- Local tests protect the exact four IDs, native readiness, matching samples, and narrow change/history behavior.
- The publication guard will abort on any different target ID, reference, title, revision, body hash or an already-present statement. **Do not replay migration 047 after a successful commit.** Live publication and final anonymous readback are separate from this preflight receipt.

## Second publication candidate

Ovenmasters (900) and Fox Families (903), both by Tomohisa Hachiya and Yuki Tanaka, use the same organizer CC BY basis and the exact official PDFs. An independent review checked all nine printed sample pairs, confirmed the two official language PDFs and judge samples agree, and verified Ovenmasters' checker partial-credit conditions. See the exact review receipt in this folder. The new bounded migration 048 combines these two with the separately licensed noncommercial CSES pilot; each task keeps its own explicit license and credit. Census and Seating Plan remain unpublished; their judge dialogues cannot be presented as fictitious standard-I/O samples.
