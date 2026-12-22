# Employee data privacy

Issue #5 assigns M5 the encryption, migration, access, masking and audit path
for employee personal information. M5 owns the personal data migration and
coordinates environment delivery, startup and fresh loading with M6. Payroll,
analytics, goals and frontend design are outside this change.

## Protected fields and storage

`EmployeePersonalInfo` has one row per employee. `employeeId` stays the primary
key and keeps its `Employee` relationship. These twelve values are encrypted
independently. The API uses camelCase names; PostgreSQL uses snake_case names.

| API field | Database column | Example value before encryption |
|---|---|---|
| `birthDate` | `birth_date` | `1999-05-15` |
| `sex` | `sex` | `M` |
| `civilStatus` | `civil_status` | `Single` |
| `mobileNumber` | `mobile_number` | `09123456789` |
| `personalEmail` | `personal_email` | `sample@example.com` |
| `homeAddress` | `home_address` | `123 Sample Street` |
| `sssNumber` | `sss_number` | `12-3456789-0` |
| `philhealthNumber` | `philhealth_number` | `12-123456789-0` |
| `pagibigNumber` | `pagibig_number` | `1234-5678-9012` |
| `tin` | `tin` | `123-456-789-000` |
| `bankName` | `bank_name` | `Sample Bank` |
| `bankAccountNumber` | `bank_account_number` | `123456789012` |

The first privacy migration changes `birth_date` from PostgreSQL `DATE` to
`TEXT`, adds the `is_encrypted` conversion marker and a format constraint for
encrypted rows. Other protected columns already use text storage. There are
no permanent duplicate plaintext columns. Existing employee IDs, keys and
relationships stay in place. Plaintext rows can exist during a staged upgrade;
the employee API refuses to serialize a row whose marker is false.

`api/src/lib/encryption.ts` uses Node.js AES-256-GCM. Each field gets a random
12-byte IV and a 16-byte authentication tag. The stored format is
`v1:<base64 IV>:<base64 tag>:<base64 ciphertext>`. The Base64 components and
sizes are validated. The employee ID and field name are authenticated as
additional data, so swapping ciphertext between people or fields fails. A
failed authentication never falls back to plaintext. Dates are encrypted as
`YYYY-MM-DD` at UTC midnight and restored as `Date` values for the existing
JSON API contract. Text values keep their leading zeros, formatting and
Unicode characters.

The dedicated `PERSONAL_INFO_ENCRYPTION_KEY` in ignored `api/.env` must decode
from canonical Base64 to exactly 32 bytes. It is separate from `JWT_SECRET`.
`JWT_SECRET` needs at least 32 bytes for authentication and has no source-code fallback;
the API refuses to start without it. The [README setup](../README.md#set-up)
generates missing, separate random values without printing them. Keep secure
backups and use the same values for every API instance and restart. There is no key
rotation or recovery mechanism for a lost key.

## Existing database upgrade

Back up the existing database and key using your normal operational process.
Do not run `npm run db:load` on a database whose data must be retained. With
the existing `api/.env` and database, run from the repository root:

```sh
docker compose up -d db
docker compose up -d --build api
```

The API image starts with `npx prisma migrate deploy`. Its server then calls
`migratePersonalInfo()` before listening. The migration reads rows with
Prisma, validates the configured key, encrypts the twelve fields, decrypts
each replacement to verify a round trip and sets `is_encrypted` in one
transaction. It authenticates already encrypted rows without encrypting them
again. An advisory transaction lock prevents concurrent conversions. The
transaction rolls back if verification, a row update, the key or the process
fails; restart with the same key to retry. Only aggregate counts are printed
by the explicit migration script. A wrong key cannot silently rewrite
encrypted rows.

For a local API connected to a database that already has the Prisma schema
migrations, the explicit conversion command is:

```sh
npm --prefix api run db:migrate-personal-info
```

Set `DATABASE_URL` in `api/.env` to an address reachable from the local
process first. This command is repeatable: converted rows are verified and
left unchanged.

## Fresh synthetic data loading

For a **disposable** fresh database, configure `api/.env` and run from the
root:

```sh
docker compose up -d --build
npm run db:load
npm run db:check
```

The root `db:load` script checks the key in the running API container before
`db/load.sh` empties the seed tables. The shell loader imports unrelated CSV
tables as before but skips the plaintext personal CSV. The API container then
reads `/seed-data/employee_personal_info.csv.gz`, validates the CSV, encrypts
each field and inserts the personal rows in a transaction. The importer
requires an empty personal table. The check script tests the encrypted marker
and all twelve versioned fields. A failed load can leave seed tables empty or
partial; fix the cause and rerun the loader only on that disposable database.
Audit history is not in the seed table list and has no foreign keys that
would cascade from seed truncation.

## Access and API responses

`requireAuth()` validates the bearer token. `resolveCurrentViewer()` uses its
user ID only as a lookup key, then reads the current role, active status and
employee ID from PostgreSQL. Team leads are matched to `Team.leadEmployeeId`;
membership is checked against each subject employee's `teamId`. Missing,
inactive and unknown accounts are denied. The role in a stale token does not
override the current database role. A missing JWT signing secret fails closed;
tokens signed with the former public fallback are rejected. Users must sign in
again after the signing secret changes.

| Viewer | Own personal record | Same team or other employee | Outside team |
|---|---|---|---|
| HR | Full | Full | Full |
| Admin | Masked | Masked | Masked |
| Team lead | Full | Masked for a team they lead | Denied |
| Employee | Full | Denied | Denied |

The team lead full self-view is the documented Issue #5 self-view assumption.
For a team lead with no current team assignment, only their own record remains
full. Unauthenticated requests receive HTTP 401. An active account without
personal access may still view ordinary work directory fields.

`GET /employees` and `GET /employees/:id` select work fields explicitly and
serialize personal fields through one allowlist. Full access decrypts and
returns the original values. Masked access decrypts in memory and returns
only masked strings. Denied access omits `personalInfo` and does not decrypt
the record. The list batches personal rows for authorized subjects. Neither
route returns ciphertext, tags, the conversion marker, salary or emergency
contacts. The API sends `Cache-Control: private, no-store` on successful
employee responses. `GET /employees/export` keeps its active HR/Admin check
and returns work directory fields only.

The web directory requests `GET /employees?includePersonalInfo=false`, which
does not read protected rows or create personal-view audit entries. Opening an
employee profile calls `GET /employees/:id` through a server action. The detail
response includes the backend's `personalInfoAccessLevel` decision. The dialog
shows all twelve approved fields for full or masked access, or a restricted
message when access is denied. It loads fresh data on each opening and clears
the displayed values on close. The server action passes only approved fields
to the browser and handles expired or revoked sessions without showing the
previous personal response.

| Field | Synthetic value | Masked response |
|---|---|---|
| Birth date | `1999-05-15` | `****-**-**` |
| Sex | `M` | `*` |
| Civil status | `Single` | `******` |
| Mobile | `09123456789` | `*******6789` |
| Personal email | `sample@example.com` | `s*****@example.com` |
| Home address | `123 Sample Street` | `********` |
| SSS | `12-3456789-0` | `**-*******-0` |
| PhilHealth | `12-123456789-0` | `**-*********-0` |
| Pag-IBIG | `1234-5678-9012` | `****-****-9012` |
| TIN | `123-456-789-000` | `***-***-***-000` |
| Bank name | `Sample Bank` | `********` |
| Bank account | `123456789012` | `********9012` |

Masking validates numeric formats before revealing suffixes. Too-short or
unexpected values are fully redacted; no mask function returns the original
value as a fallback. The email mask retains its domain for a valid address.

## Audit and failure handling

`PersonalInfoAuditLog` maps to `personal_info_audit_logs`. It stores a generated
ID, authenticated `viewerId` (user ID), subject `employeeId`, `viewerRole`,
`accessLevel` (`FULL` or `MASKED`), endpoint and database-generated
`accessedAt` (`TIMESTAMPTZ`). Viewer, subject and time indexes support audit
queries. Historical IDs intentionally have no foreign keys, so removing or
reloading seed users cannot cascade into prior audit entries. The table
contains no personal values, ciphertext, tokens, passwords or API responses.
Audit history is available only through the authenticated Admin endpoint
described below.

## Audit Logs dashboard

Active administrators can open **Audit Logs** from the shared sidebar at
`/audit-logs`. Other roles do not see the navigation item and cannot load the
page. The API independently checks the current database account on
`GET /audit-logs`; unauthenticated requests receive 401 and non-admin or
inactive accounts receive 403. The route is read-only and returns only audit
ID, viewer user ID, subject employee ID, viewer role, access level, endpoint
and timestamp. BigInt audit IDs are decimal strings. It does not query
employee personal fields or create new disclosure entries.

The endpoint accepts `page`, `limit` (10, 20, 50 or 100), exact numeric
`search` across viewer and employee IDs, `viewerRole`, `accessLevel`,
`endpoint`, inclusive Manila `dateFrom` and `dateTo`, and `sort` (`newest` or
`oldest`). Invalid values receive 400. Results default to 20 rows, newest
first, with timestamp and ID ordering. The response contains `data`, `total`,
`page`, `limit`, `pageCount` and `summary`. Summary counts use all matching
rows, even beyond the displayed page: `totalDisclosures`,
`todayDisclosures` for the current Asia/Manila day, `fullAccess` and
`maskedAccess`. One audit row means one protected employee record disclosure;
a single employee list request can produce many rows. Denied attempts and
unique API requests are not represented. The dashboard offers search, filters,
pagination, refresh and read-only details. It has no mutation or export action.

The audit page follows the Employees/Payroll card and table styling. Filters live
inside the Access history panel. ID search waits 250 ms after typing (Enter applies
immediately), while role, activity and access tabs apply immediately through server
navigation. Typed dates apply on leaving the field or pressing Enter, so editing a
year does not issue intermediate searches. Date shortcuts apply immediately.
Filtering searches the full authorized history, not just
the displayed page. Invalid numeric or date drafts show inline feedback without
requesting invalid filters. Clear filters restores all access, roles and dates,
newest-first sorting and page 1, while keeping the selected page size.
Refresh cancels queued search work, discards invalid drafts and reloads the applied
URL filters. Date validation marks and describes the date inputs, while ID errors
mark the search input. Sorting and pagination remain focusable while loading and
ignore duplicate activation. When a page-boundary control becomes disabled, focus
moves to an available pagination control without returning to the page start.

The UI initially requests 10 rows. The API's default remains 20 and its supported
sizes remain 10, 20, 50 and 100. The footer reuses the shared numbered pagination
with the count and per-page selector on the left. Clicking Date & time reverses
chronological order. Today and Last 7 days use Manila dates, inclusive of today.
Summary cards show the API's filtered totals. Access tabs omit counts because the
API does not return unfiltered access totals alongside a filtered response.

Viewer ID and role share one cell with a decorative avatar. IDs remain numeric
identifiers rather than employee names. The Details button and arrow open the existing
centered, read-only dialog, matching Employees, and retains all eight metadata
fields including the original string audit ID and endpoint. Closing returns focus
to its trigger. No API, schema, access policy or privacy transformation changes are
part of this presentation update. The standalone preview's side drawer was not
ported because the integrated page already shares the app's dialog convention.

Audit presentation verification used Node 22 through the local `.tools/dev.cmd`
wrapper. Both packages passed lint and type checks. The complete API suite passed
513 tests across 17 files, and the web suite passed 193 tests across 13 files.
The focused `web/test/audit-logs.test.ts` run passed all 15 cases, including
filter forwarding, invalid IDs and dates, Manila date boundaries, empty states,
access denial and string audit IDs. Commands run from the repository root:

```sh
npm --prefix web test -- test/audit-logs.test.ts
npm --prefix api run lint
npm --prefix api run typecheck
npm --prefix api test
npm --prefix web run lint
npm --prefix web run typecheck
npm --prefix web test
```

Eight browser scenarios passed against the running app and synthetic sample
accounts: initial layout, pagination and page sizes, live ID/role filtering and
reset, access tabs, date shortcuts and sorting, dialog keyboard/focus behavior,
390 px mobile overflow, and HR denial at both page and API. Local screenshots
are in `.tools/audit-integration-evidence/` and are excluded from commits.
Codex assisted with the scoped React/CSS changes, tests and browser verification.
The material request was to apply the approved audit preview using the existing
Employees table and Payroll cards, retaining viewer avatars and left alignment.
An initial browser selector quoting error was corrected in the local checker.
The first API type check encountered an outdated generated Prisma client; running
the existing API postinstall script regenerated it, after which type checking and
the API suite passed. No API source or schema change was needed.

After successful serialization, the employee route awaits a single audit
insert for a detail view or one batch insert for all displayed personal
records in a list. Only records included in the response are counted. Denied
or missing personal records and failed decryptions produce no successful-view
entry. An audit failure returns a generic HTTP 503 without releasing the
protected payload. Invalid encrypted data results in a generic API error;
neither the response nor the migration script prints protected values or keys.

## Testing

### Audit interaction regressions

The follow-up UI review identified date requests during typing, stale validation
after Refresh, incomplete Dashboard entry redirects, focus loss during navigation
and date errors attributed to ID search. The fixes cover the audit controls,
pagination, shared logo, home route and validated-session login redirect. API
authorization and disclosure recording remain unchanged.

`web/test/audit-logs.test.ts` includes field-specific validation and the logo's
Dashboard destination. `web/test/session-recovery.test.ts` checks home routing and
all four roles' authenticated login redirects while retaining rejected-session
and outage coverage. The existing login tests cover successful form submission.

`web/test/audit-interactions.browser.mjs` is a separate automated browser check,
not part of the Node-only Vitest suite. It requires Node 22, the running web/API,
the original disposable synthetic dataset with multiple audit pages, and a local
Chromium debugging endpoint at `http://127.0.0.1:9224`. Launch Chromium with a
disposable profile and `--remote-debugging-port=9224` if needed. The script creates
and closes its own tab. It does not reload data, alter audit records or print
session tokens. Do not point it at real employee data.

From the repository root in PowerShell:

```powershell
$env:AUDIT_TEST_PASSWORD = '<password for the original synthetic sample accounts>'
node web/test/audit-interactions.browser.mjs
Remove-Item Env:AUDIT_TEST_PASSWORD
```

Optional `AUDIT_WEB_ORIGIN`, `AUDIT_API_ORIGIN`, `AUDIT_BROWSER_ORIGIN`,
`AUDIT_TEST_ADMIN` and `AUDIT_TEST_HR` environment values override the local
defaults and original sample emails. The checks exercise actual React events and
server navigation: live combined filters, reset, invalid search recovery, pending
debounce cancellation, partially typed years, date commit and validation,
keyboard sorting/pagination including page boundaries, delayed navigation focus,
Dashboard entry points, mobile overflow and non-Admin denial.

Codex assisted with this follow-up after the request to address all six review
findings. The initial browser Enter simulation omitted the native carriage-return
text, preventing native button activation. That checker error was corrected
without adding special keyboard handlers to the application. An unsupported
`aria-invalid` attribute on the date trigger was also corrected after linting.

Follow-up results: both packages passed lint and type checking, all 513 API tests
and 198 web tests passed, and all eight automated browser regression scenarios
passed, including the first-page focus boundary and a delayed server navigation.
The package commands are listed below. The browser script is included so these
interaction checks can be repeated independently of the local preview tools.

### Package checks

Run unit and route tests from the repository root:

```sh
npm --prefix api test -- test/personal-info.test.ts
npm --prefix api test -- test/audit-logs.test.ts
npm --prefix api test
npm --prefix api run lint
npm --prefix api run typecheck
npm --prefix web test -- test/audit-logs.test.ts
npm --prefix web test
npm --prefix web run lint
npm --prefix web run typecheck
npm --prefix api run build
npm --prefix web run build
```

Database tests are separate from the ordinary Vitest suite. Set
`PRIVACY_TEST_DATABASE_URL` to a migrated, empty disposable database whose
name includes `privacy_test`; set `PRIVACY_UPGRADE_TEST_DATABASE_URL` and
`PRIVACY_FRESH_TEST_DATABASE_URL` to two other **empty** disposable databases
whose names include `privacy_upgrade_test` and `privacy_fresh_test`. None may
equal the development `DATABASE_URL`. Then run:

```sh
npm --prefix api run test:privacy-database
```

The upgrade and fresh tests consume their databases and need newly empty
databases for another run. The seeded API integration suite needs 100
synthetic encrypted rows in a separate `privacy_seeded_test` database. Set
`DATABASE_URL` and `PRIVACY_SEEDED_TEST_DATABASE_URL` to that same disposable
database and keep its import key in `PERSONAL_INFO_ENCRYPTION_KEY`, then run:

```sh
npm --prefix api run test:privacy-api
```

The tests cover role responses, masking, decryption, audit persistence,
populated upgrades, repeated conversion, interruption rollback, wrong keys,
fresh Prisma migrations and encrypted import. See
[M5 verification](m5-verification.md) for observed results.
The ordinary API and web suites also include audit dashboard authorization,
query validation, Manila boundaries, navigation, rendering and empty states.

## Docker coordination and limits

M6 owns container startup. The M5 integration uses Compose `env_file` to pass
`api/.env` to the API and read-only mounts for seed files. `api/.dockerignore`
excludes `.env` and generated files from the image context; Prisma Client is
generated inside the image. Docker starts the API only after its schema and
personal conversion steps complete. An isolated Compose project passed API
startup, restart, repeated seed loading and audit retention checks. Its
temporary override used a separate volume and no published host ports.

The database still accepts staged plaintext rows marked `is_encrypted=false`
for upgrade recovery. The existing API has no personal-data write endpoint;
all normal seed imports use the encrypted importer. Direct SQL writers must
use an approved encryption path. Emergency contacts are withheld from these
employee responses but are not among the twelve encrypted columns. The
migration uses a 60-second transaction timeout; a larger dataset may require
an operational migration window and review. No key rotation is implemented.
The Compose database password is a synthetic starter credential; M6 owns
replacing demo credentials and reviewing production deployment settings.
These technical controls alone do not establish legal compliance.
