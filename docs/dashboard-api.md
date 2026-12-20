# Team dashboard API

For [issue #3](https://github.com/DevJom/hris-analytics-challenge-2/issues/3), call
`GET /dashboard` from the Next.js server through `web/lib/api.ts` with
`Authorization: Bearer <token>`. Use the current API build. No migration or new dependency is needed.

## Filters and access

| Query | Meaning |
| --- | --- |
| from, to | Required inclusive YYYY-MM-DD dates in Manila. One to 366 days per request to bound output. |
| departmentId, teamId, employeeId | Optional positive decimal integer IDs up to 2147483647, without leading zeros. Combined by intersection. Omission includes all visible records. |
| bucket | Optional day (default) or month. Monthly buckets include only selected days. |

Use each parameter once. Start without ID filters to obtain visible team, department and person labels. Keep the unfiltered choices when drilling down. Use team.people for comparison within a team. An employee filter also narrows the team summary. Use month for longer ranges and retain the original response for comparisons. A missing bucket outside employment has no eligible population.

The API checks the active account and current role on each request before reading the roster. Employees see only themselves, so even the team row is personal. Team leads see teams they lead via teams.lead_employee_id. HR and admin see all teams. This permits supervision without disclosing peers' behavior to employees. Current employees.team_id links to teams.department_id. There is no historical team membership table. No message content or contact details are returned.

## Responses

200 returns from, to and bucket strings and a data array of teams. IDs are integers and names are strings. Each team and person has a summary and an ascending trend array. Each trend item adds a date string (YYYY-MM-DD or YYYY-MM) to the same numeric fields. Preserve fractional values until display. Show null as unavailable. Treat empty data separately from failures.

`GET /dashboard?from=2026-06-01&to=2026-06-01&departmentId=3&teamId=2&employeeId=7`

```json
{
  "from": "2026-06-01", "to": "2026-06-01", "bucket": "day",
  "data": [{
    "id": 2, "name": "A", "department": {"id":3,"name":"B"},
    "summary": {"members":1,"workedDays":1,"messagesSent":5,"avgReplySeconds":20,"activeHours":8,"idleHours":1,"activeHoursPerWorkedDay":8,"restrictedMessages":3,"restrictedAppMinutes":1.5},
    "trend": [{"date":"2026-06-01","members":1,"workedDays":1,"messagesSent":5,"avgReplySeconds":20,"activeHours":8,"idleHours":1,"activeHoursPerWorkedDay":8,"restrictedMessages":3,"restrictedAppMinutes":1.5}],
    "people": [{
      "id": 7, "name": "Test One",
      "summary": {"members":1,"workedDays":1,"messagesSent":5,"avgReplySeconds":20,"activeHours":8,"idleHours":1,"activeHoursPerWorkedDay":8,"restrictedMessages":3,"restrictedAppMinutes":1.5},
      "trend": [{"date":"2026-06-01","members":1,"workedDays":1,"messagesSent":5,"avgReplySeconds":20,"activeHours":8,"idleHours":1,"activeHoursPerWorkedDay":8,"restrictedMessages":3,"restrictedAppMinutes":1.5}]
    }]
  }]
}
```

`GET /dashboard?from=1900-01-01&to=1900-01-31&bucket=month`

```json
{"from":"1900-01-01","to":"1900-01-31","bucket":"month","data":[]}
```

`GET /dashboard?from=2026-02-29&to=2026-03-01` returns 400.

```json
{"error":"Invalid dashboard filters or date range."}
```

All failures use a string error. Handle 400 for malformed, repeated or unknown filters, 401 for a missing or invalid session, 403 for inactive or unsupported accounts, 404 for nonexistent, incompatible or inaccessible ID combinations (same response to avoid revealing membership), and 500 for server errors. Reauthenticate on 401. Allow retries on server failure.

## Calculations and assumptions

See [metrics](metrics.md). In api/src/analytics/query.ts, PostgreSQL aggregates by employee and date. In summary.ts, the same reducer calculates each period and each bucket from daily numerators and denominators. Include both hire and end dates. Count distinct eligible members even on zero-activity days. Only the two averages below can be null.

| Field | Calculation |
| --- | --- |
| members, workedDays | Distinct employees employed at least one selected day, and sum of employee-days with attendance_logs by shift_date |
| messagesSent | Total messages by sender_id and sent_at, including soft deletions because the send occurred. Sent volume is outside the goal formulas. |
| avgReplySeconds | Sum of elapsed seconds divided by qualifying replies, null without replies. Join messages.reply_to_id to parent id even outside the period. Require different senders and reply inside the replier's clock window. |
| idleHours | Sum full idle_periods lengths for starts inside clock windows, all reasons, divided by 3600 |
| activeHours | Total clock hours less idleHours, with no separate break deduction |
| activeHoursPerWorkedDay | activeHours divided by workedDays, null without attendance |
| restrictedMessages | All restricted_message_events by sender and occurred_at (warned and blocked) divided by members |
| restrictedAppMinutes | Sum restricted app_usage.duration_seconds by started_at divided by 60 and by members |

Event windows run from Manila midnight until the next midnight after to, exclusive. Clock windows include time_in and exclude time_out. Missing time_out uses the effective shift_assignments row and shifts.end_time, advancing a day for overnight shifts. Assume valid non-overlapping shifts and a covering assignment for missing exits. Idle belongs to the shift even after midnight. Replies belong to the local reply day. A person has one member, so restricted fields are personal totals.

Worked example for M4 from dashboard.test.ts: three replies totaling 60 seconds and one taking 100 give 40 seconds pooled. Three worked days with 23 clock hours and three idle hours give 20/3 active hours per worked day. Six events and 180 restricted seconds over two members give three events and 1.5 minutes per member.

## Verification and performance

Run `npm --prefix api test -- test/dashboard.test.ts` for HTTP, roles, validation, pooling, zero and failure cases. From api with DATABASE_URL pointing at a local PostgreSQL test database, run `node --import tsx test/dashboard.postgres.ts`. This standalone check uses temporary tables and rolls back. It exercises overnight fallback, idle and reply boundaries, employment, deletion and restricted activity.

Parameterized Prisma SQL separates independent aggregates to avoid row multiplication. Two concurrent reads return only daily aggregates. Each transaction disables JIT locally after EXPLAIN ANALYZE showed over a second in compilation. The reads can see different snapshots during concurrent writes. No result cache or schema change.

Local PostgreSQL 17 seed with 100 employees, 12 teams, six departments, 1,169,646 messages, 209,264 idle periods, 10,972 logs, 542,092 app rows and 21,054 restricted events. Start the updated createApp on loopback, authenticate as admin and time fetch through JSON parsing. Single sequential samples in milliseconds with no browser rendering.

| Inclusive 2026 dates | Additional query | ms |
| --- | --- | ---: |
| June 1 to November 30 | bucket=month | 1251 |
| June 1 to November 30 | daily default | 1478 |
| November 1 to 30 | departmentId=1 | 312 |
| November 1 to 30 | teamId=1 | 236 |
| November 1 to 30 | employeeId=1 | 181 |

Both six-month views reported 1,169,195 sends across 12 teams. All sampled API times were below two seconds. M7 still needs to measure filter change through visible results, including rendering and concurrent requests.
