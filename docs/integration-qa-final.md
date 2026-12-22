# Final M1 Integration and QA Report

## 1. Overview

- Role: M1 - Integration Lead and Quality Assurance
- Repository: Rikitu03/hris-analytics-challenge-2
- Integration branch: dev
- Verified revision: e761fa9
- Verification date: December 21, 2026
- Verdict: PASS within the tested scope

This report consolidates integration testing, regression verification,
pull request reviews, database checks, security remediation, and
remaining risks identified throughout the challenge.

## 2. Integration Contributions

| Pull Request | Contribution |
| --- | --- |
| #4 | CI pipeline improvements and automated production build checks |
| #5 | QA baseline, regression checklist, and initial findings |
| #15 | Payroll export dependency security remediation |
| #16 | Round 2 integration and regression QA documentation |

Additional responsibilities included reviewing feature pull requests,
checking merge compatibility, coordinating integration into dev,
and independently verifying application functionality.

## 3. Automated Testing

| Test Suite | Passed | Failed |
| --- | ---: | ---: |
| Combined API regression | 513 | 0 |
| Latest frontend regression | 193 | 0 |
| Combined database integration | 10 | 0 |
| Dedicated privacy API integration | 5 | 0 |

The API and combined database suites were verified on the local
simulated integration of PR #14 with dev. The privacy API suite
was independently verified before the simulated merge.

The frontend suite was rerun on e761fa9 following PR #20.

Both production builds passed. GitHub Actions also passed for
the latest verified revision.

## 4. Payroll Verification

- All 775 stored closed-period payslips reconciled successfully.
- No missing, extra, duplicate, or differing reference payslips.
- All four open periods generated payroll preview rows.
- Verified payroll summary authorization.
- Verified invalid and missing period handling.
- Verified CSV and Excel payroll exports.
- Verified all four Excel worksheets.
- Independently compared 3,589 CSV-to-Excel field values.
- All compared values matched.

The earlier live payroll reconciliation completed 48 requests,
with a maximum response time of 363 ms.

## 5. Dashboard and Goals Verification

- Validated analytics against independent PostgreSQL counts.
- Verified 1,169,195 messages under the dashboard metric definition.
- Verified team filtering and role-based visibility.
- Tested invalid dates, invalid buckets, and missing teams.
- Cross-checked Care Team B analytics and Goals metrics.
- Verified Goals search, sorting, status filters, and empty states.
- Verified member-level and team-level access restrictions.

Some earlier Dashboard measurements exceeded the two-second
performance objective. Performance should continue to be monitored.

## 6. Personal Information and Audit Logging

PR #14 was independently tested using a detached Git worktree
and a separate Docker Compose project.

The production development database was not used for destructive
fresh-installation or migration fixtures.

Verification results:

- 100 employee personal information records imported successfully.
- All 12 protected fields showed encrypted-format coverage.
- 1,200 of 1,200 protected field values had the expected prefix.
- Six dedicated privacy database tests passed.
- Five dedicated privacy API integration tests passed.
- Thirteen manual role-based API access scenarios passed.
- Existing plaintext database migration scenarios passed.
- Verified masked, full, and denied personal information access.
- Verified Admin-only audit history access.
- Verified audit details expose metadata rather than personal values.
- Verified unauthorized Employee requests redirect away from Audit Logs.

The simulated integration preserved changes from PR #15.

## 7. Original Database Upgrade

Before upgrading the original database, a local backup was created
outside the repository.

The upgraded application started successfully without a seed reload.

| Dataset | Verified Rows |
| --- | ---: |
| Employees | 100 |
| Employee personal information | 100 |
| Encrypted personal information | 100 |
| Payslips | 775 |
| Pay periods | 12 |
| Attendance logs | 10,972 |
| Messages table | 1,169,646 |

All 21 database integrity checks passed.

Row counts and integrity checks demonstrated successful preservation
within the tested scope. Exhaustive before-and-after comparison of
every database field was not performed.

## 8. Audit Logs Interface Regression

PR #20 introduced an updated Audit Logs interface and Dashboard
sign-in destination.

Independent production browser verification confirmed:

- Admin access to the redesigned Audit Logs interface.
- Automatic access-level filtering.
- Numeric viewer or employee ID filtering.
- Viewer-role filtering.
- Clear-filter functionality.
- Correct audit disclosure counters.
- Employee navigation excludes restricted pages.
- Direct Employee navigation to Audit Logs redirects away.

An Employee directory access produced one full disclosure.
A subsequent Admin directory access produced 100 masked disclosures.
The dashboard displayed the expected total of 101 records.

The latest frontend suite passed all 193 tests, including
15 audit tests and 8 login tests.

## 9. Dependency Security

The original web production dependency audit reported eight
vulnerabilities associated with the ExcelJS dependency chain.

PR #15 introduced patched dependency overrides and configured
ExcelJS as a server external package.

The latest web production dependency audit reports zero vulnerabilities.

The API dependency audit previously reported three high-severity
findings. Forced breaking dependency upgrades were not applied,
and these findings remain a follow-up requirement.

## 10. Remaining Risks and Limitations

- Address the outstanding API dependency audit findings.
- Continue monitoring Dashboard response times.
- Review documented payroll rule ambiguities with the maintainers.
- The combined database test configuration requires additional
  disposable databases for the privacy migration fixtures.
- Encryption key rotation is not implemented.
- The existing pre-migration database backup must be protected.
- Not every browser interaction, device size, or production
  deployment condition was independently verified.

## 11. Final Verdict

No blocking defects were identified within the independently
tested integration scope.

The application builds successfully, automated regression tests
pass, payroll reference values reconcile, database integrity checks
pass, and tested privacy permissions behave as documented.

The application is ready for submission review, subject to the
remaining risks and limitations documented above.

## 12. Use of AI

ChatGPT assisted with QA planning, PowerShell commands, review of
terminal outputs, identification of integration risks, dependency
remediation guidance, and documentation preparation.

All reported local verification results were based on actual
commands executed and outputs reviewed during the QA process.

Feature ownership remained with the respective sprint members.
M1 focused on integration, independent verification, CI,
security findings, and quality documentation.
