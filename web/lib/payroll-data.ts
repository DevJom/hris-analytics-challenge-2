import type { DirectoryEmployee } from './employee-directory';
import { pageData } from './page-data';
import { deductions, payrollTotals, type PayPeriod, type Payslip } from './payroll';

// The API accepts a period ID. The picker follows the documented June–November calendar.
const months = ['June', 'July', 'August', 'September', 'October', 'November'];
const isoDate = (date: Date) => date.toISOString().slice(0, 10);

export const periods: PayPeriod[] = Array.from({ length: 12 }, (_, index): PayPeriod => {
  const month = 5 + Math.floor(index / 2);
  const first = index % 2 === 0 ? 1 : 16;
  const end = first === 1 ? new Date(Date.UTC(2026, month, 15)) : new Date(Date.UTC(2026, month + 1, 0));
  return {
    id: index + 1,
    start: isoDate(new Date(Date.UTC(2026, month, first))),
    end: isoDate(end),
    payday: isoDate(new Date(end.getTime() + 5 * 86400000)),
    status: index < 8 ? 'closed' : 'open',
    label: months[month - 5] + ' ' + first + '–' + end.getUTCDate() + ', 2026',
  };
}).reverse();

const money = [
  'basicPay', 'overtimePay', 'nightPremium', 'holidayPay', 'lateUndertimeDeduction', 'absenceDeduction',
  'grossPay', 'sss', 'philhealth', 'pagibig', 'withholdingTax', 'netPay',
] as const;
const counts = [
  'lateMinutes', 'undertimeMinutes', 'absentDays', 'overtimeMinutes', 'nightMinutes', 'holidayMinutes', 'reviewDays',
] as const;

type Job = Pick<DirectoryEmployee, 'employeeNo' | 'team' | 'position'>;
type SummaryRow = Pick<Payslip, typeof money[number] | typeof counts[number]> & {
  employee: Pick<Payslip, 'employeeNo' | 'firstName' | 'lastName'>;
  hoursWorked: number;
};
interface Summary {
  period: { id: number; startDate: string; endDate: string; payDate: string; status: string };
  totals: { employees: number; basicPay: number; grossPay: number; overtimePay: number; netPay: number };
  rows: SummaryRow[];
}

// Amounts arrive already rounded to two decimal pesos. Restore integer centavos for the UI.
function centavos(value: number) {
  const cents = Math.round(value * 100);
  return Number.isSafeInteger(cents) && cents / 100 === value ? cents : NaN;
}

function toPayslip(row: SummaryRow, job: Job): Payslip | null {
  const { firstName, lastName, employeeNo } = row.employee;
  if (![firstName, lastName, employeeNo, job.team?.name, job.position?.title].every(
    value => typeof value === 'string' && value.trim().length > 0,
  )) return null;

  const amounts = {} as Pick<Payslip, typeof money[number]>;
  for (const key of money) {
    amounts[key] = centavos(row[key]);
    if (!Number.isFinite(amounts[key])) return null;
  }
  const attendance = {} as Pick<Payslip, typeof counts[number]>;
  for (const key of counts) {
    if (!Number.isSafeInteger(row[key]) || row[key] < 0) return null;
    attendance[key] = row[key];
  }
  // Two-decimal hours uniquely identify the original whole minute. OT is separate.
  if (!Number.isFinite(row.hoursWorked) || row.hoursWorked < 0) return null;
  return {
    employeeNo, firstName, lastName, team: job.team.name, position: job.position.title,
    workedMinutes: Math.round(row.hoursWorked * 60), ...attendance, ...amounts,
  };
}

export async function loadPayroll(selected: PayPeriod) {
  const [summary, directory] = await Promise.all([
    pageData<Summary>('/payroll/summary?periodId=' + selected.id),
    pageData<{ data: Job[] }>('/employees/export'),
  ]);
  if (!summary?.period || !summary.totals || !Array.isArray(summary.rows) || !Array.isArray(directory?.data)) return null;
  const { id, startDate, endDate, payDate, status } = summary.period;
  if (id !== selected.id || startDate !== selected.start || endDate !== selected.end || payDate !== selected.payday
    || (status !== 'open' && status !== 'closed') || summary.rows.length !== summary.totals.employees) return null;

  // Keep only jobs for eligible employees. Directory-only fields stay on the server.
  const jobs = new Map(directory.data.map(job => [job?.employeeNo, job]));
  if (jobs.size !== directory.data.length) return null;
  const rows: Payslip[] = [];
  for (const row of summary.rows) {
    const job = jobs.get(row?.employee?.employeeNo);
    if (!job || !row?.employee) return null;
    const slip = toPayslip(row, job);
    if (!slip || slip.grossPay - deductions(slip) !== slip.netPay) return null;
    rows.push(slip);
    jobs.delete(slip.employeeNo);
  }
  const totals = payrollTotals(rows);
  for (const key of ['basicPay', 'overtimePay', 'grossPay', 'netPay'] as const) {
    if (totals[key] !== centavos(summary.totals[key])) return null;
  }
  const period: PayPeriod = { ...selected, status };
  return { period, rows };
}
