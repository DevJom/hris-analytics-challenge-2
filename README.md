# Kalinaw HRIS

An HR system for Kalinaw Support Services, Inc., a made-up customer support company with 100 employees.
It covers people, attendance, leave, overtime, payroll, team chat, computer activity and goals.
The database holds about 2 million rows, from 1 June to 30 November 2026.

All people, companies and numbers in this project are made up.

## What is in this repo

| Folder | What it is |
|---|---|
| `api/` | Backend API. Node 22, TypeScript, Express and Prisma. Runs in Docker. |
| `web/` | Frontend. Next.js, TypeScript and Tailwind. Runs on your machine. |
| `db/` | Data files, the loader and the data check. |
| `docs/` | Data dictionary, payroll rules, metric definitions and architecture. |
| `docker-compose.yml` | Starts the database, migration job and API. |

Read [ASSIGNMENT.md](ASSIGNMENT.md) for the task. To work on it, fork this repo and open pull requests into its `dev` branch, as [CONTRIBUTING.md](CONTRIBUTING.md) explains.

## What you need

- [Docker Desktop](https://www.docker.com/products/docker-desktop/) (or Docker Engine with Compose v2). Start it before you begin.
- [Node.js 22](https://nodejs.org/) or newer. It comes with npm.
- Git.
- A terminal. On Windows, use PowerShell or Git Bash.

These ports must be free: `5433` (database), `4000` (API) and `3000` (web).

## Set up

Employee personal information needs a dedicated encryption key. Compose also
needs separate database and JWT secrets. Create them in step 1 below. See [Employee Data Privacy](#employee-data-privacy)
for upgrade and reload instructions.

Clone your fork first. Run every command from the repo's root folder unless a step says otherwise.

1. Copy the example settings files:

   ```sh
   cp .env.example .env
   cp api/.env.example api/.env
   node -e "const fs=require('node:fs'),crypto=require('node:crypto'),p='api/.env';let s=fs.readFileSync(p,'utf8');for(const name of ['PERSONAL_INFO_ENCRYPTION_KEY','JWT_SECRET']){const line=new RegExp('^'+name+'=(.*)$','m'),match=s.match(line);if(match&&match[1].trim())continue;const entry=name+'='+crypto.randomBytes(32).toString('base64');s=match?s.replace(line,entry):s.trimEnd()+'\n'+entry+'\n'}fs.writeFileSync(p,s)"
   node -e "const fs=require('node:fs'),crypto=require('node:crypto'),p='.env';let s=fs.readFileSync(p,'utf8');for(const name of ['POSTGRES_PASSWORD','JWT_SECRET']){const line=new RegExp('^'+name+'=(.*)$','m'),match=s.match(line);if(match&&match[1].trim())continue;const entry=name+'='+crypto.randomBytes(32).toString('hex');s=match?s.replace(line,entry):s.trimEnd()+'\n'+entry+'\n'}fs.writeFileSync(p,s)"
   ```

   The commands write missing random values without displaying or replacing
   existing values. Keep both files private. For an existing `pgdata` volume,
   `POSTGRES_PASSWORD` must match the password used to initialize it; do not
   generate a different value for that volume. Compose supplies the database
   URL and JWT secret at runtime. A direct local API run uses values in
   `api/.env`. Preserve the encryption key across restarts and upgrades.

2. Start the database, migration job and API. The first run downloads and builds images, so it takes a few minutes. The migration job waits for PostgreSQL to report ready; the API waits for migrations to complete successfully.

   ```sh
   docker compose up -d --build
   ```

3. Check that the database and API are healthy. The one-shot `migrate` service should show `Exited (0)`:

   ```sh
   docker compose ps
   curl http://localhost:4000/health
   ```

   You should see `{"status":"ok","database":"ok"}`.

4. Load the synthetic data only into a fresh or disposable database. This
   empties the seed tables; skip it when keeping existing data.

   ```sh
   npm run db:load
   ```

5. Check the data. Every line should say `PASS`.

   ```sh
   npm run db:check
   ```

6. Start the web app:

   ```sh
   cd web
   cp .env.example .env.local
   npm install
   npm run dev
   ```

7. Open <http://localhost:3000> and sign in with a test account below.

## Employee Data Privacy

The `employee_personal_info` table protects twelve fields: birth date, sex,
civil status, mobile number, personal email, home address, SSS number,
PhilHealth number, Pag-IBIG number, TIN, bank name and bank account number.
Employee IDs and relationships remain unchanged. Work directory fields such as
employee number, name, team, position and work email remain ordinary directory
data. Employee list and detail responses omit emergency contacts and salary.

Each personal field uses Node.js AES-256-GCM with a fresh random 12-byte IV and
a 16-byte authentication tag. Stored text has a versioned `v1` envelope. The
dedicated `PERSONAL_INFO_ENCRYPTION_KEY` must be canonical Base64 encoding of
exactly 32 random bytes. `JWT_SECRET` is also required for authentication and
must contain at least 32 bytes from a separate random value. Neither has a
hardcoded fallback. Compose reads `JWT_SECRET` from the ignored root `.env` and
`PERSONAL_INFO_ENCRYPTION_KEY` from ignored `api/.env`. Keep secure backups
outside Git. Losing or changing the encryption key makes existing records
unreadable.
For a new installation, use the commands in [Set up](#set-up). They write
missing values without printing or replacing existing values.

Docker Compose passes `api/.env` to the API container, overrides its database
URL and JWT secret from the root `.env`, and mounts the compressed seed files
read-only. On a **fresh disposable database**, these root commands
build and start the services, load encrypted personal records with the other
synthetic data, and check the loaded rows:

```sh
docker compose up -d --build
npm run db:load
npm run db:check
```

`npm run db:load` checks the encryption key before emptying the seed tables.
It imports the other CSV files through PostgreSQL, then imports personal CSV
records through the API encryption utility. It is destructive for seed tables;
**never use it to upgrade an existing database you need to keep**. The audit
table is outside the seed truncation list and has no cascading foreign keys.

For an **existing populated database**, preserve its data and encryption key.
Update the application and run these root commands without `db:load`:

```sh
docker compose up -d db
docker compose up -d --build api
```

The one-shot `migrate` service runs `prisma migrate deploy` before the API
starts. The API then converts any plaintext personal rows in one database transaction, verifies
round trips, and starts listening only after conversion succeeds. Encrypted
rows are authenticated and left unchanged. An interruption rolls the
transaction back; restart the API with the same key to retry. For a local API
connected to an already migrated database, the explicit conversion command is
`npm --prefix api run db:migrate-personal-info`. Configure `api/.env` with a
reachable `DATABASE_URL` first. Do not run a database reset or seed reload to
recover a failed upgrade.

| Signed-in role | Personal information access |
|---|---|
| HR | Full records for every employee |
| Admin | Masked records for every employee, including self |
| Team lead | Masked records for members of teams they currently lead; full own record; none outside those teams |
| Employee | Full own record; none for other employees |

The API checks the current active account and team relationships in the
database. A denied personal view still returns permitted work directory data.
Masked fields never return the encrypted database value: for example, a
synthetic mobile `09123456789` becomes `*******6789`, and a birth date becomes
`****-**-**`. Short or malformed values are fully redacted. Every displayed
full or masked personal record creates a row in `personal_info_audit_logs`
before the response is sent. The row contains viewer user ID, subject employee
ID, role, access level, endpoint and timestamp, without personal values. If an
audit write fails, the protected response is withheld. The HR/Admin directory
export contains work fields only and creates no personal view audit entry.

Active administrators can open **Audit Logs** in the sidebar to review these
disclosures. The page supports exact viewer or employee ID search, role,
access, activity and Manila date filters, plus pagination and read-only
details. A list request can create several disclosure rows. Audit history
does not count denied attempts or unique requests. See the
[audit dashboard details](docs/data-privacy.md#audit-logs-dashboard).

Run the backend checks from the root:

```sh
npm --prefix api test -- test/personal-info.test.ts
npm --prefix api test
npm --prefix api run lint
npm --prefix api run typecheck
```

The separate database suites use `npm --prefix api run test:privacy-database`
and `npm --prefix api run test:privacy-api`. They require explicitly named,
isolated disposable PostgreSQL databases; see [data privacy testing](docs/data-privacy.md#testing)
before running them. For schema validation, run `cd api` followed by
`npx prisma validate`.

If Compose reports a missing `JWT_SECRET` or `POSTGRES_PASSWORD`, configure
the root `.env`; for a direct API run, configure `api/.env`. If startup reports
a personal information migration failure, check that the original key is still configured and that
the database has the new migrations.
If `db:load` fails after emptying tables, rerun it only against that disposable
database after fixing the cause. A failed key, decryption or audit operation
never returns plaintext or ciphertext through the employee API. See the
[technical privacy documentation](docs/data-privacy.md) and
[M5 verification report](docs/m5-verification.md) for details.

### Docker implementation and verification

The API image uses a multi-stage Node 22 build. The dedicated migration image retains the Prisma CLI, while the API runtime installs production dependencies only and runs as the non-root `node` user. Relative TypeScript import extensions are rewritten during compilation so emitted Prisma imports resolve to JavaScript files.

| Change | Reason |
|---|---|
| Use `npm ci` and a slim runtime image | Make dependency installation reproducible and reduce the production image |
| Run migrations as a one-shot service | Keep Prisma CLI out of the API runtime while still deploying schema migrations |
| Gate migrations and API startup on database health; gate API startup on migration success | Prevent the API from starting before its database is ready and schema is current |
| Require runtime `POSTGRES_PASSWORD` and `JWT_SECRET`; exclude local env files from the build context | Keep secrets out of committed files and image layers, and fail clearly when required values are missing |
| Rewrite relative import extensions in the build output | Ensure compiled imports, including Prisma-generated imports, resolve at runtime |

Image sizes were measured on the same Linux/amd64 architecture:

| Image | Size |
|---|---:|
| API image before the M6 Docker changes | 2,557,175,603 bytes |
| API runtime image after the M6 Docker changes | 512,410,728 bytes |
| Reduction | 2,044,764,875 bytes (about 80%) |

Verification performed:

- `docker compose config --quiet` passed.
- A cold start against an isolated database applied one migration; the database and API health checks passed.
- Starting and restarting with the existing database volume preserved all 100 employee records. The API health check and sign-in passed.
- A later `docker compose up -d --build` completed with the migration service exiting successfully; `/health` reported both API and database as `ok`, and sign-in worked.

Deployment assumptions and remaining checks:

- Set `POSTGRES_PASSWORD` and `JWT_SECRET` in the private root `.env`. For an existing `pgdata` volume, `POSTGRES_PASSWORD` must match the password used to initialize that volume. Supply secrets through the deployment platform's secret mechanism outside local development.
- `npm run db:load` empties tables before reloading data. Do not run it against a database whose existing data must be retained.
- An independent fresh-checkout setup walkthrough by M1 remains pending.
- A dependency audit reported three high-severity findings involving `effect`. The suggested automatic remediation downgraded Prisma, so it was not applied; recheck and resolve this before production deployment.

## Test accounts

Every employee can sign in with their work email. All accounts use the same password: `Kalinaw2026!`

| Role | Email | What the role is for |
|---|---|---|
| Admin | `joanna.espiritu@kalinaw.test` | Runs the system |
| HR | `ferdinand.lim@kalinaw.test` | Sees everyone's records and pay |
| Team lead | `juan.flores@kalinaw.test` | Leads a team |
| Employee | `lea.bautista@kalinaw.test` | A customer care agent |

Accounts of people who have left the company cannot sign in.

## Web UI

Sign in with your work email and password. Use the eye button to show or hide your password. If sign-in fails, the form keeps your email and clears the password.

Use the menu button beside the Kalinaw logo to collapse or expand the sidebar. On small screens it opens a drawer. Choose **Dashboard** or **Employees** to switch pages, or **Sign out** at the bottom to end the session. The profile shows your role and employee ID. The bell opens an empty notification panel until a feed is available.

On **Employees**, the **Employees**, **Active**, and **No. of Teams** cards summarize the full directory. The team total counts distinct teams represented by employees. Search, filters, and pagination affect the table.

Search by name, employee ID, or work email. Results update as you type. Press Enter to search immediately. Search ignores case and accents, and you can combine terms. Open **All teams**, **All positions**, or **All statuses** and type to narrow the choices. The status filter includes **Active**, **Resigned**, **AWOL**, and any additional statuses in the directory. Use the arrow keys and Enter to select, or Escape to dismiss the list.

The directory shows ten placeholder rows while it first loads. During searches and filter changes, a small spinner appears in the search box and the current rows stay visible. When you change pages or the row limit, placeholders appear only if the update takes longer than 300 ms.

If the directory cannot load, choose **Retry** to keep your search, filters, sort order and page. A temporary service outage leaves your session intact. If your session expires, sign in again when prompted.

The search, team, position, and status filters work together. Clearing the search keeps the filters. If nothing matches, **Show all employees** resets the search and filters.

HR and Admin users can choose **Export** in the upper-right corner of the Employees page to download `employees.csv`. The file includes all matching employees across pages in the current sort order. It contains employee ID, name, team, position, work email and status. The button is disabled when no employees match.

Select **Employee**, **Team**, or **Position** to sort alphabetically. Select it again to reverse the order. On narrow screens, use the sort dropdown. The directory starts in employee ID order and shows 10 rows by default. Choose 10, 25, or 50 in the footer. When rows exceed the available space, scroll within the table to keep filters and pagination in view. Very short windows use normal page scrolling. The URL keeps the search, filters, sort, page, and row limit. Each row's three-dot menu opens a profile or an email draft in your mail app. The profile loads that employee's personal information when opened: HR sees full values, Admin sees masked values, leads see full own values or masked team values, and employees see full own values. Others see a restricted message. Protected fields are never included in the directory CSV.

The shadcn/ui components live in `web/components/ui`. The theme lives in `web/app/globals.css`, and the registry configuration is in `web/components.json`. [shadcn/ui documentation](https://ui.shadcn.com/docs/components)

## Dashboard

Sign in and open [Dashboard](http://localhost:3000/dashboard). The first view shows November 2026, the last month in the supplied dataset. Choose a month or **All 6 months** to update immediately. For a custom range, enter inclusive dates in Manila time and choose **Apply dates**. **Cancel** discards edits. Trends use days for up to 62 days and months for longer ranges, up to 366 days. Use the chart selector to change metrics and the arrow keys to inspect points.

HR and Admin see all teams, leads see the teams they supervise, and employees see their own activity. Choose a department when multiple departments are available. Select a team and then an employee to view their trends. The arrow beside the heading returns you to the row you opened, keeping your search, sort order, department and dates. Searching or sorting the table leaves the charts unchanged.

The cards and chart show totals for the current selection. The team table shows restricted messages and restricted app minutes **per member**. A dash indicates no qualifying replies. See the [dashboard API](docs/dashboard-api.md) and [frontend verification](docs/dashboard-ui.md) for definitions and screenshots.

## Goals

Open **Goals** after signing in. The first visit selects the latest month with a visible target
(November 2026 in the supplied data). Choose June–November 2026 to explore results.
An explicit month with no targets shows an empty view. Team leads and HR can expand
authorized member results and see the assigned lead on team cards and in the team
overview. Admin sees team summaries and their own personal results.
The attendance goal counts all days worked and can exceed 100%. The row below it
shows scheduled attendance, missed days and extra days worked. HR and team leads
also see how many members missed each personal target, even when the team met its goal.
Active hours flag shifts with estimated clock-outs. Approved
overtime shows how the result compares with the monthly limit.
See [goal calculations and access](docs/metrics.md) for the rules and API examples.

### Payroll

Sign in as HR or Admin and open **Payroll** in the sidebar. The [payroll page](http://localhost:3000/payroll) and both downloads read the selected period from the [pay summary API](#pay-summary). If your API predates this endpoint, run `docker compose up -d --build api` from the repository root. The supplied database contains fictional employees.

Choose a **Pay period** to see its **Status** and **Payday**. Payday falls five calendar days after the period ends. Hover over or select the information icon beside Payday for an explanation.

Search by name or employee ID, or filter by status, team and position. Choose 10, 25 or 50 employees per page. The table shows up to 10 rows at a time. Scroll inside it to see additional rows on the selected page. The column headings and period total stay in view, with pagination below the table.

Rows with flagged days have an amber background. Open **All statuses** and search for **Needs review** to show only those employees. The number beside the option follows the current search, team and position filters. Open a flagged payslip to see the number of days to check. The API returns a count only. Check the attendance records for missing clock-outs, multiple logs on one shift date or logs during approved leave.

Select an employee to open their payslip. **Previous** and **Next** follow the filtered and sorted list across pages. Choose **Print payslip** (the printer icon on phones) to print the current employee's payslip or select **Save as PDF** in your browser. Turn off browser headers and footers if you want to omit the URL and print date. Press Escape or use the close button to return to the table.

Choose **Export → Excel workbook** for a formatted payroll summary with separate **Earnings**, **Deductions** and **Attendance** sheets. The headers and employee columns stay visible as you scroll. The Payroll sheet counts employees needing review. Attendance counts flagged days. Choose **Export → CSV file** for the original flat file.

The cards, period total and both downloads always cover the whole selected period, including employees outside the current results. A green plus sign marks overtime pay in the table and extra earnings on the payslip, including night premiums and holiday pay. Zero amounts stay neutral.

The table shows contributions and withholding tax as a red, negative amount in **Deductions**. The summary card and both downloads show the positive amount deducted. The payslip shows attendance deductions separately because they already reduce gross pay.

[Desktop screenshot](docs/screenshots/payroll.png) · [Mobile screenshot](docs/screenshots/payroll-mobile.png) · [Payslip screenshot](docs/screenshots/payroll-payslip.png) · [Mobile payslip](docs/screenshots/payroll-payslip-mobile.png) · [Print layout](docs/screenshots/payroll-print.png)

## API

The API runs at <http://localhost:4000>. Send the token from `/auth/login` in an `Authorization: Bearer <token>` header.

| Method and path | What it does |
|---|---|
| `GET /health` | Shows whether the API and the database are up |
| `POST /auth/login` | Signs in. Body: `{ "email": "...", "password": "..." }`. Returns a token |
| `GET /auth/me` | The signed-in user |
| `GET /goals?month=2026-06&team=1` | Personal goals and authorized team results. Both filters are optional. |
| `GET /employees?search=` | Lists employees. `search` matches name, employee number or email |
| `GET /employees/export` | Returns the work directory fields for CSV export to active HR and Admin accounts |
| `GET /employees/:id` | One employee |
| `GET /audit-logs` | Active Admin only. Filtered, paginated disclosure records and four summary counts |
| `GET /employees/:id/activity?from=YYYY-MM-DD&to=YYYY-MM-DD` | Messages sent and idle minutes per day |
| `GET /dashboard?from=YYYY-MM-DD&to=YYYY-MM-DD` | [Team and person summaries, trends, filters and access](docs/dashboard-api.md) |
| `GET /payroll/preview?employeeId=&periodId=` | Pay for one employee and one pay period |
| `GET /payroll/summary?periodId=` | Pay for every employee in one pay period. Active HR and Admin only |

### Pay summary

`GET /payroll/summary?periodId=<id>` returns one row for each employee who was employed on at least one day of the period. Rows are ordered by employee number. The response also has the period and the totals of all rows.

Only active HR and admin users can call it. The role is checked in the database on every call, not only in the token.

Provide a private, deployment-specific `JWT_SECRET` through runtime configuration. The API has no default signing key.

Amounts are pesos, written as JSON numbers rounded to two decimals. Each pay line is worked out in whole centavos and rounded once, half up, to the nearest centavo. Gross, taxable and net pay are sums of those rounded lines. Minutes and days are whole numbers.

| Field | Unit | Meaning |
|---|---|---|
| `employee` | | `id`, `employeeNo`, `firstName` and `lastName` |
| `hoursWorked` | hours, two decimals | Paid time inside the shift, break excluded. Overtime is not included |
| `lateMinutes` | minutes | Time in after the scheduled start. This is the raw punch gap and can include the unpaid break |
| `undertimeMinutes` | minutes | Time out before the scheduled end. This is the raw punch gap and can include the unpaid break |
| `deductibleMinutes` | minutes | Scheduled paid minutes that no log covers, gaps between logs included. The unpaid break is never counted. A day has at most 480. This can be more than `lateMinutes` + `undertimeMinutes` on a day with split logs |
| `absentDays` | days | Scheduled workdays that are not holidays and have no paid leave, where no attendance log covers a paid shift minute, plus workdays on approved unpaid leave |
| `overtimeMinutes` | minutes | Approved overtime that overlaps the time clocked in |
| `overtimePay` | pesos | Overtime pay |
| `nightMinutes` | minutes | Paid minutes between 22:00 and 06:00 |
| `nightPremium` | pesos | Night premium |
| `holidayMinutes` | minutes | Minutes worked on a holiday |
| `holidayPay` | pesos | Holiday pay |
| `basicPay` | pesos | Basic pay for the period |
| `lateUndertimeDeduction` | pesos | `deductibleMinutes` × the per-minute rate, rounded once to the centavo |
| `absenceDeduction` | pesos | Deduction for absent days |
| `grossPay` | pesos | Gross pay |
| `sss`, `philhealth`, `pagibig` | pesos | Employee contributions |
| `taxablePay` | pesos | Gross pay less contributions |
| `withholdingTax` | pesos | Withholding tax |
| `netPay` | pesos | Net pay |
| `reviewDays` | days | Days HR should check: a log with no time out, more than one log on the same shift date, or a log on a day of approved leave, paid or unpaid. Each day counts once |

Status codes:

- `400`: `periodId` is missing, or is not a positive whole number.
- `401`: no token, or the token has expired.
- `403`: the user is not an active HR or admin user, or the account has been deactivated since the token was issued.
- `404`: no pay period has this id.
- `409`: an employee has a day in the period, while employed, that no shift assignment covers, so pay can't be worked out. The response lists their employee numbers in `employeesWithoutShift` and the dates in `uncoveredDates`.

Responses are not stored by browsers or shared caches. Every response from `/payroll/summary` and `/payroll/preview`, including errors, has `Cache-Control: private, no-store`.

`GET /payroll/preview` keeps its path and response fields. Employees can see their own pay. Seeing anyone else's needs an active HR or admin user. On every call the account is read from the database: a deactivated account gets `403`, even for its own pay, and "own pay" means the employee linked to the account now, not the one in the token.

How some cases are handled:

- **Several logs on one shift date:** worked minutes, overtime and premiums use the clocked intervals. Basic pay follows the scheduled-workday proration formula. A complete log can earn overtime when another log is missing its clock-out. Scheduled paid minutes that no log covers are deducted, including the gap between logs. Time outside the shift never offsets them. The day is flagged in `reviewDays`.
- **Approved paid leave:** on a scheduled non-holiday workday it takes precedence over attendance deductions. With a log, there is no late, undertime or absence deduction (`deductibleMinutes` is 0). The punches are still reported in `lateMinutes`, `undertimeMinutes` and `hoursWorked`. Payroll never cancels the leave or restores leave credits. Overtime and premiums follow their usual rules.
- **Approved unpaid leave:** on a scheduled non-holiday workday it is an absence, even if the employee clocked in. On a scheduled holiday, work and eligible overtime follow the holiday rules. On a rest day, only eligible overtime is paid. Any day with approved leave and a log is flagged in `reviewDays`.
- **Logs that cover no paid shift minute:** for example a log only after the shift ends, only before it starts, or only inside the break. On a scheduled non-holiday workday without paid leave, the day is an absence. Late, undertime and deductible minutes are 0 for it, and the cost is the same daily rate, now on the absence line. Approved overtime that overlaps a complete log is still paid. A clock-in at or after the shift end with no clock-out covers no time, so its overtime is not paid, and the day is flagged in `reviewDays`.
- **Late and undertime:** `lateMinutes` and `undertimeMinutes` compare the first time in and the last time out with the scheduled start and end. They are raw punch gaps and can include the unpaid break. The deduction uses `deductibleMinutes`, the scheduled paid minutes no log covers. The break is never charged, and one day never costs more than the shift's 480 paid minutes.

#### Change from the original payroll rules

**This is an intentional deviation from the original specification. A maintainer should review it.**

- **Original rules:** the deduction is (late minutes + undertime minutes) × the per-minute rate. They don't say what happens to the unpaid break, to a gap between split logs, or to a day of paid leave with a log.
- **Problem:** the break sits inside the shift. A punch that starts after the break begins, or ends before it ends, counts the break as late or undertime. Partial attendance can then cost more than an absence.
- **Behavior now:**
  - The deduction is `deductibleMinutes` × the per-minute rate. `deductibleMinutes` is the scheduled paid minutes that no log covers. The break is excluded, including a partial overlap. Overlapping logs are merged, gaps between logs are deducted, and time outside the shift never offsets missed shift time. A day has at most 480.
  - `lateMinutes` and `undertimeMinutes` stay raw, as the `payslips` table stores them. On a split day, `deductibleMinutes` can be more than their sum.
  - On a workday of approved paid leave, a log causes no late, undertime or absence deduction. Attendance is still reported, and the day is flagged in `reviewDays`.
  - Missing time outs, overnight shifts, holidays, rest days, unpaid leave and rounding follow the existing rules.
- **Why:** an employee should lose pay only for paid time not worked. Attending should never cost more than an absence or than staying on leave, and every scheduled paid minute worked should be paid.

At ₱24,000 a month with a 09:00 to 18:00 shift and the break at 13:00 to 14:00, the rate is 24,000 × 12 ÷ 261 ÷ 480 = ₱2.29885… a minute. An absence costs 480 minutes, ₱1,103.45.

| Case | Original deduction | Now |
|---|---|---|
| In 09:10, out 18:00 | 10 min, ₱22.99 | 10 min, ₱22.99 |
| In 09:00, out 12:00 | 360 min, ₱827.59 | 300 min, ₱689.66 |
| In 12:00, out 12:30 | 510 min, ₱1,172.41 | 450 min, ₱1,034.48 |
| Logs 06:00 to 08:00 and 14:00 to 18:00 | 0 min, ₱0.00 | 240 min, ₱551.72 |
| Approved paid leave, in 12:00, out 12:30 | 510 min, ₱1,172.41 | 0 min, ₱0.00 |

The third row shows the problem: working 30 minutes cost more than an absence. In the fourth row, the original rules deduct nothing because the first in and the last out are on time.

The 775 closed payslips match under every version. No seeded workday log reaches into a break, there are no split logs and there are no approved-leave days with a log. The payslips therefore can't show which rule is right.

Example call. On Windows, use `curl.exe`. On macOS or Linux, use `curl`. Replace `<token>` with the token from `/auth/login`:

```sh
curl.exe -H "Authorization: Bearer <token>" "http://localhost:4000/payroll/summary?periodId=1"
```

The example below is trimmed. It shows one row, using the worked example in [docs/payroll-rules.md](docs/payroll-rules.md). The employee is synthetic. The real `totals` object has a value for every amount field. `hoursWorked` is 79.83 because the 10 late minutes on 2 June are not paid in-shift time: 10 workdays of 8 hours, less 10 minutes.

```json
{
  "period": { "id": 1, "startDate": "2026-06-01", "endDate": "2026-06-15", "payDate": "2026-06-20", "status": "closed" },
  "totals": { "employees": 1, "grossPay": 12149.42, "netPay": 11039.56 },
  "rows": [
    {
      "employee": { "id": 1, "employeeNo": "DEMO-001", "firstName": "Demo", "lastName": "Employee" },
      "hoursWorked": 79.83,
      "lateMinutes": 10,
      "undertimeMinutes": 0,
      "deductibleMinutes": 10,
      "absentDays": 1,
      "overtimeMinutes": 60,
      "overtimePay": 172.41,
      "nightMinutes": 0,
      "nightPremium": 0,
      "holidayMinutes": 480,
      "holidayPay": 1103.45,
      "basicPay": 12000,
      "lateUndertimeDeduction": 22.99,
      "absenceDeduction": 1103.45,
      "grossPay": 12149.42,
      "sss": 600,
      "philhealth": 300,
      "pagibig": 100,
      "taxablePay": 11149.42,
      "withholdingTax": 109.86,
      "netPay": 11039.56,
      "reviewDays": 0
    }
  ]
}
```

### Checking the numbers

Two commands compare the pay summary with the stored payslips. Both compare every amount and count column in each closed period (June to September 2026). A match means the same value in every column, to the centavo. Each employee and period must appear once on each side. A missing, extra or duplicate row is a failure.

Offline, with no database and no Docker:

```sh
npm --prefix api run payroll:reconcile-offline
```

This rebuilds every employee's pay inputs from the seed files in `db/data/`. It runs them through the same code the API uses, then compares the result with the `payslips` data. The stored payslips are used only for the comparison.

Live, against the loaded database. Run `npm run db:load` first. From your machine, point `DATABASE_URL` at `localhost:5433`, as in [Run the API outside Docker](#run-the-api-outside-docker):

```sh
DATABASE_URL=postgresql://<user>:<password>@localhost:5433/hris npm --prefix api run payroll:check
```

This starts the API in memory and calls `/payroll/summary` for every pay period using an active HR account. Closed periods are compared with the `payslips` table. Open periods must return the eligible employees and have no payslips. Each period is called four times. The checker times each call and compares its period ID, status and dates with the expected calendar. A call that takes 2 seconds or more fails the check.

Both commands also fail if anything is missing. They need all 8 closed periods, all 775 payslips and all 4 open periods. The pay periods must match the 12 periods in the payroll rules, with the right dates, pay days and statuses. Each period's employees must match a separate check of who was employed in it.

Both commands print IDs, employee numbers, field names, amounts and timings. They do not print personal details. Both exit with code 1 on any mismatch.

Results on the seed data (December 2026):

- Both commands match all 775 closed payslips in every amount and count column, with no missing, extra or duplicate rows.
- The four open periods (October and November) each return 97 or 98 rows.
- On a Windows 11 laptop with the database in Docker Desktop, a full period takes about 0.1–0.2 seconds once the API is warm. The first call after the API starts takes about 0.6 seconds.
- Right after `npm run db:load`, PostgreSQL cleans up the large new tables for a minute or two (autovacuum). Two calls in that window took 2.5 and 2.9 seconds. Wait for it to finish before you time anything.
- About a minute after the API container started, a few calls took 1.3 to 1.9 seconds. The next run's slowest call was 0.17 seconds. No call took 2 seconds or more.

## Everyday commands

| Command | Where | What it does |
|---|---|---|
| `docker compose up -d` | root | Starts the database, migration job and API |
| `docker compose down` | root | Stops them. Your data stays |
| `docker compose logs api` | root | Shows the API's log |
| `npm run db:load` | root | Loads all data again. It empties the tables first |
| `npm run db:check` | root | Checks the data |
| `npm install`, then `npm test` | `api/` or `web/` | Runs the tests |
| `npm run lint` and `npm run typecheck` | `api/` or `web/` | Runs the same checks as CI |

### Run the API outside Docker

You may want to run the API on your machine while you work on it.

1. Stop the API container: `docker compose stop api`
2. In `api/.env`, set `DATABASE_URL` to use `localhost:5433` and the root `.env` database password. Set `JWT_SECRET` in `api/.env`.
3. In `api/`, run `npm install`, then `npm run dev`.

### Connect to the database

Use any PostgreSQL client with host `localhost`, port `5433`, database `hris`, user `hris`, and the password in the root `.env` file.
Or run `docker compose exec db psql -U hris -d hris`.

## Documentation

- [Data dictionary](docs/data-dictionary.md): every table and column.
- [Payroll rules](docs/payroll-rules.md): how pay is calculated.
- [Metrics](docs/metrics.md): how each goal metric is measured.
- [Architecture](docs/architecture.md): how the parts fit together.
- [Employee data privacy](docs/data-privacy.md): encryption, migration, access and audit rules.
- [M5 verification](docs/m5-verification.md): observed checks and remaining gaps.
- [Contributing](CONTRIBUTING.md): branches, commits and pull requests.

## Time zone

The company is in the Philippines. Business dates use Philippine time (Asia/Manila, UTC+08:00).
The database stores timestamps with their time zone.
