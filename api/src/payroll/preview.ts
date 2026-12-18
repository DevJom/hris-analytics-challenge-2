import { prisma } from '../db.js';
import { dayKey, daysInRange, isoWeekday } from '../lib/dates.js';
import { calculatePay, type DaySchedule, type PayPreview } from './calculator.js';

const timeOf = (value: Date) => value.toISOString().slice(11, 19);

export async function payPreview(employeeId: number, periodId: number): Promise<{ period: object; employee: object; pay: PayPreview } | null> {
  const [employee, period] = await Promise.all([
    prisma.employee.findUnique({ where: { id: employeeId }, include: { shiftAssignments: { include: { shift: true } } } }),
    prisma.payPeriod.findUnique({ where: { id: periodId } }),
  ]);
  if (!employee || !period) return null;

  const range = { gte: period.startDate, lte: period.endDate };
  const [logs, overtime, leaves, holidays] = await Promise.all([
    prisma.attendanceLog.findMany({ where: { employeeId, shiftDate: range } }),
    prisma.overtimeRequest.findMany({ where: { employeeId, shiftDate: range } }),
    prisma.leaveRequest.findMany({
      where: { employeeId, status: 'approved', startDate: { lte: period.endDate }, endDate: { gte: period.startDate } },
      include: { leaveType: true },
    }),
    prisma.holiday.findMany({ where: { holidayDate: range } }),
  ]);

  const holidayByDay = new Map(holidays.map((h) => [dayKey(h.holidayDate), h.type as 'regular' | 'special']));
  const paidLeaveDays = new Set<string>();
  for (const leave of leaves) {
    if (!leave.leaveType.isPaid) continue;
    for (const day of daysInRange(dayKey(leave.startDate), dayKey(leave.endDate))) paidLeaveDays.add(day);
  }

  const days: DaySchedule[] = [];
  for (const day of daysInRange(dayKey(period.startDate), dayKey(period.endDate))) {
    const assignment = employee.shiftAssignments.find(
      (a) => dayKey(a.effectiveFrom) <= day && (a.effectiveTo === null || day <= dayKey(a.effectiveTo)),
    );
    if (!assignment) continue;
    days.push({
      date: day,
      shift: { startTime: timeOf(assignment.shift.startTime), endTime: timeOf(assignment.shift.endTime), breakMinutes: assignment.shift.breakMinutes },
      restDay: assignment.restDays.includes(isoWeekday(day)),
      holiday: holidayByDay.get(day) ?? null,
      onPaidLeave: paidLeaveDays.has(day),
    });
  }

  const pay = calculatePay(
    Number(employee.monthlySalary),
    days,
    logs.map((l) => ({ shiftDate: dayKey(l.shiftDate), timeIn: l.timeIn, timeOut: l.timeOut })),
    overtime.map((o) => ({ shiftDate: dayKey(o.shiftDate), startAt: o.startAt, endAt: o.endAt })),
  );
  return {
    period: { id: period.id, startDate: dayKey(period.startDate), endDate: dayKey(period.endDate), status: period.status },
    employee: { id: employee.id, employeeNo: employee.employeeNo, firstName: employee.firstName, lastName: employee.lastName },
    pay,
  };
}
