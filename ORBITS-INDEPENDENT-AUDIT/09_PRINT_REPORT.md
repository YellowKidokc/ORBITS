# Printed report

| Capability | Status | Finding |
|---|---|---|
| Printing and PDFs | PARTIAL | Text survives and pages are numbered up to 280. Structure and history do not. B03, B17, B18, B23. |

Eleven PDFs were generated and are in `sample_reports/`.

| Report | Pages | Result |
|---|---:|---|
| spine_self | 23 | Complete |
| missing_answers | 27 | 12 blanks listed as unsupported |
| unicode_math | 24 | Greek, Hebrew, Chinese and math symbols present; HTML shown as text |
| conflicting | 24 | Both views printed as typed, with no conflict marker |
| long_unbroken | 28 | 6,000-character word wrapped, end present |
| p25 | 31 | All 13 end markers present, one blank page |
| p50 | 62 | All 13 end markers present |
| p100 | 106 | All 13 end markers present |
| sim (120 actions) | 64 | All under Evidence |
| run | 30 | Lenses filled, claims printed as JSON |
| big_history (1,500 changes) | 280 | History printed as JSON; change log says none |

Every page is numbered. No truncated answers were found.

## What does not survive

Direction per level, dependencies, change history, argument records and method reviews. The report has places for all of these, and nothing fills them. A paper with several arguments cannot be represented, because `arguments` is always emptied (`reports.js:35`).

- **B03 (high)** The printed report says "No changes recorded" when changes exist. `apps/guided/reports.js:36`
- **B08 (high)** The analysis tools' exports cannot reach the Kimi report. `apps/guided/reports.js:67`
- **B09 (high)** Report import fails when opened from the offline app. `apps/guided/shell.html:454`
- **B17 (medium)** The report counts empty placeholders as records. `apps/guided/shell.html:251`
- **B18 (medium)** The report prints raw JSON as "Source in its own terms". `apps/guided/reports.js:36`
- **B19 (medium)** Editing an answer in Report JSON is undetected. `apps/guided/shell.html:456`
- **B23 (low)** Print layout wastes pages and can leave a blank one. `apps/guided/paper.css:6`
