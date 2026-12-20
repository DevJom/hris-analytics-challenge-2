# Architecture

```
 Browser ──► web (Next.js, port 3000) ──► api (Express, port 4000) ──► db (PostgreSQL 17, port 5433)
             runs on your machine          runs in Docker                runs in Docker
```

## Parts

### Database (`db` service)

- PostgreSQL 17 in Docker. Inside Docker it is `db:5432`. From your machine it is `localhost:5433`.
- Data is kept in the Docker volume `pgdata`, so it survives `docker compose down`.
- The tables are made by Prisma migrations in `api/prisma/migrations`. The API applies them when it starts.
- `db/data/` holds the data as gzipped CSV files, one per table. `db/load.sh` loads them with PostgreSQL's `COPY`. `db/check.sql` checks the loaded data.

### API (`api` service)

- Node.js 22, TypeScript, Express 5 and Prisma 7.
- `src/server.ts` starts the server. `src/app.ts` sets up the routes.
- `src/routes/` has one file per group of endpoints.
- `src/lib/auth.ts` signs and checks sign-in tokens (JSON Web Tokens). `requireAuth` protects a route and puts the user in `res.locals.user`.
- `src/lib/dates.ts` has date helpers.
- `src/payroll/` holds the pay code:
  - `types.ts`: the shared contracts.
  - `money.ts`: exact centavo math, rounded half up.
  - `calculator.ts`: the pure pay rules. It makes no database calls.
  - `days.ts`: the shift-date schedule for each employee.
  - `settings.ts`: reads `payroll_settings` and fails closed on bad values.
  - `summary.ts`: loads one period for every eligible employee in a fixed number of queries.
  - `preview.ts`: pay for one employee, using the same loader.
  - `reconcile.ts`: compares calculated pay with stored payslips. The scripts in `api/scripts/` use it.
- `prisma/schema.prisma` describes every table. `npm install` runs `prisma generate`, which writes the typed client to `src/generated/` (not committed).
- Tests are in `test/` and use Vitest.

### Web app (`web/`)

- Next.js 16 (App Router), React 19, TypeScript and Tailwind CSS 4.
- The browser never talks to the API directly. Next.js server code calls the API with `API_URL` from `.env.local`.
- `app/login/` is the sign-in page. The sign-in action calls `POST /auth/login` and stores the token in an httpOnly cookie named `hris_session`.
- `proxy.ts` sends visitors without the cookie to `/login`.
- `app/(app)/` holds the pages for signed-in users: `employees/` and `dashboard/`. Its `layout.tsx` loads the current user and shows the header.
- `lib/api.ts` calls the API with the token from the cookie.
- Tests are in `test/` and use Vitest.

## Roles

| Role | Who |
|---|---|
| `admin` | Runs the system |
| `hr` | Human resources and finance staff |
| `team_lead` | Leads a team |
| `employee` | Everyone else |

## Sign-in flow

1. The user sends email and password from the sign-in page.
2. The web app calls `POST /auth/login`. The API checks the bcrypt hash and returns a token that lasts 8 hours.
3. The web app stores the token in the `hris_session` cookie.
4. Each page sends the token to the API in the `Authorization: Bearer` header.

## CI

`.github/workflows/ci.yml` runs on every push and pull request. For `api` and for `web` it runs `npm ci`, `npm run lint`, `npm run typecheck` and `npm test`.
