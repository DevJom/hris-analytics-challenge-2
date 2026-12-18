#!/bin/sh
# Checks that the loaded data is consistent.
# Runs inside the db container: npm run db:check
set -eu
psql -v ON_ERROR_STOP=1 -q -X -U "${POSTGRES_USER:-hris}" -d "${POSTGRES_DB:-hris}" -f "$(dirname "$0")/check.sql"
