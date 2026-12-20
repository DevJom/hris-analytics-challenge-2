export interface Observations {
  workedDays: number;
  expectedDays: number;
  scheduledDaysAttended: number;
  missingClockOutCount: number;
  lateDays: number;
  replySeconds: number;
  replies: number;
  clockSeconds: number;
  idleSeconds: number;
  restrictedMessages: number;
  restrictedSeconds: number;
  overtimeSeconds: number;
}

export function calculateMetrics(rows: Observations[]) {
  const sum = (key: keyof Observations) => rows.reduce((total, row) => total + row[key], 0);
  const divide = (total: number, count: number) => count ? total / count : null;
  const workedDays = sum('workedDays');
  const expectedDays = sum('expectedDays');
  const scheduledDaysAttended = sum('scheduledDaysAttended');
  return {
    attendance: {
      workedDays, expectedDays, scheduledDaysAttended,
      missedScheduledDays: expectedDays - scheduledDaysAttended,
      additionalWorkedDays: workedDays - scheduledDaysAttended,
    },
    missingClockOutCount: sum('missingClockOutCount'),
    values: {
      attendance_rate: divide(100 * workedDays, expectedDays),
      late_days: divide(sum('lateDays'), rows.length),
      avg_reply_time: divide(sum('replySeconds'), sum('replies')),
      active_hours: divide(sum('clockSeconds') - sum('idleSeconds'), 3600 * workedDays),
      restricted_messages: divide(sum('restrictedMessages'), rows.length),
      restricted_app_minutes: divide(sum('restrictedSeconds'), 60 * rows.length),
      approved_overtime_hours: divide(sum('overtimeSeconds'), 3600 * rows.length),
    },
  };
}

interface Target {
  target: { toString(): string };
  kpiMetric: { code: string; unit: string; higherIsBetter: boolean };
}

export function assessGoals(targets: Target[], rows: Observations[]) {
  const { values, attendance, missingClockOutCount } = calculateMetrics(rows);
  return targets.map(({ target, kpiMetric: { code, unit, higherIsBetter } }) => {
    if (!Object.hasOwn(values, code)) throw new Error('Unknown goal metric');
    const actual = values[code as keyof typeof values];
    const threshold = Number(target);
    const meets = actual !== null && (higherIsBetter ? actual >= threshold : actual <= threshold);
    return {
      metric: code, unit, higherIsBetter, target: threshold, actual,
      status: actual === null ? 'no_data' : meets ? 'on_track' : 'behind',
      ...(code === 'attendance_rate' && { attendance }),
      ...(code === 'active_hours' && { missingClockOutCount }),
    };
  });
}
