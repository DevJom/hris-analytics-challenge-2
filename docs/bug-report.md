# M1 findings | Kalinaw HRIS

**Reviewed revision** [e04f77f](https://github.com/Rikitu03/hris-analytics-challenge-2/tree/e04f77f985504f3d6c8bbf8c09cb663086b63a33) · **Reviewer** solyuuki · **Status** Open for owner review

Severity reflects potential impact. Reproduced cases used isolated JavaScript runs of baseline functions with TypeScript annotations removed and synthetic inputs. They have not been reproduced against a running feature branch. The pre-hire case used mocked database results. Source-only findings still need runtime confirmation. M1 records evidence and retests. Feature owners decide and implement corrections.

## Additional boundary cases

### QA-01 | Pay before hire | High | M2, issue #1

**Reproduced with mocks.** In [preview.ts](../api/src/payroll/preview.ts#L12), supply an employee earning PHP 22,000 hired July 6, a June 1–15 period and no applicable assignments or logs. The [calculator](../api/src/payroll/calculator.ts#L123) returns zero hours, PHP 11,000 basic and PHP 10,075 net. A period wholly outside employment should yield no payable amount.

**Retest** after eligibility checks. Verify exclusion from a June summary, agree on preview behavior for ineligible periods and verify the July 1–15 hire case separately. Also check the first period entirely after a departure.

### QA-02 | Gross differs from displayed components | High | M2, issue #1

**Reproduced.** Use the [worked example](payroll-rules.md#worked-example), changing June 2 arrival to 09:02 and June 3 approved OT to 18:00–19:00 with a 19:00 clock-out. The holiday and absence amounts cancel. Basic 12,000.00 plus OT 172.41 less lateness 4.60 gives **12,167.81**. The [calculator](../api/src/payroll/calculator.ts#L128) returned **12,167.82**.

**Retest** after rounding each monetary line once before summation. Compare all lines in integer centavos, including tax and net. Include a pair of offsetting one-cent errors to prove the comparison checks each employee.

### QA-03 | Last fraction of the day excluded | Medium | M3, issue #3

**Confirmed by source inspection.** The [existing activity route](../api/src/routes/employees.ts#L84) ends at 23:59:59 inclusive. A message at 23:59:59.500 Manila falls outside that range. The [schema](../api/prisma/schema.prisma) supports fractional seconds. Frequency in the seed is unknown.

**Retest** with synthetic messages at 23:59:59.000, 23:59:59.500 and next midnight. The first two belong to the selected day and the third belongs to the next day. Verify an exclusive next-midnight upper bound.

## Cases already described by the sprint or rules

| ID and owner | Reproduction and observed baseline | Expected result and retest |
|---|---|---|
| QA-04 · M2 · High | Reproduced a full 22:00–07:00 shift. [Same-day endpoints](../api/src/payroll/calculator.ts#L103) produced −16 hours and zero night premium. | Advance the end to the next day. Verify 8 paid hours and 420 night minutes after the break. |
| QA-05 · M2 · High | Reproduced a 09:00 arrival with null time-out. [Time arithmetic](../api/src/payroll/calculator.ts#L106) threw a null getTime error. | Fall back to scheduled end. Verify zero undertime, one review day and no failed period response. |
| QA-06 · M2 · High | Reproduced the unmodified worked example. [OT logic](../api/src/payroll/calculator.ts#L118) paid 90 minutes instead of 60. Gross 12,235.63 and net 11,112.84. | Limit approved OT to eligible worked time. Expect OT 172.41, gross 12,149.42 and net 11,039.56. Also verify cancelled OT for employee 2, period 1. |
| QA-07 · M3 · Medium | Reproduced July 1 at 01:00 Manila mapping to June 30. [Date helpers](../api/src/lib/dates.ts) also accepted February 30 and returned an empty list for reversed dates. | Use Manila event dates, preserve shift dates and reject invalid or reversed ranges. Verify both month boundaries. |

## Risks awaiting verification

- **M6, issue #6.** [Compose](../docker-compose.yml) lists startup dependencies without a database readiness condition. Local startup succeeded. Repeat cold starts on an isolated setup before claiming a startup failure.
- **M5, issue #5.** Directory visibility and a six-column CSV cannot establish personal-data protection. Verify personal fields, masking and audit records with synthetic role fixtures. Keep raw personal values out of reports.
- **M1, test coverage.** The four [calculator tests](../api/test/calculator.test.ts) passed without exercising QA-01 through QA-06 as applicable to payroll. The [seed checks](../db/check.sql#L131) validate stored arithmetic. Independently reconcile every calculated row before sign-off.

For each retest record the issue, finding ID, tested SHA, expected and actual values, outcome, reviewer and evidence link. Keep unresolved cases open.
