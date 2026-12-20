// Run separately with a local DATABASE_URL. Temporary tables shadow the seeded tables.
import assert from 'node:assert/strict';
import { Client } from 'pg';
import { activity } from '../src/analytics/query.js';

const db = new Client({ connectionString: process.env.DATABASE_URL });
await db.connect();
try {
  await db.query(`
    BEGIN;
    SET LOCAL timezone = 'UTC';
    CREATE TEMP TABLE employees AS SELECT 7 id, date '2026-06-01' hire_date, date '2026-06-02' end_date;
    CREATE TEMP TABLE shifts AS SELECT 1 id, time '22:00' start_time, time '07:00' end_time;
    CREATE TEMP TABLE shift_assignments AS SELECT 7 employee_id, 1 shift_id,
      date '2026-05-01' effective_from, null::date effective_to;
    CREATE TEMP TABLE attendance_logs AS SELECT 7 employee_id, date '2026-06-01' shift_date,
      timestamptz '2026-06-01 22:00+08' time_in, null::timestamptz time_out;
    CREATE TEMP TABLE idle_periods(employee_id int, started_at timestamptz, ended_at timestamptz);
    INSERT INTO idle_periods VALUES
      (7,'2026-06-02 02:00+08','2026-06-02 03:00+08'),
      (7,'2026-06-02 07:00+08','2026-06-02 08:00+08');
    CREATE TEMP TABLE messages(id int, sender_id int, sent_at timestamptz, reply_to_id int, deleted_at timestamptz);
    INSERT INTO messages VALUES
      (1,8,'2026-06-01 23:59+08',null,null),
      (2,7,'2026-06-02 00:00+08',1,now()),
      (3,7,'2026-06-02 00:01+08',2,null),
      (4,7,'2026-06-02 07:00+08',1,null),
      (5,7,'2026-06-02 23:59:59.999999+08',null,null),
      (6,7,'2026-06-03 00:00+08',null,null);
    CREATE TEMP TABLE restricted_message_events(sender_id int, occurred_at timestamptz, action text);
    INSERT INTO restricted_message_events VALUES
      (7,'2026-06-02 00:00+08','warned'),(7,'2026-06-02 23:59+08','blocked'),
      (7,'2026-06-03 00:00+08','warned');
    CREATE TEMP TABLE app_usage(employee_id int, started_at timestamptz, category text, duration_seconds int);
    INSERT INTO app_usage VALUES
      (7,'2026-06-02 23:59+08','restricted',90),(7,'2026-06-02 10:00+08','other',600);
  `);
  async function read(from: string, to: string) {
    return activity([7], from, to, async sql => (await db.query(sql.text, sql.values)).rows);
  }
  const days = await read('2026-05-31', '2026-06-03');
  assert.deepEqual(days, [
    { id: 7, day: '2026-06-01', sent: 0, replies: 0, seconds: 0, worked: 1,
      clock: 32400, idle: 3600, restricted: 0, app: 0 },
    { id: 7, day: '2026-06-02', sent: 4, replies: 1, seconds: 60, worked: 0,
      clock: 0, idle: 0, restricted: 2, app: 90 },
  ]);
  assert.deepEqual(await read('2026-06-02', '2026-06-02'), [days[1]]);
  assert.deepEqual(await read('2026-06-01', '2026-06-01'), [days[0]]);
  console.log('PostgreSQL dashboard fixtures passed');
} finally {
  await db.query('ROLLBACK');
  await db.end();
}
