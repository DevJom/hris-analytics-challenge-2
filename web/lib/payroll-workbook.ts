import ExcelJS from 'exceljs';
import { fullName } from './format';
import { deductions, formatPayday, type PayPeriod, type Payslip } from './payroll';

type Column = {
  label: string;
  width: number;
  value: (row: Payslip) => number | string;
  unit?: 'centavos' | 'count';
};

const money = (label: string, value: (row: Payslip) => number, width = 18): Column =>
  ({ label, width, value, unit: 'centavos' });
const count = (label: string, value: (row: Payslip) => number): Column =>
  ({ label, width: 17, value, unit: 'count' });

const basic = money('Basic pay', r => r.basicPay);
const overtime = money('Overtime pay', r => r.overtimePay);
const gross = money('Gross pay', r => r.grossPay, 20);
const deducted = money('Deductions', deductions, 19);
const net = money('Net pay', r => r.netPay, 20);
const review = count('Review days', r => r.reviewDays);
const reviewStatus: Column = {
  label: 'Review status', width: 20, value: r => r.reviewDays > 0 ? 'Needs review' : 'Clear',
};
const identity: Column[] = [
  { label: 'Employee ID', width: 17, value: r => r.employeeNo },
  { label: 'Employee', width: 26, value: fullName },
];
const reports: Record<string, Column[]> = {
  Payroll: [
    basic, overtime, gross, deducted, net, reviewStatus,
    { label: 'Team', width: 22, value: r => r.team },
    { label: 'Position', width: 24, value: r => r.position },
  ],
  Earnings: [
    basic, overtime, money('Night premium', r => r.nightPremium, 20), money('Holiday pay', r => r.holidayPay),
    money('Late & undertime\ndeduction', r => r.lateUndertimeDeduction, 23),
    money('Absence\ndeduction', r => r.absenceDeduction, 20), gross,
  ],
  Deductions: [
    gross, money('SSS', r => r.sss), money('PhilHealth', r => r.philhealth), money('Pag-IBIG', r => r.pagibig),
    money('Withholding tax', r => r.withholdingTax, 21), deducted, net,
  ],
  Attendance: [
    count('Worked (min)', r => r.workedMinutes), count('Late (min)', r => r.lateMinutes),
    count('Undertime (min)', r => r.undertimeMinutes), count('Absent days', r => r.absentDays),
    count('Overtime (min)', r => r.overtimeMinutes), count('Night (min)', r => r.nightMinutes),
    count('Holiday (min)', r => r.holidayMinutes), review,
  ],
};

const deep = 'FF133E4E';
const teal = 'FF16595F';
const fill = (argb: string): ExcelJS.Fill => ({ type: 'pattern', pattern: 'solid', fgColor: { argb } });
const header = 4;

export async function payrollWorkbook(period: PayPeriod, rows: Payslip[]) {
  const book = new ExcelJS.Workbook();
  const status = period.status === 'open' ? 'Open' : 'Closed';
  for (const [name, fields] of Object.entries(reports)) {
    const columns = [...identity, ...fields];
    const sheet = book.addWorksheet(name, {
      views: [{ state: 'frozen', xSplit: 2, ySplit: header, showGridLines: false, zoomScale: 90 }],
      pageSetup: { orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0, printTitlesRow: '1:4' },
    });
    sheet.getRow(1).height = 6;
    sheet.getRow(2).height = 32;
    sheet.getRow(3).height = 27;
    sheet.getRow(header).height = 34;
    sheet.mergeCells('A2:B2');
    sheet.mergeCells(2, 3, 2, columns.length);
    sheet.getCell('A2').value = 'Kalinaw HRIS  /  ' + name;
    sheet.getCell('A2').font = { size: 15, bold: true, color: { argb: deep } };
    sheet.getCell('C2').value = period.label + '     •     Payday ' + formatPayday(period) + '     •     ' + status;
    sheet.getCell('C2').font = { size: 12, bold: true, color: { argb: teal } };
    sheet.getRow(2).alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
    sheet.getRow(3).values = columns.map(() => null);
    sheet.mergeCells('A3:B3');
    sheet.getCell('A3').value = 'Period total    ·    ' + rows.length + (rows.length === 1 ? ' employee' : ' employees');
    sheet.getRow(3).fill = fill('FFD4F4EE');
    sheet.getRow(3).font = { bold: true, color: { argb: deep } };
    sheet.getRow(3).alignment = { vertical: 'middle', indent: 1, horizontal: 'right' };
    sheet.getCell('A3').alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
    sheet.getRow(header).values = columns.map(col => col.label);
    sheet.getRow(header).fill = fill(teal);
    sheet.getRow(header).font = { bold: true, color: { argb: 'FFFFFFFF' } };
    sheet.getRow(header).alignment = { vertical: 'middle', horizontal: 'left', indent: 1, wrapText: true };
    sheet.autoFilter = { from: { row: header, column: 1 }, to: { row: header + rows.length, column: columns.length } };

    columns.forEach((col, index) => {
      const column = sheet.getColumn(index + 1);
      column.width = col.width;
      const divisor = col.unit === 'centavos' ? 100 : 1;
      const format = col.unit === 'centavos' ? '"₱"#,##0.00;[Red]("₱"#,##0.00)' : '#,##0';
      let sum = 0;
      rows.forEach((row, i) => {
        const value = col.value(row);
        const cell = sheet.getCell(header + 1 + i, index + 1);
        if (index === 0) sheet.getRow(header + 1 + i).height = 22;
        cell.alignment = { vertical: 'middle', horizontal: col.unit ? 'right' : 'left', indent: 1 };
        if (typeof value === 'number') {
          sum += value;
          cell.value = value / divisor;
          cell.numFmt = format;
        } else {
          // Keep employee identifiers and formula-like names as literal text.
          cell.value = value;
          column.width = Math.max(column.width ?? col.width, value.length * 1.15 + 4);
        }
        const flagged = (col === review || col === reviewStatus) && row.reviewDays > 0;
        if (flagged || i % 2) cell.fill = fill(flagged ? 'FFFFF1C8' : 'FFF1F7F7');
        const color = flagged ? 'FF854900' : col === deducted ? 'FFAE352D' : col === net ? teal : deep;
        cell.font = { bold: flagged || col === net, color: { argb: color } };
      });
      // Keep the whole period total visible even when Excel filters hide rows.
      if (!rows.length) return;
      const total = sheet.getCell(3, index + 1);
      const range = `${column.letter}${header + 1}:${column.letter}${header + rows.length}`;
      if (col === reviewStatus) {
        total.value = { formula: `COUNTIF(${range},"Needs review")`, result: rows.filter(r => r.reviewDays > 0).length };
        total.numFmt = '0" flagged"';
        total.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
      } else if (col.unit) {
        total.value = { formula: `SUM(${range})`, result: sum / divisor };
        total.numFmt = format;
      }
    });
  }
  return new Uint8Array(await book.xlsx.writeBuffer());
}
