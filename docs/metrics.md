# Metrics

Goals use seven metrics. The `kpi_metrics` table lists them. The `goals` table holds a target for each metric, each month, for each team and for each employee.

## General rules

- **Day.** A day is a calendar date in Philippine time (Asia/Manila, UTC+08:00). For attendance, use the log's `shift_date`. A night shift belongs to the date it starts.
- **Month.** A month is a calendar month in Philippine time. `goals.month` is the first day of the month.
- **Worked day.** A day with an attendance log.
- **Scheduled day.** A day that is not one of the employee's rest days, from `shift_assignments`.
- **Team members.** Employees whose `team_id` is the team, counted only for the days they were employed (from `hire_date` to `end_date`).
- **Team value.** For a rate or an average (attendance rate, average reply time, active hours), pool every member's data first, then divide. For a count (late days, restricted messages, restricted app minutes, overtime hours), add up the members' totals and divide by the number of members.
- **On track.** A goal is on track when the actual value meets the target: actual ≥ target when `higher_is_better` is true, and actual ≤ target when it is false.

## The metrics

### Attendance rate (`attendance_rate`, percent, higher is better)

worked days ÷ expected workdays × 100

Expected workdays are scheduled days while employed, minus holidays and minus days covered by approved leave.

### Late days (`late_days`, days, lower is better)

The number of worked days where time in is after the scheduled shift start. There is no grace period.

### Average reply time (`avg_reply_time`, seconds, lower is better)

For each message that replies to another message (`reply_to_id` is set) written by **someone else**: seconds from the first message's `sent_at` to the reply's `sent_at`. Take the average.

- The reply counts for the person who wrote the reply, in the month the reply was sent.
- Count only replies sent while the replier was clocked in.
- Replies to your own message do not count.

### Active hours per worked day (`active_hours`, hours, higher is better)

(clocked-in time − idle time) ÷ worked days

- Clocked-in time is time out − time in. If time out is missing, use the scheduled shift end.
- Idle time is the length of each idle period (`idle_periods`) that starts while the person is clocked in. Every idle reason counts, including lunch and breaks.

### Restricted messages (`restricted_messages`, count, lower is better)

The number of rows in `restricted_message_events` sent by the person, both `warned` and `blocked`, by the Philippine date of `occurred_at`.

### Restricted app minutes (`restricted_app_minutes`, minutes, lower is better)

The total `duration_seconds` ÷ 60 of `app_usage` rows with category `restricted`, by the Philippine date of `started_at`.

### Approved overtime hours (`approved_overtime_hours`, hours, lower is better)

The total length (end_at − start_at) of overtime requests with status `approved`, by `shift_date`.

## Monthly API

The authenticated `GET /goals` returns the latest month with a visible personal or team
target, falling back to the current Manila month if none exists. Use `?month=2026-06`
to choose a month and optionally `&team=1` to narrow team results. The personal result
always belongs to the viewer. The page fetches the authorized month once and switches
between its teams locally.

Employees see themselves. Team leads also see teams they lead and those teams' members.
HR sees all teams and members. Admin sees all team aggregates without member details.
The API checks the current account and limits membership to employees whose employment
overlaps the month, including former employees during eligible dates.

Each result in `personal.goals`, `teams[].goals` or `teams[].members[].goals` looks like
this synthetic example.

```json
{"metric":"late_days","target":2,"actual":1,"unit":"days","higherIsBetter":false,"status":"on_track"}
```

The response includes `availableMonths`, a newest-first list of months with visible targets.
An empty month returns `personal: null` and `teams: []` alongside that list so the
viewer can return to the latest available results.
Invalid filters return 400, missing or invalid authentication returns 401 and inactive
accounts or unauthorized team IDs return 403. Errors have an `error` string.

## Interpretation and verification

Compare before display rounding. A zero denominator gives a null actual and `no_data`
for review. A measured zero remains numeric. Attendance includes worked holidays in
the numerator so 21 worked days over 20 expected days shows 105%. Include both paid
and unpaid approved leave when excluding expected days.

Clock intervals include clock-in and exclude clock-out. Use scheduled end for a missing
clock-out, including overnight shifts. Attribute the full idle duration to the worked
shift if it starts within that interval. Count eligible replies by Manila send month,
including replies to earlier messages and retained rows marked deleted. Include members
with zero events in per-member denominators.

Run `npm --prefix api test -- test/goals.test.ts` and `npm --prefix web test -- test/goals.test.ts`.
With the supplied seed, check June through November as HR. Count team goals and member
goals once, excluding the duplicate viewer summary. The six counts are 756, 763, 763,
770, 770 and 763. Check December for an empty month and request another team's ID as a
lead to verify denial.

Run `npm --prefix api run test:database` against a local PostgreSQL instance configured
in `api/.env`. This separate Vitest suite executes the real aggregation with synthetic
temporary tables scoped to a transaction. It leaves the seeded public tables unchanged.
It covers employment and Manila boundaries, overnight shifts, missing clock-outs,
overlapping leave and holidays, reply eligibility, idle interval rules, restricted
events and approved overtime. The regular suites run without a database.

The all-teams summary counts teams meeting targets. Identical counts in different
months do not mean identical actuals. Open a team or My goals to see actual values.
During verification, HR's restricted-message counts for June through November were
20, 18, 11, 15, 17 and 10, while attendance remained 100% in each month.
