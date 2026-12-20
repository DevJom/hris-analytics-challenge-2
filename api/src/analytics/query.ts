import { Prisma } from '../generated/prisma/client.js';

export interface Daily {
  id: number;
  day: string;
  sent: number;
  replies: number;
  seconds: number;
  worked: number;
  clock: number;
  idle: number;
  restricted: number;
  app: number;
}

type Replies = Pick<Daily, 'id' | 'day' | 'replies' | 'seconds'>;

export async function activity(ids: number[], from: string, to: string,
  read: <T>(sql: Prisma.Sql) => Promise<T[]>) {
  const start = new Date(from + 'T00:00:00+08:00');
  const end = new Date(Date.parse(to + 'T00:00:00+08:00') + 86400000);
  const shifts = Prisma.sql`
    WITH members AS (
      SELECT id, greatest(hire_date, ${from}::date) AS first_day,
             least(end_date, ${to}::date) AS last_day
      FROM employees WHERE id IN (${Prisma.join(ids)})
    ), shifts_worked AS (
      SELECT a.employee_id AS id, a.shift_date AS day, a.time_in AS arrival,
             coalesce(a.time_out, (a.shift_date + s.end_time +
               CASE WHEN s.end_time <= s.start_time THEN interval '1 day' ELSE interval '0' END)
               AT TIME ZONE 'Asia/Manila') AS departure
      FROM attendance_logs a JOIN members m ON m.id = a.employee_id
      LEFT JOIN shift_assignments x ON x.employee_id = a.employee_id
        AND a.shift_date BETWEEN x.effective_from AND coalesce(x.effective_to, 'infinity'::date)
      LEFT JOIN shifts s ON s.id = x.shift_id
      WHERE a.shift_date BETWEEN m.first_day AND m.last_day
         OR (a.time_in < ${end} AND (a.time_out IS NULL OR a.time_out > ${start}))
    ), spans AS MATERIALIZED (
      -- Index each clock window by all local dates it touches, including after midnight.
      SELECT id, day, arrival, departure, d::date AS local_day
      FROM shifts_worked, unnest(array(SELECT generate_series(
        (arrival AT TIME ZONE 'Asia/Manila')::date::timestamp,
        (departure AT TIME ZONE 'Asia/Manila')::date::timestamp, interval '1 day'))) d
    )`;
  const replies = Prisma.sql`
    ${shifts}, chat AS (
      SELECT c.sender_id AS id, (c.sent_at AT TIME ZONE 'Asia/Manila')::date AS day,
             count(*)::int AS replies,
             sum(extract(epoch FROM c.sent_at - p.sent_at))::float8 AS seconds
      FROM messages c JOIN messages p ON p.id = c.reply_to_id AND p.sender_id <> c.sender_id
      WHERE c.reply_to_id IS NOT NULL AND c.sent_at >= ${start} AND c.sent_at < ${end}
        AND c.sender_id IN (${Prisma.join(ids)})
        AND EXISTS (SELECT FROM spans w WHERE w.id = c.sender_id
          AND w.local_day = (c.sent_at AT TIME ZONE 'Asia/Manila')::date
          AND c.sent_at >= w.arrival AND c.sent_at < w.departure)
      GROUP BY 1, 2
    )
    SELECT id, to_char(day, 'YYYY-MM-DD') AS day, replies, seconds FROM chat`;
  const totals = Prisma.sql`
    ${shifts}, counts AS (
      SELECT sender_id AS id, (sent_at AT TIME ZONE 'Asia/Manila')::date AS day, count(*) AS sent
      FROM messages WHERE sent_at >= ${start} AND sent_at < ${end}
        AND sender_id IN (${Prisma.join(ids)})
      GROUP BY 1, 2
    ), attendance AS (
      SELECT id, day, sum(extract(epoch FROM departure - arrival)) AS clock
      FROM shifts_worked GROUP BY 1, 2
    ), breaks AS (
      SELECT a.id, a.day, sum(extract(epoch FROM i.ended_at - i.started_at)) AS idle
      FROM spans a JOIN idle_periods i ON i.employee_id = a.id
        AND (i.started_at AT TIME ZONE 'Asia/Manila')::date = a.local_day
        AND i.started_at >= a.arrival AND i.started_at < a.departure
      GROUP BY 1, 2
    ), violations AS (
      SELECT sender_id AS id, (occurred_at AT TIME ZONE 'Asia/Manila')::date AS day,
             count(*) AS restricted
      FROM restricted_message_events JOIN members m ON m.id = sender_id
      WHERE occurred_at >= ${start} AND occurred_at < ${end} GROUP BY 1, 2
    ), apps AS (
      SELECT employee_id AS id, (started_at AT TIME ZONE 'Asia/Manila')::date AS day,
             sum(duration_seconds) AS app
      FROM app_usage JOIN members m ON m.id = employee_id
      WHERE category = 'restricted' AND started_at >= ${start} AND started_at < ${end}
      GROUP BY 1, 2
    ), calendar AS (
      SELECT id, first_day + n AS day FROM members,
        generate_series(0, last_day - first_day) n
    )
    SELECT id, to_char(day, 'YYYY-MM-DD') AS day,
           coalesce(sent,0)::int AS sent, (attendance.id IS NOT NULL)::int AS worked,
           coalesce(clock,0)::float8 AS clock, coalesce(idle,0)::float8 AS idle,
           coalesce(restricted,0)::int AS restricted, coalesce(app,0)::float8 AS app
    FROM calendar LEFT JOIN counts USING (id, day)
      LEFT JOIN attendance USING (id, day)
      LEFT JOIN breaks USING (id, day) LEFT JOIN violations USING (id, day)
      LEFT JOIN apps USING (id, day)
    ORDER BY day, id
  `;
  const [days, chat] = await Promise.all([
    read<Omit<Daily, 'seconds' | 'replies'>>(totals), read<Replies>(replies),
  ]);
  const key = (row: Pick<Daily, 'id' | 'day'>) => row.id + '/' + row.day;
  const byDay = new Map(chat.map(row => [key(row), row]));
  return days.map(row => {
    const match = byDay.get(key(row));
    return { ...row, replies: match?.replies ?? 0, seconds: match?.seconds ?? 0 };
  });
}
