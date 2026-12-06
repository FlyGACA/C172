# Arabic review sheet

The Arabic in the parts catalogue is a draft until a native reader who knows aviation has reviewed it. This makes the sheet to give them.

```bash
node 09_book_figures/review/arabic_review.mjs arabic-review.csv     # one row for each English/Arabic pair a reader sees
```

Open the CSV in Excel or Google Sheets (it is UTF-8 with a mark, so the Arabic shows). Columns: where the text is, the part id (for part
names), the English, the Arabic draft, **Arabic (reviewer)** and **Comment** for the reviewer. Rows the owner has fixed (the approved
independence notice and the brand names) say so in the Comment column; they are not for rewording.

The sheet is read from the same files the page is built from (`parts/parts.json`, `parts/index.html` and the strings in the scripts),
so it cannot drift, and `tests/arabic-review.test.mjs` fails if an Arabic string is left off it or the page shows English with no
Arabic beside it. It is made on demand and is not kept in the repository, which would only go stale.

## When the sheet comes back

```bash
node 09_book_figures/review/arabic_review_check.mjs returned.csv                     # the report
node 09_book_figures/review/arabic_review_check.mjs returned.csv corrections.csv     # and the corrections alone, with their status
```

The page may have changed while the sheet was away, so `arabic_review_check.mjs` compares each row with the page as it is now and sorts the
reviewer's corrections: **safe to apply** (the Arabic draft is still the one they reviewed), **stale** (the draft or the English has changed
since: look again), **owner-fixed wording** (the independence notice and brand names: the owner decides) and rows that are **gone** or **new**.
It changes nothing, and exits with status 1 when anything needs a person to look.

Corrections go back into the source by hand, never into the sheet: part and system names that come from the Phase 8 viewer belong in
`08_realistic_digital_twin/js/i18n.js`, the rest in the file the "Where" column names. Then make the sheet again and check the rows.
Nothing here changes the Arabic or decides which wording is right.

---

🇸🇦 صنع في المملكة العربية السعودية

Arabic review sheets for every plate, so the Arabic edition is checked as carefully as the English one, the equal footing Vision 2030 gives our language.

أوراق مراجعة عربية لكل لوحة، لتُراجع النسخة العربية بنفس دقة الإنجليزية كما تستحق لغتنا في رؤية 2030.
