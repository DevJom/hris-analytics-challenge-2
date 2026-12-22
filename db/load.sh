#!/bin/sh
# Loads the CSV files in db/data into the database.
# Runs inside the db container: npm run db:load
set -eu

DATA_DIR="$(dirname "$0")/data"
DB_NAME="${POSTGRES_DB:-hris}"
DB_USER="${POSTGRES_USER:-hris}"
TABLES="departments positions shifts teams employees employee_personal_info emergency_contacts users shift_assignments holidays attendance_logs leave_types leave_balances leave_requests overtime_requests pay_periods payroll_settings payslips channels channel_members messages restricted_message_events idle_periods app_usage kpi_metrics goals"

run_sql() {
  psql -v ON_ERROR_STOP=1 -q -X -U "$DB_USER" -d "$DB_NAME" "$@"
}

if [ "$(run_sql -tAc "SELECT to_regclass('public.goals') IS NOT NULL")" != "t" ]; then
  echo "The tables do not exist yet." >&2
  echo "Start the API once (docker compose up -d). It creates the tables when it starts." >&2
  exit 1
fi

started=$(date +%s)
echo "Emptying tables..."
run_sql -c "TRUNCATE $(echo "$TABLES" | tr ' ' ',') RESTART IDENTITY CASCADE"

for table in $TABLES; do
  if [ "$table" = "employee_personal_info" ]; then
    echo "employee_personal_info: encrypted import follows in the API container"
    continue
  fi
  t0=$(date +%s)
  gzip -dc "$DATA_DIR/$table.csv.gz" | run_sql \
    -c "SET session_replication_role = replica" \
    -c "\\copy $table FROM STDIN WITH (FORMAT csv, HEADER true)"
  rows=$(run_sql -tAc "SELECT count(*) FROM $table")
  printf '%-28s %9s rows  %3ss\n' "$table" "$rows" "$(( $(date +%s) - t0 ))"
done

echo "Updating id sequences..."
for table in $TABLES; do
  case "$table" in
    employee_personal_info|channel_members) ;;
    *) run_sql -tAc "SELECT setval(pg_get_serial_sequence('$table', 'id'), (SELECT coalesce(max(id), 1) FROM $table))" > /dev/null ;;
  esac
done

echo "Updating planner statistics..."
run_sql -c "ANALYZE"

echo "Done in $(( $(date +%s) - started )) seconds."
