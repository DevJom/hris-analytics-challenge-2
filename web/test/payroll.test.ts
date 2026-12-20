import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import ExcelJS from 'exceljs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import AppLayout from '../app/(app)/layout';
import PayrollPage from '../app/(app)/payroll/page';
import { PayrollTable } from '../app/(app)/payroll/payroll-table';
import { PayslipDialog } from '../app/(app)/payroll/payslip';
import { exportPayroll } from '../app/(app)/payroll/export';
import * as selects from '../components/ui/searchable-select';
import { payrollTotals, payrollView, pesos, type PayrollFilters } from '../lib/payroll';
import { payrollCsv } from '../lib/payroll-export';
import { payrollWorkbook } from '../lib/payroll-workbook';
import { loadPayroll, periods } from '../lib/payroll-data';
import { periodRows } from './payroll-fixtures';

vi.mock('../lib/session', () => ({ getToken: async () => 'demo-session' }));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ refresh: vi.fn() }),
  usePathname: () => '/payroll',
  redirect: (path: string) => { throw new Error('Redirect ' + path); },
}));

function summary(id: number, employees = 100) {
  const period = periods.find(p => p.id === id)!;
  return {
    period: { id, startDate: period.start, endDate: period.end, payDate: period.payday, status: period.status },
    totals: { employees, basicPay: employees * 12000, overtimePay: employees * 13.25,
      grossPay: employees * 12013.25, netPay: employees * 11013.25 },
    rows: Array.from({ length: employees }, (_, i) => ({
      employee: { id: i + 1, employeeNo: 'TEST-' + (i + 1), firstName: 'Test', lastName: 'Person ' + (i + 1) },
      hoursWorked: 80.83, lateMinutes: 0, undertimeMinutes: 0, absentDays: 0, overtimeMinutes: 5,
      nightMinutes: 0, holidayMinutes: 0, reviewDays: i === 0 ? 2 : 0,
      basicPay: 12000, overtimePay: 13.25, nightPremium: 0, holidayPay: 0, lateUndertimeDeduction: 0,
      absenceDeduction: 0, grossPay: 12013.25, sss: 600, philhealth: 300, pagibig: 100, withholdingTax: 0, netPay: 11013.25,
    })),
  };
}

function viewer(role: string, response = (id: number) => Response.json(summary(id))) {
  const request = vi.fn(async (url: string) => {
    const path = new URL(url);
    if (path.pathname === '/auth/me') return Response.json({
      role, employee: { firstName: 'Test', lastName: 'User', employeeNo: 'TEST-1' },
    });
    if (path.pathname === '/employees/export') return Response.json({
      data: Array.from({ length: 100 }, (_, i) => ({
        employeeNo: 'TEST-' + (i + 1), team: { name: 'Team ' + (i + 1) }, position: { title: 'Agent' },
        workEmail: 'private@example.test',
      })).reverse(),
    });
    if (path.pathname === '/payroll/summary') return response(Number(path.searchParams.get('periodId')));
    throw new Error('Unexpected request');
  });
  vi.stubGlobal('fetch', request);
  return request;
}

afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

const june = periods[11];
const rows = periodRows(june);
const defaults: PayrollFilters = { search: '', team: '', position: '', review: false, page: 1, pageSize: 10 };
const page = (period?: string | string[]) => PayrollPage({ searchParams: Promise.resolve({ period }) });

describe('payroll access', () => {
  it.each(['hr', 'admin'])('shows sidebar-only navigation, latest period and full export for %s', async (role) => {
    viewer(role);
    const layout = renderToStaticMarkup(await AppLayout({ children: null }));
    expect(layout).not.toMatch(/<header[^>]*>.*href="\/payroll".*<\/header>/);
    expect(layout).toMatch(/<aside[^>]*id="sidebar"[^>]*>.*href="\/payroll".*<\/aside>/);
    expect(layout).toMatch(/<dialog[^>]*id="mobile-sidebar"[^>]*>.*href="\/payroll".*<\/dialog>/);
    const html = renderToStaticMarkup(await page());
    expect(html).toContain('November 16–30, 2026');
    expect(html).not.toMatch(/sample data|preview only|prototype|mock[ -]?up|demo-/i);
    expect(html).toContain('Period total');
    const file = await exportPayroll(1);
    expect(file.filename).toBe('payroll_2026-06-01_to_2026-06-15.csv');
    expect(file.csv?.trimEnd().split('\r\n')).toHaveLength(101);
  });

  it.each(['employee', 'team_lead', 'unknown'])('denies %s navigation, direct visits and export', async (role) => {
    const request = viewer(role);
    expect(renderToStaticMarkup(await AppLayout({ children: null }))).not.toContain('href="/payroll"');
    await expect(page('1')).rejects.toThrow('Redirect /employees');
    expect(await exportPayroll(1)).toEqual({ error: 'Only HR and admins can export payroll.' });
    expect(await exportPayroll(1, 'xlsx')).toEqual({ error: 'Only HR and admins can export payroll.' });
    expect(request.mock.calls.every(([url]) => url.endsWith('/auth/me'))).toBe(true);
  });

  it('fails closed during outages and sends expired sessions to sign-in', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(null, { status: 503 })));
    expect(renderToStaticMarkup(await page())).toContain('Retry');
    expect((await exportPayroll(1)).csv).toBeUndefined();
    vi.stubGlobal('fetch', vi.fn(async () => new Response(null, { status: 401 })));
    await expect(page()).rejects.toThrow('Redirect /login?expired=1');
    await expect(exportPayroll(1)).rejects.toThrow('Redirect /login?expired=1');
  });

  it('rejects repeated, invalid or unknown periods without silently exporting another period', async () => {
    viewer('hr');
    for (const id of [['1', '2'], '1.5', '0', '13']) {
      expect(renderToStaticMarkup(await page(id))).toContain('Pay period unavailable');
    }
    expect(await exportPayroll(13)).toEqual({ error: 'Select a valid pay period.' });
    expect(await exportPayroll(13, 'xlsx')).toEqual({ error: 'Select a valid pay period.' });
  });
});

describe('payroll API integration', () => {
  it('uses the selected summary for both the page and export and joins directory data by employee number', async () => {
    const request = viewer('admin', id => Response.json(summary(id, 1)));
    const result = await loadPayroll(june);
    expect(result?.rows).toHaveLength(1);
    expect(result?.rows[0]).toMatchObject({
      employeeNo: 'TEST-1', team: 'Team 1', position: 'Agent', workedMinutes: 4850, reviewDays: 2,
      grossPay: 1201325, overtimePay: 1325, netPay: 1101325,
    });
    expect(result?.rows[0]).not.toHaveProperty('workEmail');
    const html = renderToStaticMarkup(await page('1'));
    expect(html).toContain('TEST-1');
    expect(html).toContain('₱11,013.25');
    expect(html).not.toContain('EMP-001');
    const csv = (await exportPayroll(1)).csv!;
    expect(csv.trimEnd().split('\r\n')).toHaveLength(2);
    expect(csv).toContain('"TEST-1","Test Person 1","Team 1","Agent",4850,');
    expect(csv).toContain(',12013.25,600.00,300.00,100.00,0.00,1000.00,11013.25');
    expect(csv).not.toContain('private@example.test');
    expect(request.mock.calls.filter(([url]) => url.endsWith('/payroll/summary?periodId=1'))).toHaveLength(3);
  });

  it('preserves a valid empty period and blocks an empty export', async () => {
    viewer('hr', id => Response.json(summary(id, 0)));
    expect(renderToStaticMarkup(await page())).toContain('No payroll records for this period');
    expect(await exportPayroll(12)).toEqual({ error: 'No payroll records for this period.' });
    expect(await exportPayroll(12, 'xlsx')).toEqual({ error: 'No payroll records for this period.' });
  });

  it('preserves centavos and accepts the current status returned for the selected period', async () => {
    const data = summary(12, 1);
    data.period.status = 'closed';
    Object.assign(data.rows[0], { withholdingTax: 0.24, netPay: 11013.01 });
    data.totals.netPay = 11013.01;
    viewer('hr', () => Response.json(data));
    const result = await loadPayroll(periods[0]);
    expect(result?.period.status).toBe('closed');
    expect(result?.rows[0].netPay).toBe(1101301);
    expect((await exportPayroll(12)).csv).toContain(',0.24,1000.24,11013.01\r\n');
  });

  it('blocks both reads if directory access fails after the role check', async () => {
    const request = viewer('hr');
    const respond = request.getMockImplementation()!;
    request.mockImplementation(url => url.endsWith('/employees/export')
      ? Promise.resolve(new Response(null, { status: 403 })) : respond(url));
    expect(renderToStaticMarkup(await page())).toContain('Retry');
    expect((await exportPayroll(1)).csv).toBeUndefined();
  });

  it('shows retry and never substitutes rows for incomplete or inconsistent data', async () => {
    const valid = summary(1, 1);
    for (const invalid of [
      summary(12, 1), { ...valid, rows: [] }, { ...valid, rows: [{ ...valid.rows[0], netPay: null }] },
      { ...summary(1, 2), rows: [valid.rows[0], valid.rows[0]] },
      { ...valid, rows: [{ ...valid.rows[0], grossPay: 12013.251 }] },
      { ...valid, totals: { ...valid.totals, grossPay: 1 } }, summary(1, 101),
    ]) {
      viewer('hr', () => Response.json(invalid));
      expect(renderToStaticMarkup(await page('1'))).toContain('Retry');
      expect((await exportPayroll(1)).csv).toBeUndefined();
    }
  });

  it.each([403, 503])('does not expose payroll after a summary failure (%s)', async status => {
    viewer('hr', () => new Response(null, { status }));
    expect(renderToStaticMarkup(await page())).toContain('Retry');
    expect((await exportPayroll(12)).csv).toBeUndefined();
  });
});

describe('payroll Excel download', () => {
  it('exports all employees with frozen headers, filters, period dates and numeric totals', async () => {
    viewer('hr');
    const file = await exportPayroll(1, 'xlsx');
    expect(file.filename).toBe('payroll_2026-06-01_to_2026-06-15.xlsx');
    const book = await new ExcelJS.Workbook().xlsx.load(file.xlsx!.buffer);
    expect(book.worksheets.map(sheet => sheet.name)).toEqual(['Payroll', 'Earnings', 'Deductions', 'Attendance']);
    for (const sheet of book.worksheets) {
      expect(sheet.rowCount).toBe(104);
      expect(sheet.views[0]).toMatchObject({ state: 'frozen', xSplit: 2, ySplit: 4 });
      expect(sheet.autoFilter).toMatch(/^A4:[IJ]104$/);
      expect(sheet.getCell('C2').text).toMatch(/June 1–15, 2026.*Jun 20, 2026.*Closed/);
      expect(sheet.getCell('A104').value).toBe('TEST-100');
    }
    const pay = book.worksheets[0];
    expect(pay.getCell('G3').value).toEqual({ formula: 'SUM(G5:G104)', result: 1101325 });
    expect(pay.getCell('H3').value).toEqual({ formula: 'COUNTIF(H5:H104,"Needs review")', result: 1 });
    expect(pay.getCell('H6').value).toBe('Clear');
    expect(book.worksheets[3].getCell('J3').result).toBe(2);
    expect(pay.getCell('G5').numFmt).toContain('₱');
    expect(pay.getRow(5).values).toEqual([
      undefined, 'TEST-1', 'Test Person 1', 12000, 13.25, 12013.25, 1000, 11013.25, 'Needs review', 'Team 1', 'Agent',
    ]);
  });

  it('preserves the worked payslip, long names, leading zeros and formula-like text', async () => {
    const name = 'Long employee name with several parts';
    const data = await payrollWorkbook(june, [{
      ...rows[0], employeeNo: '0001', firstName: name, team: 'Sales, "East"', position: '=1+1',
    }]);
    const book = await new ExcelJS.Workbook().xlsx.load(data.buffer);
    const [pay, earnings, deductions, attendance] = book.worksheets;
    expect(pay.getCell('A5').value).toBe('0001');
    expect(pay.getColumn('B').width).toBeGreaterThan(name.length);
    expect(pay.getCell('I5').value).toBe('Sales, "East"');
    expect(pay.getCell('J5').value).toBe('=1+1');
    expect(pay.getCell('J5').formula).toBeUndefined();
    expect(pay.getCell('G3').result).toBe(11039.56);
    expect(earnings.getCell('G5').value).toBe(22.99);
    expect(earnings.getCell('H5').value).toBe(1103.45);
    expect(earnings.getCell('I5').value).toBe(12149.42);
    expect(deductions.getCell('H5').value).toBe(1109.86);
    expect(attendance.getCell('C5').value).toBe(4850);
    expect(attendance.getCell('F5').value).toBe(1);
  });
});

describe('payslip dialog', () => {
  function render(index: number, reviewDates?: string[]) {
    return renderToStaticMarkup(createElement(PayslipDialog, {
      rows: [rows[0], { ...rows[1], reviewDays: 2, reviewDates }], index, period: june,
      onClose: vi.fn(), onSelect: vi.fn(),
    }));
  }

  it('shows the employee, date, attendance, gross and take-home pay without placeholder wording', () => {
    const html = render(0);
    for (const text of ['Maya Rivera', 'EMP-001', 'June 1–15, 2026', '80h 50m', 'Attendance deductions',
      'Contributions and tax', '₱12,149.42', '-₱1,109.86', '₱11,039.56']) expect(html).toContain(text);
    expect(html).not.toMatch(/sample|preview|prototype|demo-|mock[ -]?up|missing clock-out/i);
  });

  it('offers printing with the selected employee, company, period and payday only', () => {
    const html = render(1);
    expect(html).toContain('aria-label="Print payslip"');
    expect(html).toContain('Kalinaw Support Services, Inc.');
    expect(html).toContain('June 1–15, 2026');
    expect(html).toContain('Jun 20, 2026');
    expect(html).toContain('EMP-002');
    expect(html).not.toContain('EMP-001');
    expect(html).not.toContain('Maya Rivera');
  });

  it('marks extra earnings with a plus while leaving basic pay and zero premiums neutral', () => {
    const html = render(0);
    expect(html).toContain('+₱172.41');
    expect(html).toContain('+₱1,103.45');
    expect(html).not.toContain('+₱12,000.00');
    expect(html).not.toContain('+₱0.00');
    expect(render(1)).toContain('+₱217.24');
  });

  it('limits navigation to available payslips and shows flagged days', () => {
    expect(render(0)).toMatch(/<button(?=[^>]*disabled)(?=[^>]*aria-label="Previous payslip")/);
    const last = render(1);
    expect(last).toMatch(/<button(?=[^>]*disabled)(?=[^>]*aria-label="Next payslip")/);
    expect(last).toContain('2 flagged days');
    expect(last).toContain('Payslip 2 of 2');
  });

  it('explains all review triggers without guessing a cause or dates', () => {
    expect(render(0)).not.toContain('HR review needed');
    const html = render(1);
    expect(html).toContain('aria-describedby="payslip-person review-heading"');
    expect(html).toContain('HR review needed');
    expect(html).toContain('missing clock-outs');
    expect(html).toContain('multiple logs');
    expect(html).toContain('approved leave');
    expect(html).not.toContain('2 missing clock-outs');
    expect(html).not.toContain('Affected shifts');
  });

  it('shows supplied shift dates once in chronological order including both period boundaries', () => {
    const html = render(1, ['2026-06-15', '2026-06-01', '2026-06-01']);
    expect(html.match(/<time[^>]*>.*?<\/time>/g)).toEqual([
      '<time dateTime="2026-06-01">Jun 1, 2026</time>',
      '<time dateTime="2026-06-15">Jun 15, 2026</time>',
    ]);
  });

  it('keeps the count alone for incomplete, malformed or out-of-period shift dates', () => {
    for (const dates of [['2026-06-01'], ['bad', '2026-06-02'], ['2026-06-02', '2026-06-16']]) {
      const html = render(1, dates);
      expect(html).toContain('2 flagged days');
      expect(html).not.toContain('Affected shifts');
    }
  });

  it('keeps the filtered sort order across page boundaries', () => {
    const data = rows.slice(0, 13).map((row, index) => ({ ...row, reviewDays: index === 1 ? 0 : 1, netPay: index }));
    const view = payrollView(data, { ...defaults, sort: 'netPay', descending: true, review: true, page: 2 });
    expect(view.ordered.map((row) => row.netPay)).toEqual([12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 0]);
    expect(view.ordered[view.first - 1]).toBe(view.data[0]);
  });
});

describe('payroll register', () => {
  it('uses the searchable team dropdown for status with the flagged employee count', async () => {
    viewer('hr');
    const select = vi.spyOn(selects, 'SearchableSelect');
    const html = renderToStaticMarkup(await page());
    const controls = html.slice(html.indexOf('role="search"'), html.indexOf('<table'));
    expect(controls).toContain('aria-label="Search employees"');
    expect(controls).toContain('aria-label="Filter by status, All statuses"');
    expect(controls).not.toContain('<select');
    // Popup options are portaled only after the user opens the dropdown.
    expect(select.mock.calls.find(([props]) => props.name === 'status')?.[0]).toMatchObject({
      allLabel: 'All statuses', searchLabel: 'Search statuses', choices: ['Needs review (1)'], value: '',
    });
    expect(controls).toContain('Filter by team, All teams');
    expect(controls).toContain('Filter by position, All positions');
    expect(html).not.toContain('type="radio"');
    expect(html).not.toContain('All employees');
  });

  it.each([10, 25, 50] as const)('renders all %i rows before the full period total', (pageSize) => {
    const filters = { ...defaults, pageSize };
    const html = renderToStaticMarkup(createElement(PayrollTable, {
      view: payrollView(rows, filters), period: june, totals: payrollTotals(rows), filters, onSort: vi.fn(),
    }));
    const body = html.slice(html.indexOf('<tbody'), html.indexOf('</tbody>'));
    expect(body.match(/<tr\b/g)).toHaveLength(pageSize);
    expect(html.indexOf('Period total')).toBeGreaterThan(html.indexOf('</tbody>'));
    expect(html.slice(html.indexOf('<tfoot'))).toContain(pesos(payrollTotals(rows).netPay));
  });

  it('counts employees once and announces the number of days requiring review on each flagged row', () => {
    const data = rows.slice(0, 3).map((row, reviewDays) => ({ ...row, reviewDays }));
    const view = payrollView(data, defaults);
    expect(view).toMatchObject({ all: 3, flagged: 2 });
    const html = renderToStaticMarkup(createElement(PayrollTable, {
      view, period: june, totals: payrollTotals(data), filters: defaults, onSort: vi.fn(),
    }));
    expect(html).toContain('aria-label="View payslip for Maya Rivera"');
    expect(html).toContain('aria-label="View payslip for Luis Vega, needs review, 1 flagged day"');
    expect(html).toContain('aria-label="View payslip for Aurélie Santos, needs review, 2 flagged days"');
    expect(payrollView(data, { ...defaults, review: true, search: 'EMP-001' })).toMatchObject({ all: 1, flagged: 0, total: 0 });
  });

  it.each([
    ['12', 'November 16–30, 2026', 'Open', '2026-12-05', 'Dec 5, 2026'],
    ['1', 'June 1–15, 2026', 'Closed', '2026-06-20', 'Jun 20, 2026'],
  ])('shows the period, status and scheduled payday for period %s', async (id, label, status, date, display) => {
    viewer('hr');
    const html = renderToStaticMarkup(await page(id));
    expect(html).toContain('Pay period, ' + label);
    expect(html).toContain('>Status</dt>');
    expect(html).toContain(status + '</span>');
    expect(html).toContain('aria-label="How is payday determined?"');
    expect(html).toContain('dateTime="' + date + '">' + display + '</time>');
  });

  it('adds a plus sign only to positive overtime in employee rows and the period total', () => {
    const data = rows.slice(0, 2);
    const html = renderToStaticMarkup(createElement(PayrollTable, {
      view: payrollView(data, defaults), period: june, totals: payrollTotals(data), filters: defaults, onSort: vi.fn(),
    }));
    expect(html.match(/\+₱[\d,.]+/g)).toEqual(['+₱172.41', '+₱172.41']);
    expect(html).toContain('>₱0.00</td>');
  });

  it('shows deductions in red with a minus sign on rows and totals while keeping zero neutral', () => {
    const data = [rows[0], { ...rows[1], sss: 0, philhealth: 0, pagibig: 0, withholdingTax: 0 }];
    const html = renderToStaticMarkup(createElement(PayrollTable, {
      view: payrollView(data, defaults), period: june, totals: payrollTotals(data), filters: defaults, onSort: vi.fn(),
    }));
    expect(html.match(/<td[^>]*text-destructive[^>]*>-₱1,109\.86<\/td>/g)).toHaveLength(2);
    expect(html).not.toContain('-₱0.00');
    expect(html).not.toMatch(/<td[^>]*text-destructive[^>]*>₱0\.00/);
    expect(html).toContain('>₱11,039.56</td>');
  });

  it('has eight closed and four open periods with correct month boundaries and paydays', () => {
    expect(periods.filter((period) => period.status === 'closed')).toHaveLength(8);
    expect(periods.filter((period) => period.status === 'open')).toHaveLength(4);
    expect(june).toMatchObject({ start: '2026-06-01', end: '2026-06-15', payday: '2026-06-20' });
    expect(periods[8]).toMatchObject({ end: '2026-07-31', payday: '2026-08-05' });
    expect(periods[0]).toMatchObject({ end: '2026-11-30', payday: '2026-12-05' });
  });

  it('uses only contributions and tax after gross, including in the worked example', () => {
    expect(payrollTotals([rows[0]])).toEqual({
      basicPay: 1200000, overtimePay: 17241, grossPay: 1214942, deductions: 110986, netPay: 1103956,
    });
    expect(pesos(1103956)).toBe('₱11,039.56');
    expect(pesos(1)).toBe('₱0.01');
    expect(payrollTotals([]).netPay).toBe(0);
  });

  it('combines name, ID, team and position before counting review flags', () => {
    const view = payrollView([{ ...rows[2], reviewDays: 1 }, rows[3]], {
      ...defaults, search: 'aurelie 003', team: 'Operations', position: 'Team Lead', review: true,
    });
    expect(view).toMatchObject({ total: 1, all: 1, flagged: 1 });
    expect(view.data[0].employeeNo).toBe('EMP-003');
    expect(payrollView(rows, { ...defaults, search: 'unmatched' }).total).toBe(0);
  });

  it('sorts before slicing, keeps the full totals and leaves original rows untouched', () => {
    const data = rows.slice(0, 12).map((row, i) => ({ ...row, netPay: i + 1 }));
    const view = payrollView(data, { ...defaults, sort: 'netPay', descending: true, page: 2 });
    expect(view.data.map((row) => row.netPay)).toEqual([2, 1]);
    expect(payrollTotals(data).netPay).toBe(78);
    expect(data[0].netPay).toBe(1);
  });

  it('writes spreadsheet amounts and escaped text without placeholder labels', () => {
    const csv = payrollCsv(june, [{ ...rows[0], team: 'Support, "East"', position: '=1+1' }]);
    expect(csv).toMatch(/^\uFEFFPeriod start,Period end/);
    expect(csv).not.toMatch(/demo-|sample|prototype|preview|mock[ -]?up/i);
    expect(csv).toContain('"2026-06-01","2026-06-15"');
    expect(csv).toContain('"Support, ""East""","\'=1+1"');
    expect(csv).toContain(',12000.00,172.41,0.00,1103.45,22.99,1103.45,12149.42,600.00,300.00,100.00,109.86,1109.86,11039.56\r\n');
  });
});
