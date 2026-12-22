# Dashboard frontend review

Refs #3 · `feat/dashboard-ui` synced with team `dev` at `8bb4f80`.

## What the page shows

Open [Dashboard](http://localhost:3000/dashboard) after signing in. The server calls the [dashboard API](dashboard-api.md) through `web/lib/api.ts`. The initial range is November 1–30, 2026, the latest month in the supplied records. The URL stores inclusive Manila dates. A selection of 1–62 days uses daily trends. Longer selections use monthly trends with partial months limited to selected days. The API limits the range to 366 days.

The API limits the roster before aggregation. Employees have a personal view, team leads see the teams they supervise, and HR and Admin can compare all teams. The frontend filters those authorized teams locally by department. Selecting a team or person updates the charts without another request. The arrow beside the heading returns focus to the selected row. Its tooltip and accessible name identify the destination. Search and sort affect the comparison list only.

The cards and trends sum personal activity. Team rows use the API's restricted counts and minutes per member, plus the pooled average reply time in seconds. The page never averages team averages. Sent messages include soft deletions. Active and idle percentages use total clocked hours. Without logged hours the chart shows no percentage. Missing replies are unavailable and measured zeros stay visible.

## Reproduce the checks

1. Use the [README setup](../README.md#set-up) and seeded data. As Admin, verify 12 teams and 97 employees in November, with 184,226 sent messages and 3,282 restricted messages. Select **Customer Care**, confirm four teams, and open **Care Team A**. Expect 12 employees and 25,713 sent messages. Sort employees by name, search for a name and open a result. Use the back arrow and confirm the selected employee has focus in the filtered, sorted list. Return to the overview and confirm the same four teams and November dates.
2. Search for a missing name, clear the search, sort average replies and switch chart metrics. Focus the trend line and inspect individual points with the arrow keys. Check that mobile comparisons fit without horizontal scrolling.
3. Select **All 6 months** for June–November 2026. Expect 100 employees, 12 teams, 1,169,195 sent messages and monthly trends. Reopen the picker and check the selected range. Enter a reversed range, verify **Apply dates** is disabled, then cancel and confirm the original dates remain. Try a single day and January 1900. Reset the empty view. A delayed July response must not replace a newer October selection.
4. Repeat with HR, Team lead and Employee. The supplied lead saw one team. The employee had no peer list. Check **Retry** after a failed dashboard request. A local isolated test returned HTTP 503 once and an empty success response on retry. No faults were injected into the shared API.

**Observation.** In November, Care Team B sent 24,238 messages and averaged 549.49 seconds per qualifying reply. Care Team A sent 25,713 and averaged 193.64 seconds. Comparable message volumes accompanied very different reply times. These values alone do not explain the difference.

## Performance

Local Windows machine, Intel Core i5-1135G7, Node 22.24.0, production Next.js server and headless Chrome at 1440 × 900. Docker served the merged API and the existing PostgreSQL seed with 100 employees across 12 teams. Timings were recorded during dashboard development on base `188e133`, before the final interface refinements and dependency update. The browser measured from the selection click until the expected result appeared, followed by two animation frames. Each round switched from November to June–November, returned to November, then selected Customer Care and cleared it.

| Filter change | First (ms) | Second | Third | Fourth |
| --- | ---: | ---: | ---: | ---: |
| Six months, monthly trend | 2,180 | 1,675 | 1,678 | 1,824 |
| November, daily trend | 594 | 562 | 1,020 | 770 |
| Customer Care | 74 | 58 | 40 | 41 |

Three of four six-month selections finished within two seconds. The initial check using a Playwright locator wait recorded 1,908, 2,391, 1,893 and 1,878 ms. The table uses frame-by-frame checks to reduce polling delay. Separate six-month API requests through JSON parsing took 1,282, 1,282, 1,355 and 1,424 ms. The broadest range can exceed the target. No private responses are cached across users.

## Evidence

- [Overview](screenshots/dashboard-overview.png) · [Monthly trend](screenshots/dashboard-monthly.png) · [Team view](screenshots/dashboard-team.png)
- The dashboard, **Employees**, [Payroll](screenshots/payroll-heading.png) and [Goals](screenshots/goals-heading.png) use the same `PageTitle` component. Chrome checks at six viewport sizes confirmed matching font, weight, line height, letter spacing, color and responsive sizes of 24, 30 and 36 pixels, including team and employee details.
- [Back button on employee details](screenshots/dashboard-back.png) · Checked row focus, search, sort order, date and department after returning from employee and team details at 320, 390, 768, 1024 and 1440 pixels. Tested keyboard activation with Enter.
- [Phone](screenshots/dashboard-phone.png) · [Mobile comparison](screenshots/dashboard-list.png) · [Date picker](screenshots/dashboard-dates.png) · [Retry state](screenshots/dashboard-error.png)
- Chrome checks covered 320, 390, 768, 1024, 1280 and 1440 pixels. Profile details are hidden and employee identities are blurred.

Run from the repository root with Node 22. For the API tests, set `JWT_SECRET` in the test process to the test-only setting used in the CI workflow.

```sh
npm --prefix web test -- test/dashboard.test.ts --reporter=verbose
npm --prefix api run lint
npm --prefix api run typecheck
npm --prefix api test
npm --prefix api run build
npm --prefix web run lint
npm --prefix web run typecheck
npm --prefix web test
npm --prefix web run build
```

The 14 dashboard tests are included in 156 passing web tests. All 440 API tests passed. Both packages passed lint, type checks and production builds after the navigation and date picker changes.

For the team PR check, an isolated copy of `origin/dev` at `8bb4f80` included the 15 changed web source and test files. With the updated lockfile and Next.js configuration, a clean web install passed lint, type checking, all 156 web tests and the production build. The API had no changes between the two base revisions.

## AI assistance

After feedback on the two navigation controls, Codex replaced them with one arrow and restored the previous list on return. The browser check initially assumed Care Team D had the same number of employees as Care Team A. The November team view confirmed 11 employees for Care Team D and the corrected check passed.

The contributor requested the bluish-teal dashboard design, live M3 data, interactive charts and in-page navigation. Codex implemented the frontend and checked it with Vitest, TypeScript, ESLint, Next.js and Playwright. The first date label used different spaces in Chrome and Node. Codex normalized the spaces and verified hydration again. The first empty-state check assumed December had no employees. Using the API's documented pre-employment range distinguished missing data from zero activity. No manual contributor edits were reported.
