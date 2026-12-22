import { csvCell } from './employee-export';
import { fullName } from './format';
import { deductions, type PayPeriod, type Payslip } from './payroll';

export function payrollCsv(period: PayPeriod, rows: Payslip[]) {
  const header = [
    'Period start', 'Period end', 'Payday', 'Status', 'Employee ID', 'Employee', 'Team', 'Position',
    'Worked minutes', 'Late minutes', 'Undertime minutes', 'Absent days', 'Overtime minutes', 'Night minutes',
    'Holiday minutes', 'Review days', 'Basic pay', 'Overtime pay', 'Night premium', 'Holiday pay',
    'Late and undertime deduction', 'Absence deduction', 'Gross pay', 'SSS', 'PhilHealth', 'Pag-IBIG',
    'Withholding tax', 'Deductions from gross', 'Net pay',
  ];
  const records = rows.map((row) => [
    ...[period.start, period.end, period.payday, period.status, row.employeeNo,
      fullName(row), row.team, row.position].map(csvCell),
    row.workedMinutes, row.lateMinutes, row.undertimeMinutes, row.absentDays,
    row.overtimeMinutes, row.nightMinutes, row.holidayMinutes, row.reviewDays,
    ...[row.basicPay, row.overtimePay, row.nightPremium, row.holidayPay,
      row.lateUndertimeDeduction, row.absenceDeduction, row.grossPay,
      row.sss, row.philhealth, row.pagibig, row.withholdingTax, deductions(row), row.netPay,
    ].map((cents) => (cents / 100).toFixed(2)),
  ].join(','));
  return '\uFEFF' + [header.join(','), ...records, ''].join('\r\n');
}
