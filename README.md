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

Clone your fork first. Run every command from the repo's root folder unless a step says otherwise.

1. Copy the example settings files:

   ```sh
   cp .env.example .env
   cp api/.env.example api/.env
   ```

   Generate two different random values with Node.js; run the command twice:

   ```sh
   node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
   ```

   Put one value in `POSTGRES_PASSWORD` and the other in `JWT_SECRET` in the root `.env` file. Keep both `.env` files private; Git ignores them. Compose supplies the database password to PostgreSQL, builds the API's database URL, and passes the JWT secret at runtime. The API and migration service also read additional runtime keys from `api/.env`. For running the API directly on your machine, set `JWT_SECRET` in `api/.env`.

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

4. Load the data. This takes less than a minute.

   **This empties the database tables before loading. Run it only for a fresh or disposable database; skip it when keeping existing data.**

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
- An independent fresh-checkout setup walkthrough by M1 and the configuration review by M5 are still pending.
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
- [Contributing](CONTRIBUTING.md): branches, commits and pull requests.

## Time zone

The company is in the Philippines. Business dates use Philippine time (Asia/Manila, UTC+08:00).
The database stores timestamps with their time zone.
