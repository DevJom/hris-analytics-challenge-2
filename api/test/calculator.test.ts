import { describe, expect, it } from 'vitest';
import { calculatePay, type DaySchedule, type LogEntry } from '../src/payroll/calculator.js';

const dayShift = { startTime: '09:00:00', endTime: '18:00:00', breakMinutes: 60 };

function weekdays(): DaySchedule[] {
  const days: DaySchedule[] = [];
  for (let d = 1; d <= 15; d++) {
    const date = `2026-06-${String(d).padStart(2, '0')}`;
    const weekday = new Date(`${date}T00:00:00Z`).getUTCDay();
    days.push({ date, shift: dayShift, restDay: weekday === 0 || weekday === 6, holiday: null, onPaidLeave: false });
  }
  return days;
}

function onTime(days: DaySchedule[]): LogEntry[] {
  return days
    .filter((d) => !d.restDay)
    .map((d) => ({ shiftDate: d.date, timeIn: new Date(`${d.date}T09:00:00+08:00`), timeOut: new Date(`${d.date}T18:00:00+08:00`) }));
}

describe('calculatePay', () => {
  it('pays half the monthly salary for a full period on time', () => {
    const days = weekdays();
    const pay = calculatePay(24000, days, onTime(days), []);
    expect(pay.basicPay).toBe(12000);
    expect(pay.sss).toBe(600);
    expect(pay.philhealth).toBe(300);
    expect(pay.pagibig).toBe(100);
    expect(pay.withholdingTax).toBe(87.45);
    expect(pay.netPay).toBe(10912.55);
    expect(pay.hoursWorked).toBe(88);
  });

  it('deducts late minutes', () => {
    const days = weekdays();
    const logs = onTime(days);
    logs[0] = { ...logs[0]!, timeIn: new Date('2026-06-01T09:10:00+08:00') };
    const pay = calculatePay(24000, days, logs, []);
    expect(pay.lateMinutes).toBe(10);
    expect(pay.lateUndertimeDeduction).toBe(22.99);
  });

  it('deducts a day for an absence', () => {
    const days = weekdays();
    const logs = onTime(days).filter((l) => l.shiftDate !== '2026-06-02');
    const pay = calculatePay(24000, days, logs, []);
    expect(pay.absentDays).toBe(1);
    expect(pay.absenceDeduction).toBe(1103.45);
  });

  it('does not count paid leave as an absence', () => {
    const days = weekdays().map((d) => (d.date === '2026-06-02' ? { ...d, onPaidLeave: true } : d));
    const logs = onTime(days).filter((l) => l.shiftDate !== '2026-06-02');
    expect(calculatePay(24000, days, logs, []).absentDays).toBe(0);
  });
});
