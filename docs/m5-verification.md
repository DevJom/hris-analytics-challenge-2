# M5 Issue #5 verification

This record covers the M5 privacy implementation on
`issue-5-personal-info`. The acceptance criteria below come from
[upstream Issue #5](https://github.com/DevJom/hris-analytics-challenge-2/issues/5)
and the M5 row in [the sprint plan](sprint-plan.md). All fixtures and database
results below are synthetic. No existing development database was reset,
truncated or reloaded.

## Acceptance criteria and implementation

| Criterion | Result | Evidence |
|---|---|---|
| Encrypt all twelve `EmployeePersonalInfo` fields | PASS | `api/src/lib/encryption.ts`; encrypted import and database tests |
| Load a dedicated key from environment configuration | PASS | `PERSONAL_INFO_ENCRYPTION_KEY` validation; ignored `api/.env` and Docker `env_file` |
| Require a separate, non-public authentication secret | PASS | `JWT_SECRET` requires at least 32 bytes; missing, short and former-fallback token tests passed |
| HR full personal access | PASS | Role and seeded API tests |
| Admin masked access, including self | PASS | Role and seeded API tests |
| Team lead masked access to led team; no other-team personal access | PASS | Role and seeded API tests |
| Team lead full self-view | PASS | Documented policy and route tests |
| Employee full self-view; no other-person personal access | PASS | Role and seeded API tests |
| Audit every displayed full or masked record | PASS | Detail, batch-list and persisted audit tests |
| Upgrade existing populated personal rows safely | PASS on isolated database | Original-schema fixture, migration, round trip, repeat and wrong-key tests |
| Encrypt fresh seed imports | PASS on isolated database | Fresh Prisma migration test and 100-row encrypted seed load |
| Preserve work directory and export behavior | PASS | Route, search, export and full API tests |
| Automated tests for all roles | PASS | `api/test/personal-info.test.ts` and seeded API integration suite |
| Document encryption setup | PASS | [README](../README.md#employee-data-privacy) and [technical guide](data-privacy.md) |

The protected fields are `birthDate`, `sex`, `civilStatus`, `mobileNumber`,
`personalEmail`, `homeAddress`, `sssNumber`, `philhealthNumber`,
`pagibigNumber`, `tin`, `bankName` and `bankAccountNumber`. Work directory
fields stay visible to authenticated active users. The API does not expose
raw ciphertext, tags or the `isEncrypted` marker in employee responses.

## Relevant files

| Area | Files |
|---|---|
| Encryption, authorization, masking, serialization, audit | `api/src/lib/encryption.ts`, `personal-info-access.ts`, `masking.ts`, `personal-info-serializer.ts`, `personal-info-audit.ts` |
| API, authentication and startup | `api/src/routes/employees.ts`, `api/src/routes/audit-logs.ts`, `api/src/routes/auth.ts`, `api/src/lib/auth.ts`, `api/src/server.ts` |
| Database schema and migration | `api/prisma/schema.prisma`, `api/prisma/migrations/20261220000000_protect_personal_info/migration.sql`, `api/prisma/migrations/20261220010000_personal_info_audit/migration.sql` |
| Loading and checks | `api/src/scripts/migrate-personal-info.ts`, `api/src/scripts/import-personal-info.ts`, `db/load.sh`, `db/check.sql`, root `package.json` |
| Docker and configuration | `docker-compose.yml`, `api/.dockerignore`, `api/.env.example` |
| Tests | `api/test/auth.test.ts`, `audit-logs.test.ts`, `encryption.test.ts`, `masking.test.ts`, `personal-info.test.ts`, `personal-info-import.test.ts`, `personal-info.database.ts`, `personal-info-upgrade.database.ts`, `personal-info-fresh.database.ts`, `personal-info-api.integration.ts`, `web/test/audit-logs.test.ts` |

## Observed checks

| Command or check | Result | Observed outcome |
|---|---|---|
| `npm --prefix api test -- test/personal-info.test.ts` | PASS | 19 tests |
| `npm --prefix api test` | PASS | 482 tests in 16 files |
| `npm --prefix web test` | PASS | 143 tests in 12 files |
| `npm --prefix api run test:privacy-database` | PASS | 6 tests in 3 files: populated upgrade, recovery, repeated conversion, fresh Prisma migration and encrypted import |
| `npm --prefix api run test:privacy-api` | PASS | 5 tests against a separately seeded disposable database |
| `npm --prefix api run db:migrate-personal-info` against `privacy_seeded_test` | PASS | Migrated 0, verified 100 already encrypted rows |
| `npm --prefix api run lint` and `npm --prefix api run typecheck` | PASS | Both commands exited 0 |
| `npm --prefix api run build` | PASS | TypeScript build exited 0 |
| `npm --prefix web run build` | PASS | Next.js build exited 0 and included `/audit-logs` |
| `npm --prefix web run lint` and `npm --prefix web run typecheck` | PASS | Both commands exited 0 |
| Prisma `validate --schema api/prisma/schema.prisma` | PASS | Schema valid |
| `docker compose config --quiet` | PASS | Compose configuration valid |
| `docker compose build api` | PASS | API image built with Prisma generation and TypeScript compilation |
| `npm run db:load` and `npm run db:check` in an isolated Compose project | PASS | Both commands passed twice; each load encrypted 100 personal rows and every data check passed |
| Isolated Compose API startup and restart | PASS | Health returned `{"status":"ok","database":"ok"}` before and after restart with the same key |
| Rebuilt API image after JWT secret change | PASS | Final image started healthy, served an authorized synthetic HR detail, and returned HTTP 401 for a former-fallback token |
| Audit retention across an isolated seed reload | PASS | A synthetic HR view created one audit row; the row remained after the second load |
| `db/check.sh` against `privacy_seeded_test` | PASS | Every data check passed, including all twelve encrypted fields |
| `git diff --check` | PASS | No whitespace errors or line-ending warnings |

The database tests used explicit disposable URLs. The populated upgrade test
created one synthetic row in the original schema, applied the new migrations,
verified its relationship and date-only round trip, reconnected with the
same key, reran the converter and confirmed that a wrong key left ciphertext
unchanged. The recovery test put a bad row after a valid row and verified that
the failed transaction left both original rows intact before a successful
retry. The fresh test ran `prisma migrate deploy` on an empty database and
then imported one encrypted synthetic row. A separate disposable database
received the complete synthetic loader output and 100 encrypted personal
rows. Its standard data check reported all checks passed. The exact root
`db:load` and `db:check` scripts also passed twice in a separate Compose
project with its own volume and no published host ports. That temporary
project was stopped after verification; its test volume remains separate.

Role tests exercised HR full views, Admin masked views, team lead team and
self views, employee self and denied views, inactive accounts, stale token
roles, missing teams, list/detail responses and work-only export. Masking
tests covered all twelve fields, short and malformed inputs, separators,
leading zeros and Unicode. Seeded API tests confirmed persisted detail and
batch audit rows. Unit route tests confirmed no successful audit for denied,
missing or failed decryptions, and that failed audit persistence withholds
the protected response.

The final auth check found that the original authentication module used a
public JWT fallback when `JWT_SECRET` was unset. The fallback was removed,
startup now requires the secret, and the setup command generates a separate
value in ignored `api/.env`. Existing tokens signed with the public fallback
must be replaced by signing in again. Focused auth and encryption tests and
the rebuilt container verified this correction.

## Audit dashboard enhancement

An active Admin can use `/audit-logs` to read existing disclosure history.
The API checks the current account, selects only audit metadata and returns
filtered, paginated rows and four database-backed counts. HR, Team Lead,
Employee and unauthenticated access are denied. The page reuses the shared
sidebar, table, badges, buttons and pagination. Detail dialogs show audit
metadata only. Audit reads do not generate disclosure records. The dashboard
does not count denied attempts or unique HTTP requests. Audit IDs remain
decimal strings, and Manila calendar boundaries are applied to date filters
and today's count. The API suite includes 30 audit endpoint cases and the web
suite includes 10 dashboard cases. The seeded privacy API suite includes one
real audit endpoint integration case. All 636 tests across the four suites
passed at that checkpoint.

## Final merge integration

After resolving the incoming `dev` conflicts, the API suite passed 506 tests
in 17 files and the web suite passed 152 tests in 12 files. Six privacy
database tests and five seeded privacy API tests passed against a new,
isolated PostgreSQL container. One incoming goals PostgreSQL test passed
against another disposable database. The five Vitest suites contain 670
distinct passing tests. The incoming analytics PostgreSQL fixture and the
isolated synthetic data checks also passed. API and web lint, typecheck and builds passed;
Prisma validation and Docker Compose configuration passed. The API and
migration images built, and an isolated Node 22 Compose project reached a
healthy API state with the encryption key and seed mount available. Local
Node tests used Node 24 because Node 22 was not installed on the host.

## Outstanding verification

| Scenario | Status | Reason |
|---|---|---|
| Submission diff against upstream `dev` | NOT RUN | The resolved merge remains uncommitted; review the final submission diff after the owner commits it. |
| Upgrade of the user's existing development database | NOT RUN | Database safety instruction forbids destructive experiments on that database. Isolated populated upgrade passed. |
| Audit dashboard browser screenshots | NOT RUN | The dashboard was built and tested without browser automation or a visual preview. |

No commit, push, pull request or deployment was performed. The upstream issue
owner and M6 should review the Docker handoff and the documented lead
self-view policy. M6 also owns replacement of the starter's synthetic
database credential before any non-demo deployment.
