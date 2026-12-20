# Kalinaw HRIS · December 19–20, 2026

**Sprint goal** — Deliver five independently reviewable changes to the interviewer’s `dev` branch by **Sunday at 18:00 Philippine time**. Each required issue needs a working path, tests, reviewer evidence and a named owner. The payroll screen is a bonus. The two-day target is internal. The [assignment](../ASSIGNMENT.md) allows three days from receipt.

[Team](#team-and-handoffs) · [Schedule](#two-day-gantt-chart) · [Issue checklists](#issue-checklists) · [Testing](#testing-each-contribution) · [PR workflow](#pull-request-workflow)

## Team and handoffs

Use the member IDs in handoffs until the team fills in names at kickoff. Each owner coordinates one submission. Everyone writes tests for their own work. M1 independently verifies results. **M7 and M8 own all frontend implementation.**

| Member | Role and goal | Saturday, Dec 19 | Sunday, Dec 20 | Evidence and reviewer |
|---|---|---|---|---|
| M1 | Integration lead and QA · catch regressions across issues | Confirm branch owners, baseline the suites, prepare independent payroll comparisons and role fixtures | Reconcile closed periods, repeat browser and setup checks, collect PR links and remaining gaps | Per-issue results with commit IDs. M2 checks the comparison method |
| M2 | Payroll backend · own #1 | Specify period summary, calculate shift intervals, deductions and proration, run the worked example | Reconcile every closed pay line with M1, verify open periods and measure response time | API examples, mismatch counts and timings reviewed by M1 |
| M3 | Analytics backend · own #3 | Agree on units with M4 and M7, build team and person aggregates with Manila date filters | Connect the API with M7, test role scope and measure end-to-end filter changes | Metric fixtures, query timings and access rationale reviewed by M4 |
| M4 | Goals backend · own #4 | Define monthly results with M8 and implement seven metrics and target comparisons | Cross-check shared metrics with M3, exercise team boundaries and integrate the page | Expected vs actual cases for all seven metrics reviewed by M3 |
| M5 | Data privacy engineer · own #5 | Define field access, encryption configuration, migration and audit event format | Validate existing rows and reloads, test role matrix, masking and audit records | Redacted migration and role results reviewed by M6 |
| M6 | Platform engineer · own #6 | Establish clean startup baseline, slim the image and fix service readiness and secret handling | Rebuild from scratch, restart with existing data and have M1 follow the README | Before/after image sizes, health and setup evidence reviewed by M5 |
| M7 | Frontend A · dashboard #3 | Build filter controls, team comparison and person drill-down from M3’s sample response | Integrate real data, test trends, loading, empty and error states, capture screenshots | Filter tests and screenshots reviewed by M8. Own #2 only if time permits |
| M8 | Frontend B · goals #4 | Build month/team selection and accessible target, actual and status rows with M4’s fixtures | Verify own vs team views, units, status labels and keyboard flow, capture screenshots | Display tests and screenshots reviewed by M7. Support #2 export if time permits |

### Dependencies to settle by 10:00 Saturday

- **M2 → M1.** Agree on period and employee identifiers, amount units, the review-day field and one expected payslip. M1 derives independent expected values from the supplied payslips.
- **M3 ↔ M7 and M4 ↔ M8.** Exchange one ordinary response, one empty response and one error per page. Include units, date boundaries, visible roles and missing values. Frontend work can proceed against these examples while queries are built.
- **M3 ↔ M4.** Share worked examples for reply time, idle time and restricted activity. Agree on totals versus per-member averages. Each issue must run from the starter plus its own changes. Coordinate any shared code with the reviewer before introducing a branch dependency.
- **M5 ↔ M6.** Agree on how environment values enter the container, how migrations run and how a fresh data load stays encrypted. M5 owns the data migration. M6 owns container startup. Test each separately and together on a disposable database.

## Two-day Gantt chart

All times are **Asia/Manila (UTC+8)**. Each day runs 09:00–18:00 with lunch from 12:00–13:00. The team has 16 working hours per person. Tracks run in parallel. The charts show planned work.

### Saturday · Build the first working paths

```mermaid
gantt
    title December 19 · Build and integrate
    dateFormat YYYY-MM-DD HH:mm
    axisFormat %H:%M
    tickInterval 1hour
    section All
    Kickoff and contracts       :kick, 2026-12-19 09:00, 1h
    Lunch                       :break1, 2026-12-19 12:00, 1h
    Demo and resolve blockers   :demo, 2026-12-19 17:00, 1h
    section M1 and M2
    Baseline and fixtures       :pay1, 2026-12-19 10:00, 2h
    Calculate and compare       :pay2, 2026-12-19 13:00, 4h
    section M3 and M4
    Metric cases and queries    :met1, 2026-12-19 10:00, 2h
    API results and tests       :met2, 2026-12-19 13:00, 4h
    section M5 and M6
    Migration and startup plan  :ops1, 2026-12-19 10:00, 2h
    Build and smoke test        :ops2, 2026-12-19 13:00, 4h
    section M7 and M8
    Build from sample data      :web1, 2026-12-19 10:00, 2h
    Screens and API integration :web2, 2026-12-19 13:00, 4h
```

**17:00 demo.** Each issue owner shows one working case, one failing or boundary case and the next blocker. M1 records the branch, latest commit, owner and next action. Use a draft PR when a feature needs early review. Update that same PR on Sunday.

### Sunday · Verify and submit

```mermaid
gantt
    title December 20 · Verification and review
    dateFormat YYYY-MM-DD HH:mm
    axisFormat %H:%M
    tickInterval 1hour
    section Verification
    M1 M2 payroll reconciliation :pay3, 2026-12-20 09:00, 3h
    M3 M7 dashboard and timing   :dash, 2026-12-20 09:00, 3h
    M4 M8 goals and roles        :goals, 2026-12-20 09:00, 3h
    M5 M6 migration and restart  :ops3, 2026-12-20 09:00, 3h
    section All
    Lunch                        :break2, 2026-12-20 12:00, 1h
    Fix defects and review       :rev, 2026-12-20 13:00, 2h
    Recheck and document         :qa, 2026-12-20 15:00, 2h
    Final PR review and handoff  :send, 2026-12-20 17:00, 1h
    section Conditional
    M7 M8 payroll UI if ready    :bonus, 2026-12-20 13:00, 2h
```

**13:00 scope decision.** M1 checks all five required paths. If they pass their acceptance checks and M2’s contract is stable, M7 and M8 can use the review window for #2 after completing their cross-review. Otherwise spend it on required fixes. At 15:00 stop adding features. At 17:00 verify PR descriptions, test evidence and CI status. By 18:00 collect the links for DevJom, including drafts with outstanding work.

## Issue checklists

Use the original issue as the acceptance contract. The checks below turn the requirements into reviewable evidence. The work starts from [the starter revision](https://github.com/DevJom/hris-analytics-challenge-2/commit/e6a41085cee4355dcc364671c610e70e682117a6). Recheck any finding if upstream changes.

### [#1 · Pay summary per period](https://github.com/DevJom/hris-analytics-challenge-2/issues/1)

**M2 owns `issue-1-pay-summary`. M1 verifies calculations.** Start in `api/src/payroll/` and `api/src/routes/payroll.ts`. Follow the [payroll rules](payroll-rules.md).

- [ ] Accept a period and return one row per eligible employee. Restrict the summary to HR and admin. Check missing, invalid and unknown period IDs. Preserve the existing individual preview contract.
- [ ] Return worked hours, late and undertime minutes, absences, paid OT minutes and pay, night and holiday premiums, basic pay, all deductions, gross and net amounts and days for HR review. Break out late/undertime, absence, SSS, PhilHealth, Pag-IBIG and withholding tax.
- [ ] Resolve assignments by shift date. Handle overnight shifts, the unpaid break, missing clock-outs, paid vs unpaid leave, holidays, rest days, mid-period hires and departures. Use approved OT overlapping attendance and the applicable multiplier. Round each line once before summing.
- [ ] Independently compare calculated lines to all 775 supplied payslips for June–September. Join by employee and pay period. Count missing, duplicate and extra rows as well as differences in centavos. Target zero differences. Comparing saved rows to themselves cannot verify the calculator.
- [ ] Run all four open periods in October–November without stored payslips. Record a full-period response under two seconds on the loaded dataset. Document the endpoint, example response and comparison method.

### [#3 · Team performance dashboard](https://github.com/DevJom/hris-analytics-challenge-2/issues/3)

**M3 owns `issue-3-dashboard`. M7 owns the dashboard page.** Start with `api/src/routes/employees.ts`, `api/src/lib/dates.ts` and `web/app/(app)/dashboard/`.

- [ ] M3 returns both team and person results for sent messages, average reply seconds, active vs idle time, restricted messages and restricted app minutes. Include comparable time buckets. Validate the inclusive date range and department filter.
- [ ] Use Philippine calendar boundaries for events. For a date range, include local midnight at the start and exclude midnight after the last day. Count replies to others while clocked in. Include both warned and blocked events. Ensure joins do not multiply counts.
- [ ] Decide and document visibility. Proposed policy gives employees their own results, team leads their own team, and HR/admin organization-wide results. Apply policy before aggregation and test direct requests outside scope.
- [ ] M7 implements date and department controls, team comparison, person drill-down and trends with labeled units. Show loading, empty results and recoverable errors. Test rapid filter changes so an older result cannot overwrite a newer selection.
- [ ] Measure filter change to visible results on the full dataset, targeting about two seconds or less. Attach timings, screenshots and an observation grounded in the data. Explain visibility and how deleted messages are treated.

### [#4 · Goal tracking](https://github.com/DevJom/hris-analytics-challenge-2/issues/4)

**M4 owns `issue-4-goals`. M8 owns the goals page.** A dedicated page keeps delivery independent of #3. Use the [metric definitions](metrics.md) and [data dictionary](data-dictionary.md).

- [ ] Return every visible personal and team goal for the selected month and team. Include the target, actual, unit, direction and status. Employees see their own goals. Leads see their team’s goals. Document any broader role access.
- [ ] Test attendance rate, late days, average reply seconds, active hours per worked day, restricted message count, restricted app minutes and approved OT hours. Limit membership to periods of employment.
- [ ] Pool underlying observations for averages and rates. For count metrics follow the specified per-member calculation. Compare before display rounding. Equality meets the target in either direction.
- [ ] M8 shows **On track** or **Behind** in text, with month/team filters, visible units, accessible labels and loading, empty and error states. Test navigation with a keyboard and verify filters cannot expose other teams.
- [ ] Document how undefined averages are handled. Zero eligible replies provide no measured response time. Avoid awarding a target on an invented zero. Flag the case for review if a third display state is needed.

### [#5 · Employee privacy](https://github.com/DevJom/hris-analytics-challenge-2/issues/5)

**M5 owns `issue-5-personal-info`. M6 reviews the migration and environment setup.** Inspect employee list/detail serializers, the Prisma schema, migrations and `db/load.sh`.

- [ ] Encrypt personal values at rest using a maintained authenticated encryption implementation. Load key material from the environment. Document generation and setup with placeholders. Test missing or incorrect configuration.
- [ ] Migrate existing records safely. Verify fresh setup, upgrade, interrupted migration recovery and repeat runs on a disposable copy. Check direct database values are encrypted after the normal seed path. Confirm existing records can still be read by authorized users.
- [ ] Test HR full access, admin masked access across teams, leads masked access within their team, and employees’ self-only access. Check list and detail responses, cross-team denial and the case of a lead viewing their own record. Explain any ambiguous self-view decision.
- [ ] Audit each displayed personal record with viewer, subject and timestamp, including masked views. Check that audit rows contain no personal field values. Use synthetic, redacted examples in the PR.

### [#6 · Production-ready Docker setup](https://github.com/DevJom/hris-analytics-challenge-2/issues/6)

**M6 owns `issue-6-docker`. M5 checks configuration and M1 repeats the setup.**

- [ ] Review `docker-compose.yml`, `api/Dockerfile` and build context. Use reproducible installs, a small runtime image and a non-root runtime where supported. Retain what is needed to run Prisma migrations and the API.
- [ ] Supply credentials at runtime. Keep secrets out of committed files, build layers and diagnostic output. Provide a developer setup example using placeholders.
- [ ] Confirm database readiness before migrations and API startup. Test a cold start and restart with data present. Verify database health, API health and a working sign-in.
- [ ] Measure image size before and after on the same architecture. Record each change and reason, fresh setup steps, smoke results and any remaining deployment assumptions in the PR and README.

### [#2 · Payroll page and CSV export](https://github.com/DevJom/hris-analytics-challenge-2/issues/2) · Bonus

**M7 owns `issue-2-payroll-export`. M8 handles export and M2 confirms the #1 contract.** Start after the Sunday scope decision. If #1 is pending, identify its PR and document how to test both changes together.

- [ ] M7 restricts the link and page to HR/admin, adds period selection, a complete employee table with totals, a payslip detail view and loading, empty and error states. Display pesos to two decimal places.
- [ ] M8 exports the selected period with consistent headers, escaped values and spreadsheet-readable amounts. Open a sample file, test commas and quotes and compare row counts and totals with the page.
- [ ] Check direct navigation as a disallowed role. Show the selected period and totals in a screenshot. If required work remains, defer this issue.

## Regression cases to reproduce

These are starter-code observations and specification questions. Record actual outcomes on the issue branch before reporting any fix.

| Case | What to verify | Owner |
|---|---|---|
| Night shift from 22:00 to 07:00 | The starter uses the same date for both endpoints and can return −16 hours. Expect eight paid hours, with seven night-premium hours after the 02:00 break for a complete ordinary shift. | M2 |
| Missing clock-out | The starter passes a nullable end time into date arithmetic. Use scheduled end, zero undertime and one HR review day. | M2 |
| Cancelled OT, employee 2, June 1–15 | The starter includes two cancelled requests. The reference payslip has ₱0.00 OT. Separately test an approved 90-minute request with 60 minutes worked. | M1, M2 |
| Hire on July 6, employee 97 | Compare the first July period with the reference basic pay of ₱7,700.00. The flat half-salary gives ₱11,000.00. | M1, M2 |
| July 1 at 01:00 Manila time | UTC slicing assigns this event to June 30. Verify the July bucket and check the preceding night shift keeps its original shift date. Reject impossible dates and reversed ranges. | M3 |
| Worked holiday | The supplied formula can give 21 worked days over 20 expected days, or 105%. Show the inputs, document the interpretation and check with the reviewer before capping. | M4 |
| Rest-day attendance | [Data checks](../db/check.sql) assume scheduled days only. Payroll permits approved rest-day work. Keep a synthetic unit case for the rule and explain the seed validation assumption. | M1, M2 |
| Existing and newly loaded personal data | A loader can insert rows after migrations have finished. Check both paths for encrypted storage and correct reads. | M5, M6 |

## Testing each contribution

**The contributor writes and commits tests. GitHub Actions runs the committed tests.** Agent instructions guide local work. CI runs the commands in [ci.yml](../.github/workflows/ci.yml). A test that exists only on a laptop cannot be picked up by the PR.

### 1. Prepare a checkout

Follow the [README](../README.md) for Docker, local environment files, data and the web app. Use Node 22 for parity with CI. From the repository root, run these once per fresh checkout or when a lockfile changes.

```sh
npm --prefix api ci
npm --prefix web ci
```

### 2. Write and run the tests for your part

Use the [Codex instructions](../AGENTS.md) or the [Claude Code instructions](../CLAUDE.md). Choose one installed CLI and replace the example scope with your issue, paths and expected result. For a shared branch, name only your files or commits. You can also paste the instruction into an active session.

```sh
codex "Write and run tests for my changes to issue #1 in api/src/payroll. Cover a missing clock-out and verify zero undertime and one review day. Follow AGENTS.md and run the full checks."
```

```sh
claude "Write and run tests for my changes to issue #4 in the goals display helpers. Cover equal targets in both directions and missing actuals. Follow AGENTS.md and run the full checks."
```

Review assertions against the requirements. Check the new files appear in the test run and in the staged diff. For manual authoring, create or extend a file in the appropriate test directory, import `describe`, `it` and `expect` from `vitest`, and call the actual implementation with a deterministic fixture.

| Contributor | Suggested test or check | Minimum evidence |
|---|---|---|
| M1 | `api/test/payroll-reconciliation.test.ts` | Independent fixture catches a one-cent discrepancy, duplicate and missing employee. Keep the full database comparison separate. |
| M2 | `api/test/calculator.test.ts` | Worked example yields ₱12,149.42 gross and ₱11,039.56 net. Add shift, leave, OT and proration cases. |
| M3 | `api/test/dashboard.test.ts` | Manila midnight, reply eligibility, restricted counts and filtered role scope |
| M4 | `api/test/goals.test.ts` | All seven metrics, unequal group sizes, missing observations and equality at target |
| M5 | `api/test/personal-info.test.ts` | All four roles, round trip, masking and audit behavior using synthetic data |
| M6 | Docker smoke procedure below | Clean build, startup order, health, restart and retained data. Add Vitest coverage for any new TypeScript logic. |
| M7 | `web/test/dashboard.test.ts` | Filter parameters, trend ordering and empty rows. Exercise interactions in the browser. |
| M8 | `web/test/goals.test.ts` | Labels, units, missing values and status display. Add CSV escaping and totals tests if #2 starts. |

The [API](../api/vitest.config.ts) and [web](../web/vitest.config.ts) configurations both include `test/**/*.test.ts` relative to their package. Files ending in `.spec.ts` or `.test.tsx` fall outside this pattern. Web tests run in Node. Keep browser interactions in the manual checklist unless a browser runner is added explicitly.

Run a single file while developing. These examples exist in the starter. Replace the path after `--` with the relevant package-relative path from the table.

```sh
npm --prefix api test -- test/calculator.test.ts
npm --prefix web test -- test/format.test.ts
```

### 3. Run both packages before a PR

Run all six checks from the root. Check the exit status of each command and rerun after fixes. CI installs from each lockfile and repeats these checks independently.

```sh
npm --prefix api run lint
npm --prefix api run typecheck
npm --prefix api test
npm --prefix web run lint
npm --prefix web run typecheck
npm --prefix web test
```

### 4. Collect evidence outside CI

- **Database and Docker.** Use an isolated local database. After setting up the environment, run the commands below. Wait for both health values to be `ok` before loading. **The loader empties existing tables.** Load once on the disposable setup. Restart without reloading and check that data survives.
- **Timing.** Record the machine, data size, period or filters and commit. Capture the first run and three repeated runs. Report the individual timings and slowest case. Measure #1 at the API boundary and #3 through visible browser results.
- **Browser.** Check normal, empty, loading and failed requests, keyboard access and direct navigation for each permitted and denied role. Attach redacted screenshots using sample data.
- **Migration.** Separately test an upgrade from a populated starter database. Verify row counts and authorized reads before and after. Reloading would destroy the evidence of an upgrade.

```sh
docker compose config --quiet
docker compose up -d --build
docker compose ps
curl.exe http://localhost:4000/health
npm run db:load
npm run db:check
docker compose restart
docker compose ps
curl.exe http://localhost:4000/health
npm run db:check
```

The health examples use Windows `curl.exe`. On Linux or macOS use `curl`. Wait for readiness again after restarting.

## Pull request workflow

1. **Choose a branch owner.** Use the branch name in the issue checklist. M1 tracks contributors, reviewers, CI and unresolved decisions. Work progresses from assigned → in progress → review → verified → submitted. Mark a blocker with its owner and the decision needed.
2. **Start from current upstream `dev`.** Follow [CONTRIBUTING.md](../CONTRIBUTING.md) for the usual sync. Keep team planning files out of the upstream feature diff. If fork `dev` contains team-only commits, use the clean-base procedure below.
3. **Collaborate on the fork.** The owner creates the issue branch once. Contributors with write access fetch it, switch to it and pull with `--ff-only` before editing. Agree on file boundaries. If access is limited, send commits to the owner for integration. Avoid overwriting another member’s history.
4. **Review one complete issue.** Check `git status --short`, `git diff --cached` and `git diff --stat upstream/dev...HEAD`. Include tests, migrations and docs with their feature. The owner pushes the integrated branch to `Rikitu03` and opens **one upstream PR per issue** into `DevJom/hris-analytics-challenge-2:dev`. Several contributors can share that submission.
5. **Document and verify.** Use the submitting account in the title, for example `[Rikitu03] Issue 3: Team performance dashboard`. Write `Refs #3` in the body. Avoid auto-closing keywords. Complete [every template section](../.github/pull_request_template.md), including test steps, screenshots, docs, AI tools, prompts, mistakes, human corrections and verification.
6. **Track the checks on the latest commit.** The workflow runs on PR opening, reopening and new commits to an open PR. Standalone push runs target `main` and `dev`. For PRs into the fork, check [fork Actions](https://github.com/Rikitu03/hris-analytics-challenge-2/actions) and enable workflows if GitHub prompts. Upstream PRs use upstream Actions. First runs may await maintainer approval. Record that as pending.
7. **Hand off.** M1 collects links and evidence for the team’s submission to DevJom. If time expires, leave a draft with completed work, outstanding checks and exact next steps. The upstream maintainer handles merging.

### Clean-base example for an issue owner

Run once per clone if the `upstream` remote is missing. Confirm `origin` points to the team fork with `git remote -v`.

```sh
git remote add upstream https://github.com/DevJom/hris-analytics-challenge-2.git
```

In a clean checkout, use the issue’s own branch name. The example starts from the current interviewer branch. The restore command copies the team instructions into this working directory for local use. Run it only when those paths are absent on the issue branch and you have no local edits to them. Stage only the intended issue files.

```sh
git fetch upstream
git fetch origin
git switch --no-track -c issue-3-dashboard upstream/dev
git restore --source=origin/dev --worktree -- AGENTS.md CLAUDE.md docs/sprint-plan.md
git push -u origin issue-3-dashboard
```

If the team files show as untracked, leave them out of the feature commit. Other contributors joining this branch can restore the same three paths locally after fetching. Check the final PR diff for unrelated changes.

### Reviewer sign-off

Copy this checklist into the issue’s review notes.

- [ ] Issue, branch, commit, contributor and reviewer identified
- [ ] Acceptance criteria demonstrated, including a failure or boundary case
- [ ] Focused tests and full API/web checks recorded with counts
- [ ] Relevant setup, browser, database and timing evidence attached
- [ ] Assumptions, known gaps, docs and AI-use details included
- [ ] PR URL and latest CI result recorded, with any pending approval identified
