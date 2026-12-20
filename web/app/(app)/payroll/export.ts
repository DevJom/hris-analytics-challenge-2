'use server';

import { getViewer } from '@/lib/page-data';
import { canViewPayroll } from '@/lib/payroll';
import { payrollCsv } from '@/lib/payroll-export';
import { periods, periodRows } from '@/lib/payroll-fixtures';

export async function exportPayroll(periodId: number) {
  const viewer = await getViewer();
  if (!viewer) return { error: 'Unable to verify access. Try again.' };
  if (!canViewPayroll(viewer.role)) return { error: 'Only HR and admins can export payroll.' };
  const period = periods.find((item) => item.id === periodId);
  if (!period) return { error: 'Select a valid pay period.' };
  const rows = periodRows(period);
  if (!rows.length) return { error: 'No payroll records for this period.' };
  return {
    filename: 'payroll_' + period.start + '_to_' + period.end + '.csv',
    csv: payrollCsv(period, rows),
  };
}
