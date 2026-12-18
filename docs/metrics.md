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
