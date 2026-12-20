# M1 integration and regression checklist

**QA lead** solyuuki · [Team plan](sprint-plan.md) · [Baseline](qa-baseline.md) · [Findings](bug-report.md)

Use a fresh copy of the results table per integration round. Unchecked items are pending. Identify each tested revision with its full commit SHA. Rerun affected checks after changes.

| Issue | Owner(s) | Branch / SHA | Expected vs actual and evidence | CI / PR | Next action |
|---|---|---|---|---|---|
| #1 Payroll | M2 | Pending | Pending | Pending | Agree comparison contract |
| #3 Dashboard | M3, M7 | Pending | Pending | Pending | Verify filters and timings |
| #4 Goals | M4, M8 | Pending | Pending | Pending | Compare shared metrics |
| #5 Privacy | M5 | Pending | Pending | Pending | Review role cases |
| #6 Docker | M6 | Pending | Pending | Pending | Repeat setup and restart |
| #2 Bonus | M7, M8 | Deferred | Pending | Pending | Revisit after required checks |

## M1 payroll verification

- [ ] Confirm identifiers, amount units, review-day field and one example with M2. Have M2 review the comparison method.
- [ ] Prepare the suggested api/test/payroll-reconciliation.test.ts with synthetic rows. Prove the comparator accepts reordered matches and detects a missing row, extra row, duplicate key, absent field, one-cent change and offsetting errors.
- [ ] Separately compare freshly calculated output with stored payslips for periods 1–8. Use employee ID plus pay period ID. Count duplicate keys before indexing. Report missing and extra keys in both directions.
- [ ] Compare all 12 amounts in exact centavos and all seven counters as integers. Record field, expected, actual and delta. Target 775 matched pairs with zero discrepancies. Verify worked hours separately using known schedules because payslips lack that column.
- [ ] Check periods 9–12 produce calculated summaries despite zero stored slips. Verify hire and departure boundaries, status changes, missing clock-outs, holidays, approved and cancelled OT and overnight breaks. Use synthetic rest-day data.
- [ ] Retest QA-01, QA-02 and QA-04 through QA-06. Preserve individual preview behavior for eligible users. Confirm the period summary is restricted to HR and admin.
- [ ] Record first request and three repeats on full data. Include period, machine, row count and slowest response. Target under two seconds for each full-period API response.

## Role fixtures and privacy

Use fictional seed accounts. Record only redacted outcomes. Validate team membership before testing.

| Fixture | Directory Export control | Personal information expectation under #5 |
|---|---|---|
| Admin KS-1001 | Visible | Masked across teams |
| HR KS-1009 | Visible | Full access |
| Team lead KS-1002 | Hidden | Masked within own team, deny other teams |
| Employee KS-1004 | Hidden | Own record only |

- [ ] Repeat the 12 baseline cases. Check sign-out and sign-in across roles without stale records. Confirm denied actions through automated authorization tests as well as UI controls.
- [ ] Verify list and detail results, lead self-view policy and audit entries for each personal record viewed, including masked views. Check viewer, subject and timestamp without logging field values.
- [ ] Verify a clean seed and a populated database upgrade separately on disposable copies. Confirm encrypted storage and correct authorized reads after restart.

## Dashboard and goals

- [ ] Retest QA-03 and QA-07. Compare person and team results for the same month, team and employment dates. Check a shift spanning midnight.
- [ ] Cover attendance, late days, reply time, active hours, restricted messages, restricted app minutes and approved OT hours. Test equality, missing observations and unequal team sizes. Compare before display rounding.
- [ ] Distinguish approved OT duration from payable overlap. A 90-minute approved request with 60 minutes worked can yield 1.5 goal hours and 60 payroll minutes.
- [ ] Test normal, loading, empty and failed requests, keyboard access, rapid filter changes and role visibility. Measure first and three repeat filter changes through visible results. Target about two seconds or less.

## Setup and handoff

- [ ] Follow the issue README on a disposable setup. Check both health values, seed once, validate counts and restart without reloading. Never reload the populated upgrade evidence.
- [ ] Repeat lint, typecheck and tests for API and web. Check that new tests appear in the output. Record failures and any pending CI approval explicitly.
- [ ] For each issue, verify the branch independently and repeat cross-feature checks on the integrated revision. Record reviewer, links, remaining gaps and owner. Keep team planning notes separate from upstream feature diffs.
- [ ] Document AI assistance, actual prompts, errors, corrections and verification in the applicable handoff. Exclude credentials, tokens and unredacted personal data.
