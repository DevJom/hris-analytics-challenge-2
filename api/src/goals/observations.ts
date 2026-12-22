import { prisma } from '../db.js';
import type { Observations } from './metrics.js';

// Aggregate each source separately so that multiple events cannot multiply shift totals.
export async function loadObservations(month: string, ids: number[], database: Pick<typeof prisma, '$queryRaw'> = prisma) {
  if (!ids.length) return [];
  return database.$queryRaw<(Observations & { id: number })[]>`
    WITH bounds AS (
      SELECT ${month + '-01'}::date AS first_day
    ), people AS (
      SELECT e.id, e.hire_date, greatest(e.hire_date, first_day) AS lo,
        least(e.end_date + 1, (first_day + interval '1 month')::date) AS hi
      FROM employees e CROSS JOIN bounds WHERE e.id = ANY(${ids}::int[])
    ), calendar AS (
      -- Bound the series to 31 days plus the preceding overnight shift for early replies.
      SELECT p.id, p.lo + n AS day, n >= 0 AS in_month
      FROM people p CROSS JOIN generate_series(-1, 30) n
      WHERE p.lo + n >= p.hire_date AND p.lo + n < p.hi
    ), schedule AS (
      SELECT c.*,
        (c.day + s.start_time) AT TIME ZONE 'Asia/Manila' AS scheduled_start,
        (c.day + (s.end_time <= s.start_time)::int + s.end_time) AT TIME ZONE 'Asia/Manila' AS scheduled_end,
        NOT (extract(isodow FROM c.day) = ANY(a.rest_days))
          AND NOT EXISTS (SELECT 1 FROM holidays WHERE holiday_date = c.day)
          AND NOT EXISTS (SELECT 1 FROM leave_requests l WHERE l.employee_id = c.id
            AND l.status = 'approved' AND c.day BETWEEN l.start_date AND l.end_date) AS expected
      FROM calendar c LEFT JOIN LATERAL (
        SELECT shift_id, rest_days FROM shift_assignments
        WHERE employee_id = c.id AND c.day >= effective_from AND (effective_to IS NULL OR c.day <= effective_to)
        ORDER BY effective_from DESC, shift_id LIMIT 1
      ) a ON true LEFT JOIN shifts s ON s.id = a.shift_id
    ), punches AS (
      SELECT s.id, s.day, s.in_month, l.time_in, l.time_out IS NULL AS estimated,
        tstzrange(l.time_in, greatest(l.time_in, coalesce(l.time_out, s.scheduled_end)), '[)') AS span
      FROM schedule s JOIN attendance_logs l ON l.employee_id = s.id AND l.shift_date = s.day
    ), daily AS (
      -- Union overlapping punches, preserving any off-duty gaps on a split shift.
      SELECT id, day, min(time_in) AS first_in, bool_or(estimated) AS estimated,
        range_agg(span) AS spans
      FROM punches WHERE in_month GROUP BY id, day
    ), worked AS (
      SELECT id, count(d.first_in) AS days, count(*) FILTER (WHERE s.expected) AS expected,
        count(d.first_in) FILTER (WHERE s.expected) AS attended,
        count(*) FILTER (WHERE d.first_in > s.scheduled_start) AS late,
        count(*) FILTER (WHERE d.estimated) AS missing,
        sum((SELECT sum(extract(epoch FROM upper(span) - lower(span))) FROM unnest(d.spans) span)) AS seconds
      FROM schedule s LEFT JOIN daily d USING (id, day) WHERE s.in_month GROUP BY id
    ), windows AS (
      SELECT id, range_agg(span) AS all_spans,
        range_agg(span) FILTER (WHERE in_month) AS month_spans
      FROM punches GROUP BY id
    ), idle AS (
      SELECT w.id, sum(extract(epoch FROM i.ended_at - i.started_at)) AS seconds
      FROM windows w JOIN idle_periods i ON i.employee_id = w.id AND w.month_spans @> i.started_at
      GROUP BY w.id
    ), events AS (
      SELECT id, lo::timestamp AT TIME ZONE 'Asia/Manila' AS start_at,
        hi::timestamp AT TIME ZONE 'Asia/Manila' AS end_at FROM people
    ), replies AS (
      SELECT e.id, count(*) AS total, sum(extract(epoch FROM r.sent_at - m.sent_at)) AS seconds
      FROM events e JOIN messages r ON r.sender_id = e.id
        AND r.sent_at >= e.start_at AND r.sent_at < e.end_at
      JOIN messages m ON m.id = r.reply_to_id AND m.sender_id <> r.sender_id
      JOIN windows w ON w.id = e.id AND w.all_spans @> r.sent_at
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
    SELECT p.id, coalesce(w.days,0)::int AS "workedDays", coalesce(w.expected,0)::int AS "expectedDays",
      coalesce(w.attended,0)::int AS "scheduledDaysAttended", coalesce(w.missing,0)::int AS "missingClockOutCount",
      coalesce(w.late,0)::int AS "lateDays", coalesce(w.seconds,0)::float8 AS "clockSeconds",
      coalesce(i.seconds,0)::float8 AS "idleSeconds", coalesce(r.total,0)::int AS replies,
      coalesce(r.seconds,0)::float8 AS "replySeconds", coalesce(b.total,0)::int AS "restrictedMessages",
      coalesce(a.seconds,0)::float8 AS "restrictedSeconds", coalesce(o.seconds,0)::float8 AS "overtimeSeconds"
    FROM people p LEFT JOIN worked w USING(id) LEFT JOIN idle i USING(id)
      LEFT JOIN replies r USING(id) LEFT JOIN restricted b USING(id) LEFT JOIN apps a USING(id)
      LEFT JOIN overtime o USING(id)
  `;
}
