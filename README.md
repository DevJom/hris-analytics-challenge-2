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
| `docker-compose.yml` | Starts the database and the API. |

Read [ASSIGNMENT.md](ASSIGNMENT.md) for the task. To work on it, fork this repo and open pull requests into its `dev` branch, as [CONTRIBUTING.md](CONTRIBUTING.md) explains.

## What you need

- [Docker Desktop](https://www.docker.com/products/docker-desktop/) (or Docker Engine with Compose v2). Start it before you begin.
- [Node.js 22](https://nodejs.org/) or newer. It comes with npm.
- Git.
- A terminal. On Windows, use PowerShell or Git Bash.

These ports must be free: `5433` (database), `4000` (API) and `3000` (web).

## Set up

Employee personal information needs a dedicated encryption key and a separate
JWT signing secret in `api/.env`. Create them in step 1 below. See [Employee Data Privacy](#employee-data-privacy)
for upgrade and reload instructions.

Clone your fork first. Run every command from the repo's root folder unless a step says otherwise.

1. Create the API settings file:

   ```sh
   cp api/.env.example api/.env
   node -e "const fs=require('node:fs'),crypto=require('node:crypto'),p='api/.env';let s=fs.readFileSync(p,'utf8');for(const name of ['PERSONAL_INFO_ENCRYPTION_KEY','JWT_SECRET']){const line=new RegExp('^'+name+'=(.*)$','m'),match=s.match(line);if(match&&match[1].trim())continue;const entry=name+'='+crypto.randomBytes(32).toString('base64');s=match?s.replace(line,entry):s.trimEnd()+'\n'+entry+'\n'}fs.writeFileSync(p,s)"
   ```

   The second command writes missing random values without displaying them or
   replacing existing values. Retain both values for restarts and upgrades.

2. Start the database and the API. The first run downloads and builds images, so it takes a few minutes.

   ```sh
   docker compose up -d --build
   ```

3. Check that the API is up. Open <http://localhost:4000/health> in a browser, or run:

   ```sh
   curl http://localhost:4000/health
   ```

   You should see `{"status":"ok","database":"ok"}`.

4. Load the synthetic data into a disposable database. This empties the seed tables.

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
must contain at least 32 bytes from a separate random value. Neither has a hardcoded fallback. Put both in
ignored `api/.env`, keep secure backups outside Git, and reuse them after every restart
or upgrade. Losing or changing it makes existing encrypted records unreadable.
For a new installation, first copy `api/.env.example` as shown in [Set up](#set-up),
then run this command from the root. It writes missing values without printing
or replacing an existing value:

```sh
node -e "const fs=require('node:fs'),crypto=require('node:crypto'),p='api/.env';let s=fs.readFileSync(p,'utf8');for(const name of ['PERSONAL_INFO_ENCRYPTION_KEY','JWT_SECRET']){const line=new RegExp('^'+name+'=(.*)$','m'),match=s.match(line);if(match&&match[1].trim())continue;const entry=name+'='+crypto.randomBytes(32).toString('base64');s=match?s.replace(line,entry):s.trimEnd()+'\n'+entry+'\n'}fs.writeFileSync(p,s)"
```

Docker Compose passes `api/.env` to the API container and mounts the compressed
seed files read-only. On a **fresh disposable database**, these root commands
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

The API container runs `prisma migrate deploy` before starting. The API then
converts any plaintext personal rows in one database transaction, verifies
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

If startup reports a missing `JWT_SECRET`, generate it in `api/.env` without
replacing the encryption key. If startup reports a personal information
migration failure, check that the original key is still configured and that
the database has the new migrations.
If `db:load` fails after emptying tables, rerun it only against that disposable
database after fixing the cause. A failed key, decryption or audit operation
never returns plaintext or ciphertext through the employee API. See the
[technical privacy documentation](docs/data-privacy.md) and
[M5 verification report](docs/m5-verification.md) for details.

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

On **Employees**, search by name, employee ID, or work email. Results update as you type. Press Enter to search immediately. Search ignores case and accents, and you can combine terms. Open **All teams** or **All positions** and type to narrow the choices. Use the arrow keys and Enter to select, or Escape to dismiss the list.

The directory shows ten placeholder rows while it first loads. During searches and filter changes, a small spinner appears in the search box and the current rows stay visible. When you change pages or the row limit, placeholders appear only if the update takes longer than 300 ms.

If the directory cannot load, choose **Retry** to keep your search, filters, sort order and page. A temporary service outage leaves your session intact. If your session expires, sign in again when prompted.

The **All employees**, **Active**, and **Resigned** counts reflect the search, team, and position across all pages. Choosing a status shows just those employees. Clearing the search keeps the filters. If nothing matches, **Show all employees** resets the search and filters.

HR and Admin users can choose **Export** beside the status tabs to download `employees.csv`. The file includes all matching employees across pages in the current sort order. It contains employee ID, name, team, position, work email and status. The button is disabled when no employees match.

Select **Employee**, **Team**, or **Position** to sort alphabetically. Select it again to reverse the order. On narrow screens, use **Sort by**. The directory starts in employee ID order and shows 10 rows by default. Choose 10, 25, or 50 in the footer. When rows exceed the available space, scroll within the table to keep filters and pagination in view. Very short windows use normal page scrolling. The URL keeps the search, filters, sort, page, and row limit. Each row's three-dot menu opens a work profile or an email draft in your mail app.

The shadcn/ui components live in `web/components/ui`. The theme lives in `web/app/globals.css`, and the registry configuration is in `web/components.json`. [shadcn/ui documentation](https://ui.shadcn.com/docs/components)

## Goals

Open **Goals** after signing in. The first visit selects the latest month with a visible target
(November 2026 in the supplied data). Choose June–November 2026 to explore results.
An explicit month with no targets shows an empty view. Team leads and HR can expand
authorized member results. Admin sees team summaries and their own personal results.
See [goal calculations and access](docs/metrics.md) for the rules and API examples.

### Payroll

Sign in as HR or Admin and open **Payroll** in the sidebar. The [payroll page](http://localhost:3000/payroll) uses **synthetic fixtures** for all 12 periods while [issue #1](https://github.com/DevJom/hris-analytics-challenge-2/issues/1) is pending. The numbers are for UI testing only. Do not use these exports for payments.

Choose a **Pay period** to see its **Status** and **Payday**. Payday falls five calendar days after the period ends. Hover over or select the information icon beside Payday for an explanation.

Search by name or employee ID, or filter by team and position. Use the page numbers to jump between pages or the arrows on smaller screens. Choose 10, 25 or 50 employees per page.

**Needs review** counts employees with missing clock-outs in the current results. Select the tab, then open a flagged payslip to see how many shifts need checking and how payroll treats those days. The current data provides counts only. On small screens, open a payslip for the full pay breakdown.

Select an employee to open their payslip. **Previous** and **Next** follow the filtered and sorted list across pages. Choose **Print payslip** (the printer icon on phones) to print the current employee's payslip or select **Save as PDF** in your browser. Turn off browser headers and footers if you want to omit the URL and print date. Press Escape or use the close button to return to the table.

The cards, period total and **Export CSV** always cover the whole selected period, including employees outside the current results. A green plus sign marks overtime pay in the table and extra earnings on the payslip, including night premiums and holiday pay. Zero amounts stay neutral.

The table shows contributions and withholding tax as a red, negative amount in **Deductions**. The summary card and CSV show the positive amount deducted. The payslip shows attendance deductions separately because they already reduce gross pay.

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
| `GET /employees/:id/activity?from=YYYY-MM-DD&to=YYYY-MM-DD` | Messages sent and idle minutes per day |
| `GET /payroll/preview?employeeId=&periodId=` | Pay for one employee and one pay period |

## Everyday commands

| Command | Where | What it does |
|---|---|---|
| `docker compose up -d` | root | Starts the database and the API |
| `docker compose down` | root | Stops them. Your data stays |
| `docker compose logs api` | root | Shows the API's log |
| `npm run db:load` | root | Loads all data again. It empties the tables first |
| `npm run db:check` | root | Checks the data |
| `npm install`, then `npm test` | `api/` or `web/` | Runs the tests |
| `npm run lint` and `npm run typecheck` | `api/` or `web/` | Runs the same checks as CI |

### Run the API outside Docker

You may want to run the API on your machine while you work on it.

1. Stop the API container: `docker compose stop api`
2. In `api/.env`, change `@db:5432` to `@localhost:5433`.
3. In `api/`, run `npm install`, then `npm run dev`.

### Connect to the database

Use any PostgreSQL client with host `localhost`, port `5433`, database `hris`, user `hris`, password `hris_password`.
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
