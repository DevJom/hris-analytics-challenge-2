export interface ShiftInfo {
  startTime: string; // HH:MM:SS, Manila time
  endTime: string;
  breakMinutes: number;
}

export interface DaySchedule {
  date: string; // YYYY-MM-DD
  shift: ShiftInfo;
  restDay: boolean;
  holiday: 'regular' | 'special' | null;
  onPaidLeave: boolean;
}

export interface LogEntry {
  shiftDate: string;
  timeIn: Date;
  timeOut: Date | null;
}

export interface OvertimeEntry {
  shiftDate: string;
  startAt: Date;
  endAt: Date;
}

export interface PayPreview {
  basicPay: number;
  overtimePay: number;
  nightPremium: number;
  holidayPay: number;
  lateUndertimeDeduction: number;
  absenceDeduction: number;
  grossPay: number;
  sss: number;
  philhealth: number;
  pagibig: number;
  withholdingTax: number;
  netPay: number;
  hoursWorked: number;
  lateMinutes: number;
  undertimeMinutes: number;
  absentDays: number;
  overtimeHours: number;
}

const OVERTIME_RATE = 1.25;
const NIGHT_PREMIUM = 0.1;

const round2 = (value: number) => Math.round(value * 100) / 100;

function atTime(date: string, time: string): Date {
  return new Date(`${date}T${time}+08:00`);
}

function minutesBetween(from: Date, to: Date): number {
  return (to.getTime() - from.getTime()) / 60000;
}

/** Minutes between `start` and `end` that fall from 22:00 to 06:00. */
function nightMinutes(date: string, start: Date, end: Date): number {
  const windows: [Date, Date][] = [
    [atTime(date, '00:00:00'), atTime(date, '06:00:00')],
    [atTime(date, '22:00:00'), new Date(atTime(date, '06:00:00').getTime() + 24 * 3600 * 1000)],
  ];
  let total = 0;
  for (const [from, to] of windows) {
    const overlap = Math.min(end.getTime(), to.getTime()) - Math.max(start.getTime(), from.getTime());
    if (overlap > 0) total += overlap / 60000;
  }
  return total;
}

export function withholdingTax(taxable: number): number {
  if (taxable < 10417) return 0;
  if (taxable < 16667) return (taxable - 10417) * 0.15;
  if (taxable < 33333) return 937.5 + (taxable - 16667) * 0.2;
  if (taxable < 83333) return 4270.7 + (taxable - 33333) * 0.25;
  if (taxable < 333333) return 16770.7 + (taxable - 83333) * 0.3;
  return 91770.7 + (taxable - 333333) * 0.35;
}

export function calculatePay(monthlySalary: number, days: DaySchedule[], logs: LogEntry[], overtime: OvertimeEntry[]): PayPreview {
  const dailyRate = (monthlySalary * 12) / 261;
  const hourlyRate = dailyRate / 8;
  const minuteRate = hourlyRate / 60;
  const logsByDate = new Map(logs.map((log) => [log.shiftDate, log]));

  let lateMinutes = 0;
  let undertimeMinutes = 0;
  let absentDays = 0;
  let workedMinutes = 0;
  let night = 0;
  let holidayPay = 0;

  for (const day of days) {
    if (day.restDay) continue;
    const log = logsByDate.get(day.date);
    if (!log) {
      if (!day.holiday && !day.onPaidLeave) absentDays++;
      continue;
    }
    const start = atTime(day.date, day.shift.startTime);
    const end = atTime(day.date, day.shift.endTime);
    const late = Math.max(0, minutesBetween(start, log.timeIn));
    const undertime = Math.max(0, minutesBetween(log.timeOut!, end));
    const worked = minutesBetween(start, end) - day.shift.breakMinutes - late - undertime;
    workedMinutes += worked;
    night += nightMinutes(day.date, start, end);
    if (day.holiday) {
      holidayPay += worked * minuteRate * (day.holiday === 'regular' ? 1 : 0.3);
    } else {
      lateMinutes += late;
      undertimeMinutes += undertime;
    }
  }

  let overtimeHours = 0;
  for (const entry of overtime) {
    overtimeHours += minutesBetween(entry.startAt, entry.endAt) / 60;
  }

  const basicPay = monthlySalary / 2;
  const overtimePay = overtimeHours * hourlyRate * OVERTIME_RATE;
  const nightPremium = night * minuteRate * NIGHT_PREMIUM;
  const lateUndertimeDeduction = (lateMinutes + undertimeMinutes) * minuteRate;
  const absenceDeduction = absentDays * dailyRate;
  const grossPay = basicPay + overtimePay + nightPremium + holidayPay - lateUndertimeDeduction - absenceDeduction;

  const sss = (Math.min(monthlySalary, 35000) * 0.05) / 2;
  const philhealth = (Math.min(Math.max(monthlySalary, 10000), 100000) * 0.025) / 2;
  const pagibig = 100;
  const tax = withholdingTax(grossPay - sss - philhealth - pagibig);
  const netPay = grossPay - sss - philhealth - pagibig - tax;

  return {
    basicPay: round2(basicPay),
    overtimePay: round2(overtimePay),
    nightPremium: round2(nightPremium),
    holidayPay: round2(holidayPay),
    lateUndertimeDeduction: round2(lateUndertimeDeduction),
    absenceDeduction: round2(absenceDeduction),
    grossPay: round2(grossPay),
    sss: round2(sss),
    philhealth: round2(philhealth),
    pagibig,
    withholdingTax: round2(tax),
    netPay: round2(netPay),
    hoursWorked: round2(workedMinutes / 60),
    lateMinutes,
    undertimeMinutes,
    absentDays,
    overtimeHours: round2(overtimeHours),
  };
}
