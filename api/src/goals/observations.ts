import { prisma } from '../db.js';
import type { Observations } from './metrics.js';

// Aggregate each source separately so that multiple events cannot multiply shift totals.
export async function loadObservations(month: string, ids: number[], database: Pick<typeof prisma, '$queryRaw'> = prisma) {
  if (!ids.length) return [];
  return database.$queryRaw<(Observations & { id: number })[]>`
    WITH bounds AS (
      SELECT ${month + '-01'}::date AS first_day
    ), people AS (
      SELECT e.id, greatest(e.hire_date, first_day) AS lo,
        least(e.end_date + 1, (first_day + interval '1 month')::date) AS hi
      FROM employees e CROSS JOIN bounds WHERE e.id = ANY(${ids}::int[])
    ), calendar AS (
      SELECT p.id, p.lo + n AS day
      FROM people p CROSS JOIN LATERAL generate_series(0, p.hi - p.lo - 1) n
    ), expected AS (
      SELECT c.id, count(*) AS days FROM calendar c
      JOIN shift_assignments a ON a.employee_id = c.id AND c.day >= a.effective_from
        AND (a.effective_to IS NULL OR c.day <= a.effective_to)
      WHERE NOT (extract(isodow FROM c.day) = ANY(a.rest_days))
        AND NOT EXISTS (SELECT 1 FROM holidays WHERE holiday_date = c.day)
        AND NOT EXISTS (SELECT 1 FROM leave_requests l WHERE l.employee_id = c.id
          AND l.status = 'approved' AND c.day BETWEEN l.start_date AND l.end_date)
      GROUP BY c.id
    ), shifts_worked AS (
      SELECT p.id, l.shift_date >= p.lo AS in_month, l.time_in,
        (l.shift_date + s.start_time) AT TIME ZONE 'Asia/Manila' AS scheduled_start,
        coalesce(l.time_out, (l.shift_date + (s.end_time <= s.start_time)::int + s.end_time)
          AT TIME ZONE 'Asia/Manila') AS finish
      FROM people p JOIN attendance_logs l ON l.employee_id = p.id
        -- Include an overnight shift for replies early on the first day.
        AND l.shift_date >= p.lo - 1 AND l.shift_date < p.hi
      JOIN shift_assignments a ON a.employee_id = p.id AND l.shift_date >= a.effective_from
        AND (a.effective_to IS NULL OR l.shift_date <= a.effective_to)
      JOIN shifts s ON s.id = a.shift_id
    ), worked AS (
      SELECT id, count(*) AS days, count(*) FILTER (WHERE time_in > scheduled_start) AS late,
        sum(extract(epoch FROM finish - time_in)) AS seconds
      FROM shifts_worked WHERE in_month GROUP BY id
    ), idle AS (
      SELECT w.id, sum(extract(epoch FROM i.ended_at - i.started_at)) AS seconds
      FROM shifts_worked w JOIN idle_periods i ON i.employee_id = w.id
        AND i.started_at >= w.time_in AND i.started_at < w.finish
      WHERE w.in_month GROUP BY w.id
    ), events AS (
      SELECT id, lo::timestamp AT TIME ZONE 'Asia/Manila' AS start_at,
        hi::timestamp AT TIME ZONE 'Asia/Manila' AS end_at FROM people
    ), replies AS (
      SELECT e.id, count(*) AS total, sum(extract(epoch FROM r.sent_at - m.sent_at)) AS seconds
      FROM events e JOIN messages r ON r.sender_id = e.id
        AND r.sent_at >= e.start_at AND r.sent_at < e.end_at
      JOIN messages m ON m.id = r.reply_to_id AND m.sender_id <> r.sender_id
      WHERE EXISTS (SELECT 1 FROM shifts_worked w WHERE w.id = e.id
        AND r.sent_at >= w.time_in AND r.sent_at < w.finish)
      GROUP BY e.id
    ), restricted AS (
      SELECT e.id, count(*) AS total FROM events e JOIN restricted_message_events r
        ON r.sender_id = e.id AND r.occurred_at >= e.start_at AND r.occurred_at < e.end_at
      WHERE r.action IN ('warned','blocked') GROUP BY e.id
    ), apps AS (
      SELECT e.id, sum(a.duration_seconds) AS seconds FROM events e JOIN app_usage a
        ON a.employee_id = e.id AND a.started_at >= e.start_at AND a.started_at < e.end_at
      WHERE a.category = 'restricted' GROUP BY e.id
    ), overtime AS (
      SELECT p.id, sum(extract(epoch FROM o.end_at - o.start_at)) AS seconds
      FROM people p JOIN overtime_requests o ON o.employee_id = p.id
        AND o.shift_date >= p.lo AND o.shift_date < p.hi
      WHERE o.status = 'approved' GROUP BY p.id
    )
    SELECT p.id, coalesce(w.days,0)::int AS "workedDays", coalesce(x.days,0)::int AS "expectedDays",
      coalesce(w.late,0)::int AS "lateDays", coalesce(w.seconds,0)::float8 AS "clockSeconds",
      coalesce(i.seconds,0)::float8 AS "idleSeconds", coalesce(r.total,0)::int AS replies,
      coalesce(r.seconds,0)::float8 AS "replySeconds", coalesce(b.total,0)::int AS "restrictedMessages",
      coalesce(a.seconds,0)::float8 AS "restrictedSeconds", coalesce(o.seconds,0)::float8 AS "overtimeSeconds"
    FROM people p LEFT JOIN expected x USING(id) LEFT JOIN worked w USING(id) LEFT JOIN idle i USING(id)
      LEFT JOIN replies r USING(id) LEFT JOIN restricted b USING(id) LEFT JOIN apps a USING(id)
      LEFT JOIN overtime o USING(id)
  `;
}
