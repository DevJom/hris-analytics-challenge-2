# Goals frontend handoff — issue #4

M8's Goals page is available at `/goals`, in the existing authenticated app shell.
The sidebar uses the Lucide Target icon. The standalone preview and machine-specific
tools remain local.

## Connected page

Review screenshots (synthetic data, identities masked): [personal goals](screenshots/goals-personal.png), [team cards](screenshots/goals-teams.png), and [selected team](screenshots/goals-team.png).

M4 connected the page to `GET /goals` via the server-side `pageData` helper.
The first visit opens the latest visible goal month. An explicit month stays selected
even when empty. The month selector lists months with visible targets. Empty links
offer a shortcut to the latest available results. The API implements the role and missing-value rules described below.
The all-teams overview uses cards for team selection. After opening a team, viewers
with multiple permitted teams can use the dropdown to switch teams. Returning to
All teams restores the cards and hides the dropdown.
See [monthly API](metrics.md#monthly-api) for the current behavior.

### Reading the results

Personal, team and member views show the official attendance rate and a separate
breakdown of the schedule. In November, Billing Team worked 174 days against 161
expected (108.07%). Members attended 160 of 161 scheduled days (99.38%), missed
one and worked 14 extra. Only the official rate determines the goal status.

Team averages are labeled once per metric. HR and team leads see a count below
the team status when members fall behind on their own targets. The count covers
all members with a measured result for that metric, regardless of member filters.
For example, Billing averaged 1.11 late days per member in November, within the
limit of two. Two of the nine members exceeded their individual limits.

Active hours identify estimates and count the affected shifts when clock-outs are
missing. Approved overtime shows whether hours are within, at or over the limit.
The comparison uses the original values. Actuals normally show up to two decimals.
If 6.999 would look equal to a 7-hour minimum, the page shows 6.999. An inequality
preserves the distinction when even six decimal places would hide it.

### Search and member order

Team cards and the shared Member performance section have search-as-you-type
fields below their headings. Matching uses the displayed name, ignores case,
accents and extra whitespace, and accepts name words in either order. Counts show
matching results out of the supplied total; clearing the field restores the list.
Search filters only API-authorized results and does not change overview metrics,
month/team selection, membership, goal assessments or role access. No Apply button
or additional request is needed. An empty search result has its own message.

Members appear with the selected team's assigned leader first, followed by
alphabetical displayed full names. The API adds `isTeamLead` to existing authorized
member objects, comparing their ID with that team's `leadEmployeeId`; it adds no
query, extra member, exposed internal ID or broader permission. If the leader is
not a member, nobody is inserted. Older responses without the flag sort normally.
HR and team leads see the assigned lead on each team card and below the department
in the team overview. Both use the same `isTeamLead` flag as the member list.
If no authorized member has that flag, the name is omitted. The member search resets when opening
a different team; team search is retained when returning to the gallery. Admin
continues to see team aggregates without the member section.

Both lists also share Status and Sort by controls. They apply immediately, together
with name search. Status supports all results, any Behind goal, every supplied goal
On track (requires at least one goal), and any No data goal. Missing measurements
are not counted as Behind. Most behind/on-track sorts count goal assessments,
with alphabetical ties; they do not compare raw values across different metrics.
Explicit sorting overrides leader pinning while keeping the leader badge visible.
The default member order remains leader first, then displayed full name.

Clear filters resets only its own list's search, status and ordering. It is disabled
at the defaults and never changes the month, selected team, view or overall KPI
summary. Each control has a label and updates the matching count. The same filter
bar is reused for team cards and authorized member lists. No API change is needed
for this extension.

Verification for this change (20 December 2026): focused tests pass with
`npm --prefix web test -- test/goals.test.ts` (27 cases) and
`npm --prefix api test -- test/goals.test.ts` (20 cases). Both packages' full
`lint`, `typecheck` and `test` commands pass: 142 web tests and 418 API tests.
Commands ran through the checkout's local Node 22 wrapper on D:.

Four local browser scenarios pass against the connected API: HR live team/member
search and ordering, mobile member layout, Admin search without member disclosure,
and Team Lead member search/order. They cover typing and clearing without Apply,
case-insensitive matching, no-match messages, retained input focus and opening
filtered member rows. The extended run also checks combined status/name filters,
count-based team ranking, alphabetical member sorting, and Clear filters restoring
the search, status and default order while retaining the selected month/team URL.
Clearing returns focus to search. Default member ordering is restored for HR and
Team Lead views. Sample-data screenshots remain local in
`.tools/goals-search-evidence/` for review and attachment to the PR. The database
was not reloaded; only the local API image was rebuilt for the new flag.

AI verification corrections: the first cold API/page request temporarily failed;
the warmed API and page were checked directly before rerunning the browser checks.
The initial browser assertion selected goal-count text along with member names;
its selector was narrowed to the member identity before the successful run.
No production behavior was changed to bypass either check.

## Original M8 handoff before connection

<details>
<summary>Historical notes and checks from the original frontend handoff</summary>

The page uses the real account from `getViewer()` and shows the temporary message
**Goals data is not available yet.** There are no synthetic names, teams, targets,
results, statuses or simulation controls in the application. The seven metric
headings and units are presentation metadata from `docs/metrics.md`.

This is a frontend handoff, **not a completed issue #4 submission**. M4 still needs
to provide calculated actuals, targets, assessments, authorized teams and members.
No unimplemented endpoint is requested. Not connected is kept separate from a
successful response containing no goals, from a request error and from an
individual metric with no measured value.

## Connect with M4

Replace the marked TODO and `result` in `web/app/(app)/goals/page.tsx` with a
server-side call through `web/lib/api.ts`. Do not fetch the API from the client or
move authorization into the browser. Adapt the agreed response to `GoalDataState`
and `GoalsResponse` in `web/lib/goals.ts`:

- `state: 'ready'`: `data.month`, the viewer's `personal` goals, and `teams` containing
  only teams authorized by the API for that month.
- `state: 'error'`: temporary retrieval failure; the page offers Retry while keeping
  the month/view/team. Preserve the existing app's expired-session redirect policy.
- A personal subject uses its real `employeeNo`, `name`, optional `position` and
  goals. Personal data is displayed only when its employee number matches the viewer.
- Each team uses its numeric `id`, `name`, optional `department`, `memberCount`,
  goals and optional authorized member subjects.
- A goal includes its documented metric code, numeric target, numeric or null actual,
  and API-provided status: `on_track`, `behind` or `no_data`. The frontend does not
  calculate attendance, reply times or other actuals and does not re-assess status
  after rounding. The optional `attendance` object carries `workedDays` and
  `expectedDays` for the explanation under the percentage.

This is a proposed presentation adapter, not a mandate for M4's public endpoint
shape. Agree on the contract and adapt it at the server boundary before connecting.
M4 must enforce employee/self, lead/team and other role scope in the API. The
frontend's query and display restrictions are additional checks, not authorization.

## Role decisions still to confirm

Employee view is personal only, with a month selector. Team leads receive My goals,
Team goals and authorized member results. The UI supports multiple teams supplied
by the API rather than assuming an employee's membership `teamId` is every team
they lead. A single permitted team opens directly.

Based on the team's discussion, HR has all authorized team/member results and Admin
has own goals plus team aggregates, without member details. These broader role
policies remain proposals pending owner/M4 agreement. Issue #5's identity-field
masking rules do not decide KPI access. Until data is connected, no other person's
performance is exposed by this page.

Undefined averages display `—` and **No data**, separately from a measured zero.
Confirm this third presentation state with M4. API assessments must honor equality
and comparisons before display rounding, as specified in the metric rules.

## Files and behavior

The route and optional `loading.tsx` assemble four scoped component modules:
`goal-workspace`, `goal-summary-section`, `goal-breakdown-section` and
`goal-member-list`. Smaller month, scope and team-card controls stay inside the
workspace rather than becoming individual files. Component exports use PascalCase;
file names use the contributor's `goal-...` convention.

`goals.module.css` owns the page's larger typography, pronounced borders/shadows,
rounder cards and responsive layout. The existing global stylesheet and app shell
are unchanged. Motion includes a 460ms scope highlight/layout transition, 600ms
card expansion and 520ms member disclosures; reduced-motion preferences disable it.

The selected month defaults to the current Manila calendar month. URL parameters
are `month=YYYY-MM`, optional `view=team`, and optional numeric `team`. Employees
cannot select a team through query parameters. Month changes use Next navigation
and the loading state; view/team selection preserves the month and last permitted
team. No empty array or zero count is used to pretend the API has returned data.

## Validation and reviewer evidence

Frontend cases belong in `web/test/goals.test.ts` and use independent synthetic
fixtures only in the tests. Run the focused file, then all normal API/web lint,
typecheck and test commands from AGENTS.md. Browser evidence should cover the
authenticated original accounts, navigation, month/view persistence, keyboard
controls, mobile layout and the current not-connected state. Full real-data team,
member, loading/error and cross-team denial checks remain pending M4's API.

Use browser screenshots with sample accounts for visible changes. Do not include
tokens, environment files or personal-machine configuration in evidence or commits.
The standalone preview's fixture scenarios are design evidence, not proof that
the integrated page is connected to or authorized by the API.

AI use: Codex implemented the user's reviewed wireframes and motion, ported them
to the existing Next.js app, kept fixtures out of application code, added real
frontend tests and left integration comments for M4. The user specifically asked
to exclude local setup changes, reuse the existing shell/style and leave committing
and pushing to them. No manual code edits by the user were made during integration.
The proposed Admin/HR access was documented as provisional rather than treated as
an established requirement. Local setup edits to the root README and `.gitignore`
were removed from the feature; checkout-only exclusions keep those tools private.

### Integration verification, 20 December 2026

Run from the repository root with the existing local Node 22 wrapper:

```powershell
.\.tools\dev.cmd npm.cmd --prefix web test -- test/goals.test.ts
.\.tools\dev.cmd npm.cmd --prefix api run lint
.\.tools\dev.cmd npm.cmd --prefix api run typecheck
.\.tools\dev.cmd npm.cmd --prefix api test
.\.tools\dev.cmd npm.cmd --prefix web run lint
.\.tools\dev.cmd npm.cmd --prefix web run typecheck
.\.tools\dev.cmd npm.cmd --prefix web test
```

All pass: focused Goals **18/18**, complete API **17/17** in four files, complete
web **87/87** in eight files, and both lint/type checks. Vitest emits an existing
Vite configuration compatibility warning; it does not fail the run.

The local browser check
`.\.tools\dev.cmd node .tools/check-goals-integration.cjs` passes eight scenarios:
the four original seeded account roles, native keyboard month changes with
scope/reload persistence, layouts at 390px and 320px, and reduced motion. Desktop
and mobile screenshots were visually inspected. Screenshots remain local under
`.tools/goals-integration-evidence/`, including `employee-personal-empty.png` and
`mobile-320.png`; attach suitable sample-account images when preparing the PR.

The browser evidence covers the integrated not-connected state. Loaded team-card
and member-row motion still needs a browser check against M4's agreed responses
after connection. Display tests cover supplied actuals/targets/statuses, missing
values and the distinct loading/empty/error states. No backend authorization,
metric calculation, database load or production deployment is claimed here.

Material instructions: implement the reviewed Goals wireframes inside the existing
app; preserve its theme and navigation; use larger type, clearer boundaries and
rounder cards; retain smooth scope/card/member transitions; show an ordinary
unconnected state without synthetic records; keep local setup and preview private;
leave commit/push to the contributor. No unresolved check failures remain.

</details>
