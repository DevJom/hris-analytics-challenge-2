# Kalinaw HRIS | M1 QA baseline

**Tester** solyuuki · Integration lead and QA · 19–20 December 2026, Manila time  
**Tested revision** [team dev at e04f77f985504f3d6c8bbf8c09cb663086b63a33](https://github.com/Rikitu03/hris-analytics-challenge-2/tree/e04f77f985504f3d6c8bbf8c09cb663086b63a33)

The local setup and the 12 browser scenarios passed. Payroll reconciliation, privacy enforcement and final integration remain open. The [findings](bug-report.md) explain why a green baseline does not establish payroll correctness.

## Local environment and evidence

Windows 11, PowerShell 5.1, Node 22.24.0, npm 10.9.9, Docker 29.10.2, Compose 5.8.1, WSL 3.0.5.0, PostgreSQL 17. Evidence comes from local terminal output, screenshots and inspection of two exported CSVs. Raw exports and credentials are excluded.

| Check | Observed result |
|---|---|
| Docker build and startup | API and database running. GET /health returned ok for both. |
| Initial seed | 26 tables loaded in 12 s. 100 employees, 12 teams, 1,169,646 messages. |
| Database checks | 20 passed, zero reported problems |
| API | Lint and typecheck completed without errors. 17/17 tests in 4 files. |
| Web | Lint and typecheck completed without errors. 69/69 tests in 7 files. |

The API install reported three high-severity dependency advisories. Their impact is unverified. Both installs warned about ESLint deprecation. Web tests also warned about future Vite config loading. No dependency changes were made for this baseline.

### Repeat checks on an already seeded local setup

Run from the repository root. Record the new commit and each exit status. The seed loader clears tables, so leave it out of repeat checks.

```powershell
git rev-parse HEAD
docker compose ps
curl.exe http://localhost:4000/health
npm.cmd run db:check
npm.cmd --prefix api run lint
npm.cmd --prefix api run typecheck
npm.cmd --prefix api test
npm.cmd --prefix web run lint
npm.cmd --prefix web run typecheck
npm.cmd --prefix web test
```

## Manual checks

Each observed result matched the baseline expectation. Checks 10–12 cover the displayed role, directory and Export control only.

| ID | Action | Observed result | Result |
|---|---|---|---|
| 01 | Submit incorrect password | Generic error, email retained, password cleared, remained signed out | Pass |
| 02 | Sign in as admin KS-1001 | Admin, 100 employees, 97 active, 3 resigned, Export visible | Pass |
| 03 | Search KS-1004 | Only Lea Bautista, active, Care Team C | Pass |
| 04 | Clear search and select Resigned | Only KS-1015, KS-1091 and KS-1093 | Pass |
| 05 | Keep Resigned and select Tech Team 1, Care Team D, Care Team B in turn | One matching employee each, respectively KS-1015, KS-1091, KS-1093 | Pass |
| 06 | Select Care Team A while on Resigned | Zero results, empty message, reset option, Export visually disabled | Pass |
| 07 | Choose Show all employees | Filters cleared, 100 restored, page 1, Export appears enabled | Pass |
| 08 | Export as admin without filters | 100 unique IDs, six work-directory columns, no blanks, 97 active and 3 resigned | Pass |
| 09 | Export Resigned across all teams and positions | Same headers and exact three resigned records from the full export | Pass |
| 10 | Sign in as KS-1009 | HR, directory loaded, Export visible | Pass |
| 11 | Sign in as KS-1002 | Team lead, directory loaded, Export hidden | Pass |
| 12 | Sign in as KS-1004 | Employee, directory loaded, Export hidden | Pass |

## Payroll reference data

Local read-only queries found 775 stored payslips, zero duplicate employee/period pairs and no payslips for open periods 9–12. Amounts are in PHP. These values are expected results for comparison with independently calculated output.

| Period | Rows | Basic | Overtime | Gross | Net |
|---|---:|---:|---:|---:|---:|
| 1 | 96 | 1479250.00 | 52476.04 | 1548029.37 | 1352315.09 |
| 2 | 96 | 1479250.00 | 41181.70 | 1508308.03 | 1317458.61 |
| 3 | 97 | 1486950.00 | 51494.06 | 1527424.72 | 1333005.32 |
| 4 | 97 | 1485000.00 | 67918.45 | 1512833.64 | 1322468.32 |
| 5 | 97 | 1490250.00 | 46259.78 | 1510934.90 | 1320633.05 |
| 6 | 97 | 1491250.00 | 52992.71 | 1550535.42 | 1356121.90 |
| 7 | 98 | 1488045.45 | 41736.27 | 1529155.96 | 1337066.22 |
| 8 | 97 | 1491500.00 | 53315.48 | 1544085.62 | 1349036.49 |
| **Total** | **775** | **11891495.45** | **407374.49** | **12231307.66** | **10688105.00** |

Employee 2 in period 1 has zero OT and net pay of PHP 35,138.77. Employee 97 in period 3 has prorated basic pay of PHP 7,700.00 and net pay of PHP 7,328.16.

## Evidence limits

AI assisted with CSV comparisons, source review, synthetic examples and drafting. The in-memory comparison experiment is separate from the 86 project tests. M1 still needs a reproducible reconciliation test and M2 review. See the [regression checklist](regression-checklist.md).
