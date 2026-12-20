# Data dictionary

Every table and column in the database. Row counts are approximate.

Conventions:

- `id` columns are whole numbers that count up from 1.
- Money columns are `numeric(12,2)` in pesos (₱).
- `timestamptz` columns store an exact moment. Show them in Philippine time (Asia/Manila, UTC+08:00).
- `date` columns are calendar dates in Philippine time.
- "→ table" means the column points to that table's `id`.
- The data covers 1 June to 30 November 2026.

The Prisma schema is in `api/prisma/schema.prisma`. Prisma uses camelCase names (`employeeNo`). The database uses snake_case names (`employee_no`).

## People and organisation

### departments (6 rows)

| Column | Type | Meaning |
|---|---|---|
| id | integer | |
| code | text | Short code, for example `CC`. Unique |
| name | text | Department name |

### teams (12 rows)

| Column | Type | Meaning |
|---|---|---|
| id | integer | |
| department_id | integer | → departments |
| name | text | Team name |
| default_shift_id | integer | → shifts. The shift most members work |
| lead_employee_id | integer, nullable | → employees. The team lead |

### positions (15 rows)

| Column | Type | Meaning |
|---|---|---|
| id | integer | |
| title | text | Job title |
| level | text | `staff`, `senior`, `lead`, `manager` or `executive` |

### employees (100 rows)

| Column | Type | Meaning |
|---|---|---|
| id | integer | |
| employee_no | text | Employee number, for example `KS-1001`. Unique |
| first_name | text | |
| last_name | text | |
| work_email | text | Work email. Unique |
| team_id | integer | → teams |
| position_id | integer | → positions |
| manager_id | integer, nullable | → employees. Their manager |
| employment_type | text | `regular`, `probationary` or `contractual` |
| hire_date | date | First day of work |
| end_date | date, nullable | Last day of work, for people who left |
| status | text | `active` or `resigned` |
| monthly_salary | numeric(12,2) | Monthly salary in pesos |

### employee_personal_info (100 rows, one per employee)

Personal and sensitive details. All values are made up but use real formats.

| Column | Type | Meaning |
|---|---|---|
| employee_id | integer | → employees. Primary key |
| birth_date | text | Versioned encrypted date-only value |
| sex | text | `F` or `M` |
| civil_status | text | `single`, `married`, `separated` or `widowed` |
| mobile_number | text | Mobile number, for example `0917 123 4567` |
| personal_email | text | Personal email |
| home_address | text | Home address |
| sss_number | text | SSS number, `NN-NNNNNNN-N` |
| philhealth_number | text | PhilHealth number, `NN-NNNNNNNNN-N` |
| pagibig_number | text | Pag-IBIG number, `NNNN-NNNN-NNNN` |
| tin | text | Tax identification number, `NNN-NNN-NNN-NNN` |
| bank_name | text | Bank for salary |
| bank_account_number | text | Bank account number |
| is_encrypted | boolean | Conversion marker. The API withholds unconverted rows |

All twelve personal fields, including `birth_date`, contain authenticated
encrypted text after migration or loading. The API decrypts permitted views.

### emergency_contacts (about 140 rows)

| Column | Type | Meaning |
|---|---|---|
| id | integer | |
| employee_id | integer | → employees |
| name | text | Contact's full name |
| relationship | text | For example `Mother`, `Spouse`, `Friend` |
| mobile_number | text | Contact's mobile number |

### personal_info_audit_logs

Records each full or masked personal information disclosure. `viewer_id` is
the authenticated user ID and `employee_id` is the subject employee ID.
`viewer_role`, `access_level`, `endpoint` and the timezone-aware `accessed_at`
record the decision and time. IDs are retained as historical identifiers
without foreign keys, so a disposable seed reload cannot cascade into audit
history. The table contains no protected field values.

### users (100 rows, one per employee)

Sign-in accounts.

| Column | Type | Meaning |
|---|---|---|
| id | integer | |
| employee_id | integer | → employees. Unique |
| email | text | Sign-in email. Same as the work email. Unique |
| password_hash | text | bcrypt hash of the password |
| role | text | `admin`, `hr`, `team_lead` or `employee` |
| is_active | boolean | False for people who left. They cannot sign in |
| last_login_at | timestamptz, nullable | Last sign-in |
| created_at | timestamptz | When the account was made |

## Time and attendance

### shifts (3 rows)

| Column | Type | Meaning |
|---|---|---|
| id | integer | |
| code | text | `DAY`, `MID` or `NIGHT`. Unique |
| name | text | |
| start_time | time | Shift start, Philippine time |
| end_time | time | Shift end. For the night shift this is the next day |
| break_start | time | Start of the unpaid break |
| break_minutes | integer | Length of the break (60) |
| paid_hours | integer | Paid hours per shift (8) |

### shift_assignments (about 130 rows)

Which shift each employee works, and when. An employee can have more than one row over time.

| Column | Type | Meaning |
|---|---|---|
| id | integer | |
| employee_id | integer | → employees |
| shift_id | integer | → shifts |
| effective_from | date | First day of this assignment |
| effective_to | date, nullable | Last day. Empty means it is still in effect |
| rest_days | smallint[] | Days off each week. 1 = Monday … 7 = Sunday |

### attendance_logs (about 11,000 rows)

One row per worked shift.

| Column | Type | Meaning |
|---|---|---|
| id | integer | |
| employee_id | integer | → employees |
| shift_date | date | The date the shift starts |
| time_in | timestamptz | Clock-in time |
| time_out | timestamptz, nullable | Clock-out time. Sometimes missing |
| source | text | `biometric`, `desktop_app` or `web` |

### holidays (6 rows)

Philippine holidays from 1 June to 30 November 2026.

| Column | Type | Meaning |
|---|---|---|
| id | integer | |
| holiday_date | date | Unique |
| name | text | |
| type | text | `regular` or `special` |

### leave_types (4 rows)

| Column | Type | Meaning |
|---|---|---|
| id | integer | |
| code | text | `VL` vacation, `SL` sick, `EL` emergency, `UL` unpaid. Unique |
| name | text | |
| is_paid | boolean | Whether leave days are paid |
| days_per_year | integer | Days given each year |

### leave_balances (400 rows)

| Column | Type | Meaning |
|---|---|---|
| id | integer | |
| employee_id | integer | → employees |
| leave_type_id | integer | → leave_types |
| year | integer | 2026 |
| entitled_days | integer | Days given this year |
| used_days | integer | Approved days used |

### leave_requests (about 1,100 rows)

| Column | Type | Meaning |
|---|---|---|
| id | integer | |
| employee_id | integer | → employees |
| leave_type_id | integer | → leave_types |
| start_date | date | First day of leave |
| end_date | date | Last day of leave |
| days | integer | Number of days requested |
| reason | text | |
| status | text | `pending`, `approved` or `rejected` |
| reviewed_by | integer, nullable | → employees. Who approved or rejected it |
| reviewed_at | timestamptz, nullable | When it was reviewed |
| created_at | timestamptz | When it was filed |

### overtime_requests (about 2,400 rows)

| Column | Type | Meaning |
|---|---|---|
| id | integer | |
| employee_id | integer | → employees |
| shift_date | date | The shift the overtime belongs to |
| start_at | timestamptz | Requested overtime start |
| end_at | timestamptz | Requested overtime end |
| reason | text | |
| status | text | `pending`, `approved`, `rejected` or `cancelled` |
| reviewed_by | integer, nullable | → employees. Who reviewed it |
| reviewed_at | timestamptz, nullable | When it was reviewed |
| created_at | timestamptz | When it was filed |

## Payroll

See [payroll-rules.md](payroll-rules.md) for how pay is calculated.

### pay_periods (12 rows)

| Column | Type | Meaning |
|---|---|---|
| id | integer | |
| start_date | date | First day of the period |
| end_date | date | Last day of the period |
| pay_date | date | Pay day |
| status | text | `closed` (June to September, has payslips) or `open` (October and November) |

### payroll_settings (8 rows)

| Column | Type | Meaning |
|---|---|---|
| id | integer | |
| key | text | Setting name. Unique |
| value | jsonb | The setting's numbers |
| description | text | What the setting means |

### payslips (775 rows)

One row per employee per closed pay period. Every amount is in pesos.

| Column | Type | Meaning |
|---|---|---|
| id | integer | |
| employee_id | integer | → employees |
| pay_period_id | integer | → pay_periods. Unique with employee_id |
| basic_pay | numeric(12,2) | Half the monthly salary, prorated if the person joined or left |
| overtime_pay | numeric(12,2) | Paid overtime |
| night_premium | numeric(12,2) | Night premium |
| holiday_pay | numeric(12,2) | Extra pay for working on holidays |
| late_undertime_deduction | numeric(12,2) | Deduction for late and undertime minutes |
| absence_deduction | numeric(12,2) | Deduction for absent days |
| gross_pay | numeric(12,2) | Basic + overtime + night + holiday − deductions |
| sss | numeric(12,2) | SSS employee share |
| philhealth | numeric(12,2) | PhilHealth employee share |
| pagibig | numeric(12,2) | Pag-IBIG employee share |
| withholding_tax | numeric(12,2) | Income tax withheld |
| net_pay | numeric(12,2) | Take-home pay |
| late_minutes | integer | Minutes late in the period |
| undertime_minutes | integer | Minutes of undertime |
| absent_days | integer | Days absent |
| overtime_minutes | integer | Paid overtime minutes |
| night_minutes | integer | Paid minutes between 22:00 and 06:00 |
| holiday_minutes | integer | Minutes worked on holidays |
| review_days | integer | Days with a missing time out that HR should review |
| created_at | timestamptz | When the payslip was made |

## Team chat

### channels (25 rows)

| Column | Type | Meaning |
|---|---|---|
| id | integer | |
| name | text | Channel name, for example `care-team-a`. Unique |
| kind | text | `company`, `department`, `team` or `topic` |
| team_id | integer, nullable | → teams. Set for team channels |
| department_id | integer, nullable | → departments. Set for department channels |
| created_at | timestamptz | |

### channel_members (about 770 rows)

| Column | Type | Meaning |
|---|---|---|
| channel_id | integer | → channels |
| employee_id | integer | → employees |
| joined_at | timestamptz | When they joined the channel |

The primary key is (channel_id, employee_id).

### messages (about 1.17 million rows)

| Column | Type | Meaning |
|---|---|---|
| id | integer | |
| channel_id | integer | → channels |
| sender_id | integer | → employees |
| sent_at | timestamptz | When it was sent |
| body | text | Message text |
| reply_to_id | integer, nullable | → messages. The message this one replies to |
| edited_at | timestamptz, nullable | Last edit |
| deleted_at | timestamptz, nullable | When it was deleted |

### restricted_message_events (about 21,000 rows)

The chat app checks each message against company rules. This table records every message that broke a rule.

| Column | Type | Meaning |
|---|---|---|
| id | integer | |
| message_id | integer, nullable | → messages. Empty when the message was blocked and never sent |
| channel_id | integer | → channels |
| sender_id | integer | → employees |
| occurred_at | timestamptz | When it happened |
| rule | text | `card_number`, `id_number`, `customer_data`, `outside_link` or `profanity` |
| severity | text | `low`, `medium` or `high` |
| action | text | `blocked` (high severity) or `warned` (the message was sent) |
| masked_preview | text, nullable | The blocked text with sensitive parts replaced by `*` |

## Computer activity

### idle_periods (about 210,000 rows)

Time when the person's computer had no input.

| Column | Type | Meaning |
|---|---|---|
| id | integer | |
| employee_id | integer | → employees |
| started_at | timestamptz | |
| ended_at | timestamptz | |
| reason | text | `lunch`, `break`, `meeting` or `no_input` |

### app_usage (about 540,000 rows)

Which app or website the person used, and for how long.

| Column | Type | Meaning |
|---|---|---|
| id | integer | |
| employee_id | integer | → employees |
| started_at | timestamptz | |
| duration_seconds | integer | |
| app_name | text | For example `Ticket Console`, `Web Browser` |
| domain | text, nullable | Website, when the app is a browser |
| category | text | `work`, `neutral` or `restricted` |

## Goals

### kpi_metrics (7 rows)

| Column | Type | Meaning |
|---|---|---|
| id | integer | |
| code | text | Metric code. Unique. See [metrics.md](metrics.md) |
| name | text | |
| unit | text | `percent`, `days`, `seconds`, `hours`, `count` or `minutes` |
| higher_is_better | boolean | True if a higher value is better |
| definition | text | Short definition |

### goals (about 4,600 rows)

A target for one metric, one month, and either one team or one employee.

| Column | Type | Meaning |
|---|---|---|
| id | integer | |
| kpi_metric_id | integer | → kpi_metrics |
| month | date | First day of the month |
| employee_id | integer, nullable | → employees. Set for a personal goal |
| team_id | integer, nullable | → teams. Set for a team goal |
| target | numeric(10,2) | Target value, in the metric's unit |

Exactly one of `employee_id` and `team_id` is set.
