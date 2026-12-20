-- Data checks. Each check counts problems. All counts must be 0.
\pset footer off

\echo 'Rows per table'
SELECT table_name AS "table", rows FROM (
SELECT 'departments', count(*) FROM departments
UNION ALL SELECT 'positions', count(*) FROM positions
UNION ALL SELECT 'shifts', count(*) FROM shifts
UNION ALL SELECT 'teams', count(*) FROM teams
UNION ALL SELECT 'employees', count(*) FROM employees
UNION ALL SELECT 'employee_personal_info', count(*) FROM employee_personal_info
UNION ALL SELECT 'emergency_contacts', count(*) FROM emergency_contacts
UNION ALL SELECT 'users', count(*) FROM users
UNION ALL SELECT 'shift_assignments', count(*) FROM shift_assignments
UNION ALL SELECT 'holidays', count(*) FROM holidays
UNION ALL SELECT 'attendance_logs', count(*) FROM attendance_logs
UNION ALL SELECT 'leave_types', count(*) FROM leave_types
UNION ALL SELECT 'leave_balances', count(*) FROM leave_balances
UNION ALL SELECT 'leave_requests', count(*) FROM leave_requests
UNION ALL SELECT 'overtime_requests', count(*) FROM overtime_requests
UNION ALL SELECT 'pay_periods', count(*) FROM pay_periods
UNION ALL SELECT 'payroll_settings', count(*) FROM payroll_settings
UNION ALL SELECT 'payslips', count(*) FROM payslips
UNION ALL SELECT 'channels', count(*) FROM channels
UNION ALL SELECT 'channel_members', count(*) FROM channel_members
UNION ALL SELECT 'messages', count(*) FROM messages
UNION ALL SELECT 'restricted_message_events', count(*) FROM restricted_message_events
UNION ALL SELECT 'idle_periods', count(*) FROM idle_periods
UNION ALL SELECT 'app_usage', count(*) FROM app_usage
UNION ALL SELECT 'kpi_metrics', count(*) FROM kpi_metrics
UNION ALL SELECT 'goals', count(*) FROM goals
) AS t(table_name, rows);

CREATE TEMP TABLE results (ord serial, check_name text, problems bigint);

INSERT INTO results (check_name, problems)
SELECT 'personal information is encrypted', count(*)
FROM employee_personal_info WHERE NOT is_encrypted
  OR birth_date NOT LIKE 'v1:%' OR sex NOT LIKE 'v1:%'
  OR civil_status NOT LIKE 'v1:%' OR mobile_number NOT LIKE 'v1:%'
  OR personal_email NOT LIKE 'v1:%' OR home_address NOT LIKE 'v1:%'
  OR sss_number NOT LIKE 'v1:%' OR philhealth_number NOT LIKE 'v1:%'
  OR pagibig_number NOT LIKE 'v1:%' OR tin NOT LIKE 'v1:%'
  OR bank_name NOT LIKE 'v1:%' OR bank_account_number NOT LIKE 'v1:%';

INSERT INTO results (check_name, problems) SELECT 'no table is empty', (CASE WHEN EXISTS (SELECT 1 FROM departments) THEN 0 ELSE 1 END) + (CASE WHEN EXISTS (SELECT 1 FROM positions) THEN 0 ELSE 1 END) + (CASE WHEN EXISTS (SELECT 1 FROM shifts) THEN 0 ELSE 1 END) + (CASE WHEN EXISTS (SELECT 1 FROM teams) THEN 0 ELSE 1 END) + (CASE WHEN EXISTS (SELECT 1 FROM employees) THEN 0 ELSE 1 END) + (CASE WHEN EXISTS (SELECT 1 FROM employee_personal_info) THEN 0 ELSE 1 END) + (CASE WHEN EXISTS (SELECT 1 FROM emergency_contacts) THEN 0 ELSE 1 END) + (CASE WHEN EXISTS (SELECT 1 FROM users) THEN 0 ELSE 1 END) + (CASE WHEN EXISTS (SELECT 1 FROM shift_assignments) THEN 0 ELSE 1 END) + (CASE WHEN EXISTS (SELECT 1 FROM holidays) THEN 0 ELSE 1 END) + (CASE WHEN EXISTS (SELECT 1 FROM attendance_logs) THEN 0 ELSE 1 END) + (CASE WHEN EXISTS (SELECT 1 FROM leave_types) THEN 0 ELSE 1 END) + (CASE WHEN EXISTS (SELECT 1 FROM leave_balances) THEN 0 ELSE 1 END) + (CASE WHEN EXISTS (SELECT 1 FROM leave_requests) THEN 0 ELSE 1 END) + (CASE WHEN EXISTS (SELECT 1 FROM overtime_requests) THEN 0 ELSE 1 END) + (CASE WHEN EXISTS (SELECT 1 FROM pay_periods) THEN 0 ELSE 1 END) + (CASE WHEN EXISTS (SELECT 1 FROM payroll_settings) THEN 0 ELSE 1 END) + (CASE WHEN EXISTS (SELECT 1 FROM payslips) THEN 0 ELSE 1 END) + (CASE WHEN EXISTS (SELECT 1 FROM channels) THEN 0 ELSE 1 END) + (CASE WHEN EXISTS (SELECT 1 FROM channel_members) THEN 0 ELSE 1 END) + (CASE WHEN EXISTS (SELECT 1 FROM messages) THEN 0 ELSE 1 END) + (CASE WHEN EXISTS (SELECT 1 FROM restricted_message_events) THEN 0 ELSE 1 END) + (CASE WHEN EXISTS (SELECT 1 FROM idle_periods) THEN 0 ELSE 1 END) + (CASE WHEN EXISTS (SELECT 1 FROM app_usage) THEN 0 ELSE 1 END) + (CASE WHEN EXISTS (SELECT 1 FROM kpi_metrics) THEN 0 ELSE 1 END) + (CASE WHEN EXISTS (SELECT 1 FROM goals) THEN 0 ELSE 1 END);

INSERT INTO results (check_name, problems) SELECT 'every link points to a real row',
  (SELECT count(*) FROM employees x WHERE x.team_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM teams y WHERE y.id = x.team_id))
  + (SELECT count(*) FROM employees x WHERE x.position_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM positions y WHERE y.id = x.position_id))
  + (SELECT count(*) FROM employees x WHERE x.manager_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM employees y WHERE y.id = x.manager_id))
  + (SELECT count(*) FROM teams x WHERE x.lead_employee_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM employees y WHERE y.id = x.lead_employee_id))
  + (SELECT count(*) FROM teams x WHERE x.department_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM departments y WHERE y.id = x.department_id))
  + (SELECT count(*) FROM employee_personal_info x WHERE x.employee_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM employees y WHERE y.id = x.employee_id))
  + (SELECT count(*) FROM emergency_contacts x WHERE x.employee_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM employees y WHERE y.id = x.employee_id))
  + (SELECT count(*) FROM users x WHERE x.employee_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM employees y WHERE y.id = x.employee_id))
  + (SELECT count(*) FROM shift_assignments x WHERE x.employee_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM employees y WHERE y.id = x.employee_id))
  + (SELECT count(*) FROM shift_assignments x WHERE x.shift_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM shifts y WHERE y.id = x.shift_id))
  + (SELECT count(*) FROM attendance_logs x WHERE x.employee_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM employees y WHERE y.id = x.employee_id))
  + (SELECT count(*) FROM leave_balances x WHERE x.employee_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM employees y WHERE y.id = x.employee_id))
  + (SELECT count(*) FROM leave_requests x WHERE x.employee_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM employees y WHERE y.id = x.employee_id))
  + (SELECT count(*) FROM leave_requests x WHERE x.reviewed_by IS NOT NULL AND NOT EXISTS (SELECT 1 FROM employees y WHERE y.id = x.reviewed_by))
  + (SELECT count(*) FROM overtime_requests x WHERE x.employee_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM employees y WHERE y.id = x.employee_id))
  + (SELECT count(*) FROM overtime_requests x WHERE x.reviewed_by IS NOT NULL AND NOT EXISTS (SELECT 1 FROM employees y WHERE y.id = x.reviewed_by))
  + (SELECT count(*) FROM payslips x WHERE x.employee_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM employees y WHERE y.id = x.employee_id))
  + (SELECT count(*) FROM payslips x WHERE x.pay_period_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pay_periods y WHERE y.id = x.pay_period_id))
  + (SELECT count(*) FROM channel_members x WHERE x.employee_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM employees y WHERE y.id = x.employee_id))
  + (SELECT count(*) FROM channel_members x WHERE x.channel_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM channels y WHERE y.id = x.channel_id))
  + (SELECT count(*) FROM messages x WHERE x.sender_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM employees y WHERE y.id = x.sender_id))
  + (SELECT count(*) FROM messages x WHERE x.channel_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM channels y WHERE y.id = x.channel_id))
  + (SELECT count(*) FROM messages x WHERE x.reply_to_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM messages y WHERE y.id = x.reply_to_id))
  + (SELECT count(*) FROM restricted_message_events x WHERE x.sender_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM employees y WHERE y.id = x.sender_id))
  + (SELECT count(*) FROM restricted_message_events x WHERE x.message_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM messages y WHERE y.id = x.message_id))
  + (SELECT count(*) FROM idle_periods x WHERE x.employee_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM employees y WHERE y.id = x.employee_id))
  + (SELECT count(*) FROM app_usage x WHERE x.employee_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM employees y WHERE y.id = x.employee_id))
  + (SELECT count(*) FROM goals x WHERE x.employee_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM employees y WHERE y.id = x.employee_id))
  + (SELECT count(*) FROM goals x WHERE x.team_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM teams y WHERE y.id = x.team_id))
  + (SELECT count(*) FROM goals x WHERE x.kpi_metric_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM kpi_metrics y WHERE y.id = x.kpi_metric_id));

INSERT INTO results (check_name, problems)
SELECT 'time out is after time in', count(*) FROM attendance_logs WHERE time_out IS NOT NULL AND time_out <= time_in;

INSERT INTO results (check_name, problems)
SELECT 'no attendance overlaps another for the same person', count(*) FROM (
  SELECT time_in, lag(coalesce(time_out, time_in)) OVER (PARTITION BY employee_id ORDER BY time_in) AS prev_out
  FROM attendance_logs
) a WHERE prev_out >= time_in;

INSERT INTO results (check_name, problems)
SELECT 'attendance only while employed', count(*)
FROM attendance_logs a JOIN employees e ON e.id = a.employee_id
WHERE a.shift_date < e.hire_date OR (e.end_date IS NOT NULL AND a.shift_date > e.end_date);

INSERT INTO results (check_name, problems)
SELECT 'attendance only on scheduled workdays', count(*)
FROM attendance_logs a
WHERE NOT EXISTS (
  SELECT 1 FROM shift_assignments s
  WHERE s.employee_id = a.employee_id
    AND a.shift_date BETWEEN s.effective_from AND coalesce(s.effective_to, '9999-12-31')
    AND NOT (extract(isodow FROM a.shift_date)::smallint = ANY (s.rest_days))
);

INSERT INTO results (check_name, problems)
SELECT 'nobody works while on approved leave', count(*)
FROM attendance_logs a JOIN leave_requests l
  ON l.employee_id = a.employee_id AND l.status = 'approved' AND a.shift_date BETWEEN l.start_date AND l.end_date;

INSERT INTO results (check_name, problems)
SELECT 'shift assignments do not overlap', count(*)
FROM shift_assignments a JOIN shift_assignments b ON a.employee_id = b.employee_id AND a.id < b.id
WHERE daterange(a.effective_from, a.effective_to, '[]') && daterange(b.effective_from, b.effective_to, '[]');

INSERT INTO results (check_name, problems)
SELECT 'approvals come from the employee''s manager', count(*) FROM (
  SELECT r.status, r.reviewed_by, e.manager_id FROM leave_requests r JOIN employees e ON e.id = r.employee_id
  UNION ALL
  SELECT r.status, r.reviewed_by, e.manager_id FROM overtime_requests r JOIN employees e ON e.id = r.employee_id
) x
WHERE (x.status IN ('approved', 'rejected') AND x.reviewed_by IS DISTINCT FROM x.manager_id)
   OR (x.status IN ('pending', 'cancelled') AND x.reviewed_by IS NOT NULL);

INSERT INTO results (check_name, problems)
SELECT 'overtime ends after it starts', count(*) FROM overtime_requests WHERE end_at <= start_at;

INSERT INTO results (check_name, problems)
SELECT 'leave balances match approved leave', count(*)
FROM leave_balances b
WHERE b.used_days <> (
  SELECT coalesce(sum(r.days), 0) FROM leave_requests r
  WHERE r.employee_id = b.employee_id AND r.leave_type_id = b.leave_type_id AND r.status = 'approved'
    AND extract(year FROM r.start_date) = b.year
);

INSERT INTO results (check_name, problems)
SELECT 'paid leave stays within the yearly allowance', count(*)
FROM leave_balances b JOIN leave_types t ON t.id = b.leave_type_id
WHERE t.is_paid AND b.used_days > b.entitled_days;

INSERT INTO results (check_name, problems)
SELECT 'payslip totals add up', count(*) FROM payslips
WHERE gross_pay <> basic_pay + overtime_pay + night_premium + holiday_pay - late_undertime_deduction - absence_deduction
   OR net_pay <> gross_pay - sss - philhealth - pagibig - withholding_tax;

INSERT INTO results (check_name, problems)
SELECT 'payslips exist only for closed pay periods', count(*)
FROM payslips s JOIN pay_periods p ON p.id = s.pay_period_id WHERE p.status <> 'closed';

INSERT INTO results (check_name, problems)
SELECT 'holidays fall inside the data window', count(*) FROM holidays WHERE holiday_date NOT BETWEEN '2026-06-01' AND '2026-11-30';

INSERT INTO results (check_name, problems)
SELECT 'team leads belong to their team', count(*)
FROM teams t JOIN employees e ON e.id = t.lead_employee_id WHERE e.team_id <> t.id;

INSERT INTO results (check_name, problems)
SELECT 'replies are in the same channel, later, and by someone else', count(*)
FROM messages m JOIN messages p ON p.id = m.reply_to_id
WHERE p.channel_id <> m.channel_id OR p.sent_at >= m.sent_at OR p.sender_id = m.sender_id;

INSERT INTO results (check_name, problems)
SELECT 'warned events have a message, blocked events only a masked preview', count(*)
FROM restricted_message_events
WHERE (action = 'warned' AND (message_id IS NULL OR masked_preview IS NOT NULL))
   OR (action = 'blocked' AND (message_id IS NOT NULL OR masked_preview IS NULL))
   OR action NOT IN ('warned', 'blocked');

INSERT INTO results (check_name, problems)
SELECT 'idle periods and app usage have a positive length', count(*) FROM (
  SELECT 1 FROM idle_periods WHERE ended_at <= started_at
  UNION ALL
  SELECT 1 FROM app_usage WHERE duration_seconds <= 0
) x;

INSERT INTO results (check_name, problems)
SELECT 'every goal belongs to one person or one team', count(*) FROM goals WHERE (employee_id IS NULL) = (team_id IS NULL);

\echo 'Checks'
SELECT check_name AS "check", CASE WHEN problems = 0 THEN 'PASS' ELSE 'FAIL' END AS result, problems
FROM results ORDER BY ord;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM results WHERE problems > 0) THEN
    RAISE EXCEPTION 'Some checks failed. See the table above.';
  END IF;
END $$;

\echo 'All checks passed.'
