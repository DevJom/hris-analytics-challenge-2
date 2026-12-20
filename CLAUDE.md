# Claude Code instructions for Kalinaw HRIS

@AGENTS.md

Use the shared contributor instructions above for branch scope, coding conventions, payroll and analytics rules, test coverage and PR evidence. See the [sprint plan](docs/sprint-plan.md) for member assignments and issue-specific checks.

## Test a contribution

Run Claude Code from the repository root. Replace the issue and file scope in this example with your own.

```sh
claude "Write and run tests for my changes to issue #3 in the dashboard filters. Follow AGENTS.md. Add meaningful Vitest cases, run focused tests and the complete API and web checks, and report coverage and failures. Leave the edits for my review."
```

Inside an existing session, paste just the quoted instruction. Check the current diff and issue requirements before editing. If only test work was requested, report defects in production code for the contributor to resolve. Preserve other contributors' files.

After writing the tests, run the following from the root with dependencies installed. The full list and setup commands are in [AGENTS.md](AGENTS.md).

```sh
npm --prefix api run lint
npm --prefix api run typecheck
npm --prefix api test
npm --prefix web run lint
npm --prefix web run typecheck
npm --prefix web test
```

List the tests you wrote and the cases each covers. Include any manual checks still needed and a short, factual AI-use note for the PR author.
