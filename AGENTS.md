# Kalinaw HRIS contributor instructions

Read [the assignment](ASSIGNMENT.md), [contribution rules](CONTRIBUTING.md), the assigned upstream issue and the relevant [sprint plan](docs/sprint-plan.md) section. Check the current branch, working tree and existing tests before editing. Resolve uncertainty with a small, documented assumption. Record conflicting requirements for the issue owner.

## Work within one issue

- Work on the named issue branch in the fork. Coordinate shared files with the issue owner. Preserve teammates’ edits and keep unrelated improvements in a separate note or change.
- Follow the existing TypeScript patterns. The API uses Express and Prisma with PostgreSQL. The web app uses the Next.js App Router and Tailwind. Keep API calls on the server through `web/lib/api.ts`. Enforce access in the API even when the UI hides a control.
- Validate input and date ranges, select only the fields needed, batch queries, and measure on the full data when a time target applies. Keep public endpoint behavior compatible unless the issue changes it.
- Read [payroll rules](docs/payroll-rules.md) and [metrics](docs/metrics.md) before changing calculations. Separate Manila event dates from shift dates. Round each pay line once to centavos using half-up rounding. Check changes against closed payslips.
- Use synthetic fixtures. Keep keys, tokens, personal records, environment files and generated clients out of commits, logs and screenshots. Use a disposable database for reloads. `npm run db:load` empties tables.
- For schema changes, edit `api/prisma/schema.prisma`, create a named migration as described in CONTRIBUTING and test both fresh and existing data. Include the migration and setup instructions in the same change.

## Write and run tests for my changes

When asked to **write and run tests for my changes**, follow this procedure. The issue number and assigned files define the scope.

1. Inspect staged, unstaged and untracked work plus committed changes against the agreed base. On a shared branch, identify the contributor's files or commits before assigning test coverage. Map each changed behavior to an expected observable result from the issue.
2. Add or extend real Vitest cases in `api/test/**/*.test.ts` or `web/test/**/*.test.ts`. Match existing imports and naming. Cover the happy path, a boundary or invalid input, and a failure or denied role where relevant. For a bug, reproduce the failure before the fix when feasible. Use fixed dates and independent expected values.
3. Run each affected test file, then both complete suites and both lint and type checks below. Verify the new test names were discovered. Investigate failures. Never weaken expectations, skip a failing test, use `.only` or claim an unrun check passed.
4. For browser, database, timing or Docker behavior, perform the plan's additional checks where possible. Report prerequisites and gaps. A configuration-only change can use a reproducible smoke test. Avoid placeholder tests for documentation.
5. Report changed test paths, cases covered, exact commands, pass/fail counts, unresolved failures and manual evidence. Keep the tests in the issue change. Leave committing, pushing and opening PRs to the owner unless explicitly requested.

Start an interactive Codex session from the root with a scoped instruction, for example

```sh
codex "Write and run tests for my changes to issue #1 in api/src/payroll. Follow AGENTS.md. Report any defects, run both packages' full checks and leave edits for my review."
```

From the repository root, install dependencies once per fresh checkout or after a lockfile change. Use Node 22 to match CI.

```sh
npm --prefix api ci
npm --prefix web ci
```

For a focused run, substitute your test path relative to its package. These examples use starter files.

```sh
npm --prefix api test -- test/dates.test.ts
npm --prefix web test -- test/format.test.ts
```

Run every command before handing off. Resolve each failure and repeat the checks after the final edit.

```sh
npm --prefix api run lint
npm --prefix api run typecheck
npm --prefix api test
npm --prefix web run lint
npm --prefix web run typecheck
npm --prefix web test
```

## Submit evidence

Use a small present-tense commit message. Update README and the relevant docs for behavior or setup changes. Follow [the PR template](.github/pull_request_template.md), use `Refs #N` with the upstream issue number, and include screenshots for visible changes. Record tools, material prompts, AI errors, manual corrections and how you verified the outcome. Keep review evidence truthful. Only the upstream maintainer merges the submission.
