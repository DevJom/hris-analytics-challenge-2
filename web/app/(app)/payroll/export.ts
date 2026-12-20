'use server';

import { getViewer } from '@/lib/page-data';
import { canViewPayroll } from '@/lib/payroll';
import { payrollCsv } from '@/lib/payroll-export';
import { loadPayroll, periods } from '@/lib/payroll-data';

export async function exportPayroll(periodId: number, format: 'csv' | 'xlsx' = 'csv') {
  const viewer = await getViewer();
  if (!viewer) return { error: 'Unable to verify access. Try again.' };
  if (!canViewPayroll(viewer.role)) return { error: 'Only HR and admins can export payroll.' };
  if (format !== 'csv' && format !== 'xlsx') return { error: 'Select a valid export format.' };
  const selected = periods.find((item) => item.id === periodId);
  if (!selected) return { error: 'Select a valid pay period.' };
  const data = await loadPayroll(selected);
  if (!data) return { error: 'Unable to load payroll. Try again.' };
  const { period, rows } = data;
  if (!rows.length) return { error: 'No payroll records for this period.' };
  const filename = 'payroll_' + period.start + '_to_' + period.end + '.' + format;
  if (format === 'xlsx') {
    const { payrollWorkbook } = await import('@/lib/payroll-workbook');
    return { filename, xlsx: await payrollWorkbook(period, rows) };
  }
  return { filename, csv: payrollCsv(period, rows) };
}
