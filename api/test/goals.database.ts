import 'dotenv/config';
import { afterAll, expect, it } from 'vitest';
import { prisma } from '../src/db.js';
import { loadObservations } from '../src/goals/observations.js';
import { calculateMetrics } from '../src/goals/metrics.js';

afterAll(async () => { await prisma.$disconnect(); });

it('executes the real aggregation against isolated PostgreSQL boundary fixtures', async () => {
  await prisma.$transaction(async tx => {
    // Temporary tables shadow public tables only inside this connection and disappear at commit.
    const definitions = [
      'employees(id int, hire_date date, end_date date)',
      'shift_assignments(employee_id int, shift_id int, effective_from date, effective_to date, rest_days smallint[])',
      'shifts(id int, start_time time, end_time time)',
      'attendance_logs(employee_id int, shift_date date, time_in timestamptz, time_out timestamptz)',
      'holidays(holiday_date date)',
      'leave_requests(employee_id int, status text, start_date date, end_date date)',
      'idle_periods(employee_id int, started_at timestamptz, ended_at timestamptz)',
      'messages(id int, sender_id int, reply_to_id int, sent_at timestamptz)',
      'restricted_message_events(sender_id int, occurred_at timestamptz, action text)',
      'app_usage(employee_id int, started_at timestamptz, category text, duration_seconds int)',
      'overtime_requests(employee_id int, shift_date date, status text, start_at timestamptz, end_at timestamptz)',
    ];
    for (const definition of definitions) await tx.$executeRawUnsafe('CREATE TEMP TABLE ' + definition + ' ON COMMIT DROP');
    await tx.$executeRawUnsafe("INSERT INTO employees VALUES (1,'2026-06-01','2026-07-02'),(2,'2026-07-02','2026-07-03')");
    await tx.$executeRawUnsafe("INSERT INTO shifts VALUES (1,'22:00','07:00'),(2,'09:00','18:00')");
    await tx.$executeRawUnsafe("INSERT INTO shift_assignments VALUES (1,1,'2026-06-01',null,'{6,7}'),(2,2,'2026-07-02',null,'{6,7}')");
    await tx.$executeRawUnsafe(`
      INSERT INTO attendance_logs VALUES
      (1,'2026-06-30','2026-06-30 22:00+08','2026-07-01 07:00+08'),
      (1,'2026-07-01','2026-07-01 22:10+08',null),
      (1,'2026-07-02','2026-07-02 22:00+08','2026-07-03 07:00+08'),
      (2,'2026-07-02','2026-07-02 09:00+08','2026-07-02 18:00+08')`);
    await tx.$executeRawUnsafe("INSERT INTO holidays VALUES ('2026-07-02')");
    await tx.$executeRawUnsafe("INSERT INTO leave_requests VALUES (2,'approved','2026-07-02','2026-07-03'),(2,'approved','2026-07-03','2026-07-03')");
    await tx.$executeRawUnsafe(`
      INSERT INTO idle_periods VALUES
      (1,'2026-07-02 02:00+08','2026-07-02 03:00+08'),
      (1,'2026-07-02 06:50+08','2026-07-02 07:20+08'),
      (1,'2026-07-02 07:00+08','2026-07-02 08:00+08')`);
    await tx.$executeRawUnsafe(`
      INSERT INTO messages VALUES
      (1,2,null,'2026-06-30 23:59+08'),
      (2,1,1,'2026-07-01 00:00+08'),
      (3,1,2,'2026-07-01 00:01+08'),
      (4,1,1,'2026-07-01 07:00+08'),
      (5,1,1,'2026-07-03 00:00+08')`);
    await tx.$executeRawUnsafe(`
      INSERT INTO restricted_message_events VALUES
      (1,'2026-06-30 23:59:59+08','warned'),(1,'2026-07-01 00:00+08','warned'),
      (1,'2026-07-02 23:59:59+08','blocked'),(1,'2026-07-03 00:00+08','blocked')`);
    await tx.$executeRawUnsafe(`
      INSERT INTO app_usage VALUES
      (1,'2026-07-01 00:00+08','restricted',90),(1,'2026-07-02 23:59+08','restricted',60),
      (1,'2026-07-01 12:00+08','work',999),(1,'2026-07-03 00:00+08','restricted',999)`);
    await tx.$executeRawUnsafe(`
      INSERT INTO overtime_requests VALUES
      (1,'2026-07-02','approved','2026-07-03 07:00+08','2026-07-03 08:30+08'),
      (1,'2026-07-01','cancelled','2026-07-02 07:00+08','2026-07-02 09:00+08')`);
    const rows = await loadObservations('2026-07', [1,2], tx);
    expect(rows.find(r => r.id === 1)).toEqual({
      id: 1, workedDays: 2, expectedDays: 1, lateDays: 1, clockSeconds: 64200,
      idleSeconds: 5400, replies: 1, replySeconds: 60, restrictedMessages: 2,
      restrictedSeconds: 150, overtimeSeconds: 5400,
    });
    expect(rows.find(r => r.id === 2)).toMatchObject({ workedDays: 1, expectedDays: 0, replies: 0 });
    const values = calculateMetrics(rows).values;
    expect(values.attendance_rate).toBe(300);
    expect(values.late_days).toBe(0.5);
    expect(values.avg_reply_time).toBe(60);
    expect(values.active_hours).toBeCloseTo(91200 / 10800);
    expect(values.restricted_messages).toBe(1);
    expect(values.restricted_app_minutes).toBe(1.25);
    expect(values.approved_overtime_hours).toBe(0.75);
    const august = await loadObservations('2026-08', [1,2], tx);
    expect(august.every(r => r.workedDays === 0 && r.replies === 0 && r.expectedDays === 0)).toBe(true);
  }, { timeout: 30000 });
});
