# M1 - Integration and Regression QA Report (Round 2)

## Test Information

- Tester: Solyuuki
- Role: M1 - Integration Lead and QA
- Date: December 20, 2026
- Tested branch: dev
- Tested commit: 3d0ba74
- Environment: Windows 11, Node.js 22, Docker, PostgreSQL 17

## Automated Verification

| Check | Result |
|---|---|
| API lint and type checking | PASS |
| API automated tests | 440/440 passed |
| API production build | PASS |
| Frontend lint and type checking | PASS |
| Frontend automated tests | 142/142 passed |
| Frontend production build | PASS |
| Goals database integration | 1/1 passed |
| Dashboard PostgreSQL fixtures | PASS |

Total: 583 automated tests passed, plus standalone
Dashboard PostgreSQL fixture checks.

## Docker Integration - PR #8

| Check | Result |
|---|---|
| Compose configuration | PASS |
| Database health | PASS |
| API health | PASS |
| Migration service | Exited successfully |
| Employee records preserved | 100/100 |
| Payslip records preserved | 775/775 |
| Pay periods preserved | 12/12 |
| Attendance records preserved | 10,972/10,972 |

Existing database records were retained without reloading the seed.

## Payroll Backend - PR #7

- Offline reconciliation: 775/775 reference payslips matched.
- Live reconciliation: 775/775 reference payslips matched.
- Missing, extra, duplicate and differing records: zero.
- Payroll calendar and eligibility: 12/12 periods verified.
- All 48 timed API calls completed below 2,000 ms.
- Slowest API response: 363 ms.
- Independent SQL aggregate and individual payslip comparisons passed.
- Role-based authorization: 4/4 passed.
- Invalid request handling: 8/8 passed.
- Individual payslip ownership authorization: 2/2 passed.

## Payroll Frontend - PR #9

Verified production CSV and Excel exports for November 16-30, 2026.

| Metric | Verified value |
|---|---|
| Employees | 97 |
| Gross pay | PHP 1,546,881.93 |
| Deductions | PHP 195,363.01 |
| Net pay | PHP 1,351,518.92 |
| Employees needing review | 14 |
| Flagged attendance days | 16 |
| Excel worksheets | 4 |
| CSV-to-Excel field comparisons | 3,589 |
| Data discrepancies | 0 |

All four workbook sheets contained the same 97 employee identifiers
with no duplicates. Numeric fields and frozen headers were verified.

## Dependency Security Remediation - PR #15

During post-merge QA, npm audit reported eight frontend
production dependency vulnerabilities associated with ExcelJS.

| Severity | Before | After |
|---|---|---|
| High | 2 | 0 |
| Moderate | 6 | 0 |
| Total | 8 | 0 |

Applied dependency overrides:

- unzipper: 0.12.5
- uuid: 11.1.1
- glob: 14.0.6

Retained ExcelJS 4.4.0 and configured it as a Next.js server
external package to resolve a production bundling error.

Verification:

- 142 frontend tests passed.
- Production build passed.
- Production dependency audit reported zero vulnerabilities.
- CSV and Excel exports passed independent data verification.
- Both GitHub Actions PR checks passed.

Fix commit: 502e564.

Compatibility risk: overrides exceed some original dependency
version ranges. Compatibility was verified within the current
automated tests and export workflow.

## Dashboard Backend - PR #13

| Check | Result |
|---|---|
| Total teams | 12 |
| Messages sent | 1,169,195 |
| Independent SQL discrepancy | 0 |
| Six-month API response time | 1,608 ms |
| Role-based access | 4/4 passed |
| Unauthorized employee filters | 2/2 passed |
| Invalid input and edge cases | 8/8 passed |
| Care Team B metric consistency | PASS |
| Empty historical period | PASS |
| Payroll and Goals integration | PASS |
| PostgreSQL boundary fixtures | PASS |

Dashboard frontend integration remains pending.

## Goals Frontend - PR #12

- Default leader-first ordering verified.
- Member search and sorting verified.
- Combined search and status filters verified.
- Empty-state handling verified.
- Clear filters restored all 11 members and default sorting.
- Team-level search and filtering verified.
- Existing metric values remained consistent.

## Open Findings and Risks

1. The documented payroll deduction-policy deviation requires
   maintainer review. Matching reference payslips does not establish
   acceptance of every changed edge-case rule.
2. The dependency overrides require monitoring for future
   compatibility changes.
3. Historical API dependency audit findings require reassessment.
4. The existing Vite configuration warning remains non-blocking.
5. A stale development build reproduced the earlier ExcelJS
   bundling error. Restarting and clearing the generated cache
   resolved it without additional source code changes.

## Remaining Work

- Review and test M5 personal information protection.
- Verify Dashboard frontend integration.
- Verify responsive layouts and remaining export edge cases.
- Complete database integration automation where applicable.
- Complete final system regression and acceptance testing.

## Conclusion

No confirmed blocking defects remain within the tested integrated
scope. Payroll data accuracy, Dashboard backend metrics, Goals
filtering, Docker migration and frontend security remediation
were independently verified.

The system is not yet ready for final acceptance because remaining
features and their integration still require QA verification.
